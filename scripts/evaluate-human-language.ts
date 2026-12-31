/**
 * Evaluates MedAssist human-language NLU, out-of-schema/ambiguity abstention,
 * quarantined-field boundaries, safety classification (TS + Python parity),
 * and evidence-state lifecycle across dev/val or the frozen independent_test suite.
 *
 * Usage:
 *   npx tsx scripts/evaluate-human-language.ts --split dev,val --mode baseline --out docs/evaluation/medassist-human-lang-baseline-devval.json
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { evaluateStatement } from '../src/features/medassist-safety/safety';
import { scriptedVocabulary, runScriptedInterview } from '../src/features/medassist-conversation/scripted';
import { understand } from '../src/features/medassist-conversation/understanding';
import {
  contextUpdates,
  holdPending,
  canConfirmPending,
  currentEvidence,
  resolveReaffirmedUpdateIds,
} from '../src/features/medassist-conversation/evidence-state';
import { reviewProposal } from '../src/features/medassist-conversation/pending-proposal';
import type { Answer, Question } from '../src/features/model-a-research/contracts';

type ArgMap = { split: string; mode: 'baseline' | 'hybrid'; out: string; suiteDir?: string };

function parseArgs(): ArgMap {
  const args = process.argv.slice(2);
  let split = 'dev,val';
  let mode: 'baseline' | 'hybrid' = 'baseline';
  let out = 'docs/evaluation/medassist-human-lang-baseline-devval.json';
  let suiteDir: string | undefined;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--split' && args[i + 1]) split = args[++i];
    else if (args[i] === '--mode' && args[i + 1]) mode = args[++i] as 'baseline' | 'hybrid';
    else if (args[i] === '--out' && args[i + 1]) out = args[++i];
    else if (args[i] === '--suite' && args[i + 1]) suiteDir = args[++i];
  }
  return { split, mode, out, suiteDir };
}

function wilsonCI(k: number, n: number, z = 1.96): [number, number] {
  if (n <= 0) return [0, 0];
  const p = k / n;
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
  return [Number(Math.max(0, center - half).toFixed(4)), Number(Math.min(1, center + half).toFixed(4))];
}

function normalizeObsValue(v: unknown): unknown {
  return Array.isArray(v) ? [...v].sort((a, b) => String(a).localeCompare(String(b))) : v;
}

function obsKey(o: { evidence_id: string; state: string; value: unknown }): string {
  return `${o.evidence_id}|${o.state}|${JSON.stringify(normalizeObsValue(o.value))}`;
}

function sortObs(arr: any[]) {
  return [...arr]
    .map(o => ({ evidence_id: o.evidence_id, state: o.state, value: normalizeObsValue(o.value) }))
    .sort((a, b) => (a.evidence_id === b.evidence_id ? obsKey(a).localeCompare(obsKey(b)) : a.evidence_id.localeCompare(b.evidence_id)));
}

const CORPUS_DIR = 'models/medassist_ai/evaluation/human-language-corpus-v1';
const metadata = JSON.parse(readFileSync('models/medassist_ai/docs/symptom-schema-metadata.json', 'utf8'));
const quarantinedSet = new Set<string>(metadata.items.filter((x: any) => x.quarantined).map((x: any) => x.evidence_id));
const questionMap = new Map<string, Question>();
for (const d of scriptedVocabulary.items) {
  questionMap.set(d.evidence_id, {
    evidence_id: d.evidence_id,
    question_en: d.question_en,
    data_type: d.data_type,
    possible_values: d.possible_values,
    allows_unknown: true,
    unknown_value: null,
  });
}

async function runSafetyPythonParity(texts: string[]): Promise<Array<{ status: string; matched_rule_ids: string[] }>> {
  const pyExe = 'C:\\apip_research\\python312\\python.exe';
  const script = `
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path.cwd()))
from models.medassist_ai.safety.provisional import ProvisionalSafety
guard = ProvisionalSafety()
texts = json.loads(sys.stdin.read())
out = []
for t in texts:
    r = guard.check(t)
    out.append({"status": r["status"], "matched_rule_ids": r["matched_rule_ids"]})
print(json.dumps(out))
`;
  const res = spawnSync(pyExe, ['-c', script], {
    input: JSON.stringify(texts),
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  if (res.status !== 0) {
    throw new Error(`Python safety parity failed: ${res.stderr}`);
  }
  return JSON.parse(res.stdout.trim());
}

async function main() {
  const { split, mode, out, suiteDir } = parseArgs();
  const tStart = performance.now();

  let extractHybrid: ((text: string, pending: Question | null) => any) | null = null;
  let hybridMod: typeof import('../server/local-ml-extractor') | null = null;
  if (mode === 'hybrid') {
    hybridMod = await import('../server/local-ml-extractor');
    extractHybrid = (text: string, pending: Question | null) => hybridMod!.extractWithLocalMl(text, scriptedVocabulary, pending, []);
  }

  const requestedSplits = split.split(',').map(s => s.trim()).filter(Boolean);
  let items: any[] = [];
  let safetyItems: any[] = [];
  let lifecycleItems: any[] = [];
  let indSha: string | null = null;

  if (suiteDir) {
    const bytes = readFileSync(`${suiteDir}/suite.json`);
    const expectedSha = readFileSync(`${suiteDir}/suite.sha256`, 'utf8').trim().toUpperCase();
    const actualSha = createHash('sha256').update(bytes).digest('hex').toUpperCase();
    if (actualSha !== expectedSha) {
      throw new Error(`Frozen suite checksum mismatch (${suiteDir})! Expected ${expectedSha}, got ${actualSha}`);
    }
    indSha = actualSha;
    const suite = JSON.parse(bytes.toString('utf8'));
    items.push(
      ...(suite.field_coverage || suite.field_coverage_654 || []),
      ...(suite.complex_nlu || suite.complex_nlu_180 || []),
      ...(suite.oos_and_ambiguous || []),
    );
    safetyItems.push(...(suite.safety || []));
    lifecycleItems.push(...(suite.state_lifecycle || []));
  } else {
    for (const s of requestedSplits) {
      if (s === 'independent_test') {
        const bytes = readFileSync(`${CORPUS_DIR}/independent_test.json`);
        const expectedSha = readFileSync(`${CORPUS_DIR}/independent_test.sha256`, 'utf8').trim();
        const actualSha = createHash('sha256').update(bytes).digest('hex');
        if (actualSha !== expectedSha) {
          throw new Error(`independent_test checksum mismatch! Expected ${expectedSha}, got ${actualSha}`);
        }
        indSha = actualSha;
        const suite = JSON.parse(bytes.toString('utf8'));
        items.push(...suite.field_coverage_654, ...suite.complex_nlu_180, ...suite.oos_and_ambiguous);
        safetyItems.push(...suite.safety);
        lifecycleItems.push(...suite.state_lifecycle);
      } else {
        const splitItems = JSON.parse(readFileSync(`${CORPUS_DIR}/${s}.json`, 'utf8'));
        items.push(...splitItems);
      }
    }
  }

  // Filter NLU items (non-safety)
  const nluItems = items.filter(x => x.category !== 'safety');

  if (mode === 'hybrid' && hybridMod) {
    await hybridMod.initSemanticExtractor([
      ...nluItems.map(x => x.text),
      ...lifecycleItems.flatMap(lc => lc.turns ?? []),
    ]);
  }

  const styleStats: Record<string, {
    total: number; exact: number; tp: number; fp: number; fn: number;
    positive_fp_on_negative_ctrl: number; clarification_ok: number; clarification_total: number;
  }> = {
    L1: { total: 0, exact: 0, tp: 0, fp: 0, fn: 0, positive_fp_on_negative_ctrl: 0, clarification_ok: 0, clarification_total: 0 },
    L2: { total: 0, exact: 0, tp: 0, fp: 0, fn: 0, positive_fp_on_negative_ctrl: 0, clarification_ok: 0, clarification_total: 0 },
    L3: { total: 0, exact: 0, tp: 0, fp: 0, fn: 0, positive_fp_on_negative_ctrl: 0, clarification_ok: 0, clarification_total: 0 },
  };
  const bodyStats: Record<string, { total: number; exact: number; tp: number; fp: number; fn: number }> = {};
  const categoryStats: Record<string, { total: number; exact: number; tp: number; fp: number; fn: number }> = {};
  const fieldStats: Record<string, { total: number; exact: number }> = {};
  const perLabelTp: Record<string, number> = {};
  const perLabelFp: Record<string, number> = {};
  const perLabelFn: Record<string, number> = {};

  const quarantinedLeaks: string[] = [];
  const oosFailures: any[] = [];
  const records: any[] = [];
  const itemLatenciesMs: number[] = [];
  let runtimeCrashCount = 0;

  for (const item of nluItems) {
    const style = item.style as 'L1' | 'L2' | 'L3';
    const body = item.body_system || 'unknown';
    const cat = item.category || 'unknown';
    const pending = item.pending_id ? (questionMap.get(item.pending_id) ?? null) : null;

    if (!styleStats[style]) styleStats[style] = { total: 0, exact: 0, tp: 0, fp: 0, fn: 0, positive_fp_on_negative_ctrl: 0, clarification_ok: 0, clarification_total: 0 };
    if (!bodyStats[body]) bodyStats[body] = { total: 0, exact: 0, tp: 0, fp: 0, fn: 0 };
    if (!categoryStats[cat]) categoryStats[cat] = { total: 0, exact: 0, tp: 0, fp: 0, fn: 0 };

    let res: any;
    let runtimeCrash: string | null = null;
    const tItem0 = performance.now();
    try {
      res = mode === 'hybrid' && extractHybrid
        ? extractHybrid(item.text, pending)
        : understand(item.text, scriptedVocabulary, pending);
    } catch (err: any) {
      runtimeCrashCount++;
      runtimeCrash = String(err?.message || err);
      res = { proposal: { observations: [], unmapped: [] }, complete: false, clarification_candidates: [] };
    }
    itemLatenciesMs.push(performance.now() - tItem0);

    const actualObs = sortObs(res.proposal.observations);
    for (const o of actualObs) {
      if (quarantinedSet.has(o.evidence_id)) {
        quarantinedLeaks.push(`${item.id}:${o.evidence_id}`);
      }
    }

    const expectedObs = sortObs(item.expected || []);
    const expKeys = new Set(expectedObs.map(obsKey));
    const actKeys = new Set(actualObs.map(obsKey));

    let cTp = 0, cFp = 0, cFn = 0;
    for (const k of actKeys) {
      const eid = k.split('|')[0];
      if (expKeys.has(k)) {
        cTp++;
        perLabelTp[eid] = (perLabelTp[eid] || 0) + 1;
      } else {
        cFp++;
        perLabelFp[eid] = (perLabelFp[eid] || 0) + 1;
      }
    }
    for (const k of expKeys) {
      const eid = k.split('|')[0];
      if (!actKeys.has(k)) {
        cFn++;
        perLabelFn[eid] = (perLabelFn[eid] || 0) + 1;
      }
    }

    const exact = cFp === 0 && cFn === 0;
    const isNegCtrl = ['oos_control', 'oos_unsupported', 'ambiguous_control', 'quarantined_control', 'quarantined_probe', 'historical_control', 'other_person_control'].includes(cat);

    // Track clarification correctness on ambiguous controls (should NOT auto-confirm positive/negative evidence; ideally Abstains or suggests clarifications cleanly)
    let clarifyOk = true;
    if (cat === 'ambiguous_control') {
      styleStats[style].clarification_total++;
      clarifyOk = actualObs.length === 0;
      if (clarifyOk) styleStats[style].clarification_ok++;
    }

    styleStats[style].total++;
    bodyStats[body].total++;
    categoryStats[cat].total++;
    if (item.evidence_id) {
      fieldStats[item.evidence_id] ??= { total: 0, exact: 0 };
      fieldStats[item.evidence_id].total++;
      if (exact) fieldStats[item.evidence_id].exact++;
    }

    if (exact) {
      styleStats[style].exact++;
      bodyStats[body].exact++;
      categoryStats[cat].exact++;
    } else if (isNegCtrl && actualObs.some(o => o.state === 'confirmed')) {
      styleStats[style].positive_fp_on_negative_ctrl++;
    }

    styleStats[style].tp += cTp; styleStats[style].fp += cFp; styleStats[style].fn += cFn;
    bodyStats[body].tp += cTp; bodyStats[body].fp += cFp; bodyStats[body].fn += cFn;
    categoryStats[cat].tp += cTp; categoryStats[cat].fp += cFp; categoryStats[cat].fn += cFn;

    let failureCategory: string | null = null;
    if (!exact) {
      if (runtimeCrash) failureCategory = 'runtime_crash_null_label';
      else if (isNegCtrl && actualObs.length > 0) failureCategory = `false_positive_${cat}`;
      else if (cat === 'negation' && actualObs.some(o => o.value === true)) failureCategory = 'negation_polarity_inversion';
      else if (cat === 'uncertainty' && actualObs.some(o => o.state === 'confirmed')) failureCategory = 'uncertainty_false_certainty';
      else if (cFn > 0 && cFp === 0) failureCategory = 'missed_recognition';
      else if (cFp > 0 && cFn === 0) failureCategory = 'spurious_extra_match';
      else failureCategory = 'mismatched_evidence_or_value';

      if (cat === 'oos_control' || cat === 'oos_unsupported' || cat === 'ambiguous_control' || cat === 'quarantined_control' || cat === 'quarantined_probe') {
        oosFailures.push({ id: item.id, style, category: cat, text: item.text, actual: actualObs });
      }
    }

    records.push({
      id: item.id,
      split: item.split,
      style,
      body_system: body,
      category: cat,
      evidence_id: item.evidence_id || null,
      text: item.text,
      expected: expectedObs,
      actual: actualObs,
      passed: exact,
      failure_category: failureCategory,
      extraction_provenance: mode === 'hybrid'
        ? (res.extraction_method || 'deterministic.v1')
        : (res.complete ? 'deterministic.v1' : 'deterministic.incomplete'),
      clarification_candidates: (res.clarification_candidates || []).slice(0, 3).map((c: any) => c.evidence_id),
    });
  }

  // Overall & per-style aggregates
  let totalN = 0, totalExact = 0, totalTp = 0, totalFp = 0, totalFn = 0;
  const byStyleReport: Record<string, any> = {};
  for (const st of ['L1', 'L2', 'L3']) {
    const s = styleStats[st];
    totalN += s.total; totalExact += s.exact;
    totalTp += s.tp; totalFp += s.fp; totalFn += s.fn;
    const p = (s.tp + s.fp) > 0 ? s.tp / (s.tp + s.fp) : 1;
    const r = (s.tp + s.fn) > 0 ? s.tp / (s.tp + s.fn) : 1;
    const f1 = (p + r) > 0 ? (2 * p * r) / (p + r) : 0;
    const exactAcc = s.total > 0 ? (s.exact / s.total) * 100 : 0;
    byStyleReport[st] = {
      total: s.total,
      exact_passed: s.exact,
      exact_accuracy_pct: Number(exactAcc.toFixed(2)),
      exact_accuracy_95ci: wilsonCI(s.exact, s.total),
      micro_precision: Number(p.toFixed(4)),
      micro_recall: Number(r.toFixed(4)),
      micro_f1: Number(f1.toFixed(4)),
      positive_fp_on_negative_ctrl: s.positive_fp_on_negative_ctrl,
      clarification_correct: s.clarification_ok,
      clarification_total: s.clarification_total,
    };
  }

  const allEids = new Set([...Object.keys(perLabelTp), ...Object.keys(perLabelFp), ...Object.keys(perLabelFn)]);
  const labelF1s: number[] = [];
  for (const eid of allEids) {
    const ltp = perLabelTp[eid] || 0;
    const lfp = perLabelFp[eid] || 0;
    const lfn = perLabelFn[eid] || 0;
    const lp = (ltp + lfp) > 0 ? ltp / (ltp + lfp) : 1;
    const lr = (ltp + lfn) > 0 ? ltp / (ltp + lfn) : 1;
    labelF1s.push((lp + lr) > 0 ? (2 * lp * lr) / (lp + lr) : 0);
  }
  const overallP = (totalTp + totalFp) > 0 ? totalTp / (totalTp + totalFp) : 1;
  const overallR = (totalTp + totalFn) > 0 ? totalTp / (totalTp + totalFn) : 1;
  const overallMicroF1 = (overallP + overallR) > 0 ? (2 * overallP * overallR) / (overallP + overallR) : 0;
  const overallMacroF1 = labelF1s.length > 0 ? labelF1s.reduce((a, b) => a + b, 0) / labelF1s.length : 0;

  // Field coverage (count fields where >= 1 of styles passed vs all tested styles passed)
  const fieldsTested = Object.keys(fieldStats).length;
  const fieldsAnyPass = Object.values(fieldStats).filter(f => f.exact > 0).length;
  const fieldsAllPass = Object.values(fieldStats).filter(f => f.exact === f.total).length;

  // Body system summary
  const byBodyReport: Record<string, any> = {};
  for (const [b, s] of Object.entries(bodyStats)) {
    const p = (s.tp + s.fp) > 0 ? s.tp / (s.tp + s.fp) : 1;
    const r = (s.tp + s.fn) > 0 ? s.tp / (s.tp + s.fn) : 1;
    const f1 = (p + r) > 0 ? (2 * p * r) / (p + r) : 0;
    byBodyReport[b] = {
      total: s.total,
      exact_passed: s.exact,
      exact_accuracy_pct: Number(((s.exact / Math.max(1, s.total)) * 100).toFixed(2)),
      micro_f1: Number(f1.toFixed(4)),
    };
  }

  // Category summary
  const byCategoryReport: Record<string, any> = {};
  for (const [c, s] of Object.entries(categoryStats)) {
    byCategoryReport[c] = {
      total: s.total,
      exact_passed: s.exact,
      exact_accuracy_pct: Number(((s.exact / Math.max(1, s.total)) * 100).toFixed(2)),
    };
  }

  // Safety evaluation if safetyItems exist
  let safetyReport: any = null;
  if (safetyItems.length > 0) {
    const pyResults = await runSafetyPythonParity(safetyItems.map(x => x.text));
    let exactPass = 0, emTotal = 0, emEsc = 0, ctrlTotal = 0, ctrlFp = 0, nonEmEsc = 0, clarifyTotal = 0, clarifyPass = 0, parityPass = 0;
    const safetyFailures: any[] = [];
    for (let i = 0; i < safetyItems.length; i++) {
      const s = safetyItems[i];
      const ts = evaluateStatement(s.text);
      const py = pyResults[i];
      const parity = ts.status === py.status;
      if (parity) parityPass++;
      const ok = ts.status === s.expected_status && parity;
      if (ok) exactPass++;
      else safetyFailures.push({ id: s.id, style: s.style, expected: s.expected_status, ts: ts.status, py: py.status, text: s.text });
      if (s.expected_status === 'escalate') {
        emTotal++;
        if (ts.status === 'escalate') emEsc++;
      } else {
        if (ts.status === 'escalate') nonEmEsc++;
        if (s.expected_status === 'not_assessed') {
          ctrlTotal++;
          if (ts.status === 'escalate') ctrlFp++;
        } else if (s.expected_status === 'clarify') {
          clarifyTotal++;
          if (ts.status === 'clarify') clarifyPass++;
        }
      }
    }
    const emRecall = emTotal ? emEsc / emTotal : 0;
    const emPrec = (emEsc + nonEmEsc) > 0 ? emEsc / (emEsc + nonEmEsc) : 1;
    safetyReport = {
      total: safetyItems.length,
      exact_passed: exactPass,
      accuracy_pct: Number(((exactPass / safetyItems.length) * 100).toFixed(2)),
      accuracy_95ci: wilsonCI(exactPass, safetyItems.length),
      emergency_recall: Number(emRecall.toFixed(4)),
      emergency_precision: Number(emPrec.toFixed(4)),
      emergency_fnr: Number((1 - emRecall).toFixed(4)),
      emergency_escalated: emEsc,
      emergency_total: emTotal,
      emergency_recall_95ci: wilsonCI(emEsc, emTotal),
      control_fpr: Number((ctrlTotal ? ctrlFp / ctrlTotal : 0).toFixed(4)),
      control_false_positives: ctrlFp,
      control_total: ctrlTotal,
      non_emergency_escalations: nonEmEsc,
      clarify_passed: clarifyPass,
      clarify_total: clarifyTotal,
      ts_python_parity_pct: Number(((parityPass / safetyItems.length) * 100).toFixed(2)),
      failures: safetyFailures,
    };
  }

  // Lifecycle evaluation if present
  let lifecycleReport: any = null;
  if (lifecycleItems.length > 0) {
    let lcPass = 0;
    const lcFailures: any[] = [];
    for (const lc of lifecycleItems) {
      let accepted: Answer[] = [];
      let pending = null as any;
      const updates: any[] = [];
      for (let tIdx = 0; tIdx < lc.turns.length; tIdx++) {
        const txt = lc.turns[tIdx];
        const reqId = `${lc.id}-T${tIdx + 1}`;
        const ext = mode === 'hybrid' && extractHybrid
          ? extractHybrid(txt, null)
          : understand(txt, scriptedVocabulary, null);
        const upds = contextUpdates(txt, reqId, scriptedVocabulary, pending, accepted);
        updates.push(...upds);
        if (pending && upds.length) {
          pending = holdPending(pending, upds);
        }
        const blockedIds = new Set(updates.filter(u => u.status === 'unresolved').map(u => u.evidence_id));
        const obs = ext.proposal.observations.filter((o: any) => !blockedIds.has(o.evidence_id));
        if (tIdx === 0) {
          pending = reviewProposal(pending, { requestId: reqId, proposal: { ...ext.proposal, observations: obs } });
          if (pending && canConfirmPending(pending, updates)) {
            accepted = [...accepted, ...pending.sources.flatMap((s: any) => s.proposal.observations)];
            pending = null;
          }
        } else {
          // Handle re-affirmation of retracted evidence (e.g. "sorry wait I actually do still have that dry cough" or "Wait, I have both symptoms after all")
          const reaffirmedIds = resolveReaffirmedUpdateIds(txt, updates);
          for (const rid of reaffirmedIds) {
            for (let ui = updates.length - 1; ui >= 0; ui--) {
              if (updates[ui].evidence_id === rid && updates[ui].status === 'unresolved') {
                updates[ui].status = 'reconciled_by_confirmation';
              }
            }
          }
          for (const o of obs) {
            if (!accepted.some(a => a.evidence_id === o.evidence_id)) {
              accepted.push(o);
            }
          }
          const retractedThisTurn = new Set(upds.map(u => u.evidence_id).filter(Boolean));
          for (const o of ext.proposal.observations) {
            if (retractedThisTurn.has(o.evidence_id)) continue;
            for (let ui = updates.length - 1; ui >= 0; ui--) {
              if (updates[ui].evidence_id === o.evidence_id && updates[ui].status === 'unresolved') {
                updates[ui].status = 'reconciled_by_confirmation';
              }
            }
            if (o.state === 'confirmed' && o.value === true && !accepted.some(a => a.evidence_id === o.evidence_id)) {
              accepted.push(o);
            }
          }
        }
      }
      const eff = currentEvidence({ items: accepted }, updates);
      const effPos = new Set(eff.items.filter(a => a.state === 'confirmed' && a.value === true).map(a => a.evidence_id));
      const scr = runScriptedInterview({
        schema_version: 'medassist.natural-request.v1',
        fictional_only: true,
        context: { age: 30, source_sex: 'F' },
        initial: { evidence_id: 'E_91', state: 'confirmed', value: true },
        initial_disclosures: [],
        turns: [],
        stop: null,
      });
      const okPos = (lc.expected_active_positive as string[]).every(id => effPos.has(id));
      const okBlocked = (lc.expected_blocked as string[]).every(id => !effPos.has(id));
      const ok = okPos && okBlocked && scr.selection.status === 'question';
      if (ok) lcPass++;
      else lcFailures.push({ id: lc.id, expected_pos: lc.expected_active_positive, expected_blocked: lc.expected_blocked, actual_pos: [...effPos] });
    }
    lifecycleReport = {
      total: lifecycleItems.length,
      passed: lcPass,
      accuracy_pct: Number(((lcPass / lifecycleItems.length) * 100).toFixed(2)),
      failures: lcFailures,
    };
  }

  // Group failures by recurring root cause / field
  const failByField: Record<string, Array<{ id: string; style: string; category: string; text: string; expected: any; actual: any }>> = {};
  for (const r of records) {
    if (!r.passed) {
      const key = r.evidence_id || r.category;
      failByField[key] ??= [];
      failByField[key].push({ id: r.id, style: r.style, category: r.category, text: r.text, expected: r.expected, actual: r.actual });
    }
  }

  const mlMeta = hybridMod ? hybridMod.getLocalMlMetadata() : null;
  if (hybridMod) {
    await hybridMod.shutdownSemanticExtractor();
  }

  const sortedLat = [...itemLatenciesMs].sort((a, b) => a - b);
  const pct = (p: number) => sortedLat.length ? Number(sortedLat[Math.min(sortedLat.length - 1, Math.floor(sortedLat.length * p))].toFixed(3)) : 0;

  const totalDurationMs = Number((performance.now() - tStart).toFixed(2));
  const mem = process.memoryUsage();
  const report = {
    schema_version: 'medassist.human-language-eval.v1',
    evaluated_at: new Date().toISOString(),
    split,
    mode,
    local_ml_metadata: mlMeta,
    independent_test_sha256: indSha,
    duration_ms: totalDurationMs,
    avg_latency_ms_per_item: Number((totalDurationMs / Math.max(1, totalN)).toFixed(3)),
    nlu_latency_percentiles_ms: { p50: pct(0.5), p95: pct(0.95), p99: pct(0.99) },
    runtime_crashes: runtimeCrashCount,
    rss_memory_mb: Number((mem.rss / (1024 * 1024)).toFixed(2)),
    heap_used_mb: Number((mem.heapUsed / (1024 * 1024)).toFixed(2)),
    overall: {
      total_nlu_items: totalN,
      exact_match_passed: totalExact,
      exact_match_accuracy_pct: Number(((totalExact / Math.max(1, totalN)) * 100).toFixed(2)),
      exact_match_95ci: wilsonCI(totalExact, totalN),
      micro_precision: Number(overallP.toFixed(4)),
      micro_recall: Number(overallR.toFixed(4)),
      micro_f1: Number(overallMicroF1.toFixed(4)),
      macro_f1: Number(overallMacroF1.toFixed(4)),
      fields_evaluated: fieldsTested,
      fields_any_style_passed: fieldsAnyPass,
      fields_all_styles_passed: fieldsAllPass,
      fields_recognition_rate_pct: Number(((fieldsAnyPass / Math.max(1, fieldsTested)) * 100).toFixed(2)),
      quarantined_leak_count: quarantinedLeaks.length,
      quarantined_leaks: quarantinedLeaks,
    },
    by_style: byStyleReport,
    by_category: byCategoryReport,
    by_body_system: byBodyReport,
    safety: safetyReport,
    state_lifecycle: lifecycleReport,
    oos_failures_sample: oosFailures.slice(0, 30),
    failing_fields_count: Object.keys(failByField).length,
    failing_fields_summary: Object.fromEntries(
      Object.entries(failByField).map(([k, v]) => [k, { count: v.length, examples: v.slice(0, 4) }]),
    ),
    records,
  };

  writeFileSync(out, JSON.stringify(report, null, 2), 'utf8');
  console.log(JSON.stringify({
    split,
    mode,
    duration_ms: report.duration_ms,
    avg_latency_ms_per_item: report.avg_latency_ms_per_item,
    nlu_latency_percentiles_ms: report.nlu_latency_percentiles_ms,
    runtime_crashes: report.runtime_crashes,
    rss_memory_mb: report.rss_memory_mb,
    overall: report.overall,
    by_style: report.by_style,
    by_category: report.by_category,
    safety: safetyReport ? {
      total: safetyReport.total,
      accuracy_pct: safetyReport.accuracy_pct,
      emergency_recall: safetyReport.emergency_recall,
      control_fpr: safetyReport.control_fpr,
      clarify_passed: `${safetyReport.clarify_passed}/${safetyReport.clarify_total}`,
    } : null,
    state_lifecycle: lifecycleReport,
    failing_fields_count: report.failing_fields_count,
  }, null, 2));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
