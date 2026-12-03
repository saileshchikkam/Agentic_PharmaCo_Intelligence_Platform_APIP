/**
 * Integrity and reproducibility verification test for MedAssist Step 2 independent evaluation.
 * Verifies frozen suite SHA-256, non-overlap with prior suites, 218 active + 5 quarantined schema
 * alignment, and that evaluation-report.json matches unchanged current baseline execution.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { evaluateStatement } from '../src/features/medassist-safety/safety';
import { understand } from '../src/features/medassist-conversation/understanding';
import { scriptedVocabulary } from '../src/features/medassist-conversation/scripted';

const ROOT = 'models/medassist_ai/evaluation/step2-independent-v1';

test('Step 2 frozen suite checksum matches suite.sha256', () => {
  const bytes = readFileSync(`${ROOT}/suite.json`);
  const expected = readFileSync(`${ROOT}/suite.sha256`, 'utf8').split(/\s+/)[0];
  const actual = createHash('sha256').update(bytes).digest('hex');
  assert.equal(actual, expected);
  const suite = JSON.parse(bytes.toString('utf8'));
  assert.equal(suite.fictional_only, true);
  assert.equal(suite.clinical_labels, false);
  assert.equal(suite.counts.coverage_218_cases, 218);
  assert.equal(suite.counts.total_cases, 348);
});

test('Step 2 suite has zero verbatim utterance overlap with prior suites and covers 218 active IDs', () => {
  const suite = JSON.parse(readFileSync(`${ROOT}/suite.json`, 'utf8'));
  const prior = new Set<string>();
  const addPrior = (t: string) => prior.add(t.trim().toLowerCase());

  for (const c of JSON.parse(readFileSync('models/medassist_ai/evaluation/symptom-understanding-v1/suite.json', 'utf8')).cases ?? []) addPrior(c.text);
  for (const c of JSON.parse(readFileSync('models/medassist_ai/evaluation/natural-symptom-understanding-v2/suite.json', 'utf8')).cases ?? []) addPrior(c.text);
  const s1 = JSON.parse(readFileSync('models/medassist_ai/evaluation/step1-independent-v1/suite.json', 'utf8'));
  for (const c of [...(s1.safety_cases ?? []), ...(s1.nlu_cases ?? [])]) addPrior(c.text);

  const texts: string[] = [
    ...suite.nlu_cases.map((c: any) => c.text),
    ...suite.coverage_218_cases.filter((c: any) => c.mode === 'free_text').map((c: any) => c.text),
    ...suite.safety_cases.map((c: any) => c.text),
    ...suite.state_lifecycle_cases.flatMap((c: any) => [c.initial_text, c.followup_text]),
  ];
  for (const t of texts) {
    assert.equal(prior.has(t.trim().toLowerCase()), false, `Unexpected overlap with prior suite: ${t}`);
  }
  assert.equal(new Set(texts.map(t => t.trim().toLowerCase())).size, texts.length);

  const metadata = JSON.parse(readFileSync('models/medassist_ai/docs/symptom-schema-metadata.json', 'utf8'));
  const activeIds = new Set(metadata.items.filter((x: any) => !x.quarantined).map((x: any) => x.evidence_id));
  const coveredIds = new Set(suite.coverage_218_cases.map((c: any) => c.evidence_id));
  assert.deepEqual([...coveredIds].sort(), [...activeIds].sort());
});

test('Step 2 evaluation-report.json reproduces unchanged baseline counts and TS/Python safety parity', () => {
  const suite = JSON.parse(readFileSync(`${ROOT}/suite.json`, 'utf8'));
  const report = JSON.parse(readFileSync(`${ROOT}/evaluation-report.json`, 'utf8'));
  const expectedSha = readFileSync(`${ROOT}/suite.sha256`, 'utf8').split(/\s+/)[0];

  assert.equal(report.suite_sha256, expectedSha);
  assert.equal(report.implementation_modified, false);
  assert.deepEqual(report.summary.coverage_218.quarantined_leaks, []);

  // Re-verify safety parity & counts directly against current unchanged code
  const pyBin = process.env.PYTHON_EXECUTABLE || 'C:\\apip_research\\python312\\python.exe';
  const pyInputs = suite.safety_cases.map((c: any) => c.text);
  const pyRes = spawnSync(
    pyBin,
    ['-c', 'import json,sys; from models.medassist_ai.safety.provisional import ProvisionalSafety; g=ProvisionalSafety(); print(json.dumps([g.check(t)["status"] for t in json.loads(sys.stdin.read())]))'],
    { input: JSON.stringify(pyInputs), encoding: 'utf8' }
  );
  assert.equal(pyRes.status, 0, pyRes.stderr);
  const pyStatuses = JSON.parse(pyRes.stdout.trim()) as string[];

  let tsPyParity = 0;
  let escalated = 0;
  for (let i = 0; i < suite.safety_cases.length; i++) {
    const c = suite.safety_cases[i];
    const d = evaluateStatement(c.text);
    if (d.status === pyStatuses[i]) tsPyParity++;
    if (c.expected_status === 'escalate' && d.status === 'escalate') escalated++;
  }
  assert.equal(tsPyParity, report.summary.safety.ts_python_parity_passed);
  assert.equal(escalated, report.summary.safety.emergency_escalated);

  // Spot-check NLU exact count consistency
  const metadata = JSON.parse(readFileSync('models/medassist_ai/docs/symptom-schema-metadata.json', 'utf8'));
  const quarantinedSet = new Set<string>(metadata.items.filter((x: any) => x.quarantined).map((x: any) => x.evidence_id));
  for (const c of suite.nlu_cases) {
    const r = understand(c.text, scriptedVocabulary);
    for (const o of r.proposal.observations) {
      assert.equal(quarantinedSet.has(o.evidence_id), false);
    }
  }
});
