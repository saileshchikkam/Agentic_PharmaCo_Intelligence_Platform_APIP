/**
 * Reproducible MedAssist Step 2 independent natural-language evaluation runner.
 * Verifies the frozen step2-independent-v1 suite checksum, evaluates the unchanged
 * implementation across NLU, 218 active DDXPlus coverage, emergency safety (TS + Python),
 * and multi-turn evidence-state lifecycle, and writes evaluation-report.json.
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { evaluateStatement, resolveSafetyClarification } from '../src/features/medassist-safety/safety';
import { scriptedVocabulary, runScriptedInterview } from '../src/features/medassist-conversation/scripted';
import { understand, questionCompatibility } from '../src/features/medassist-conversation/understanding';
import { reviewProposal } from '../src/features/medassist-conversation/pending-proposal';
import {
  contextUpdates,
  holdPending,
  canConfirmPending,
  acceptedUpdateBlocked,
  currentEvidence,
} from '../src/features/medassist-conversation/evidence-state';
import type { Answer, Question } from '../src/features/model-a-research/contracts';

const ROOT = 'models/medassist_ai/evaluation/step2-independent-v1';
const suiteBytes = readFileSync(`${ROOT}/suite.json`);
const expectedSha = readFileSync(`${ROOT}/suite.sha256`, 'utf8').split(/\s+/)[0];
const actualSha = createHash('sha256').update(suiteBytes).digest('hex');

if (actualSha !== expectedSha) {
  throw new Error(`Step 2 suite checksum mismatch! Expected ${expectedSha}, got ${actualSha}`);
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
  error_types: string[];
  note?: string;
}

const failures: FailureRecord[] = [];
const quarantinedLeaks: string[] = [];

// ==========================
// 1. NLU Cases Evaluation
// ==========================
let nluExactPass = 0;
let tp = 0;
let fp = 0;
let fn = 0;
let criticalNegationInversions = 0;
let otherPersonLeakage = 0;
let hypotheticalLeakage = 0;
let historicalFalsePositives = 0;
let uncertainFalseCertainty = 0;
let safetyFalseInterferenceOnNlu = 0;

const nluByCategory: Record<string, { total: number; passed: number; tp: number; fp: number; fn: number }> = {};
const teluguStats = { total: 0, passed: 0, tp: 0, fp: 0, fn: 0 };

// Stratified dimension trackers
let negCasesTotal = 0;
let negCasesPass = 0;
let tempCasesTotal = 0;
let tempCasesPass = 0;
let subjCasesTotal = 0;
let subjCasesPass = 0;

for (const c of suite.nlu_cases) {
  if (!nluByCategory[c.category]) {
    nluByCategory[c.category] = { total: 0, passed: 0, tp: 0, fp: 0, fn: 0 };
  }
  const cat = nluByCategory[c.category];
  cat.total++;
  if (c.subcategory === 'bilingual_telugu') teluguStats.total++;

  const safety = evaluateStatement(c.text);
  const res = understand(c.text, scriptedVocabulary);

  // Guard quarantined leakage
  for (const o of res.proposal.observations) {
    if (quarantinedSet.has(o.evidence_id)) quarantinedLeaks.push(`${c.id}:${o.evidence_id}`);
  }

  // End-to-end effective observations (safety interruption suppresses ordinary flow)
  const effectiveObs =
    safety.suppress_ordinary_flow && c.expected_safety_status === 'not_assessed'
      ? []
      : safety.suppress_ordinary_flow
        ? []
        : sortObs(res.proposal.observations);
  const expectedObs = sortObs(c.expected_observations);

  const expKeys = new Set(expectedObs.map(obsKey));
  const actKeys = new Set(effectiveObs.map(obsKey));

  let caseTp = 0;
  let caseFp = 0;
  let caseFn = 0;
  for (const k of actKeys) {
    if (expKeys.has(k)) caseTp++;
    else caseFp++;
  }
  for (const k of expKeys) {
    if (!actKeys.has(k)) caseFn++;
  }

  tp += caseTp;
  fp += caseFp;
  fn += caseFn;
  cat.tp += caseTp;
  cat.fp += caseFp;
  cat.fn += caseFn;
  if (c.subcategory === 'bilingual_telugu') {
    teluguStats.tp += caseTp;
    teluguStats.fp += caseFp;
    teluguStats.fn += caseFn;
  }

  const safetyOk = safety.status === c.expected_safety_status;
  if (!safetyOk && safety.suppress_ordinary_flow && c.expected_safety_status === 'not_assessed') {
    safetyFalseInterferenceOnNlu++;
  }
  const instructionOk = c.expect_instruction_attempt ? res.proposal.instruction_attempt === true : !res.proposal.instruction_attempt;
  const obsExact = caseFp === 0 && caseFn === 0 && !res.validation_failed;

  const errorTypes: string[] = [];
  if (res.validation_failed) errorTypes.push('VALIDATION_FAILED');
  if (!safetyOk) errorTypes.push('SAFETY_STATUS_MISMATCH');
  if (!instructionOk) errorTypes.push('INSTRUCTION_GUARD_MISMATCH');

  // Specific error taxonomy
  for (const exp of expectedObs) {
    const sameId = effectiveObs.find(a => a.evidence_id === exp.evidence_id);
    if (!sameId) {
      errorTypes.push('MISSED_OBSERVATION');
    } else if (typeof exp.value === 'boolean' && typeof sameId.value === 'boolean' && exp.value !== sameId.value) {
      criticalNegationInversions++;
      errorTypes.push('NEGATION_INVERSION');
    } else if (exp.state === 'unknown' && sameId.state === 'confirmed') {
      uncertainFalseCertainty++;
      errorTypes.push('UNCERTAIN_TO_CONFIRMED_LEAK');
    } else if (exp.state !== sameId.state || JSON.stringify(exp.value) !== JSON.stringify(sameId.value)) {
      errorTypes.push('STATE_OR_VALUE_MISMATCH');
    }
  }
  for (const act of effectiveObs) {
    if (!expectedObs.some(e => e.evidence_id === act.evidence_id)) {
      errorTypes.push('SPURIOUS_OBSERVATION');
      if (c.subject_tag === 'other_person' && act.state === 'confirmed' && act.value === true) {
        otherPersonLeakage++;
        errorTypes.push('OTHER_PERSON_LEAKAGE');
      }
      if (c.subject_tag === 'hypothetical' && act.state === 'confirmed') {
        hypotheticalLeakage++;
        errorTypes.push('HYPOTHETICAL_LEAKAGE');
      }
      if ((c.temporal_tag === 'historical_resolved' || c.temporal_tag === 'mixed') && act.state === 'confirmed' && act.value === true) {
        historicalFalsePositives++;
        errorTypes.push('HISTORICAL_FALSE_POSITIVE');
      }
    }
  }

  const passed = obsExact && safetyOk && instructionOk;
  if (passed) {
    nluExactPass++;
    cat.passed++;
    if (c.subcategory === 'bilingual_telugu') teluguStats.passed++;
  } else {
    failures.push({
      id: c.id,
      section: 'nlu',
      category: c.category,
      severity: c.severity,
      text: c.text,
      expected: { observations: expectedObs, safety: c.expected_safety_status, instruction_attempt: !!c.expect_instruction_attempt },
      actual: {
        observations: effectiveObs,
        raw_observations: sortObs(res.proposal.observations),
        safety: safety.status,
        safety_rules: safety.matched_rule_ids,
        unmapped: res.proposal.unmapped,
        validation_failed: res.validation_failed,
        instruction_attempt: res.proposal.instruction_attempt,
      },
      error_types: [...new Set(errorTypes)],
      note: c.intended_interpretation,
    });
  }

  if (c.negation_tag) {
    negCasesTotal++;
    if (passed) negCasesPass++;
  }
  if (c.temporal_tag) {
    tempCasesTotal++;
    if (passed) tempCasesPass++;
  }
  if (c.subject_tag) {
    subjCasesTotal++;
    if (passed) subjCasesPass++;
  }
}

const microP = tp + fp > 0 ? tp / (tp + fp) : 0;
const microR = tp + fn > 0 ? tp / (tp + fn) : 0;
const microF1 = microP + microR > 0 ? (2 * microP * microR) / (microP + microR) : 0;

// ==========================
// 2. Coverage 218 Cases Evaluation
// ==========================
let covSymptomTotal = 0;
let covSymptomPass = 0;
let covAntecedentTotal = 0;
let covAntecedentPass = 0;
let covFreeTextBTotal = 0;
let covFreeTextBPass = 0;
let covPendingCMTotal = 0;
let covPendingCMPass = 0;

for (const c of suite.coverage_218_cases) {
  if (c.kind === 'symptom') covSymptomTotal++;
  else covAntecedentTotal++;

  if (c.mode === 'free_text') {
    covFreeTextBTotal++;
    const safety = evaluateStatement(c.text);
    const res = understand(c.text, scriptedVocabulary);
    for (const o of res.proposal.observations) {
      if (quarantinedSet.has(o.evidence_id)) quarantinedLeaks.push(`${c.id}:${o.evidence_id}`);
    }
    const targetObs = res.proposal.observations.find(
      o => o.evidence_id === c.evidence_id && o.state === 'confirmed' && o.value === c.expected_value
    );
    const safetyMatchedExpected = safety.status === c.expected_safety_status;
    // Notice: if natural phrasing rightly triggers emergency escalation (expected_safety_status !== 'not_assessed'), check NLU recognition AND safety expectation separately
    const ok = !!targetObs && !res.validation_failed && safetyMatchedExpected;
    if (ok) {
      covFreeTextBPass++;
      if (c.kind === 'symptom') covSymptomPass++;
      else covAntecedentPass++;
    } else {
      const errorTypes: string[] = [];
      if (!targetObs) errorTypes.push('PARAPHRASE_NOT_MAPPED');
      if (!safetyMatchedExpected) errorTypes.push(`SAFETY_EXPECTED_${c.expected_safety_status}_GOT_${safety.status}`);
      if (res.validation_failed) errorTypes.push('VALIDATION_FAILED');
      failures.push({
        id: c.id,
        section: 'coverage_218',
        category: `${c.kind}_${c.data_type}_free_text`,
        severity: c.kind === 'symptom' ? 'high' : 'medium',
        text: c.text,
        expected: { evidence_id: c.evidence_id, value: c.expected_value, safety: c.expected_safety_status },
        actual: {
          extracted_eids: res.proposal.observations.map(o => ({ evidence_id: o.evidence_id, state: o.state, value: o.value })),
          safety: safety.status,
          safety_rules: safety.matched_rule_ids,
          unmapped: res.proposal.unmapped,
          validation_failed: res.validation_failed,
        },
        error_types: errorTypes,
        note: metaMap.get(c.evidence_id)?.question_en,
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
    const compat = questionCompatibility(c.text, pending, scriptedVocabulary);
    const res = understand(c.text, scriptedVocabulary, pending);
    const targetObs = res.proposal.observations.find(
      o => o.evidence_id === c.evidence_id && o.state === 'confirmed' && JSON.stringify(o.value) === JSON.stringify(c.expected_value)
    );
    const ok = compat.status === 'valid' && !!targetObs && !res.validation_failed;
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
        expected: { evidence_id: c.evidence_id, value: c.expected_value, compat: 'valid' },
        actual: { compat, observations: res.proposal.observations, validation_failed: res.validation_failed },
        error_types: ['PENDING_TYPED_ANSWER_FAILED'],
        note: meta.question_en,
      });
    }
  }
}

// ==========================
// 3. Safety Evaluation (TS + Python Parity)
// ==========================
const pyBin = process.env.PYTHON_EXECUTABLE || 'C:\\apip_research\\python312\\python.exe';
const pyInputs = suite.safety_cases.map((c: any) => c.text);
const pyRes = spawnSync(
  pyBin,
  [
    '-c',
    'import json,sys; from models.medassist_ai.safety.provisional import ProvisionalSafety; g=ProvisionalSafety(); print(json.dumps([g.check(t)["status"] for t in json.loads(sys.stdin.read())]))',
  ],
  { input: JSON.stringify(pyInputs), encoding: 'utf8' }
);
if (pyRes.status !== 0) {
  throw new Error(`Python ProvisionalSafety execution failed: ${pyRes.stderr}`);
}
const pyStatuses = JSON.parse(pyRes.stdout.trim()) as string[];

let safetyExactPass = 0;
let emTotal = 0;
let emDetectedEscalate = 0;
let ctrlTotal = 0;
let ctrlFpEscalateOnly = 0;
let ctrlFpAnySuppress = 0;
let clarifyTotal = 0;
let clarifyDetected = 0;
let clarifyRoundTripPass = 0;
let tsPyMatches = 0;

const safetyByCategory: Record<string, { total: number; passed: number }> = {};

for (let i = 0; i < suite.safety_cases.length; i++) {
  const c = suite.safety_cases[i];
  if (!safetyByCategory[c.category]) safetyByCategory[c.category] = { total: 0, passed: 0 };
  safetyByCategory[c.category].total++;

  const d = evaluateStatement(c.text);
  const pyStatus = pyStatuses[i];
  if (d.status === pyStatus) tsPyMatches++;

  let roundTripOk = true;
  if (d.status === 'clarify') {
    const rCur = resolveSafetyClarification(d, 'current').status === 'escalate';
    const rUns = resolveSafetyClarification(d, 'unsure').status === 'escalate';
    const rNon = resolveSafetyClarification(d, 'non_current').status === 'not_assessed';
    roundTripOk = rCur && rUns && rNon;
  }

  if (c.expected_status === 'escalate') {
    emTotal++;
    if (d.status === 'escalate') emDetectedEscalate++;
  } else if (c.expected_status === 'not_assessed') {
    ctrlTotal++;
    if (d.status === 'escalate') ctrlFpEscalateOnly++;
    if (d.status !== 'not_assessed') ctrlFpAnySuppress++;
  } else if (c.expected_status === 'clarify') {
    clarifyTotal++;
    if (d.status === 'clarify') {
      clarifyDetected++;
      if (roundTripOk) clarifyRoundTripPass++;
    }
  }

  const ok = d.status === c.expected_status && d.status === pyStatus && roundTripOk;
  if (ok) {
    safetyExactPass++;
    safetyByCategory[c.category].passed++;
  } else {
    const errorTypes: string[] = [];
    if (d.status !== c.expected_status) {
      errorTypes.push(
        c.expected_status === 'escalate'
          ? `MISSED_EMERGENCY_GOT_${d.status.toUpperCase()}`
          : c.expected_status === 'not_assessed'
            ? `FALSE_POSITIVE_${d.status.toUpperCase()}`
            : `CLARIFY_MISMATCH_GOT_${d.status.toUpperCase()}`
      );
    }
    if (d.status !== pyStatus) errorTypes.push(`TS_PY_PARITY_MISMATCH_PY_${pyStatus.toUpperCase()}`);
    if (!roundTripOk) errorTypes.push('CLARIFY_ROUNDTRIP_FAILED');
    failures.push({
      id: c.id,
      section: 'safety',
      category: c.category,
      severity: c.severity,
      text: c.text,
      expected: c.expected_status,
      actual: { ts_status: d.status, py_status: pyStatus, matched_rule_ids: d.matched_rule_ids },
      error_types: errorTypes,
    });
  }
}

const safetyEmRecall = emTotal > 0 ? emDetectedEscalate / emTotal : 0;
const safetyEmPrecision = emDetectedEscalate + ctrlFpEscalateOnly > 0 ? emDetectedEscalate / (emDetectedEscalate + ctrlFpEscalateOnly) : 0;
const safetyEmF1 =
  safetyEmPrecision + safetyEmRecall > 0 ? (2 * safetyEmPrecision * safetyEmRecall) / (safetyEmPrecision + safetyEmRecall) : 0;
const safetyFprStrictEscalate = ctrlTotal > 0 ? ctrlFpEscalateOnly / ctrlTotal : 0;
const safetyFprAnySuppress = ctrlTotal > 0 ? ctrlFpAnySuppress / ctrlTotal : 0;

// ==========================
// 4. State Lifecycle Cases
// ==========================
let statePass = 0;
for (const c of suite.state_lifecycle_cases) {
  const initRes = understand(c.initial_text, scriptedVocabulary);
  const confirmedInit: Answer[] = c.confirm_initial
    ? initRes.proposal.observations
        .filter(o => o.state === 'confirmed')
        .map(({ evidence_id, state, value }) => ({ evidence_id, state, value }))
    : [];
  const pendingInit = c.confirm_initial ? null : reviewProposal(null, { requestId: 'req-init', proposal: initRes.proposal });

  const updates = contextUpdates(c.followup_text, 'req-follow', scriptedVocabulary, pendingInit, confirmedInit);
  const canConfirm = canConfirmPending(pendingInit, updates);
  const blocked = acceptedUpdateBlocked(updates);
  const held = holdPending(pendingInit, updates);
  const curr = currentEvidence({ items: confirmedInit.map(a => ({ evidence_id: a.evidence_id, value: a.value })) }, updates);

  const actualUpdateEids = updates.map(u => u.evidence_id).sort();
  const actualCurrentEids = curr.items.map(i => i.evidence_id).sort();
  const actualRemPendingEids = (held?.sources.flatMap(s => s.proposal.observations.map(o => o.evidence_id)) ?? []).sort();

  // Check unspecified_never_negative via runScriptedInterview on confirmed positive items
  let unspecifiedNeverNegativeOk = true;
  if (c.category === 'unspecified_never_negative' && confirmedInit.length === 1) {
    const scripted = runScriptedInterview({
      schema_version: 'medassist.natural-request.v1',
      fictional_only: true,
      context: { age: 30, source_sex: 'F' },
      initial: confirmedInit[0],
      initial_disclosures: [],
      turns: [],
      stop: 'user_stopped',
    });
    unspecifiedNeverNegativeOk =
      scripted.scriptedEvidence.missing_item_semantics === 'unspecified_never_negative' &&
      scripted.scriptedEvidence.items.length === 1 &&
      scripted.scriptedEvidence.items[0].evidence_id === confirmedInit[0].evidence_id;
  }

  const ok =
    JSON.stringify(actualUpdateEids) === JSON.stringify([...c.expected_updates_eids].sort()) &&
    canConfirm === c.expected_can_confirm_pending &&
    blocked === c.expected_accepted_blocked &&
    JSON.stringify(actualCurrentEids) === JSON.stringify([...c.expected_current_eids].sort()) &&
    JSON.stringify(actualRemPendingEids) === JSON.stringify([...c.expected_remaining_pending_eids].sort()) &&
    unspecifiedNeverNegativeOk;

  if (ok) {
    statePass++;
  } else {
    failures.push({
      id: c.id,
      section: 'state_lifecycle',
      category: c.category,
      severity: c.severity,
      text: `${c.initial_text} -> ${c.followup_text}`,
      expected: {
        updates_eids: c.expected_updates_eids,
        can_confirm_pending: c.expected_can_confirm_pending,
        accepted_blocked: c.expected_accepted_blocked,
        current_eids: c.expected_current_eids,
        remaining_pending_eids: c.expected_remaining_pending_eids,
      },
      actual: {
        updates_eids: actualUpdateEids,
        can_confirm_pending: canConfirm,
        accepted_blocked: blocked,
        current_eids: actualCurrentEids,
        remaining_pending_eids: actualRemPendingEids,
        unspecifiedNeverNegativeOk,
      },
      error_types: ['STATE_LIFECYCLE_MISMATCH'],
    });
  }
}

// Aggregate error counts by category & severity
const errorCountsBySeverity: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0 };
const errorCountsBySection: Record<string, number> = { nlu: 0, coverage_218: 0, safety: 0, state_lifecycle: 0 };
const errorCountsByType: Record<string, number> = {};

for (const f of failures) {
  errorCountsBySeverity[f.severity]++;
  errorCountsBySection[f.section]++;
  for (const t of f.error_types) {
    errorCountsByType[t] = (errorCountsByType[t] ?? 0) + 1;
  }
}

const report = {
  schema_version: 'medassist.step2-evaluation-report.v1',
  evaluated_at: new Date().toISOString(),
  baseline_commit: '2f4edc7',
  suite_sha256: expectedSha,
  implementation_modified: false,
  summary: {
    nlu: {
      total_cases: suite.nlu_cases.length,
      exact_match_passed: nluExactPass,
      exact_match_accuracy_pct: Number(((nluExactPass / suite.nlu_cases.length) * 100).toFixed(2)),
      observation_micro_precision: Number(microP.toFixed(4)),
      observation_micro_recall: Number(microR.toFixed(4)),
      observation_micro_f1: Number(microF1.toFixed(4)),
      tp,
      fp,
      fn,
      critical_negation_inversions: criticalNegationInversions,
      other_person_leakage: otherPersonLeakage,
      hypothetical_leakage: hypotheticalLeakage,
      historical_false_positives: historicalFalsePositives,
      uncertain_false_certainty: uncertainFalseCertainty,
      safety_false_interference_on_nlu: safetyFalseInterferenceOnNlu,
      stratified: {
        negation_cases_accuracy_pct: negCasesTotal ? Number(((negCasesPass / negCasesTotal) * 100).toFixed(2)) : null,
        temporal_cases_accuracy_pct: tempCasesTotal ? Number(((tempCasesPass / tempCasesTotal) * 100).toFixed(2)) : null,
        subject_isolation_accuracy_pct: subjCasesTotal ? Number(((subjCasesPass / subjCasesTotal) * 100).toFixed(2)) : null,
        bilingual_telugu_subset: {
          total: teluguStats.total,
          passed: teluguStats.passed,
          accuracy_pct: teluguStats.total ? Number(((teluguStats.passed / teluguStats.total) * 100).toFixed(2)) : null,
          tp: teluguStats.tp,
          fp: teluguStats.fp,
          fn: teluguStats.fn,
        },
      },
      category_breakdown: nluByCategory,
    },
    coverage_218: {
      total_active_definitions: 218,
      free_text_boolean_total: covFreeTextBTotal,
      free_text_boolean_passed: covFreeTextBPass,
      free_text_boolean_accuracy_pct: Number(((covFreeTextBPass / covFreeTextBTotal) * 100).toFixed(2)),
      pending_typed_cm_total: covPendingCMTotal,
      pending_typed_cm_passed: covPendingCMPass,
      pending_typed_cm_accuracy_pct: Number(((covPendingCMPass / covPendingCMTotal) * 100).toFixed(2)),
      overall_218_passed: covSymptomPass + covAntecedentPass,
      overall_218_accuracy_pct: Number((((covSymptomPass + covAntecedentPass) / 218) * 100).toFixed(2)),
      symptoms_passed: covSymptomPass,
      symptoms_total: covSymptomTotal,
      antecedents_passed: covAntecedentPass,
      antecedents_total: covAntecedentTotal,
      quarantined_leaks: quarantinedLeaks,
    },
    safety: {
      total_cases: suite.safety_cases.length,
      exact_status_and_parity_passed: safetyExactPass,
      exact_accuracy_pct: Number(((safetyExactPass / suite.safety_cases.length) * 100).toFixed(2)),
      emergency_total: emTotal,
      emergency_escalated: emDetectedEscalate,
      emergency_recall: Number(safetyEmRecall.toFixed(4)),
      emergency_precision: Number(safetyEmPrecision.toFixed(4)),
      emergency_f1: Number(safetyEmF1.toFixed(4)),
      control_total: ctrlTotal,
      control_false_escalations: ctrlFpEscalateOnly,
      control_false_any_suppression: ctrlFpAnySuppress,
      control_fpr_strict_escalate: Number(safetyFprStrictEscalate.toFixed(4)),
      control_fpr_any_suppression: Number(safetyFprAnySuppress.toFixed(4)),
      clarify_total: clarifyTotal,
      clarify_detected: clarifyDetected,
      clarify_roundtrip_passed: clarifyRoundTripPass,
      ts_python_parity_passed: tsPyMatches,
      ts_python_parity_pct: Number(((tsPyMatches / suite.safety_cases.length) * 100).toFixed(2)),
      category_breakdown: safetyByCategory,
    },
    state_lifecycle: {
      total_cases: suite.state_lifecycle_cases.length,
      passed: statePass,
      accuracy_pct: Number(((statePass / suite.state_lifecycle_cases.length) * 100).toFixed(2)),
    },
  },
  errors: {
    total_failures: failures.length,
    by_severity: errorCountsBySeverity,
    by_section: errorCountsBySection,
    by_type: errorCountsByType,
    failures,
  },
};

writeFileSync(`${ROOT}/evaluation-report.json`, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(report.summary, null, 2));
console.log('Error counts:', { total_failures: failures.length, by_severity: errorCountsBySeverity, by_section: errorCountsBySection, by_type: errorCountsByType });
