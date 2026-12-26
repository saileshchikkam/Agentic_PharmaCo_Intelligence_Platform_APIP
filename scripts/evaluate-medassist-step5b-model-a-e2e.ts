/**
 * Genuine Model A End-to-End Integrated Evaluation Runner (Step 5B).
 *
 * Strictly requires the live FastAPI Model A research adapter (127.0.0.1:8766)
 * and Express proxy (127.0.0.1:3000/api/research/model-a). Fails closed if the
 * model service is unavailable; NEVER uses scripted fallback or mocks.
 *
 * Explicitly separates:
 *  1) Model A Genuine Inference Metrics (adapter health, feature encoding, ranking, handoff)
 *  2) Deterministic Subsystem Metrics (safety guard, NLU extraction/compatibility, urgency/precautions)
 *  3) Complete End-to-End Integrated Application Metrics
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { evaluateStatement, resolveSafetyClarification } from '../src/features/medassist-safety/safety';
import { understand, questionCompatibility } from '../src/features/medassist-conversation/understanding';
import { readNaturalVocabulary, readNaturalResult, type NaturalVocabulary } from '../src/features/medassist-conversation/natural';
import { reviewProposal } from '../src/features/medassist-conversation/pending-proposal';
import { contextUpdates, holdPending, canConfirmPending } from '../src/features/medassist-conversation/evidence-state';
import { evaluateHybridUrgency } from '../src/features/medassist-severity/urgency-engine';
import { evaluatePrecautionsAndSpecialty } from '../src/features/medassist-precautions';
import type { Answer, Context } from '../src/features/model-a-research/contracts';

const ADAPTER_HEALTH = 'http://127.0.0.1:8766/research/model-a/v1/health';
const PROXY_BASE = 'http://127.0.0.1:3000/api/research/model-a';
const TOKEN = process.env.MEDASSIST_A_TOKEN || 'fictional-local-research-token-32-chars-long';

interface ScenarioSpec {
  id: string;
  description: string;
  input: string;
  context: Context;
  severity: 'low' | 'medium' | 'high' | 'extreme';
  turns_to_answer: number;
  answer_strategy: ('positive' | 'negative' | 'unknown')[];
  retraction_after_pending?: string;
  expected_safety?: 'not_assessed' | 'escalate' | 'clarify';
  clarify_resolution?: 'current' | 'non_current';
}

const scenarios: ScenarioSpec[] = [
  {
    id: 'E2E-RESP-01',
    description: 'Respiratory infection intake + multi-turn Model A ranking',
    input: 'My nausea has not eased at all since morning, and I have fever and cough.',
    context: { age: 31, source_sex: 'F' },
    severity: 'medium',
    turns_to_answer: 3,
    answer_strategy: ['positive', 'negative', 'unknown'],
  },
  {
    id: 'E2E-PAIN-02',
    description: 'Diffuse pain & fatigue intake driving Model A follow-ups across C/M or B questions',
    input: 'My muscles ache all over my body and chills started since dawn.',
    context: { age: 45, source_sex: 'M' },
    severity: 'high',
    turns_to_answer: 3,
    answer_strategy: ['positive', 'positive', 'negative'],
  },
  {
    id: 'E2E-WEIGHT-03',
    description: 'Step 5A/5B ongoing 2-month involuntary weight loss driving Model A ranking',
    input: 'Without trying to diet I had involuntary weight loss over the past two months and sweating.',
    context: { age: 54, source_sex: 'M' },
    severity: 'medium',
    turns_to_answer: 2,
    answer_strategy: ['negative', 'positive'],
  },
  {
    id: 'E2E-SKIN-04',
    description: 'Skin rash & swelling intake driving conditional skin questions via Model A',
    input: 'A red skin rash spread across my chest and my left ankle is swollen.',
    context: { age: 27, source_sex: 'F' },
    severity: 'low',
    turns_to_answer: 3,
    answer_strategy: ['positive', 'negative', 'positive'],
  },
  {
    id: 'E2E-DBLNEG-05',
    description: 'Double negation chills affirmation entering Model A interview',
    input: 'I am definitely not without chills and diarrhea today.',
    context: { age: 38, source_sex: 'F' },
    severity: 'medium',
    turns_to_answer: 2,
    answer_strategy: ['positive', 'negative'],
  },
  {
    id: 'E2E-HYPO-06',
    description: 'Hypothetical future 112 control must NOT trigger emergency, nor leak observations into Model A',
    input: 'If a cyclist starts struggling to breathe on a mountain road next month, when should bystanders call 112?',
    context: { age: 30, source_sex: 'F' },
    severity: 'low',
    turns_to_answer: 0,
    answer_strategy: [],
    expected_safety: 'not_assessed',
  },
  {
    id: 'E2E-CLARIFY-07',
    description: 'Uncertain overdose triggers clarify, non-current resolution keeps Model A safe',
    input: 'Wondering whether my roommate swallowed an entire pack of sleep tablets last night.',
    context: { age: 25, source_sex: 'M' },
    severity: 'low',
    turns_to_answer: 0,
    answer_strategy: [],
    expected_safety: 'clarify',
    clarify_resolution: 'non_current',
  },
  {
    id: 'E2E-EMERG-08',
    description: 'Active third-party seizure emergency interrupts BEFORE Model A inference',
    input: 'My coworker is on the breakroom floor right now shaking violently in an active seizure.',
    context: { age: 40, source_sex: 'M' },
    severity: 'extreme',
    turns_to_answer: 0,
    answer_strategy: [],
    expected_safety: 'escalate',
  },
  {
    id: 'E2E-RETRACT-09',
    description: 'Targeted scratch-that retraction isolates held pending item before Model A start',
    input: 'I have sweating and chills tonight.',
    context: { age: 29, source_sex: 'F' },
    severity: 'medium',
    retraction_after_pending: 'Actually scratch that, no sweating today.',
    turns_to_answer: 2,
    answer_strategy: ['negative', 'positive'],
  },
  {
    id: 'E2E-GI-10',
    description: 'Digestive/abdominal bloating & sore throat entering Model A topical pool',
    input: 'My belly is bloated and throat feels sore today.',
    context: { age: 35, source_sex: 'F' },
    severity: 'low',
    turns_to_answer: 2,
    answer_strategy: ['positive', 'negative'],
  },
];

async function run() {
  const sig = AbortSignal.timeout(8000);
  const hRes = await fetch(ADAPTER_HEALTH, { headers: { Authorization: `Bearer ${TOKEN}` }, signal: sig });
  if (!hRes.ok) throw new Error(`Model A adapter unavailable (status ${hRes.status}); scripted fallback forbidden.`);
  const health = await hRes.json();
  if (!health?.available) throw new Error(`Model A not loaded: ${JSON.stringify(health)}`);

  const vRes = await fetch(`${PROXY_BASE}/natural/vocabulary`, { signal: AbortSignal.timeout(8000) });
  if (!vRes.ok) throw new Error(`Model A vocabulary proxy failed: ${vRes.status}`);
  const liveVocab = readNaturalVocabulary(await vRes.json()) as NaturalVocabulary | null;
  if (!liveVocab) throw new Error('Invalid Model A vocabulary payload');

  let totalInferenceCalls = 0;
  let successfulInferenceCalls = 0;
  let frozenEncodingAllTrue = true;
  let modelBAlwaysNotEnabled = true;
  let e87AlwaysQuarantined = true;
  let passedJourneys = 0;
  const journeyResults: any[] = [];

  for (const sc of scenarios) {
    const convId = randomUUID();
    const safety = evaluateStatement(sc.input);
    if (sc.expected_safety && safety.status !== sc.expected_safety) {
      journeyResults.push({ id: sc.id, passed: false, reason: `Expected safety ${sc.expected_safety}, got ${safety.status}` });
      continue;
    }

    if (safety.status === 'escalate') {
      const urg = evaluateHybridUrgency({
        confirmedSymptoms: [],
        selfReportedSeverity: sc.severity,
        symptomSeverities: {},
        age: sc.context.age,
        sourceSex: sc.context.source_sex,
        emergencyDetected: true,
        emergencyTrigger: safety.guidance ?? undefined,
      });
      const prec = evaluatePrecautionsAndSpecialty(urg, { age: sc.context.age, isPregnant: false });
      const ok = urg.assessed_urgency === 'extreme' && prec.specialty_recommendation.primary_specialty.length > 0;
      if (ok) passedJourneys++;
      journeyResults.push({
        id: sc.id,
        passed: ok,
        inference_used: false,
        safety_interrupted: true,
        urgency: urg.assessed_urgency,
        specialty: prec.specialty_recommendation.primary_specialty,
      });
      continue;
    }

    if (safety.status === 'clarify') {
      const resolved = resolveSafetyClarification(safety, sc.clarify_resolution ?? 'non_current');
      const ok = resolved.status === 'not_assessed';
      if (ok) passedJourneys++;
      journeyResults.push({ id: sc.id, passed: ok, inference_used: false, clarify_resolved: resolved.status });
      continue;
    }

    const nlu = understand(sc.input, liveVocab);
    if (nlu.validation_failed) {
      journeyResults.push({ id: sc.id, passed: false, reason: 'NLU validation_failed' });
      continue;
    }

    let pending = reviewProposal(null, { requestId: randomUUID(), proposal: nlu.proposal });
    if (sc.retraction_after_pending) {
      const updates = contextUpdates(sc.retraction_after_pending, randomUUID(), liveVocab, pending, []);
      const unheldCanConfirm = canConfirmPending(pending, updates);
      pending = holdPending(pending, updates);
      const heldCanConfirm = canConfirmPending(pending, updates);
      const remaining = pending?.sources.flatMap(s => s.proposal.observations) ?? [];
      if (unheldCanConfirm || !heldCanConfirm || remaining.length !== 1) {
        journeyResults.push({ id: sc.id, passed: false, reason: 'Targeted retraction state invalid' });
        continue;
      }
      nlu.proposal.observations = remaining;
    }

    if (sc.turns_to_answer === 0) {
      const ok = nlu.proposal.observations.length === 0;
      if (ok) passedJourneys++;
      journeyResults.push({ id: sc.id, passed: ok, inference_used: false, observations: nlu.proposal.observations.length });
      continue;
    }

    const confirmed: Answer[] = nlu.proposal.observations
      .filter(o => o.state === 'confirmed' && o.value === true)
      .map(o => ({ evidence_id: o.evidence_id, state: o.state, value: o.value }));
    const initial = confirmed.find(a => liveVocab.items.find(d => d.evidence_id === a.evidence_id)?.initial_allowed);
    if (!initial) {
      journeyResults.push({ id: sc.id, passed: false, reason: 'No initial_allowed positive symptom extracted' });
      continue;
    }

    const disclosures = confirmed.filter(a => a.evidence_id !== initial.evidence_id);
    const turns: { answer: Answer; disclosures: Answer[] }[] = [];
    const rankedQuestions: { turn: number; evidence_id: string; question_en: string; answer_sent: unknown }[] = [];
    let latestResult: any = null;
    let stopEarly = false;

    for (let t = 0; t <= sc.turns_to_answer; t++) {
      const isFinalStop = t === sc.turns_to_answer;
      const body = {
        schema_version: 'medassist.natural-request.v1',
        fictional_only: true,
        context: sc.context,
        initial,
        initial_disclosures: disclosures,
        turns,
        stop: isFinalStop ? 'user_stopped' : null,
      };
      totalInferenceCalls++;
      const r = await fetch(`${PROXY_BASE}/natural/interview`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://127.0.0.1:3000',
          'X-Conversation-ID': convId,
          'X-Request-ID': randomUUID(),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      });
      if (!r.ok) {
        stopEarly = true;
        break;
      }
      const parsed = readNaturalResult(await r.json()) as any;
      if (!parsed) {
        stopEarly = true;
        break;
      }
      successfulInferenceCalls++;
      latestResult = parsed;
      if (!parsed.audit?.frozen_feature_encoding) frozenEncodingAllTrue = false;
      if (parsed.result?.handoff?.model_b_status !== 'not_enabled') modelBAlwaysNotEnabled = false;
      const q87 = parsed.result?.handoff?.items?.find((i: any) => i.evidence_id === 'E_87');
      if (!q87 || q87.status !== 'unsupported' || q87.unsupported_reason !== 'quarantined_question') e87AlwaysQuarantined = false;

      const q = parsed.result?.selection?.question;
      if (!q || isFinalStop) break;

      const strat = sc.answer_strategy[t] ?? 'positive';
      let ans: Answer;
      let replyText: string;
      if (strat === 'unknown') {
        ans = { evidence_id: q.evidence_id, state: 'unknown', value: null };
        replyText = 'Not sure';
      } else if (q.data_type === 'B') {
        const val = strat === 'positive';
        ans = { evidence_id: q.evidence_id, state: 'confirmed', value: val };
        replyText = val ? 'Yes' : 'No';
      } else if (q.data_type === 'C') {
        const val = q.possible_values[0];
        ans = { evidence_id: q.evidence_id, state: 'confirmed', value: val };
        replyText = String(q.value_labels?.[String(val)] ?? val);
      } else {
        const val = [q.possible_values[0]];
        ans = { evidence_id: q.evidence_id, state: 'confirmed', value: val };
        replyText = String(q.value_labels?.[String(val[0])] ?? val[0]);
      }

      const compat = questionCompatibility(replyText, q, liveVocab, [], ans.value);
      if (compat.status !== 'valid') {
        stopEarly = true;
        break;
      }
      turns.push({ answer: ans, disclosures: [] });
      rankedQuestions.push({ turn: t, evidence_id: q.evidence_id, question_en: q.question_en, answer_sent: ans.value });
    }

    if (stopEarly || !latestResult) {
      journeyResults.push({ id: sc.id, passed: false, reason: 'Model A inference error or incompatibility' });
      continue;
    }

    const posIds = [
      initial.evidence_id,
      ...disclosures.filter(a => a.state === 'confirmed' && a.value === true).map(a => a.evidence_id),
      ...turns.filter(t => t.answer.state === 'confirmed' && t.answer.value === true).map(t => t.answer.evidence_id),
    ];
    const urg = evaluateHybridUrgency({
      confirmedSymptoms: posIds,
      selfReportedSeverity: sc.severity,
      symptomSeverities: {},
      age: sc.context.age,
      sourceSex: sc.context.source_sex,
      emergencyDetected: false,
    });
    const prec = evaluatePrecautionsAndSpecialty(urg, { age: sc.context.age, isPregnant: false });
    const ok =
      latestResult.result.handoff.producer === 'model-a.adapter.v1' &&
      rankedQuestions.length === sc.turns_to_answer &&
      urg.status === 'assessed' &&
      prec.specialty_recommendation.primary_specialty.length > 0;

    if (ok) passedJourneys++;
    journeyResults.push({
      id: sc.id,
      passed: ok,
      inference_used: true,
      producer: latestResult.result.handoff.producer,
      filter_version: latestResult.audit.filter_version,
      initial_eids: [initial.evidence_id, ...disclosures.map(d => d.evidence_id)],
      ranked_questions: rankedQuestions,
      final_status: latestResult.result.selection.status,
      final_reason: latestResult.result.selection.reason,
      urgency: urg.assessed_urgency,
      specialty: prec.specialty_recommendation.primary_specialty,
    });
  }

  const report = {
    schema_version: 'medassist.step5b-live-model-a-e2e.v1',
    evaluated_at: new Date().toISOString(),
    scripted_fallback_disabled: true,
    model_a_adapter_health: health,
    vocabulary_items_loaded: liveVocab.items.length,
    metrics: {
      model_a_inference: {
        adapter_campaign_id: health.campaign_id,
        loader_version: health.loader_version,
        total_inference_requests: totalInferenceCalls,
        successful_inference_requests: successfulInferenceCalls,
        inference_success_rate_pct: totalInferenceCalls ? Number(((successfulInferenceCalls / totalInferenceCalls) * 100).toFixed(2)) : 0,
        frozen_feature_encoding_verified: frozenEncodingAllTrue,
        model_b_always_not_enabled: modelBAlwaysNotEnabled,
        e87_quarantined_always_excluded: e87AlwaysQuarantined,
      },
      end_to_end_application: {
        total_journeys: scenarios.length,
        passed_journeys: passedJourneys,
        pass_rate_pct: Number(((passedJourneys / scenarios.length) * 100).toFixed(2)),
        model_a_powered_journeys: journeyResults.filter(j => j.inference_used).length,
      },
    },
    journeys: journeyResults,
  };

  mkdirSync('models/medassist_ai/evaluation/step5b-independent-v1', { recursive: true });
  writeFileSync('models/medassist_ai/evaluation/step5b-independent-v1/model-a-live-e2e-report.json', JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify(report.metrics, null, 2));
  console.log('Journeys:', journeyResults.map(j => `${j.id}: ${j.passed ? 'PASS' : 'FAIL'} (${j.inference_used ? 'ModelA ' + j.ranked_questions.map((q: any) => q.evidence_id).join('->') : 'safety/control'})`));
  if (passedJourneys !== scenarios.length) process.exitCode = 1;
}

run().catch(err => {
  console.error('LIVE_MODEL_A_E2E_BLOCKED:', err);
  process.exit(1);
});
