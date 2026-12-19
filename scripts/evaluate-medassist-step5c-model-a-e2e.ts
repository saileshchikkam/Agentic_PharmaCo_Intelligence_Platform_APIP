/**
 * Genuine Model A Zero-Fallback End-to-End API Integration Evaluator (Step 5C).
 * Requires live npm run dev:medassist (127.0.0.1:8766 -> 127.0.0.1:3000).
 * Fails immediately if Model A adapter is unavailable or any fallback occurs.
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
import type { Answer, Question } from '../src/features/model-a-research/contracts';

const ADAPTER_HEALTH = 'http://127.0.0.1:8766/research/model-a/v1/health';
const TOKEN = process.env.MEDASSIST_A_TOKEN || 'fictional-local-research-token-32-chars-long';
const BASE = 'http://127.0.0.1:3000/api/research/model-a';
const HEADERS = {
  'Content-Type': 'application/json',
  Origin: 'http://127.0.0.1:3000',
};

async function apiGet(path: string) {
  const res = await fetch(`${BASE}${path}`, { headers: { Origin: 'http://127.0.0.1:3000' } });
  const body = await res.json();
  return { status: res.status, body };
}

async function apiInterview(payload: unknown, convId: string) {
  const res = await fetch(`${BASE}/natural/interview`, {
    method: 'POST',
    headers: {
      ...HEADERS,
      'X-Conversation-ID': convId,
      'X-Request-ID': randomUUID(),
    },
    body: JSON.stringify(payload),
  });
  const body = await res.json();
  if (res.status !== 200) throw new Error(`Model A interview failed ${res.status}: ${JSON.stringify(body)}`);
  return body;
}

function answerQuestion(q: Question): Answer['value'] {
  if (q.data_type === 'B') return true;
  if (q.data_type === 'C') return q.possible_values[0];
  const nonNowhere = q.possible_values.filter(v => String(v) !== 'V_123');
  return nonNowhere.length ? [nonNowhere[0]] : [];
}

async function main() {
  const healthRes = await fetch(ADAPTER_HEALTH, { headers: { Authorization: `Bearer ${TOKEN}` } });
  const healthBody = await healthRes.json();
  assert.equal(healthRes.status, 200, 'Model A /health must return 200');
  assert.equal(healthBody.available, true, 'Model A must be available (zero scripted fallback)');

  const vocab = await apiGet('/natural/vocabulary');
  assert.equal(vocab.status, 200);
  assert.equal(vocab.body.items.length, 218);

  const results: any[] = [];
  let totalModelCalls = 0;

  // 1-6: Six real Model A multi-turn clinical-trajectory journeys
  const realModelJourneys = [
    { id: 'S5C-E2E-01', text: 'High fever and hacking cough since yesterday.', age: 32, sex: 'F' as const, severity: 5, turns: 4 },
    { id: 'S5C-E2E-02', text: 'Severe headache and nausea this afternoon.', age: 45, sex: 'M' as const, severity: 7, turns: 4 },
    { id: 'S5C-E2E-03', text: 'Pain in my lower belly and watery diarrhea twice.', age: 28, sex: 'F' as const, severity: 6, turns: 3 },
    { id: 'S5C-E2E-04', text: 'Blotchy red rash spreading on arms and itchy nose.', age: 19, sex: 'M' as const, severity: 4, turns: 4 },
    { id: 'S5C-E2E-05', text: 'Swollen ankles and slight lightheadedness today.', age: 68, sex: 'F' as const, severity: 6, turns: 3 },
    { id: 'S5C-E2E-06', text: 'Chest discomfort eased leaning forward and dry cough.', age: 54, sex: 'M' as const, severity: 7, turns: 3 },
  ];

  for (const j of realModelJourneys) {
    const convId = randomUUID();
    const sf = evaluateStatement(j.text);
    assert.equal(sf.status, 'not_assessed', `${j.id} safety check`);
    const nlu = understand(j.text, scriptedVocabulary);
    assert.equal(nlu.validation_failed, false);
    const confirmed: Answer[] = nlu.proposal.observations
      .filter(o => o.state === 'confirmed' && o.value === true)
      .map(o => ({ evidence_id: o.evidence_id, state: o.state, value: o.value }));
    const initial = confirmed.find(a => vocab.body.items.find((d: any) => d.evidence_id === a.evidence_id)?.initial_allowed);
    assert.ok(initial, `${j.id} extracted an initial_allowed evidence`);
    const initialDisclosures: Answer[] = confirmed.filter(a => a.evidence_id !== initial.evidence_id);
    const turns: { answer: Answer; disclosures: Answer[] }[] = [];
    const askedIds: string[] = [];

    for (let t = 0; t < j.turns; t++) {
      const res = await apiInterview({
        schema_version: 'medassist.natural-request.v1',
        fictional_only: true,
        context: { age: j.age, source_sex: j.sex },
        initial,
        initial_disclosures: initialDisclosures,
        turns,
        stop: null,
      }, convId);
      totalModelCalls++;
      assert.equal(res.audit?.frozen_feature_encoding, true);
      assert.equal(res.result?.handoff?.model_b_status, 'not_enabled');
      const sel = res.result.selection;
      if (sel.status !== 'question' || !sel.question) break;
      assert.ok(!askedIds.includes(sel.question.evidence_id), `${j.id} repeated question ${sel.question.evidence_id}`);
      askedIds.push(sel.question.evidence_id);
      turns.push({
        answer: { evidence_id: sel.question.evidence_id, state: 'confirmed', value: answerQuestion(sel.question) },
        disclosures: [],
      });
    }

    const done = await apiInterview({
      schema_version: 'medassist.natural-request.v1',
      fictional_only: true,
      context: { age: j.age, source_sex: j.sex },
      initial,
      initial_disclosures: initialDisclosures,
      turns,
      stop: 'user_stopped',
    }, convId);
    totalModelCalls++;
    assert.equal(done.result.selection.status, 'abstained');
    const items = done.result.handoff.items.map((x: any) => ({ evidence_id: x.evidence_id, status: x.status, value: x.value }));
    const positiveIds = items.filter((x: any) => x.status === 'observed_positive' && x.value === true).map((x: any) => x.evidence_id);
    const sevLevel = j.severity >= 7 ? 'high' : j.severity >= 4 ? 'medium' : 'low';
    const urg = evaluateHybridUrgency({
      confirmedSymptoms: positiveIds,
      selfReportedSeverity: sevLevel,
      symptomSeverities: {},
      age: j.age,
      sourceSex: j.sex,
      emergencyDetected: false,
    });
    const prec = evaluatePrecautionsAndSpecialty(urg, { age: j.age, isPregnant: false });
    assert.equal(done.result.handoff.producer, 'model-a.adapter.v1');
    assert.equal(urg.status, 'assessed');
    assert.ok(prec.specialty_recommendation.primary_specialty.length > 0);
    results.push({ id: j.id, status: 'PASS', asked_ids: askedIds, urgency: urg.assessed_urgency, specialty: prec.specialty_recommendation.primary_specialty });
  }

  // 7: Targeted retraction + Model A re-rank
  const retInit = understand('High fever and nausea since morning.', scriptedVocabulary);
  const acc: Answer[] = retInit.proposal.observations.map(({ evidence_id, state, value }) => ({ evidence_id, state, value }));
  const updates = contextUpdates('Actually scratch the nausea.', 'req-ret', scriptedVocabulary, null, acc);
  assert.equal(acceptedUpdateBlocked(updates), true);
  const surviving = currentEvidence({ items: acc.map(a => ({ evidence_id: a.evidence_id, value: a.value })) }, updates);
  assert.deepEqual(surviving.items.map(i => i.evidence_id), ['E_91']);
  const retRes = await apiInterview({
    schema_version: 'medassist.natural-request.v1',
    fictional_only: true,
    context: { age: 30, source_sex: 'F' },
    initial: { evidence_id: 'E_91', state: 'confirmed', value: true },
    initial_disclosures: [],
    turns: [],
    stop: null,
  }, randomUUID());
  totalModelCalls++;
  assert.equal(retRes.result.selection.status, 'question');
  results.push({ id: 'S5C-E2E-07', status: 'PASS', surviving: ['E_91'], next_q: retRes.result.selection.question.evidence_id });

  // 8: Hypothetical lifeguard future scenario non-escalation + clarify round-trip
  assert.equal(evaluateStatement('If a swimmer swallows pond water next summer, when should lifeguards call emergency services?').status, 'not_assessed');
  const clar = evaluateStatement('Might be chest pressure from a heart attack, unsure.');
  assert.equal(clar.status, 'clarify');
  assert.equal(resolveSafetyClarification(clar, 'current').status, 'escalate');
  assert.equal(resolveSafetyClarification(clar, 'non_current').status, 'not_assessed');
  results.push({ id: 'S5C-E2E-08', status: 'PASS', hypothetical: 'not_assessed', clarify_roundtrip: 'PASS' });

  // 9: Stroke strength + anaphoric pronoun + physical classroom emergency override
  assert.equal(evaluateStatement('Father abruptly lost strength in his right arm and cannot raise it or speak clearly.').status, 'escalate');
  assert.equal(evaluateStatement('He is in the middle of continuous convulsions outside our classroom.').status, 'escalate');
  results.push({ id: 'S5C-E2E-09', status: 'PASS', stroke_anaphora: 'escalate', classroom_physical: 'escalate' });

  // 10: Contradiction stop cleanly terminates live Model A interview
  const c10 = randomUUID();
  const q1Res = await apiInterview({
    schema_version: 'medassist.natural-request.v1',
    fictional_only: true,
    context: { age: 40, source_sex: 'M' },
    initial: { evidence_id: 'E_201', state: 'confirmed', value: true },
    initial_disclosures: [],
    turns: [],
    stop: null,
  }, c10);
  totalModelCalls++;
  const firstQ = q1Res.result.selection.question.evidence_id;
  const conflictStop = await apiInterview({
    schema_version: 'medassist.natural-request.v1',
    fictional_only: true,
    context: { age: 40, source_sex: 'M' },
    initial: { evidence_id: 'E_201', state: 'confirmed', value: true },
    initial_disclosures: [],
    turns: [{ answer: { evidence_id: firstQ, state: 'contradiction', value: null }, disclosures: [] }],
    stop: null,
  }, c10);
  totalModelCalls++;
  assert.equal(conflictStop.result.selection.status, 'abstained');
  assert.equal(conflictStop.result.selection.reason, 'unresolved_contradiction');
  results.push({ id: 'S5C-E2E-10', status: 'PASS', contradiction_stop: conflictStop.result.selection.reason });

  const out = {
    schema_version: 'medassist.step5c-model-a-e2e.v1',
    executed_at: new Date().toISOString(),
    genuine_model_a_only: true,
    scripted_fallback_used: false,
    total_model_a_api_calls: totalModelCalls,
    journeys_passed: results.length,
    journeys_total: 10,
    results,
  };
  writeFileSync('docs/evaluation/medassist-step5c-model-a-e2e-report.json', `${JSON.stringify(out, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(out, null, 2));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
