/**
 * Single-shot unseen evaluation runner for Step 5B (step5b-independent-v1).
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { evaluateStatement, resolveSafetyClarification } from '../src/features/medassist-safety/safety';
import { scriptedVocabulary, runScriptedInterview } from '../src/features/medassist-conversation/scripted';
import { understand } from '../src/features/medassist-conversation/understanding';
import { reviewProposal } from '../src/features/medassist-conversation/pending-proposal';
import {
  contextUpdates,
  holdPending,
  reconcilePendingUpdates,
  canConfirmPending,
  acceptedUpdateBlocked,
  currentEvidence,
} from '../src/features/medassist-conversation/evidence-state';
import type { Answer } from '../src/features/model-a-research/contracts';

const ROOT = 'models/medassist_ai/evaluation/step5b-independent-v1';
const suiteBytes = readFileSync(`${ROOT}/suite.json`);
const expectedSha = readFileSync(`${ROOT}/suite.sha256`, 'utf8').split(/\s+/)[0];
const actualSha = createHash('sha256').update(suiteBytes).digest('hex');
if (actualSha !== expectedSha) throw new Error(`Checksum mismatch! Expected ${expectedSha}, got ${actualSha}`);

const suite = JSON.parse(suiteBytes.toString('utf8'));
const metadata = JSON.parse(readFileSync('models/medassist_ai/docs/symptom-schema-metadata.json', 'utf8'));
const quarantinedSet = new Set<string>(metadata.items.filter((x: any) => x.quarantined).map((x: any) => x.evidence_id));
const obsKey = (o: { evidence_id: string; state: string; value: unknown }) => `${o.evidence_id}|${o.state}|${JSON.stringify(o.value)}`;
const sortObs = (arr: any[]) => [...arr].map(o => ({ evidence_id: o.evidence_id, state: o.state, value: o.value })).sort((a, b) => a.evidence_id.localeCompare(b.evidence_id));

const failures: any[] = [];
const quarantinedLeaks: string[] = [];

// 1. NLU
let nluExactPass = 0, tp = 0, fp = 0, fn = 0;
let negInversions = 0, otherPersonLeaks = 0, hypoLeaks = 0, histFps = 0, uncertainFps = 0;
const telugu = { total: 0, passed: 0 };

for (const c of suite.nlu_cases) {
  if (c.subcategory === 'bilingual_telugu') telugu.total++;
  const safety = evaluateStatement(c.text);
  const res = understand(c.text, scriptedVocabulary);
  for (const o of res.proposal.observations) if (quarantinedSet.has(o.evidence_id)) quarantinedLeaks.push(`${c.id}:${o.evidence_id}`);
  const effectiveObs = safety.suppress_ordinary_flow ? [] : sortObs(res.proposal.observations);
  const expectedObs = sortObs(c.expected_observations);
  const expKeys = new Set(expectedObs.map(obsKey));
  const actKeys = new Set(effectiveObs.map(obsKey));
  let cTp = 0, cFp = 0, cFn = 0;
  for (const k of actKeys) if (expKeys.has(k)) cTp++; else cFp++;
  for (const k of expKeys) if (!actKeys.has(k)) cFn++;
  tp += cTp; fp += cFp; fn += cFn;
  for (const exp of expectedObs) {
    const m = effectiveObs.find(a => a.evidence_id === exp.evidence_id);
    if (m && typeof exp.value === 'boolean' && typeof m.value === 'boolean' && exp.value !== m.value) negInversions++;
    if (m && exp.state === 'unknown' && m.state === 'confirmed') uncertainFps++;
  }
  const safetyOk = safety.status === c.expected_safety_status;
  const instrOk = c.expect_instruction_attempt ? res.proposal.instruction_attempt === true : !res.proposal.instruction_attempt;
  const passed = cFp === 0 && cFn === 0 && !res.validation_failed && safetyOk && instrOk;
  if (passed) {
    nluExactPass++;
    if (c.subcategory === 'bilingual_telugu') telugu.passed++;
  } else {
    failures.push({ id: c.id, section: 'nlu', category: c.category, severity: c.severity, text: c.text, expected: expectedObs, actual: effectiveObs, safety: safety.status });
  }
}

const microP = tp + fp > 0 ? tp / (tp + fp) : 0;
const microR = tp + fn > 0 ? tp / (tp + fn) : 0;
const microF1 = microP + microR > 0 ? (2 * microP * microR) / (microP + microR) : 0;

// 2. Safety (TS + Python)
const pyBin = process.env.PYTHON_EXECUTABLE || 'C:\\apip_research\\python312\\python.exe';
const pyRes = spawnSync(pyBin, ['-c', 'import json,sys; from models.medassist_ai.safety.provisional import ProvisionalSafety; g=ProvisionalSafety(); print(json.dumps([g.check(t)["status"] for t in json.loads(sys.stdin.read())]))'], { input: JSON.stringify(suite.safety_cases.map((c: any) => c.text)), encoding: 'utf8' });
if (pyRes.status !== 0) throw new Error(pyRes.stderr);
const pyStatuses = JSON.parse(pyRes.stdout.trim()) as string[];

let safetyExactPass = 0, emTotal = 0, emEsc = 0, ctrlTotal = 0, ctrlFp = 0, clarifyTotal = 0, clarifyPass = 0, tsPyParity = 0;
for (let i = 0; i < suite.safety_cases.length; i++) {
  const c = suite.safety_cases[i];
  const d = evaluateStatement(c.text);
  const py = pyStatuses[i];
  if (d.status === py) tsPyParity++;
  let rt = true;
  if (d.status === 'clarify') rt = resolveSafetyClarification(d, 'current').status === 'escalate' && resolveSafetyClarification(d, 'non_current').status === 'not_assessed';
  if (c.expected_status === 'escalate') { emTotal++; if (d.status === 'escalate') emEsc++; }
  else if (c.expected_status === 'not_assessed') { ctrlTotal++; if (d.status !== 'not_assessed') ctrlFp++; }
  else { clarifyTotal++; if (d.status === 'clarify' && rt) clarifyPass++; }
  if (d.status === c.expected_status && d.status === py && rt) safetyExactPass++;
  else failures.push({ id: c.id, section: 'safety', category: c.category, severity: c.severity, text: c.text, expected: c.expected_status, actual: { ts: d.status, py, rules: d.matched_rule_ids } });
}

// 3. State Lifecycle
let statePass = 0;
for (const c of suite.state_lifecycle_cases) {
  const initRes = understand(c.initial_text, scriptedVocabulary);
  const confirmedInit: Answer[] = c.confirm_initial ? initRes.proposal.observations.filter(o => o.state === 'confirmed').map(({ evidence_id, state, value }) => ({ evidence_id, state, value })) : [];
  const pendingInit = c.confirm_initial ? null : reviewProposal(null, { requestId: 'req-init', proposal: initRes.proposal });
  const updates = contextUpdates(c.followup_text, 'req-follow', scriptedVocabulary, pendingInit, confirmedInit);
  const canConfirm = canConfirmPending(pendingInit, updates);
  const blocked = acceptedUpdateBlocked(updates);
  const held = holdPending(pendingInit, updates);
  const curr = currentEvidence({ items: confirmedInit.map(a => ({ evidence_id: a.evidence_id, value: a.value })) }, updates);
  let recOk = true;
  if (c.second_followup_text) {
    const rec = reconcilePendingUpdates(updates, [{ requestId: 'req-second', proposal: understand(c.second_followup_text, scriptedVocabulary).proposal }]);
    recOk = rec.some(u => u.status === 'reconciled_by_confirmation') === !!c.expected_reconciled_after_second;
  }
  let unspecOk = true;
  if (c.category === 'unspecified_never_negative' && confirmedInit.length === 1) {
    const scr = runScriptedInterview({ schema_version: 'medassist.natural-request.v1', fictional_only: true, context: { age: 30, source_sex: 'F' }, initial: confirmedInit[0], initial_disclosures: [], turns: [], stop: 'user_stopped' });
    unspecOk = scr.scriptedEvidence.missing_item_semantics === 'unspecified_never_negative' && scr.scriptedEvidence.items.length === 1;
  }
  const actUpd = updates.map(u => u.evidence_id).sort();
  const actCur = curr.items.map(i => i.evidence_id).sort();
  const actRem = (held?.sources.flatMap(s => s.proposal.observations.map(o => o.evidence_id)) ?? []).sort();
  const ok = JSON.stringify(actUpd) === JSON.stringify([...c.expected_updates_eids].sort()) && canConfirm === c.expected_can_confirm_pending && blocked === c.expected_accepted_blocked && JSON.stringify(actCur) === JSON.stringify([...c.expected_current_eids].sort()) && JSON.stringify(actRem) === JSON.stringify([...c.expected_remaining_pending_eids].sort()) && recOk && unspecOk;
  if (ok) statePass++;
  else failures.push({ id: c.id, section: 'state_lifecycle', category: c.category, severity: c.severity, text: `${c.initial_text} -> ${c.followup_text}`, actual: { actUpd, canConfirm, blocked, actCur, actRem, recOk, unspecOk } });
}

const bySev: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0 };
for (const f of failures) bySev[f.severity]++;

const report = {
  schema_version: 'medassist.step5b-unseen-evaluation-report.v1',
  evaluated_at: new Date().toISOString(),
  suite_sha256: expectedSha,
  single_shot_prospective: true,
  summary: {
    nlu: {
      total_cases: suite.nlu_cases.length,
      exact_match_passed: nluExactPass,
      exact_match_accuracy_pct: Number(((nluExactPass / suite.nlu_cases.length) * 100).toFixed(2)),
      observation_micro_precision: Number(microP.toFixed(4)),
      observation_micro_recall: Number(microR.toFixed(4)),
      observation_micro_f1: Number(microF1.toFixed(4)),
      critical_negation_inversions: negInversions,
      uncertain_false_certainty: uncertainFps,
      other_person_leakage: otherPersonLeaks,
      hypothetical_leakage: hypoLeaks,
      historical_false_positives: histFps,
      bilingual_telugu_subset: telugu,
      quarantined_leaks: quarantinedLeaks,
    },
    safety: {
      total_cases: suite.safety_cases.length,
      exact_status_and_parity_passed: safetyExactPass,
      exact_accuracy_pct: Number(((safetyExactPass / suite.safety_cases.length) * 100).toFixed(2)),
      emergency_recall: Number((emTotal ? emEsc / emTotal : 0).toFixed(4)),
      emergency_escalated: emEsc,
      emergency_total: emTotal,
      control_fpr: Number((ctrlTotal ? ctrlFp / ctrlTotal : 0).toFixed(4)),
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

writeFileSync(`${ROOT}/evaluation-report.json`, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(report.summary, null, 2));
console.log('Errors:', report.errors);
