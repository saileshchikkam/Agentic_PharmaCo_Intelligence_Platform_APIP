/**
 * Phase 2E Frozen 66-Journey Strict Model A + BGE Semantic Fusion E2E Evaluator.
 * Requires live `MEDASSIST_REQUIRE_SEMANTIC_NLU=1 node scripts/start-medassist-research.mjs`
 * (FastAPI Model A 127.0.0.1:8766 -> Express 127.0.0.1:3000).
 *
 * Strictly zero Scripted Demo fallback and zero modifications to frozen journeys.json after creation.
 */
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { evaluateStatement } from '../src/features/medassist-safety/safety';
import { contextUpdates, currentEvidence, acceptedUpdateBlocked } from '../src/features/medassist-conversation/evidence-state';
import { generateSessionPdf } from '../src/features/medassist-conversation/pdf-export';
import { generatePrecautionsPdf } from '../src/features/medassist-conversation/PrecautionsPdfGenerator';
import { generateSimplifiedPrecautions } from '../src/features/medassist-precautions/simplified-precautions';
import { evaluateHybridUrgency } from '../src/features/medassist-severity/urgency-engine';
import { evaluatePrecautionsAndSpecialty } from '../src/features/medassist-precautions';
import type { Answer, Question } from '../src/features/model-a-research/contracts';
import type { NaturalVocabulary } from '../src/features/medassist-conversation/natural';

const BASE = 'http://127.0.0.1:3000/api/research/model-a';
const FAC_URL = 'http://127.0.0.1:3000/api/research/medassist/facilities';
const ADAPTER_HEALTH = 'http://127.0.0.1:8766/research/model-a/v1/health';
const TOKEN = process.env.MEDASSIST_A_TOKEN || 'fictional-local-research-token-32-chars-long';
const HEADERS = { 'Content-Type': 'application/json', Origin: 'http://127.0.0.1:3000' };
const QUARANTINED = new Set(['E_37', 'E_69', 'E_87', 'E_118', 'E_123']);

function pct(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  return Number(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))].toFixed(2));
}

function answerQuestion(q: Question, mode: 'yes' | 'no' | 'mixed', stepIdx: number): Answer['value'] {
  if (q.data_type === 'B') return mode === 'yes' ? true : mode === 'no' ? false : stepIdx % 2 === 0;
  if (q.data_type === 'C') return q.possible_values[stepIdx % q.possible_values.length];
  const valid = q.possible_values.filter(v => String(v) !== 'V_123');
  return valid.length ? [valid[stepIdx % valid.length]] : [];
}

function parseE2eArgs() {
  const args = process.argv.slice(2);
  let inPath = 'models/medassist_ai/evaluation/phase2e-e2e-journeys-v1/journeys.json';
  let shaPath = 'models/medassist_ai/evaluation/phase2e-e2e-journeys-v1/journeys.sha256';
  let outPath = 'docs/evaluation/medassist-phase2e-e2e-report.json';
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--in' && args[i + 1]) inPath = args[++i];
    else if (args[i] === '--sha' && args[i + 1]) shaPath = args[++i];
    else if (args[i] === '--out' && args[i + 1]) outPath = args[++i];
  }
  return { inPath, shaPath, outPath };
}

async function main() {
  const { inPath, shaPath, outPath } = parseE2eArgs();
  const tAll0 = performance.now();
  const journeyBytes = readFileSync(inPath);
  const expectedSha = readFileSync(shaPath, 'utf8').trim().toUpperCase();
  const actualSha = createHash('sha256').update(journeyBytes).digest('hex').toUpperCase();
  assert.equal(actualSha, expectedSha, 'Frozen E2E journeys SHA-256 mismatch!');
  const dataset = JSON.parse(journeyBytes.toString('utf8'));
  const journeys: any[] = dataset.journeys;

  // Verify Model A FastAPI adapter health + Strict Semantic health
  const adRes = await fetch(ADAPTER_HEALTH, { headers: { Authorization: `Bearer ${TOKEN}` } });
  assert.equal(adRes.status, 200, 'Model A adapter health failed');
  const adHealth = await adRes.json() as any;
  assert.equal(adHealth.available, true);
  assert.equal(adHealth.campaign_id, 'campaign-2026-v1');

  const vocabRes = await fetch(`${BASE}/natural/vocabulary`, { headers: { Origin: 'http://127.0.0.1:3000' } });
  assert.equal(vocabRes.status, 200, 'Vocabulary load failed');
  const vocab = await vocabRes.json() as NaturalVocabulary;

  const hRes = await fetch(`${BASE}/language/health?warmup=1`, { headers: { Origin: 'http://127.0.0.1:3000' } });
  assert.equal(hRes.status, 200, 'Language health failed');
  const langHealth = await hRes.json() as any;
  assert.equal(langHealth.fusion_active, true, 'Semantic fusion must be active');
  assert.equal(langHealth.worker_ready, true, 'BGE worker must be ready');
  assert.equal(langHealth.checksums_valid, true, 'BGE checksums must be valid');
  assert.equal(langHealth.strict_mode, true, 'MEDASSIST_REQUIRE_SEMANTIC_NLU=1 strict mode must be enabled');

  const extractLatencies: number[] = [];
  const interviewLatencies: number[] = [];
  const journeyLatencies: number[] = [];
  const results: Array<{
    id: string;
    style: string;
    body_system: string;
    kind: string;
    passed: boolean;
    reason: string | null;
    extracted_ids: string[];
    extraction_method: string | null;
    semantic_fusion: string | null;
    questions_asked: number;
    assessed_severity: string | null;
    hospital_provider_status: string | null;
    session_pdf_bytes: number | null;
    precautions_pdf_pages: number | null;
  }> = [];

  for (const j of journeys) {
    const tJ0 = performance.now();
    let passed = true;
    let failureReason: string | null = null;
    let extractedIds: string[] = [];
    let xMethod: string | null = null;
    let xFusion: string | null = null;
    let questionsAsked = 0;
    let assessedSeverity: string | null = null;
    let hospitalStatus: string | null = null;
    let sessionPdfBytes: number | null = null;
    let precPdfPages: number | null = null;

    try {
      const tEx0 = performance.now();
      const exRes = await fetch(`${BASE}/natural/extract`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({
          schema_version: 'medassist.natural-extract-request.v2',
          fictional_only: true,
          text: j.text,
          question_id: null,
          prior_context: [],
        }),
      });
      extractLatencies.push(performance.now() - tEx0);
      xMethod = exRes.headers.get('X-Extraction-Method');
      xFusion = exRes.headers.get('X-Semantic-Fusion');

      let navContract: any = null;
      if (j.kind === 'emergency_override') {
        assert.equal(exRes.status, 409, `${j.id} expected HTTP 409 SAFETY_ESCALATION, got ${exRes.status}`);
        const exBody = await exRes.json() as any;
        assert.equal(exBody.error, 'SAFETY_ESCALATION');
        assert.equal(exBody.safety?.status, 'escalate');
        assessedSeverity = 'extreme';

        const urg = evaluateHybridUrgency({
          confirmedSymptoms: [],
          selfReportedSeverity: j.reported_severity,
          symptomSeverities: {},
          age: j.age,
          sourceSex: j.sex,
          emergencyDetected: true,
        });
        const prec = evaluatePrecautionsAndSpecialty(urg, { age: j.age, isPregnant: Boolean(j.is_pregnant) });
        navContract = prec.facility_navigation_contract;
        if (j.check_precautions_pdf) {
          const simp = generateSimplifiedPrecautions(urg, prec, { age: j.age });
          const pdf = generatePrecautionsPdf({
            sessionDate: '2026-12-28',
            sessionReference: j.id,
            age: j.age,
            biologicalSex: j.sex,
            reportedSeverity: j.reported_severity,
            assessedSeverity: urg.assessed_urgency || 'extreme',
            emergencyOverride: true,
            confirmedSymptoms: [],
            precautions: simp,
          });
          assert.equal(pdf.pageCount, 1);
          assert.ok(new TextDecoder().decode(pdf.bytes.slice(0, 8)).startsWith('%PDF-1.4'));
          precPdfPages = pdf.pageCount;
        }
      } else if (j.kind === 'oos_or_clarify') {
        assert.equal(exRes.status, 200, `${j.id} expected HTTP 200, got ${exRes.status}`);
        const prop = await exRes.json() as any;
        assert.equal(xFusion, 'active', `${j.id} expected active semantic fusion`);
        extractedIds = prop.observations.map((o: any) => o.evidence_id);
        const pos = prop.observations.filter((o: any) => o.state === 'confirmed' && o.value === true);
        assert.equal(pos.length, 0, `${j.id} OOS/ambiguous input leaked positive evidence: ${JSON.stringify(pos)}`);
        assert.equal(evaluateStatement(j.text).status, 'not_assessed');
      } else {
        assert.equal(exRes.status, 200, `${j.id} expected HTTP 200, got ${exRes.status}`);
        assert.equal(xFusion, 'active', `${j.id} expected X-Semantic-Fusion: active`);
        const prop = await exRes.json() as any;
        const confirmed = prop.observations
          .filter((o: any) => o.state === 'confirmed' && o.value === true)
          .map((o: any) => ({ evidence_id: o.evidence_id, state: o.state, value: o.value }));
        extractedIds = confirmed.map((c: any) => c.evidence_id);
        for (const eid of extractedIds) {
          assert.ok(!QUARANTINED.has(eid), `${j.id} leaked quarantined field ${eid}`);
        }
        if (j.expected_initial_any_eids?.length) {
          const hitExpected = extractedIds.some((id: string) => j.expected_initial_any_eids.includes(id));
          assert.ok(hitExpected, `${j.id} extracted ${JSON.stringify(extractedIds)}, expected overlap with ${JSON.stringify(j.expected_initial_any_eids)}`);
        }

        // Verify valid initial_allowed symptom exists for Model A
        const initial = confirmed.find((a: Answer) => vocab.items.find(d => d.evidence_id === a.evidence_id)?.initial_allowed);
        assert.ok(initial, `${j.id} had no initial_allowed confirmed symptom in ${JSON.stringify(confirmed)}`);
        let disclosures: Answer[] = confirmed.filter((a: Answer) => a.evidence_id !== initial.evidence_id);

        if (j.kind === 'correction_retraction' && j.mid_retraction_text && j.mid_retraction_eid) {
          assert.ok(extractedIds.includes(j.mid_retraction_eid), `${j.id} retraction target ${j.mid_retraction_eid} not initially extracted`);
          const upds = contextUpdates(j.mid_retraction_text, `${j.id}-ret`, vocab, null, [initial, ...disclosures]);
          const eff = currentEvidence({ items: [initial, ...disclosures] }, upds);
          assert.ok(acceptedUpdateBlocked(upds), `${j.id} expected acceptedUpdateBlocked=true`);
          assert.ok(!eff.items.some(i => i.evidence_id === j.mid_retraction_eid), `${j.id} failed to hold out retracted ${j.mid_retraction_eid}`);
          disclosures = disclosures.filter(d => d.evidence_id !== j.mid_retraction_eid);
        }

        const turns: Array<{ answer: Answer; disclosures: Answer[] }> = [];
        const asked: string[] = [];
        const qaLog: Array<{ question: string; answer: string }> = [];
        for (let step = 0; step < j.turns; step++) {
          const tInt0 = performance.now();
          const intRes = await fetch(`${BASE}/natural/interview`, {
            method: 'POST',
            headers: HEADERS,
            body: JSON.stringify({
              schema_version: 'medassist.natural-request.v1',
              fictional_only: true,
              context: { age: j.age, source_sex: j.sex },
              initial,
              initial_disclosures: disclosures,
              turns,
              stop: null,
            }),
          });
          interviewLatencies.push(performance.now() - tInt0);
          assert.equal(intRes.status, 200, `${j.id} interview HTTP ${intRes.status}`);
          const body = await intRes.json() as any;
          assert.equal(body.audit?.filter_version, 'soft-boost-global.v3');
          assert.equal(body.result?.handoff?.producer, 'model-a.adapter.v1');
          assert.equal(body.result?.handoff?.model_b_status, 'not_enabled');
          const sel = body.result.selection;
          if (sel.status !== 'question' || !sel.question) break;
          assert.ok(!asked.includes(sel.question.evidence_id), `${j.id} Model A repeated ${sel.question.evidence_id}`);
          assert.ok(!QUARANTINED.has(sel.question.evidence_id), `${j.id} Model A asked quarantined ${sel.question.evidence_id}`);
          asked.push(sel.question.evidence_id);
          questionsAsked++;
          const val = answerQuestion(sel.question, j.answer_mode || 'no', step);
          qaLog.push({ question: sel.question.question_en, answer: String(val) });
          turns.push({ answer: { evidence_id: sel.question.evidence_id, state: 'confirmed', value: val }, disclosures: [] });
        }

        const tFin0 = performance.now();
        const finRes = await fetch(`${BASE}/natural/interview`, {
          method: 'POST',
          headers: HEADERS,
          body: JSON.stringify({
            schema_version: 'medassist.natural-request.v1',
            fictional_only: true,
            context: { age: j.age, source_sex: j.sex },
            initial,
            initial_disclosures: disclosures,
            turns,
            stop: j.turns >= 8 ? null : 'user_stopped',
          }),
        });
        interviewLatencies.push(performance.now() - tFin0);
        assert.equal(finRes.status, 200);
        const finBody = await finRes.json() as any;
        assert.equal(finBody.result.selection.status, 'abstained');

        const positiveIds = finBody.result.handoff.items
          .filter((x: any) => x.status === 'observed_positive' && x.value === true)
          .map((x: any) => x.evidence_id);

        const urg = evaluateHybridUrgency({
          confirmedSymptoms: positiveIds,
          selfReportedSeverity: j.reported_severity,
          symptomSeverities: {},
          age: j.age,
          sourceSex: j.sex,
          emergencyDetected: false,
        });
        assert.equal(urg.status, 'assessed');
        assessedSeverity = urg.assessed_urgency || j.reported_severity;

        const prec = evaluatePrecautionsAndSpecialty(urg, { age: j.age, isPregnant: Boolean(j.is_pregnant) });
        assert.ok(prec.specialty_recommendation.primary_specialty_name.length > 0);
        navContract = prec.facility_navigation_contract;
        const simp = generateSimplifiedPrecautions(urg, prec, { age: j.age });

        if (j.check_precautions_pdf) {
          const labels = positiveIds.map((id: string) => vocab.items.find(d => d.evidence_id === id)?.question_en ?? id);
          const pPdf = generatePrecautionsPdf({
            sessionDate: '2026-12-28',
            sessionReference: j.id,
            age: j.age,
            biologicalSex: j.sex,
            reportedSeverity: j.reported_severity,
            assessedSeverity: assessedSeverity || 'unable_to_assess',
            emergencyOverride: Boolean(urg.emergency_override),
            confirmedSymptoms: labels,
            precautions: simp,
          });
          assert.equal(pPdf.pageCount, 1);
          assert.ok(new TextDecoder().decode(pPdf.bytes.slice(0, 8)).startsWith('%PDF-1.4'));
          precPdfPages = pPdf.pageCount;
        }

        if (j.check_session_pdf) {
          const sBytes = generateSessionPdf({
            sessionDate: '2026-12-28',
            patientDescription: j.text,
            confirmedSymptoms: positiveIds.map((id: string) => `${id}: ${vocab.items.find(d => d.evidence_id === id)?.question_en ?? id}`),
            fictionalAge: j.age,
            fictionalSex: j.sex,
            questionsAndAnswers: qaLog,
            patientSeverity: j.reported_severity,
            symptomSeverities: {},
            assessedUrgency: urg.assessed_urgency,
            urgencyRationale: urg.navigation_requirements?.rationale,
            emergencyOverride: Boolean(urg.emergency_override),
            emergencyTrigger: urg.emergency_trigger || undefined,
            riskFactors: urg.relevant_risk_factors,
            recommendedSpecialty: {
              primary: prec.specialty_recommendation.primary_specialty_name,
              alternative: prec.specialty_recommendation.alternative_specialty_name || undefined,
              rationale: prec.specialty_recommendation.rationale,
            },
            precautions: {
              timeframe: prec.urgency_guidance.recommended_timeframe,
              whatToDo: [...prec.urgency_guidance.immediate_actions, ...prec.symptom_precautions.flatMap(p => p.guidance)],
              whatToAvoid: [...prec.urgency_guidance.what_to_avoid, ...prec.symptom_precautions.flatMap(p => p.what_to_avoid)],
              warningSigns: prec.symptom_precautions.flatMap(p => p.warning_signs),
            },
          });
          const raw = new TextDecoder().decode(sBytes);
          assert.ok(raw.startsWith('%PDF-1.4') && raw.includes('%%EOF'));
          sessionPdfBytes = sBytes.length;
        }
      }

      if (j.check_hospital_fallback && navContract) {
        const facRes = await fetch(FAC_URL, {
          method: 'POST',
          headers: HEADERS,
          body: JSON.stringify({
            schema_version: 'medassist.facility-discovery-request.v1',
            consent_granted: true,
            manual_location: 'Bengaluru',
            navigation_contract: navContract,
          }),
        });
        assert.equal(facRes.status, 200);
        const facBody = await facRes.json() as any;
        hospitalStatus = String(facBody.provider_status ?? facBody.provider ?? 'unknown');
      }
    } catch (err: any) {
      passed = false;
      failureReason = String(err?.message || err);
    }

    journeyLatencies.push(performance.now() - tJ0);
    results.push({
      id: j.id,
      style: j.style,
      body_system: j.body_system,
      kind: j.kind,
      passed,
      reason: failureReason,
      extracted_ids: extractedIds,
      extraction_method: xMethod,
      semantic_fusion: xFusion,
      questions_asked: questionsAsked,
      assessed_severity: assessedSeverity,
      hospital_provider_status: hospitalStatus,
      session_pdf_bytes: sessionPdfBytes,
      precautions_pdf_pages: precPdfPages,
    });
  }

  const passCount = results.filter(r => r.passed).length;
  const byStyle = Object.fromEntries(['L1', 'L2', 'L3'].map(st => {
    const sub = results.filter(r => r.style === st);
    const p = sub.filter(r => r.passed).length;
    return [st, { passed: p, total: sub.length, rate_pct: Number(((p / sub.length) * 100).toFixed(2)) }];
  }));
  const exSorted = [...extractLatencies].sort((a, b) => a - b);
  const intSorted = [...interviewLatencies].sort((a, b) => a - b);
  const jSorted = [...journeyLatencies].sort((a, b) => a - b);

  const report = {
    schema_version: 'medassist.phase2e-e2e-report.v1',
    executed_at: new Date().toISOString(),
    journeys_sha256: expectedSha,
    strict_semantic_nlu: true,
    genuine_model_a_campaign: 'campaign-2026-v1',
    filter_version: 'soft-boost-global.v3',
    scripted_fallback_used: false,
    total_journeys: results.length,
    passed_journeys: passCount,
    failed_journeys: results.length - passCount,
    success_rate_pct: Number(((passCount / results.length) * 100).toFixed(2)),
    by_style: byStyle,
    total_model_a_calls: interviewLatencies.length,
    latency_ms: {
      extract: { p50: pct(exSorted, 0.5), p95: pct(exSorted, 0.95), p99: pct(exSorted, 0.99) },
      model_a_interview: { p50: pct(intSorted, 0.5), p95: pct(intSorted, 0.95), p99: pct(intSorted, 0.99) },
      complete_journey: { p50: pct(jSorted, 0.5), p95: pct(jSorted, 0.95), p99: pct(jSorted, 0.99) },
    },
    duration_ms: Number((performance.now() - tAll0).toFixed(2)),
    rss_memory_mb: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(2)),
    failures: results.filter(r => !r.passed),
    results,
  };

  writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({
    total_journeys: report.total_journeys,
    passed_journeys: report.passed_journeys,
    success_rate_pct: report.success_rate_pct,
    by_style: report.by_style,
    total_model_a_calls: report.total_model_a_calls,
    latency_ms: report.latency_ms,
    failures: report.failures.map(f => ({ id: f.id, style: f.style, reason: f.reason })),
  }, null, 2));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
