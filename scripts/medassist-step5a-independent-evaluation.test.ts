/**
 * Integrity and reproducibility verification test for MedAssist Step 5A prospective evaluation
 * and frozen Step 2-4 dataset checksum preservation.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { evaluateStatement } from '../src/features/medassist-safety/safety';
import { understand } from '../src/features/medassist-conversation/understanding';
import { scriptedVocabulary } from '../src/features/medassist-conversation/scripted';

const ROOT = 'models/medassist_ai/evaluation/step5a-independent-v1';

test('Step 2, Step 3, Step 4, and Step 5A frozen suite checksums remain intact', () => {
  for (const dir of [
    'models/medassist_ai/evaluation/step2-independent-v1',
    'models/medassist_ai/evaluation/step3-independent-v1',
    'models/medassist_ai/evaluation/step4-independent-v1',
    'models/medassist_ai/evaluation/step5a-independent-v1',
  ]) {
    const bytes = readFileSync(`${dir}/suite.json`);
    const expected = readFileSync(`${dir}/suite.sha256`, 'utf8').split(/\s+/)[0];
    const actual = createHash('sha256').update(bytes).digest('hex');
    assert.equal(actual, expected, `Frozen suite checksum mismatch for ${dir}`);
  }

  const suite = JSON.parse(readFileSync(`${ROOT}/suite.json`, 'utf8'));
  assert.equal(suite.fictional_only, true);
  assert.equal(suite.clinical_labels, false);
  assert.equal(suite.counts.coverage_218_cases, 218);
  assert.equal(suite.counts.total_cases, 320);
});

test('Step 5A prospective suite has zero overlap with prior/dev suites and covers 218 active IDs', () => {
  const suite = JSON.parse(readFileSync(`${ROOT}/suite.json`, 'utf8'));
  const prior = new Set<string>();
  const add = (t: string) => prior.add(t.trim().toLowerCase());

  for (const c of JSON.parse(readFileSync('models/medassist_ai/evaluation/symptom-understanding-v1/suite.json', 'utf8')).cases ?? []) add(c.text);
  for (const c of JSON.parse(readFileSync('models/medassist_ai/evaluation/natural-symptom-understanding-v2/suite.json', 'utf8')).cases ?? []) add(c.text);
  const s1 = JSON.parse(readFileSync('models/medassist_ai/evaluation/step1-independent-v1/suite.json', 'utf8'));
  for (const c of [...(s1.safety_cases ?? []), ...(s1.nlu_cases ?? [])]) add(c.text);

  for (const path of [
    'models/medassist_ai/evaluation/step2-independent-v1/suite.json',
    'models/medassist_ai/evaluation/step3-independent-v1/suite.json',
    'models/medassist_ai/evaluation/step4-independent-v1/suite.json',
  ]) {
    const s = JSON.parse(readFileSync(path, 'utf8'));
    for (const c of [...s.nlu_cases, ...s.coverage_218_cases, ...s.safety_cases]) add(c.text);
    for (const c of s.state_lifecycle_cases) {
      add(c.initial_text);
      add(c.followup_text);
      if (c.second_followup_text) add(c.second_followup_text);
    }
  }
  const devProbes = JSON.parse(readFileSync('models/medassist_ai/evaluation/step2-independent-v1/proposed-step3-dev-probes.json', 'utf8'));
  for (const p of devProbes.probes) {
    if (p.text) add(p.text);
    for (const t of p.text_turns ?? []) add(t);
  }
  for (const devPath of ['scripts/medassist-step4-development.test.ts', 'scripts/medassist-step5a-development.test.ts']) {
    const src = readFileSync(devPath, 'utf8');
    for (const m of src.matchAll(/(?:'([^'\r\n]+)'|"([^"\r\n]+)")/g)) {
      const lit = m[1] ?? m[2];
      if (lit && lit.includes(' ')) add(lit);
    }
  }

  const texts: string[] = [
    ...suite.nlu_cases.map((c: any) => c.text),
    ...suite.coverage_218_cases.filter((c: any) => c.mode === 'free_text').map((c: any) => c.text),
    ...suite.safety_cases.map((c: any) => c.text),
    ...suite.state_lifecycle_cases.flatMap((c: any) => [
      c.initial_text,
      c.followup_text,
      ...(c.second_followup_text ? [c.second_followup_text] : []),
    ]),
  ];
  for (const t of texts) {
    assert.equal(prior.has(t.trim().toLowerCase()), false, `Unexpected overlap with prior/dev suite: ${t}`);
  }
  assert.equal(new Set(texts.map(t => t.trim().toLowerCase())).size, texts.length);

  const metadata = JSON.parse(readFileSync('models/medassist_ai/docs/symptom-schema-metadata.json', 'utf8'));
  const activeIds = new Set(metadata.items.filter((x: any) => !x.quarantined).map((x: any) => x.evidence_id));
  const coveredIds = new Set(suite.coverage_218_cases.map((c: any) => c.evidence_id));
  assert.deepEqual([...coveredIds].sort(), [...activeIds].sort());
});

test('Step 5A evaluation-report.json reproduces prospective metrics and TS/Python safety parity', () => {
  const suite = JSON.parse(readFileSync(`${ROOT}/suite.json`, 'utf8'));
  const report = JSON.parse(readFileSync(`${ROOT}/evaluation-report.json`, 'utf8'));
  const expectedSha = readFileSync(`${ROOT}/suite.sha256`, 'utf8').split(/\s+/)[0];

  assert.equal(report.suite_sha256, expectedSha);
  assert.equal(report.single_shot_prospective, true);
  assert.deepEqual(report.summary.coverage_218.quarantined_leaks, []);

  const pyBin = process.env.PYTHON_EXECUTABLE || 'C:\\apip_research\\python312\\python.exe';
  const pyRes = spawnSync(
    pyBin,
    ['-c', 'import json,sys; from models.medassist_ai.safety.provisional import ProvisionalSafety; g=ProvisionalSafety(); print(json.dumps([g.check(t)["status"] for t in json.loads(sys.stdin.read())]))'],
    { input: JSON.stringify(suite.safety_cases.map((c: any) => c.text)), encoding: 'utf8' }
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

  const metadata = JSON.parse(readFileSync('models/medassist_ai/docs/symptom-schema-metadata.json', 'utf8'));
  const quarantinedSet = new Set<string>(metadata.items.filter((x: any) => x.quarantined).map((x: any) => x.evidence_id));
  for (const c of suite.nlu_cases) {
    for (const o of understand(c.text, scriptedVocabulary).proposal.observations) {
      assert.equal(quarantinedSet.has(o.evidence_id), false);
    }
  }
});
