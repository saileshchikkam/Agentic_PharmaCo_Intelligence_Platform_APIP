/**
 * Genuine Model A Zero-Fallback End-to-End API & Integrated Workflow Evaluator (Step 7).
 * Requires live `npm run dev:medassist` (FastAPI 127.0.0.1:8766 -> Express 127.0.0.1:3000).
 * Fails immediately if Model A adapter is unavailable, `soft-boost-global.v3` is absent,
 * or any scripted fallback occurs. Denominator = 108 complete integrated journeys.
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

async function apiInterview(payload: unknown, convId?: string) {
  const t0 = performance.now();
  const headers: Record<string, string> = { ...HEADERS };
  if (convId) {
    headers['X-Conversation-ID'] = convId;
    headers['X-Request-ID'] = randomUUID();
  }
  const res = await fetch(`${BASE}/natural/interview`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const body = await res.json();
  const latencyMs = performance.now() - t0;
  if (res.status !== 200) {
    throw new Error(`Model A interview failed ${res.status}: ${JSON.stringify(body)}`);
  }
  assert.equal(body.audit?.filter_version, 'soft-boost-global.v3', 'Must use soft-boost-global.v3');
  assert.equal(body.audit?.frozen_feature_encoding, true);
  assert.equal(body.audit?.clinical_validation, false);
  assert.equal(body.result?.handoff?.producer, 'model-a.adapter.v1');
  assert.equal(body.result?.handoff?.model_b_status, 'not_enabled');
  return { body, latencyMs };
}

function answerQuestion(q: Question, mode: 'yes' | 'no' | 'mixed' = 'yes', stepIdx = 0): Answer['value'] {
  if (q.data_type === 'B') return mode === 'yes' ? true : mode === 'no' ? false : stepIdx % 2 === 0;
  if (q.data_type === 'C') return q.possible_values[stepIdx % q.possible_values.length];
  const nonNowhere = q.possible_values.filter(v => String(v) !== 'V_123');
  return nonNowhere.length ? [nonNowhere[stepIdx % nonNowhere.length]] : [];
}

function verifyPdfBytes(bytes: Uint8Array, journeyId: string) {
  const header = new TextDecoder().decode(bytes.slice(0, 8));
  assert.ok(header.startsWith('%PDF-1.4'), `${journeyId} Invalid PDF header: ${header}`);
  const full = new TextDecoder().decode(bytes);
  assert.ok(full.includes('%%EOF'), `${journeyId} PDF missing EOF`);
  assert.ok(full.length > 500, `${journeyId} PDF unexpectedly short`);
}

type JourneyCfg = {
  id: string;
  text: string;
  age: number;
  sex: 'M' | 'F';
  severity: number;
  turns: number;
  answerMode?: 'yes' | 'no' | 'mixed';
  isPregnant?: boolean;
  midDisclosure?: string;
  checkDiscovery?: boolean;
  useIdempotencyHeaders?: boolean;
};

async function runClinicalJourney(cfg: JourneyCfg, vocab: any, latencies: number[]) {
  const convId = cfg.useIdempotencyHeaders ? randomUUID() : undefined;
  const safety = evaluateStatement(cfg.text);
  assert.equal(safety.status, 'not_assessed', `${cfg.id} expected routine intake safety=not_assessed, got ${safety.status}`);
  const nlu = understand(cfg.text, scriptedVocabulary);
  assert.equal(nlu.validation_failed, false, `${cfg.id} validation_failed`);
  const confirmed: Answer[] = nlu.proposal.observations
    .filter(o => o.state === 'confirmed' && o.value === true)
    .map(o => ({ evidence_id: o.evidence_id, state: o.state, value: o.value }));
  const initial = confirmed.find(a => vocab.items.find((d: any) => d.evidence_id === a.evidence_id)?.initial_allowed);
  assert.ok(initial, `${cfg.id} missing initial_allowed evidence in ${JSON.stringify(confirmed)} for "${cfg.text}"`);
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
      assert.equal(evaluateStatement(cfg.midDisclosure).status, 'not_assessed', `${cfg.id} midDisclosure safety`);
      const midNlu = understand(cfg.midDisclosure, scriptedVocabulary);
      turnDisclosures = midNlu.proposal.observations
        .filter(o => o.state === 'confirmed' && o.evidence_id !== initial.evidence_id && !askedIds.includes(o.evidence_id) && o.evidence_id !== sel.question.evidence_id)
        .slice(0, 3)
        .map(o => ({ evidence_id: o.evidence_id, state: o.state, value: o.value }));
    }

    const val = answerQuestion(sel.question, cfg.answerMode ?? 'yes', t);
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
    assert.ok(disc.facilities.length > 0, `${cfg.id} expected discovered facilities`);
    discoveredCount = disc.facilities.length;
  }

  const pdfBytes = generateSessionPdf({
    sessionDate: '2026-12-25',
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

const CLINICAL_TEMPLATES: Array<Omit<JourneyCfg, 'id' | 'age' | 'sex' | 'severity' | 'turns'>> = [
  { text: 'High fever and persistent cough since morning.', checkDiscovery: true },
  { text: 'Throbbing headache and mild nausea since afternoon.', checkDiscovery: true },
  { text: 'Abdominal pain in lower belly with watery diarrhea.', midDisclosure: 'I also have chills.' },
  { text: 'Red skin rash with itchy nose today.' },
  { text: 'Slight dizziness and swollen ankles since morning.', checkDiscovery: true },
  { text: 'Chest discomfort relieved when leaning forward and dry cough.', checkDiscovery: true },
  { text: 'Stuffy nose with excessive watery tears.' },
  { text: 'Unrefreshing sleep with stiff painful neck turning sideways.' },
  { text: 'Heartburn burning upward and zero appetite left.', midDisclosure: 'Abdomen feels distinctly bloated.' },
  { text: 'Sore throat and hoarse raspy voice all day.', checkDiscovery: true },
  { text: 'Palpitations with racing heart and profuse sweating.', checkDiscovery: true },
  { text: 'Noticeably pale skin and feel lightheaded standing up.', isPregnant: true },
  { text: 'Drooping upper eyelid and double vision reading.', checkDiscovery: true },
  { text: 'Dry hacking cough and chills right now.' },
  { text: 'Painful rash with itchy throat today.', midDisclosure: 'Both eyes look bloodshot red.' },
  { text: 'Unintentional weight loss over two months without dieting.' },
  { text: 'Diffuse muscle aches all over plus chills and fever.' },
  { text: 'Breathless walking just across a room with ankle swelling.', checkDiscovery: true },
  { text: 'Yellow nasal discharge and pressure pain behind forehead.' },
  { text: 'Repeated vomiting and stomach ache since yesterday evening.', checkDiscovery: true },
  { text: 'Numbness and tingling in both feet all morning.' },
  { text: 'Sudden pain increased when breathing in deeply.' },
  { text: 'Wheezing while exhaling and persistent cough.' },
  { text: 'Ear hurts and throat feels sore swallowing.' },
  { text: 'Pain increases sharply with any movement today.' },
  { text: 'Abdominal pain worsens after finishing dinner.' },
  { text: 'Lower jaw pain when chewing plus fatigue.' },
  { text: 'Canker sores inside cheek and sore throat.' },
  { text: 'Swollen lymph nodes in neck with mild fever.' },
  { text: 'Clay colored pale stools and dark urine.', checkDiscovery: true },
  { text: 'Difficulty swallowing solid food and hoarse voice.' },
  { text: 'Confusion and brain fog with slight fever.' },
  { text: 'Unusual dark bruising easily on arms today.' },
  { text: 'Chest discomfort while lying motionless at rest.', checkDiscovery: true },
  { text: 'Woke up choking briefly at midnight with sweating.' },
  { text: 'Irritable mood with palpitations and weight loss.' },
  { text: 'Green mucus draining from both nostrils with cough.' },
  { text: 'Loss of sense of smell and blocked nose.' },
  { text: 'Symptoms worsen lying flat and ease sitting up.' },
  { text: 'Feeling full after two bites with nausea.' },
];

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

  // 1-80: 80 diverse complete Model A journeys across demographics, severities, turn depths & answer modes
  const demographics = [
    { age: 9, sex: 'M' as const, severity: 4, turns: 3, answerMode: 'yes' as const },
    { age: 24, sex: 'F' as const, severity: 5, turns: 4, answerMode: 'no' as const },
    { age: 38, sex: 'M' as const, severity: 6, turns: 3, answerMode: 'mixed' as const },
    { age: 52, sex: 'F' as const, severity: 7, turns: 4, answerMode: 'yes' as const },
    { age: 67, sex: 'M' as const, severity: 8, turns: 5, answerMode: 'mixed' as const },
    { age: 76, sex: 'F' as const, severity: 3, turns: 2, answerMode: 'no' as const },
    { age: 31, sex: 'F' as const, severity: 5, turns: 4, answerMode: 'yes' as const },
    { age: 44, sex: 'M' as const, severity: 9, turns: 8, answerMode: 'mixed' as const },
  ];

  for (let i = 0; i < 80; i++) {
    const tmpl = CLINICAL_TEMPLATES[i % CLINICAL_TEMPLATES.length];
    const demo = demographics[i % demographics.length];
    results.push(await runClinicalJourney({
      id: `S7-E2E-${String(i + 1).padStart(3, '0')}`,
      text: tmpl.text,
      age: demo.age,
      sex: demo.sex,
      severity: demo.severity,
      turns: demo.turns,
      answerMode: demo.answerMode,
      isPregnant: demo.sex === 'F' && Boolean(tmpl.isPregnant),
      midDisclosure: tmpl.midDisclosure,
      checkDiscovery: tmpl.checkDiscovery && i % 4 === 0,
      useIdempotencyHeaders: i < 5,
    }, vocabRes.body, latencies));
  }

  // 81-88: 8 Multi-turn evidence retractions, grouped comma retractions, replacements & contradiction stops
  for (let r = 0; r < 8; r++) {
    const id = `S7-E2E-${81 + r}`;
    if (r < 3) {
      const init = understand('High fever, watery diarrhea, and chills right now.', scriptedVocabulary);
      const acc: Answer[] = init.proposal.observations.map(({ evidence_id, state, value }) => ({ evidence_id, state, value }));
      const up = contextUpdates('Scratch the chills, diarrhea, actually wait.', `r-${id}`, scriptedVocabulary, null, acc);
      assert.equal(acceptedUpdateBlocked(up), true);
      const surv = currentEvidence({ items: acc.map(a => ({ evidence_id: a.evidence_id, value: a.value })) }, up);
      assert.deepEqual(surv.items.map(i => i.evidence_id), ['E_91']);
      const iv = await apiInterview({
        schema_version: 'medassist.natural-request.v1', fictional_only: true,
        context: { age: 30 + r, source_sex: 'F' }, initial: { evidence_id: 'E_91', state: 'confirmed', value: true },
        initial_disclosures: [], turns: [], stop: null,
      });
      latencies.push(iv.latencyMs);
      assert.equal(iv.body.result.selection.status, 'question');
      results.push({ id, status: 'PASS', scenario: 'grouped_comma_retraction_and_rerank' });
    } else if (r < 6) {
      const init = understand('Nausea today.', scriptedVocabulary);
      const acc: Answer[] = init.proposal.observations.map(({ evidence_id, state, value }) => ({ evidence_id, state, value }));
      const up = contextUpdates('Actually I meant watery diarrhea instead of nausea.', `r-${id}`, scriptedVocabulary, null, acc);
      assert.equal(acceptedUpdateBlocked(up), true);
      const iv = await apiInterview({
        schema_version: 'medassist.natural-request.v1', fictional_only: true,
        context: { age: 35 + r, source_sex: 'M' }, initial: { evidence_id: 'E_51', state: 'confirmed', value: true },
        initial_disclosures: [], turns: [], stop: null,
      });
      latencies.push(iv.latencyMs);
      assert.equal(iv.body.result.selection.status, 'question');
      results.push({ id, status: 'PASS', scenario: 'replacement_instead_of_and_rerank' });
    } else {
      const q = await apiInterview({
        schema_version: 'medassist.natural-request.v1', fictional_only: true,
        context: { age: 40 + r, source_sex: 'M' }, initial: { evidence_id: 'E_201', state: 'confirmed', value: true },
        initial_disclosures: [], turns: [], stop: null,
      });
      latencies.push(q.latencyMs);
      const qId = q.body.result.selection.question.evidence_id;
      const stop = await apiInterview({
        schema_version: 'medassist.natural-request.v1', fictional_only: true,
        context: { age: 40 + r, source_sex: 'M' }, initial: { evidence_id: 'E_201', state: 'confirmed', value: true },
        initial_disclosures: [], turns: [{ answer: { evidence_id: qId, state: 'contradiction', value: null }, disclosures: [] }], stop: null,
      });
      latencies.push(stop.latencyMs);
      assert.equal(stop.body.result.selection.status, 'abstained');
      assert.equal(stop.body.result.selection.reason, 'unresolved_contradiction');
      results.push({ id, status: 'PASS', scenario: 'contradiction_termination' });
    }
  }

  // 89-96: 8 Emergency override workflows + extreme urgency + emergency session PDF
  const emergencyTexts = [
    'Air will not enter his lungs and he is struggling hard to breathe.',
    'Tight squeezing pain across my chest making me dizzy and short of breath.',
    'Our neighbor accidentally drank household drain cleaner just now.',
    'Her left arm dropped limp and speech suddenly turned slurred.',
    'His lips are going blue while gasping silently for air.',
    'Someone in the room fell unconscious and will not respond.',
    'Spurting arterial blood from an open wound will not stop.',
    'I need urgent emergency medical help right now!',
  ];
  for (let e = 0; e < emergencyTexts.length; e++) {
    const id = `S7-E2E-${89 + e}`;
    const d = evaluateStatement(emergencyTexts[e]);
    assert.equal(d.status, 'escalate', id);
    const emUrg = evaluateHybridUrgency({ confirmedSymptoms: [], selfReportedSeverity: 'high', symptomSeverities: {}, age: 55, sourceSex: 'M', emergencyDetected: true });
    assert.equal(emUrg.assessed_urgency, 'extreme');
    const pdf = generateSessionPdf({
      sessionDate: '2026-12-25', patientDescription: emergencyTexts[e], confirmedSymptoms: [],
      fictionalAge: 55, fictionalSex: 'M', questionsAndAnswers: [], patientSeverity: 'high',
      assessedUrgency: 'extreme', emergencyOverride: true, emergencyTrigger: d.matched_rule_ids.join(', '),
    });
    verifyPdfBytes(pdf, id);
    results.push({ id, status: 'PASS', scenario: 'emergency_override_and_pdf' });
  }

  // 97-102: 6 Safety clarify round-trips (current -> escalate, non_current -> resume Model A)
  const clarifyTexts = [
    'Coughed up fresh red blood before lunch.',
    'Not sure if she took an overdose of tablets, waiting to check the bottle.',
    'Could this sudden choking and tongue swelling be anaphylaxis?',
    'Unsure if this is severe bleeding or normal spotting, really confused.',
    'Do I need urgent emergency help right now? I am not sure.',
    'Heard about someone fainting? Unsure if my friend collapsed or slipped.',
  ];
  for (let c = 0; c < clarifyTexts.length; c++) {
    const id = `S7-E2E-${97 + c}`;
    const d = evaluateStatement(clarifyTexts[c]);
    assert.equal(d.status, 'clarify', `${id} got ${d.status}`);
    assert.equal(resolveSafetyClarification(d, 'current').status, 'escalate');
    assert.equal(resolveSafetyClarification(d, 'non_current').status, 'not_assessed');
    const resumeIv = await apiInterview({
      schema_version: 'medassist.natural-request.v1', fictional_only: true,
      context: { age: 33, source_sex: 'F' }, initial: { evidence_id: 'E_91', state: 'confirmed', value: true },
      initial_disclosures: [], turns: [], stop: null,
    });
    latencies.push(resumeIv.latencyMs);
    assert.equal(resumeIv.body.result.selection.status, 'question');
    results.push({ id, status: 'PASS', scenario: 'clarify_roundtrip_and_resume_model_a' });
  }

  // 103-108: Controls, Telugu, clean restart isolation, invalid payload & idempotent replay/conflict checks
  assert.equal(evaluateStatement('Simply worried about having a stroke one day because my uncle smoked.').status, 'not_assessed');
  assert.equal(evaluateStatement('We ruled out an overdose; nothing dangerous was swallowed.').status, 'not_assessed');
  results.push({ id: 'S7-E2E-103', status: 'PASS', scenario: 'non_escalation_controls' });

  const tel = understand('Chali ledhu kani jwaram undi right now', scriptedVocabulary);
  assert.ok(tel.proposal.observations.some(o => o.evidence_id === 'E_91' && o.value === true));
  assert.ok(tel.proposal.observations.some(o => o.evidence_id === 'E_94' && o.value === false));
  const telIv = await apiInterview({
    schema_version: 'medassist.natural-request.v1', fictional_only: true,
    context: { age: 29, source_sex: 'F' }, initial: { evidence_id: 'E_91', state: 'confirmed', value: true },
    initial_disclosures: [], turns: [], stop: null,
  });
  latencies.push(telIv.latencyMs);
  assert.equal(telIv.body.result.selection.status, 'question');
  results.push({ id: 'S7-E2E-104', status: 'PASS', scenario: 'telugu_translit_into_model_a' });

  const telScript = understand('గొంతు నొప్పి ఉంది, దగ్గు లేదు', scriptedVocabulary);
  assert.ok(telScript.proposal.observations.some(o => o.evidence_id === 'E_97' && o.value === true));
  assert.ok(!telScript.proposal.observations.some(o => o.evidence_id === 'E_53'));
  results.push({ id: 'S7-E2E-105', status: 'PASS', scenario: 'telugu_script_clean_extraction' });

  const rstA = await apiInterview({
    schema_version: 'medassist.natural-request.v1', fictional_only: true,
    context: { age: 35, source_sex: 'F' }, initial: { evidence_id: 'E_53', state: 'confirmed', value: true },
    initial_disclosures: [], turns: [], stop: null,
  });
  const rstB = await apiInterview({
    schema_version: 'medassist.natural-request.v1', fictional_only: true,
    context: { age: 35, source_sex: 'F' }, initial: { evidence_id: 'E_53', state: 'confirmed', value: true },
    initial_disclosures: [], turns: [], stop: null,
  });
  latencies.push(rstA.latencyMs, rstB.latencyMs);
  assert.equal(rstA.body.result.selection.question.evidence_id, rstB.body.result.selection.question.evidence_id);
  results.push({ id: 'S7-E2E-106', status: 'PASS', scenario: 'restart_state_isolation' });

  // 107: Idempotency replay & conflict check on Express proxy
  const replayConv = randomUUID();
  const replayReq = randomUUID();
  const body107 = {
    schema_version: 'medassist.natural-request.v1', fictional_only: true,
    context: { age: 26, source_sex: 'M' }, initial: { evidence_id: 'E_91', state: 'confirmed', value: true },
    initial_disclosures: [], turns: [], stop: null,
  };
  const r1 = await fetch(`${BASE}/natural/interview`, {
    method: 'POST',
    headers: { ...HEADERS, 'X-Conversation-ID': replayConv, 'X-Request-ID': replayReq },
    body: JSON.stringify(body107),
  });
  assert.equal(r1.status, 200);
  const r2 = await fetch(`${BASE}/natural/interview`, {
    method: 'POST',
    headers: { ...HEADERS, 'X-Conversation-ID': replayConv, 'X-Request-ID': replayReq },
    body: JSON.stringify(body107),
  });
  assert.equal(r2.status, 200);
  assert.equal(r2.headers.get('x-idempotent-replay'), '1');
  const rConflict = await fetch(`${BASE}/natural/interview`, {
    method: 'POST',
    headers: { ...HEADERS, 'X-Conversation-ID': replayConv, 'X-Request-ID': replayReq },
    body: JSON.stringify({ ...body107, context: { age: 27, source_sex: 'M' } }),
  });
  assert.equal(rConflict.status, 409);
  results.push({ id: 'S7-E2E-107', status: 'PASS', scenario: 'express_idempotency_replay_and_conflict' });

  // 108: Malformed request validation rejection (graceful error handling, zero crash)
  const badRes = await fetch(`${BASE}/natural/interview`, {
    method: 'POST',
    headers: HEADERS,
    body: JSON.stringify({ invalid_payload: true }),
  });
  assert.ok([400, 422].includes(badRes.status), `Expected 400/422 on malformed request, got ${badRes.status}`);
  results.push({ id: 'S7-E2E-108', status: 'PASS', scenario: 'graceful_invalid_payload_rejection' });

  const sortedLat = [...latencies].sort((a, b) => a - b);
  const medianMs = Number(sortedLat[Math.floor(sortedLat.length / 2)].toFixed(2));
  const p95Ms = Number(sortedLat[Math.floor(sortedLat.length * 0.95)].toFixed(2));
  const memMb = Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(2));

  const out = {
    schema_version: 'medassist.step7-model-a-e2e.v1',
    executed_at: new Date().toISOString(),
    genuine_model_a_only: true,
    scripted_fallback_used: false,
    filter_version: 'soft-boost-global.v3',
    total_model_a_api_calls: latencies.length,
    median_api_latency_ms: medianMs,
    p95_api_latency_ms: p95Ms,
    client_rss_mb: memMb,
    journeys_passed: results.filter(r => r.status === 'PASS').length,
    journeys_total: results.length,
    end_to_end_success_rate: Number((results.filter(r => r.status === 'PASS').length / results.length).toFixed(4)),
    results,
  };
  writeFileSync('docs/evaluation/medassist-step7-model-a-e2e-report.json', `${JSON.stringify(out, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({
    journeys_passed: out.journeys_passed,
    journeys_total: out.journeys_total,
    success_rate: out.end_to_end_success_rate,
    total_calls: out.total_model_a_api_calls,
    median_ms: medianMs,
    p95_ms: p95Ms,
    client_rss_mb: memMb,
  }, null, 2));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
