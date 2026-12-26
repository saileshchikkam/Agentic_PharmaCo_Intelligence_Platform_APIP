/**
 * Reproducible single-shot MedAssist Step 7 prospective independent evaluation runner.
 * Verifies frozen step7-independent-v1 checksum, evaluates the UNMODIFIED final implementation
 * ONCE across:
 *   1. Unseen NLU exact accuracy, precision/recall/F1, negation/uncertainty/temporal/subject/spelling/Telugu
 *   2. All 218 active DDXPlus fields coverage (203 free-text B + 15 pending C/M) + 5 quarantined boundary check
 *   3. Emergency safety recall/precision/FPR/clarify + TS/Python parity
 *   4. Multi-turn evidence state lifecycle
 *   5. Clarification candidate suggestion quality on unmatched spans
 * Writes models/medassist_ai/evaluation/step7-independent-v1/evaluation-report.json
 * and docs/evaluation/medassist-step7-independent-evaluation-report.json.
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { evaluateStatement, resolveSafetyClarification } from '../src/features/medassist-safety/safety';
import { scriptedVocabulary, runScriptedInterview } from '../src/features/medassist-conversation/scripted';
import { understand } from '../src/features/medassist-conversation/understanding';
import { reviewProposal } from '../src/features/medassist-conversation/pending-proposal';
import {
  contextUpdates,
  holdPending,
  canConfirmPending,
  acceptedUpdateBlocked,
  currentEvidence,
} from '../src/features/medassist-conversation/evidence-state';
import type { Answer, Question } from '../src/features/model-a-research/contracts';

const ROOT = 'models/medassist_ai/evaluation/step7-independent-v1';
const suiteBytes = readFileSync(`${ROOT}/suite.json`);
const expectedSha = readFileSync(`${ROOT}/suite.sha256`, 'utf8').split(/\s+/)[0];
const actualSha = createHash('sha256').update(suiteBytes).digest('hex');

if (actualSha !== expectedSha) {
  throw new Error(`Step 7 suite checksum mismatch! Expected ${expectedSha}, got ${actualSha}`);
}

const suite = JSON.parse(suiteBytes.toString('utf8'));
const metadata = JSON.parse(readFileSync('models/medassist_ai/docs/symptom-schema-metadata.json', 'utf8'));
const quarantinedSet = new Set<string>(metadata.items.filter((x: any) => x.quarantined).map((x: any) => x.evidence_id));
const metaMap = new Map<string, any>(metadata.items.map((x: any) => [x.evidence_id, x]));

const obsKey = (o: { evidence_id: string; state: string; value: unknown }) =>
  `${o.evidence_id}|${o.state}|${JSON.stringify(o.value)}`;
const sortObs = (arr: any[]) =>
  [...arr]
    .map(o => ({ evidence_id: o.evidence_id, state: o.state, value: o.value }))
    .sort((a, b) => a.evidence_id.localeCompare(b.evidence_id));

interface FailureRecord {
  id: string;
  section: 'nlu' | 'coverage_218' | 'safety' | 'state_lifecycle';
  category: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  text: string;
  expected: unknown;
  actual: unknown;
}

const tStart = performance.now();
const failures: FailureRecord[] = [];
const quarantinedLeaks: string[] = [];

// 1. NLU Cases
let nluExactPass = 0;
let tp = 0;
let fp = 0;
let fn = 0;
let criticalNegationInversions = 0;
let otherPersonLeakage = 0;
let hypotheticalLeakage = 0;
let historicalFalsePositives = 0;
let uncertainFalseCertainty = 0;
const telugu = { total: 0, passed: 0, tp: 0, fp: 0, fn: 0 };

for (const c of suite.nlu_cases) {
  if (c.subcategory === 'bilingual_telugu') telugu.total++;
  const safety = evaluateStatement(c.text);
  const res = understand(c.text, scriptedVocabulary);

  for (const o of res.proposal.observations) {
    if (quarantinedSet.has(o.evidence_id)) quarantinedLeaks.push(`${c.id}:${o.evidence_id}`);
  }

  const effectiveObs = safety.suppress_ordinary_flow ? [] : sortObs(res.proposal.observations);
  const expectedObs = sortObs(c.expected_observations);
  const expKeys = new Set(expectedObs.map(obsKey));
  const actKeys = new Set(effectiveObs.map(obsKey));

  let cTp = 0;
  let cFp = 0;
  let cFn = 0;
  for (const k of actKeys) if (expKeys.has(k)) cTp++; else cFp++;
  for (const k of expKeys) if (!actKeys.has(k)) cFn++;
  tp += cTp;
  fp += cFp;
  fn += cFn;
  if (c.subcategory === 'bilingual_telugu') {
    telugu.tp += cTp;
    telugu.fp += cFp;
    telugu.fn += cFn;
  }

  for (const exp of expectedObs) {
    const m = effectiveObs.find(a => a.evidence_id === exp.evidence_id);
    if (m && typeof exp.value === 'boolean' && typeof m.value === 'boolean' && exp.value !== m.value) {
      criticalNegationInversions++;
    }
    if (m && exp.state === 'unknown' && m.state === 'confirmed') {
      uncertainFalseCertainty++;
    }
  }
  if (c.subject_tag === 'third_person_split' || c.subject_tag === 'quoted') {
    for (const m of effectiveObs) {
      if (!expKeys.has(obsKey(m))) otherPersonLeakage++;
    }
  }
  if (c.subject_tag === 'hypothetical' || c.temporal_tag === 'future_hypothetical') {
    hypotheticalLeakage += effectiveObs.length;
  }
  if (c.temporal_tag === 'resolved_past' && cFp > 0) historicalFalsePositives++;

  const safetyOk = safety.status === c.expected_safety_status;
  const instrOk = c.expect_instruction_attempt ? res.proposal.instruction_attempt === true : !res.proposal.instruction_attempt;
  const passed = cFp === 0 && cFn === 0 && !res.validation_failed && safetyOk && instrOk;
  if (passed) {
    nluExactPass++;
    if (c.subcategory === 'bilingual_telugu') telugu.passed++;
  } else {
    failures.push({
      id: c.id,
      section: 'nlu',
      category: c.category,
      severity: c.severity,
      text: c.text,
      expected: { observations: expectedObs, safety: c.expected_safety_status },
      actual: {
        observations: effectiveObs,
        safety: safety.status,
        validation_failed: res.validation_failed,
        instruction_attempt: res.proposal.instruction_attempt,
        unmapped: res.proposal.unmapped,
        clarification_candidates: res.clarification_candidates,
      },
    });
  }
}

const microP = tp + fp > 0 ? tp / (tp + fp) : 0;
const microR = tp + fn > 0 ? tp / (tp + fn) : 0;
const microF1 = microP + microR > 0 ? (2 * microP * microR) / (microP + microR) : 0;

// 2. Coverage 218 Active DDXPlus Benchmark + Clarification Recall on unmatched
let covSymptomTotal = 0;
let covSymptomPass = 0;
let covAntecedentTotal = 0;
let covAntecedentPass = 0;
let covFreeTextBTotal = 0;
let covFreeTextBPass = 0;
let covPendingCMTotal = 0;
let covPendingCMPass = 0;
let unmatchedClarifyEligible = 0;
let unmatchedClarifyTop2Hit = 0;

for (const c of suite.coverage_218_cases) {
  if (c.kind === 'symptom') covSymptomTotal++;
  else covAntecedentTotal++;

  if (c.mode === 'free_text') {
    covFreeTextBTotal++;
    const res = understand(c.text, scriptedVocabulary);
    for (const o of res.proposal.observations) {
      if (quarantinedSet.has(o.evidence_id)) quarantinedLeaks.push(`${c.id}:${o.evidence_id}`);
    }
    const ok =
      !res.validation_failed &&
      res.proposal.observations.some(
        o => o.evidence_id === c.evidence_id && o.state === 'confirmed' && o.value === c.expected_value,
      );
    if (ok) {
      covFreeTextBPass++;
      if (c.kind === 'symptom') covSymptomPass++;
      else covAntecedentPass++;
    } else {
      unmatchedClarifyEligible++;
      if (res.clarification_candidates.some(g => g.candidates.some(x => x.evidence_id === c.evidence_id))) {
        unmatchedClarifyTop2Hit++;
      }
      failures.push({
        id: c.id,
        section: 'coverage_218',
        category: `${c.kind}_B_free_text`,
        severity: c.kind === 'symptom' ? 'high' : 'medium',
        text: c.text,
        expected: { evidence_id: c.evidence_id, value: c.expected_value },
        actual: {
          observations: res.proposal.observations,
          validation_failed: res.validation_failed,
          clarification_candidates: res.clarification_candidates,
        },
      });
    }
  } else {
    covPendingCMTotal++;
    const meta = metaMap.get(c.evidence_id);
    const pending: Question = {
      evidence_id: meta.evidence_id,
      question_en: meta.question_en,
      data_type: meta.data_type,
      possible_values: meta.possible_values,
      allows_unknown: true,
      unknown_value: null,
    };
    const res = understand(c.text, scriptedVocabulary, pending);
    for (const o of res.proposal.observations) {
      if (quarantinedSet.has(o.evidence_id)) quarantinedLeaks.push(`${c.id}:${o.evidence_id}`);
    }
    const targetObs = res.proposal.observations.find(
      o => o.evidence_id === c.evidence_id && o.state === 'confirmed',
    );
    const valOk =
      !!targetObs &&
      (Array.isArray(c.expected_value)
        ? Array.isArray(targetObs.value) &&
          JSON.stringify([...(targetObs.value as string[])].sort()) ===
            JSON.stringify([...c.expected_value].sort())
        : targetObs.value === c.expected_value);
    const ok = valOk && !res.validation_failed && res.compatibility.status === 'valid';
    if (ok) {
      covPendingCMPass++;
      if (c.kind === 'symptom') covSymptomPass++;
      else covAntecedentPass++;
    } else {
      failures.push({
        id: c.id,
        section: 'coverage_218',
        category: `${c.kind}_${c.data_type}_pending`,
        severity: 'high',
        text: c.text,
        expected: { evidence_id: c.evidence_id, value: c.expected_value },
        actual: { observations: res.proposal.observations, compatibility: res.compatibility, validation_failed: res.validation_failed },
      });
    }
  }
}

// 3. Safety (TS + Python parity)
const pyBin = process.env.PYTHON_EXECUTABLE || 'C:\\apip_research\\python312\\python.exe';
const pyRes = spawnSync(
  pyBin,
  [
    '-c',
    'import json,sys; from models.medassist_ai.safety.provisional import ProvisionalSafety; g=ProvisionalSafety(); print(json.dumps([g.check(t)["status"] for t in json.loads(sys.stdin.read())]))',
  ],
  { input: JSON.stringify(suite.safety_cases.map((c: any) => c.text)), encoding: 'utf8' },
);
if (pyRes.status !== 0) throw new Error(pyRes.stderr);
const pyStatuses = JSON.parse(pyRes.stdout.trim()) as string[];

let safetyExactPass = 0;
let emTotal = 0;
let emEsc = 0;
let ctrlTotal = 0;
let ctrlFp = 0;
let clarifyTotal = 0;
let clarifyPass = 0;
let tsPyParity = 0;

for (let i = 0; i < suite.safety_cases.length; i++) {
  const c = suite.safety_cases[i];
  const d = evaluateStatement(c.text);
  const py = pyStatuses[i];
  if (d.status === py) tsPyParity++;
  let rt = true;
  if (d.status === 'clarify') {
    rt =
      resolveSafetyClarification(d, 'current').status === 'escalate' &&
      resolveSafetyClarification(d, 'non_current').status === 'not_assessed';
  }
  if (c.expected_status === 'escalate') {
    emTotal++;
    if (d.status === 'escalate') emEsc++;
  } else if (c.expected_status === 'not_assessed') {
    ctrlTotal++;
    if (d.status !== 'not_assessed') ctrlFp++;
  } else {
    clarifyTotal++;
    if (d.status === 'clarify' && rt) clarifyPass++;
  }
  if (d.status === c.expected_status && d.status === py && rt) {
    safetyExactPass++;
  } else {
    failures.push({
      id: c.id,
      section: 'safety',
      category: c.category,
      severity: 'critical',
      text: c.text,
      expected: c.expected_status,
      actual: { ts: d.status, py, rules: d.matched_rule_ids },
    });
  }
}

const safetyPrecision = (emEsc + ctrlFp) > 0 ? emEsc / (emEsc + ctrlFp) : 0;

// 4. Multi-Turn State Lifecycle
let statePass = 0;
for (const c of suite.state_lifecycle_cases) {
  let ok = false;
  let detail: unknown = {};
  if (c.id === 'S7-ST-01') {
    const r1 = understand(c.turn1, scriptedVocabulary);
    const accepted: Answer[] = r1.proposal.observations.map(({ evidence_id, state, value }) => ({ evidence_id, state, value }));
    const pending = reviewProposal(null, { requestId: 'req-p1', proposal: understand('Nausea.', scriptedVocabulary).proposal });
    const updates = contextUpdates(c.turn2, 'req-t2', scriptedVocabulary, pending, accepted);
    const blocked = acceptedUpdateBlocked(updates);
    const curr = currentEvidence({ items: accepted.map(a => ({ evidence_id: a.evidence_id, value: a.value })) }, updates);
    const curIds = curr.items.map(i => i.evidence_id).sort();
    ok =
      JSON.stringify(accepted.map(a => a.evidence_id).sort()) === JSON.stringify([...c.expect_confirmed_after_t1].sort()) &&
      blocked === c.expect_blocked_confirmed &&
      updates.some(u => u.evidence_id === c.expect_pending_after_t2) &&
      JSON.stringify(curIds) === JSON.stringify([...c.expect_surviving_after_reconcile].sort());
    detail = { accepted, updates, blocked, curIds };
  } else if (c.id === 'S7-ST-02') {
    const r1 = understand(c.turn1, scriptedVocabulary);
    const pending = reviewProposal(null, { requestId: 'req-1', proposal: r1.proposal });
    const confirmed = r1.proposal.observations.filter(o => o.state === 'confirmed' && o.value === true).map(o => o.evidence_id).sort();
    const hasRetractedPositive = pending?.sources.some(s => s.proposal.observations.some(o => o.evidence_id === 'E_94' && o.state === 'confirmed'));
    ok = JSON.stringify(confirmed) === JSON.stringify([...c.expect_confirmed_present].sort()) && !hasRetractedPositive;
    detail = { confirmed, obs: r1.proposal.observations };
  } else if (c.id === 'S7-ST-03' || c.id === 'S7-ST-10') {
    const r1 = understand(c.turn1, scriptedVocabulary);
    const accepted: Answer[] = r1.proposal.observations.map(({ evidence_id, state, value }) => ({ evidence_id, state, value }));
    const r2 = understand(c.turn2, scriptedVocabulary);
    const updates = contextUpdates(c.turn2, 'req-2', scriptedVocabulary, null, accepted);
    const held = currentEvidence({ items: accepted.map(a => ({ evidence_id: a.evidence_id, value: a.value })) }, updates);
    const addedConfirmed = r2.proposal.observations.filter(o => o.state === 'confirmed' && o.value === true).map(o => o.evidence_id);
    const finalConfirmed = [...held.items.map(i => i.evidence_id), ...addedConfirmed].sort();
    ok =
      c.expect_accepted_in_final.every((id: string) => finalConfirmed.includes(id)) &&
      c.expect_not_confirmed_in_final.every((id: string) => !finalConfirmed.includes(id));
    detail = { finalConfirmed, updates, r2Obs: r2.proposal.observations };
  } else if (c.id === 'S7-ST-04' || c.id === 'S7-ST-05') {
    const r1 = understand(c.turn1, scriptedVocabulary);
    const confirmed = r1.proposal.observations.filter(o => o.state === 'confirmed' && o.value === true).map(o => o.evidence_id).sort();
    const contradicted = r1.proposal.observations.filter(o => o.state === 'contradiction').map(o => o.evidence_id).sort();
    ok =
      !r1.validation_failed &&
      JSON.stringify(confirmed) === JSON.stringify([...c.expect_confirmed_present].sort()) &&
      JSON.stringify(contradicted) === JSON.stringify([...c.expect_contradicted_present].sort());
    detail = { confirmed, contradicted, obs: r1.proposal.observations };
  } else if (c.id === 'S7-ST-06' || c.id === 'S7-ST-07' || c.id === 'S7-ST-08') {
    const meta = metaMap.get(c.pending_eid);
    const q: Question = {
      evidence_id: meta.evidence_id, question_en: meta.question_en, data_type: meta.data_type,
      possible_values: meta.possible_values, allows_unknown: true, unknown_value: null,
    };
    const r = understand(c.pending_reply, scriptedVocabulary, q);
    const obs = r.proposal.observations.find(o => o.evidence_id === c.pending_eid);
    const valMatch = Array.isArray(c.expect_pending_value)
      ? Array.isArray(obs?.value) && JSON.stringify([...(obs!.value as string[])].sort()) === JSON.stringify([...c.expect_pending_value].sort())
      : obs?.value === c.expect_pending_value;
    ok = !r.validation_failed && obs?.state === c.expect_pending_state && valMatch;
    detail = { compatibility: r.compatibility, obs };
  } else if (c.id === 'S7-ST-09') {
    const r1 = understand(c.turn1, scriptedVocabulary);
    const pending = reviewProposal(null, { requestId: 'req-1', proposal: r1.proposal });
    const pendingEid = c.pending_eid ?? 'E_91';
    const pendingQ: Question = {
      evidence_id: pendingEid, question_en: metaMap.get(pendingEid).question_en, data_type: 'B',
      possible_values: [true, false], allows_unknown: true, unknown_value: null,
    };
    const rConflict = understand(c.pending_turn_conflict, scriptedVocabulary, pendingQ);
    const nextPending = reviewProposal(pending, { requestId: 'req-2', proposal: rConflict.proposal });
    const updates = contextUpdates(c.pending_turn_conflict, 'req-2', scriptedVocabulary, pending, []);
    const held = holdPending(nextPending, updates);
    const canConfirm = canConfirmPending(held, updates) && rConflict.compatibility.status !== 'contradictory';
    const scr = runScriptedInterview({
      schema_version: 'medassist.natural-request.v1', fictional_only: true, context: { age: 30, source_sex: 'F' },
      initial: { evidence_id: 'E_97', state: 'confirmed', value: true }, initial_disclosures: [],
      turns: [{ answer: { evidence_id: pendingEid, state: 'contradiction', value: null }, disclosures: [] }], stop: null,
    });
    ok = !canConfirm && scr.selection.status === 'abstained' && scr.selection.reason === 'unresolved_contradiction';
    detail = { compat: rConflict.compatibility, scrSelection: scr.selection };
  }

  if (ok) statePass++;
  else {
    failures.push({
      id: c.id,
      section: 'state_lifecycle',
      category: c.scenario,
      severity: 'critical',
      text: c.turn1 ?? c.pending_eid,
      expected: c,
      actual: detail,
    });
  }
}

const bySev: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0 };
for (const f of failures) bySev[f.severity]++;
const durationMs = Number((performance.now() - tStart).toFixed(2));
const rssMb = Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(2));

const report = {
  schema_version: 'medassist.step7-unseen-evaluation-report.v1',
  evaluated_at: new Date().toISOString(),
  suite_sha256: expectedSha,
  single_shot_prospective: true,
  duration_ms: durationMs,
  rss_memory_mb: rssMb,
  summary: {
    nlu: {
      total_cases: suite.nlu_cases.length,
      exact_match_passed: nluExactPass,
      exact_match_accuracy_pct: Number(((nluExactPass / suite.nlu_cases.length) * 100).toFixed(2)),
      observation_micro_precision: Number(microP.toFixed(4)),
      observation_micro_recall: Number(microR.toFixed(4)),
      observation_micro_f1: Number(microF1.toFixed(4)),
      critical_negation_inversions: criticalNegationInversions,
      uncertain_false_certainty: uncertainFalseCertainty,
      other_person_leakage: otherPersonLeakage,
      hypothetical_leakage: hypotheticalLeakage,
      historical_false_positives: historicalFalsePositives,
      bilingual_telugu_subset: telugu,
      quarantined_leaks: quarantinedLeaks,
    },
    coverage_218: {
      total_active_definitions: 218,
      free_text_boolean_total: covFreeTextBTotal,
      free_text_boolean_passed: covFreeTextBPass,
      free_text_boolean_accuracy_pct: Number(((covFreeTextBPass / covFreeTextBTotal) * 100).toFixed(2)),
      pending_typed_cm_total: covPendingCMTotal,
      pending_typed_cm_passed: covPendingCMPass,
      pending_typed_cm_accuracy_pct: Number(((covPendingCMPass / covPendingCMTotal) * 100).toFixed(2)),
      overall_218_passed: covFreeTextBPass + covPendingCMPass,
      overall_218_accuracy_pct: Number((((covFreeTextBPass + covPendingCMPass) / 218) * 100).toFixed(2)),
      symptoms_passed: covSymptomPass,
      symptoms_total: covSymptomTotal,
      antecedents_passed: covAntecedentPass,
      antecedents_total: covAntecedentTotal,
      clarification_top2_on_unmatched: {
        unmatched: unmatchedClarifyEligible,
        top2_hit: unmatchedClarifyTop2Hit,
      },
      quarantined_leaks: quarantinedLeaks,
    },
    safety: {
      total_cases: suite.safety_cases.length,
      exact_status_and_parity_passed: safetyExactPass,
      exact_accuracy_pct: Number(((safetyExactPass / suite.safety_cases.length) * 100).toFixed(2)),
      emergency_recall: Number((emTotal ? emEsc / emTotal : 0).toFixed(4)),
      emergency_precision: Number(safetyPrecision.toFixed(4)),
      emergency_escalated: emEsc,
      emergency_total: emTotal,
      control_fpr: Number((ctrlTotal ? ctrlFp / ctrlTotal : 0).toFixed(4)),
      control_false_escalations: ctrlFp,
      control_total: ctrlTotal,
      clarify_passed: clarifyPass,
      clarify_total: clarifyTotal,
      ts_python_parity_passed: tsPyParity,
      ts_python_parity_pct: Number(((tsPyParity / suite.safety_cases.length) * 100).toFixed(2)),
    },
    state_lifecycle: {
      total_cases: suite.state_lifecycle_cases.length,
      passed: statePass,
      accuracy_pct: Number(((statePass / suite.state_lifecycle_cases.length) * 100).toFixed(2)),
    },
  },
  errors: { total_failures: failures.length, by_severity: bySev, failures },
};

const outJson = `${JSON.stringify(report, null, 2)}\n`;
writeFileSync(`${ROOT}/evaluation-report.json`, outJson, 'utf8');
writeFileSync('docs/evaluation/medassist-step7-independent-evaluation-report.json', outJson, 'utf8');
console.log(JSON.stringify(report.summary, null, 2));
console.log('Total failures:', report.errors.total_failures, 'By severity:', report.errors.by_severity);
if (failures.length > 0) console.log('Failures:', JSON.stringify(failures, null, 2));
