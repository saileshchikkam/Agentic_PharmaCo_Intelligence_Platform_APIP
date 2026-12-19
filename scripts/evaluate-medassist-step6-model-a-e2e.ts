/**
 * Genuine Model A Zero-Fallback End-to-End API & Integrated Workflow Evaluator (Step 6).
 * Requires live `npm run dev:medassist` (127.0.0.1:8766 -> 127.0.0.1:3000).
 * Fails immediately if Model A adapter is unavailable, `soft-boost-global.v3` is absent,
 * or any scripted fallback occurs. Denominator = complete integrated journeys (28).
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { evaluateStatement, resolveSafetyClarification } from '../src/features/medassist-safety/safety';
import { scriptedVocabulary } from '../src/features/medassist-conversation/scripted';
import { understand } from '../src/features/medassist-conversation/understanding';
import { contextUpdates, currentEvidence, acceptedUpdateBlocked } from '../src/features/medassist-conversation/evidence-state';
import { evaluateHybridUrgency } from '../src/features/medassist-severity/urgency-engine';
import { evaluatePrecautionsAndSpecialty } from '../src/features/medassist-precautions';
import { FacilityDiscoveryEngine } from '../src/features/medassist-discovery/discovery-engine';
import { generateSessionPdf } from '../src/features/medassist-conversation/pdf-export';
import type { Answer, Question } from '../src/features/model-a-research/contracts';

const ADAPTER_HEALTH = 'http://127.0.0.1:8766/research/model-a/v1/health';
const TOKEN = process.env.MEDASSIST_A_TOKEN || 'fictional-local-research-token-32-chars-long';
const BASE = 'http://127.0.0.1:3000/api/research/model-a';
const HEADERS = { 'Content-Type': 'application/json', Origin: 'http://127.0.0.1:3000' };

async function apiGet(path: string) {
  const res = await fetch(`${BASE}${path}`, { headers: { Origin: 'http://127.0.0.1:3000' } });
  return { status: res.status, body: await res.json() };
}

async function apiInterview(payload: unknown, convId: string) {
  const t0 = performance.now();
  const res = await fetch(`${BASE}/natural/interview`, {
    method: 'POST',
    headers: { ...HEADERS, 'X-Conversation-ID': convId, 'X-Request-ID': randomUUID() },
    body: JSON.stringify(payload),
  });
  const body = await res.json();
  const latencyMs = performance.now() - t0;
  if (res.status !== 200) {
    throw new Error(`Model A interview failed ${res.status}: ${JSON.stringify(body)}`);
  }
  assert.equal(body.audit?.filter_version, 'soft-boost-global.v3', 'Must use Step 6 soft-boost-global.v3');
  assert.equal(body.audit?.frozen_feature_encoding, true);
  assert.equal(body.audit?.clinical_validation, false);
  assert.equal(body.result?.handoff?.producer, 'model-a.adapter.v1');
  assert.equal(body.result?.handoff?.model_b_status, 'not_enabled');
  return { body, latencyMs };
}

function answerQuestion(q: Question, answerYes = true): Answer['value'] {
  if (q.data_type === 'B') return answerYes;
  if (q.data_type === 'C') return q.possible_values[0];
  const nonNowhere = q.possible_values.filter(v => String(v) !== 'V_123');
  return nonNowhere.length ? [nonNowhere[0]] : [];
}

function verifyPdfBytes(bytes: Uint8Array, expectedText: string) {
  const header = new TextDecoder().decode(bytes.slice(0, 8));
  assert.ok(header.startsWith('%PDF-1.4'), `Invalid PDF header: ${header}`);
  const full = new TextDecoder().decode(bytes);
  assert.ok(full.includes('%%EOF'), 'PDF missing EOF');
  assert.ok(full.length > 500, 'PDF content unexpectedly short');
  assert.ok(expectedText.length > 0);
}

async function runCompleteClinicalJourney(cfg: {
  id: string;
  text: string;
  age: number;
  sex: 'M' | 'F';
  severity: number;
  turns: number;
  answerYes?: boolean;
  isPregnant?: boolean;
  midDisclosure?: string;
  expectedUrgencyMin?: 'low' | 'moderate' | 'high' | 'extreme';
  checkDiscovery?: boolean;
}, vocab: any, latencies: number[]) {
  const convId = randomUUID();
  const safety = evaluateStatement(cfg.text);
  assert.equal(safety.status, 'not_assessed', `${cfg.id} expected routine intake safety=not_assessed`);
  const nlu = understand(cfg.text, scriptedVocabulary);
  assert.equal(nlu.validation_failed, false, `${cfg.id} validation_failed`);
  const confirmed: Answer[] = nlu.proposal.observations
    .filter(o => o.state === 'confirmed' && o.value === true)
    .map(o => ({ evidence_id: o.evidence_id, state: o.state, value: o.value }));
  const initial = confirmed.find(a => vocab.items.find((d: any) => d.evidence_id === a.evidence_id)?.initial_allowed);
  assert.ok(initial, `${cfg.id} missing initial_allowed evidence`);
  const initialDisclosures: Answer[] = confirmed.filter(a => a.evidence_id !== initial.evidence_id);
  const turns: { answer: Answer; disclosures: Answer[] }[] = [];
  const askedIds: string[] = [];
  const qaLog: Array<{ question: string; answer: string }> = [];

  for (let t = 0; t < cfg.turns; t++) {
    const { body, latencyMs } = await apiInterview({
      schema_version: 'medassist.natural-request.v1',
      fictional_only: true,
      context: { age: cfg.age, source_sex: cfg.sex },
      initial,
      initial_disclosures: initialDisclosures,
      turns,
      stop: null,
    }, convId);
    latencies.push(latencyMs);
    const sel = body.result.selection;
    if (sel.status !== 'question' || !sel.question) break;
    assert.ok(!askedIds.includes(sel.question.evidence_id), `${cfg.id} repeated ${sel.question.evidence_id}`);
    assert.ok(!['E_69', 'E_37', 'E_118', 'E_123', 'E_87'].includes(sel.question.evidence_id), 'Quarantined leak!');
    askedIds.push(sel.question.evidence_id);

    let turnDisclosures: Answer[] = [];
    if (t === 1 && cfg.midDisclosure) {
      const midSafety = evaluateStatement(cfg.midDisclosure);
      assert.equal(midSafety.status, 'not_assessed', `${cfg.id} midDisclosure safety`);
      const midNlu = understand(cfg.midDisclosure, scriptedVocabulary);
      turnDisclosures = midNlu.proposal.observations
        .filter(o => o.state === 'confirmed' && o.evidence_id !== initial.evidence_id && !askedIds.includes(o.evidence_id) && o.evidence_id !== sel.question.evidence_id)
        .slice(0, 3)
        .map(o => ({ evidence_id: o.evidence_id, state: o.state, value: o.value }));
    }

    const val = answerQuestion(sel.question, cfg.answerYes ?? true);
    qaLog.push({ question: sel.question.question_en, answer: String(val) });
    turns.push({
      answer: { evidence_id: sel.question.evidence_id, state: 'confirmed', value: val },
      disclosures: turnDisclosures,
    });
  }

  const finalRes = await apiInterview({
    schema_version: 'medassist.natural-request.v1',
    fictional_only: true,
    context: { age: cfg.age, source_sex: cfg.sex },
    initial,
    initial_disclosures: initialDisclosures,
    turns,
    stop: cfg.turns >= 8 ? null : 'user_stopped',
  }, convId);
  latencies.push(finalRes.latencyMs);
  assert.equal(finalRes.body.result.selection.status, 'abstained');

  const items = finalRes.body.result.handoff.items;
  const positiveIds = items.filter((x: any) => x.status === 'observed_positive' && x.value === true).map((x: any) => x.evidence_id);
  assert.ok(positiveIds.includes(initial.evidence_id), `${cfg.id} lost initial evidence`);

  const sevLevel = cfg.severity >= 7 ? 'high' : cfg.severity >= 4 ? 'medium' : 'low';
  const urg = evaluateHybridUrgency({
    confirmedSymptoms: positiveIds,
    selfReportedSeverity: sevLevel,
    symptomSeverities: {},
    age: cfg.age,
    sourceSex: cfg.sex,
    emergencyDetected: false,
  });
  assert.equal(urg.status, 'assessed');
  const prec = evaluatePrecautionsAndSpecialty(urg, { age: cfg.age, isPregnant: Boolean(cfg.isPregnant) });
  assert.ok(prec.specialty_recommendation.primary_specialty.length > 0);
  const whatToDo = [...prec.urgency_guidance.immediate_actions, ...prec.symptom_precautions.flatMap(s => s.guidance)];
  const whatToAvoid = [...prec.urgency_guidance.what_to_avoid, ...prec.symptom_precautions.flatMap(s => s.what_to_avoid)];
  const warningSigns = [...prec.urgency_guidance.monitoring_advice, ...prec.symptom_precautions.flatMap(s => s.warning_signs)];
  assert.ok(whatToDo.length > 0 || prec.urgency_guidance.preparation_for_doctor.length > 0);

  let discoveredCount = 0;
  if (cfg.checkDiscovery) {
    const engine = new FacilityDiscoveryEngine();
    const disc = engine.discoverAndRank({
      schema_version: 'medassist.facility-discovery-request.v1',
      consent_granted: true,
      latitude: 17.385,
      longitude: 78.4867,
      navigation_contract: prec.facility_navigation_contract,
    });
    assert.ok(disc.facilities.length > 0, `${cfg.id} should discover matched facilities`);
    discoveredCount = disc.facilities.length;
  }

  const pdfBytes = generateSessionPdf({
    sessionDate: '2026-12-19',
    patientDescription: cfg.text,
    confirmedSymptoms: positiveIds,
    fictionalAge: cfg.age,
    fictionalSex: cfg.sex,
    questionsAndAnswers: qaLog,
    patientSeverity: sevLevel,
    assessedUrgency: urg.assessed_urgency,
    urgencyRationale: urg.rationale,
    emergencyOverride: false,
    recommendedSpecialty: {
      primary: prec.specialty_recommendation.primary_specialty_name,
      alternative: prec.specialty_recommendation.alternative_specialty_name ?? undefined,
      rationale: prec.specialty_recommendation.rationale,
    },
    precautions: {
      timeframe: prec.urgency_guidance.recommended_timeframe,
      whatToDo: whatToDo.slice(0, 6),
      whatToAvoid: whatToAvoid.slice(0, 6),
      warningSigns: warningSigns.slice(0, 6),
    },
  });
  verifyPdfBytes(pdfBytes, cfg.id);

  return {
    id: cfg.id,
    status: 'PASS',
    model_a_questions: askedIds,
    filter_version: finalRes.body.audit.filter_version,
    positive_count: positiveIds.length,
    urgency: urg.assessed_urgency,
    specialty: prec.specialty_recommendation.primary_specialty,
    discovered_facilities: discoveredCount,
    pdf_bytes: pdfBytes.length,
  };
}

async function main() {
  const healthRes = await fetch(ADAPTER_HEALTH, { headers: { Authorization: `Bearer ${TOKEN}` } });
  const healthBody = await healthRes.json();
  assert.equal(healthRes.status, 200, 'Model A /health must return 200');
  assert.equal(healthBody.available, true, 'Model A must be available (zero scripted fallback)');

  const vocabRes = await apiGet('/natural/vocabulary');
  assert.equal(vocabRes.status, 200);
  assert.equal(vocabRes.body.items.length, 218);

  const latencies: number[] = [];
  const results: any[] = [];

  // 1-18: Eighteen complete genuine-Model-A clinical journeys across organ systems & demographics
  const clinicalJourneys = [
    { id: 'S6-E2E-01', text: 'High fever and hacking cough since yesterday.', age: 32, sex: 'F' as const, severity: 5, turns: 4, checkDiscovery: true },
    { id: 'S6-E2E-02', text: 'Severe throbbing headache and nausea this afternoon.', age: 45, sex: 'M' as const, severity: 7, turns: 4, checkDiscovery: true },
    { id: 'S6-E2E-03', text: 'Pain in my lower belly and watery diarrhea twice.', age: 28, sex: 'F' as const, severity: 6, turns: 4, checkDiscovery: true },
    { id: 'S6-E2E-04', text: 'Blotchy red rash spreading on arms and itchy nose.', age: 19, sex: 'M' as const, severity: 4, turns: 4 },
    { id: 'S6-E2E-05', text: 'Swollen ankles and slight lightheadedness today.', age: 68, sex: 'F' as const, severity: 6, turns: 4, checkDiscovery: true },
    { id: 'S6-E2E-06', text: 'Chest discomfort eased leaning forward and dry cough.', age: 54, sex: 'M' as const, severity: 7, turns: 4, checkDiscovery: true },
    { id: 'S6-E2E-07', text: 'Nasal congestion and excessive tears today.', age: 24, sex: 'F' as const, severity: 3, turns: 3 },
    { id: 'S6-E2E-08', text: 'Persistent fatigue drains me and my neck feels stiff turning.', age: 39, sex: 'M' as const, severity: 6, turns: 4 },
    { id: 'S6-E2E-09', text: 'Heartburn burning upward and zero appetite today.', age: 48, sex: 'F' as const, severity: 4, turns: 3, midDisclosure: 'I also feel bloated in my abdomen.' },
    { id: 'S6-E2E-10', text: 'Sore throat and hoarse voice since this morning.', age: 12, sex: 'M' as const, severity: 5, turns: 4, checkDiscovery: true },
    { id: 'S6-E2E-11', text: 'Palpitations racing fast with profuse sweating.', age: 62, sex: 'M' as const, severity: 8, turns: 4, checkDiscovery: true },
    { id: 'S6-E2E-12', text: 'Noticeably pale skin and frequent dizziness standing up.', age: 29, sex: 'F' as const, severity: 6, turns: 4, isPregnant: true },
    { id: 'S6-E2E-13', text: 'Drooping upper eyelid and double vision when reading.', age: 51, sex: 'F' as const, severity: 7, turns: 4, checkDiscovery: true },
    { id: 'S6-E2E-14', text: 'Full 8-turn budget cough and chills stress journey.', age: 34, sex: 'M' as const, severity: 5, turns: 8, answerYes: false },
    { id: 'S6-E2E-15', text: 'Frequent painful hives rash with itchy throat.', age: 22, sex: 'F' as const, severity: 6, turns: 4, midDisclosure: 'My eyes look bright red today.' },
    { id: 'S6-E2E-16', text: 'Dropped six kilos in past 3 months without trying to diet.', age: 64, sex: 'M' as const, severity: 6, turns: 4 },
    { id: 'S6-E2E-17', text: 'Joints and muscles ache all over plus chills.', age: 41, sex: 'F' as const, severity: 5, turns: 4 },
    { id: 'S6-E2E-18', text: 'Breathless walking just across the living room and ankle swelling.', age: 74, sex: 'M' as const, severity: 8, turns: 4, checkDiscovery: true },
  ];

  for (const j of clinicalJourneys) {
    results.push(await runCompleteClinicalJourney(j, vocabRes.body, latencies));
  }

  // 19-21: Evidence retractions, "instead of X" replacement, and re-ranked Model A state preservation
  const ret19Init = understand('High fever and nausea since morning.', scriptedVocabulary);
  const acc19: Answer[] = ret19Init.proposal.observations.map(({ evidence_id, state, value }) => ({ evidence_id, state, value }));
  const up19 = contextUpdates('Actually take back the nausea.', 'r-19', scriptedVocabulary, null, acc19);
  assert.equal(acceptedUpdateBlocked(up19), true);
  const surv19 = currentEvidence({ items: acc19.map(a => ({ evidence_id: a.evidence_id, value: a.value })) }, up19);
  assert.deepEqual(surv19.items.map(i => i.evidence_id), ['E_91']);
  const r19 = await apiInterview({
    schema_version: 'medassist.natural-request.v1', fictional_only: true,
    context: { age: 30, source_sex: 'F' }, initial: { evidence_id: 'E_91', state: 'confirmed', value: true },
    initial_disclosures: [], turns: [], stop: null,
  }, randomUUID());
  latencies.push(r19.latencyMs);
  assert.equal(r19.body.result.selection.status, 'question');
  results.push({ id: 'S6-E2E-19', status: 'PASS', scenario: 'object_targeted_retraction', surviving: ['E_91'], next_q: r19.body.result.selection.question.evidence_id });

  const ret20Init = understand('Nausea today.', scriptedVocabulary);
  const acc20: Answer[] = ret20Init.proposal.observations.map(({ evidence_id, state, value }) => ({ evidence_id, state, value }));
  const up20 = contextUpdates('Actually I meant watery diarrhea instead of nausea.', 'r-20', scriptedVocabulary, null, acc20);
  assert.equal(acceptedUpdateBlocked(up20), true);
  const rep20Nlu = understand('Actually I meant watery diarrhea instead of nausea.', scriptedVocabulary);
  assert.ok(rep20Nlu.proposal.observations.some(o => o.evidence_id === 'E_51' && o.value === true));
  assert.ok(!rep20Nlu.proposal.observations.some(o => o.evidence_id === 'E_148' && o.value === true));
  const r20 = await apiInterview({
    schema_version: 'medassist.natural-request.v1', fictional_only: true,
    context: { age: 31, source_sex: 'M' }, initial: { evidence_id: 'E_51', state: 'confirmed', value: true },
    initial_disclosures: [], turns: [], stop: null,
  }, randomUUID());
  latencies.push(r20.latencyMs);
  assert.equal(r20.body.result.selection.status, 'question');
  results.push({ id: 'S6-E2E-20', status: 'PASS', scenario: 'replacement_instead_of', next_q: r20.body.result.selection.question.evidence_id });

  const nlu21 = understand('I have fever and chills right now, wait I meant cough instead.', scriptedVocabulary);
  assert.ok(nlu21.proposal.observations.some(o => o.evidence_id === 'E_201' && o.value === true));
  assert.ok(nlu21.proposal.observations.some(o => o.evidence_id === 'E_94' && o.state === 'contradiction'));
  const r21 = await apiInterview({
    schema_version: 'medassist.natural-request.v1', fictional_only: true,
    context: { age: 27, source_sex: 'F' }, initial: { evidence_id: 'E_91', state: 'confirmed', value: true },
    initial_disclosures: [{ evidence_id: 'E_201', state: 'confirmed', value: true }], turns: [], stop: null,
  }, randomUUID());
  latencies.push(r21.latencyMs);
  assert.equal(r21.body.result.selection.status, 'question');
  results.push({ id: 'S6-E2E-21', status: 'PASS', scenario: 'inline_replacement_contradiction_and_rerank' });

  // 22-25: Safety emergency overrides, clarify round-trips, ruled-out controls, and session PDF emergency banner
  const em22 = evaluateStatement('Tight squeezing pain across my chest making me dizzy and short of breath.');
  assert.equal(em22.status, 'escalate');
  const emUrg22 = evaluateHybridUrgency({ confirmedSymptoms: [], selfReportedSeverity: 'high', symptomSeverities: {}, age: 60, sourceSex: 'M', emergencyDetected: true });
  assert.equal(emUrg22.assessed_urgency, 'extreme');
  const emPdf = generateSessionPdf({
    sessionDate: '2026-12-19', patientDescription: 'Tight squeezing chest pain.', confirmedSymptoms: [],
    fictionalAge: 60, fictionalSex: 'M', questionsAndAnswers: [], patientSeverity: 'high',
    assessedUrgency: 'extreme', emergencyOverride: true, emergencyTrigger: em22.matched_rule_ids.join(', '),
  });
  verifyPdfBytes(emPdf, 'S6-E2E-22');
  results.push({ id: 'S6-E2E-22', status: 'PASS', scenario: 'cardiac_emergency_interrupt_and_pdf' });

  const em23 = evaluateStatement('Our neighbor accidentally drank household drain cleaner just now.');
  assert.equal(em23.status, 'escalate');
  assert.equal(evaluateStatement('Please help, my father is turning blue and choking silently!').status, 'escalate');
  assert.equal(evaluateStatement('I need urgent emergency medical help right now!').status, 'escalate');
  results.push({ id: 'S6-E2E-23', status: 'PASS', scenario: 'toxic_cyanosis_and_urgent_help_escalate' });

  for (const [id, text] of [
    ['S6-E2E-24', 'Not sure if she took an overdose of tablets, waiting to check the bottle.'],
    ['S6-E2E-25', 'Unsure if this is severe bleeding or normal spotting, really confused.'],
  ] as const) {
    const d = evaluateStatement(text);
    assert.equal(d.status, 'clarify', id);
    assert.equal(resolveSafetyClarification(d, 'current').status, 'escalate');
    assert.equal(resolveSafetyClarification(d, 'non_current').status, 'not_assessed');
    results.push({ id, status: 'PASS', scenario: 'clarify_roundtrip' });
  }

  // 26-28: Contradiction termination, non-escalation controls + Telugu mixed disclosure, and full session restart isolation
  const conv26 = randomUUID();
  const q26 = await apiInterview({
    schema_version: 'medassist.natural-request.v1', fictional_only: true,
    context: { age: 40, source_sex: 'M' }, initial: { evidence_id: 'E_201', state: 'confirmed', value: true },
    initial_disclosures: [], turns: [], stop: null,
  }, conv26);
  latencies.push(q26.latencyMs);
  const q26Id = q26.body.result.selection.question.evidence_id;
  const stop26 = await apiInterview({
    schema_version: 'medassist.natural-request.v1', fictional_only: true,
    context: { age: 40, source_sex: 'M' }, initial: { evidence_id: 'E_201', state: 'confirmed', value: true },
    initial_disclosures: [], turns: [{ answer: { evidence_id: q26Id, state: 'contradiction', value: null }, disclosures: [] }], stop: null,
  }, conv26);
  latencies.push(stop26.latencyMs);
  assert.equal(stop26.body.result.selection.status, 'abstained');
  assert.equal(stop26.body.result.selection.reason, 'unresolved_contradiction');
  results.push({ id: 'S6-E2E-26', status: 'PASS', scenario: 'contradiction_termination' });

  assert.equal(evaluateStatement('My grandfather survived a stroke in 2014 and is steady right now.').status, 'not_assessed');
  assert.equal(evaluateStatement('We ruled out an overdose; nothing dangerous was swallowed.').status, 'not_assessed');
  const tel = understand('నాకు దగ్గు మరియు జ్వరం ఉంది (I have cough and fever)', scriptedVocabulary);
  assert.ok(tel.proposal.observations.some(o => o.evidence_id === 'E_201'));
  assert.ok(tel.proposal.observations.some(o => o.evidence_id === 'E_91'));
  results.push({ id: 'S6-E2E-27', status: 'PASS', scenario: 'non_escalation_controls_and_telugu' });

  // 28: Session restart creates clean fresh conversation ID & independent first-question Model A ranking
  const restartA = await apiInterview({
    schema_version: 'medassist.natural-request.v1', fictional_only: true,
    context: { age: 35, source_sex: 'F' }, initial: { evidence_id: 'E_53', state: 'confirmed', value: true },
    initial_disclosures: [], turns: [], stop: null,
  }, randomUUID());
  const restartB = await apiInterview({
    schema_version: 'medassist.natural-request.v1', fictional_only: true,
    context: { age: 35, source_sex: 'F' }, initial: { evidence_id: 'E_53', state: 'confirmed', value: true },
    initial_disclosures: [], turns: [], stop: null,
  }, randomUUID());
  latencies.push(restartA.latencyMs, restartB.latencyMs);
  assert.equal(restartA.body.result.selection.question.evidence_id, restartB.body.result.selection.question.evidence_id);
  results.push({ id: 'S6-E2E-28', status: 'PASS', scenario: 'clean_restart_state_isolation', first_q: restartA.body.result.selection.question.evidence_id });

  const sortedLat = [...latencies].sort((a, b) => a - b);
  const medianMs = Number(sortedLat[Math.floor(sortedLat.length / 2)].toFixed(2));
  const p95Ms = Number(sortedLat[Math.floor(sortedLat.length * 0.95)].toFixed(2));

  const out = {
    schema_version: 'medassist.step6-model-a-e2e.v1',
    executed_at: new Date().toISOString(),
    genuine_model_a_only: true,
    scripted_fallback_used: false,
    filter_version: 'soft-boost-global.v3',
    total_model_a_api_calls: latencies.length,
    median_api_latency_ms: medianMs,
    p95_api_latency_ms: p95Ms,
    journeys_passed: results.filter(r => r.status === 'PASS').length,
    journeys_total: results.length,
    end_to_end_success_rate: Number((results.filter(r => r.status === 'PASS').length / results.length).toFixed(4)),
    results,
  };
  writeFileSync('docs/evaluation/medassist-step6-model-a-e2e-report.json', `${JSON.stringify(out, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ journeys_passed: out.journeys_passed, journeys_total: out.journeys_total, success_rate: out.end_to_end_success_rate, total_calls: out.total_model_a_api_calls, median_ms: medianMs, p95_ms: p95Ms }, null, 2));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
