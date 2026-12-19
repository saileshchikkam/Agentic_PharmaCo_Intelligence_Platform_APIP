import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const ROOT = 'models/medassist_ai/evaluation/step5c-independent-v1';

test('Step 5C frozen suite checksum and single-shot prospective report integrity are preserved', () => {
  const suiteBytes = readFileSync(`${ROOT}/suite.json`);
  const expectedSha = readFileSync(`${ROOT}/suite.sha256`, 'utf8').split(/\s+/)[0];
  const actualSha = createHash('sha256').update(suiteBytes).digest('hex');
  assert.equal(actualSha, expectedSha);

  const suite = JSON.parse(suiteBytes.toString('utf8'));
  assert.equal(suite.counts.nlu_cases, 56);
  assert.equal(suite.counts.coverage_218_cases, 218);
  assert.equal(suite.counts.safety_cases, 64);
  assert.equal(suite.counts.state_lifecycle_cases, 8);
  assert.equal(suite.counts.total_cases, 346);
  assert.deepEqual([...suite.quarantined_preserved].sort(), ['E_118', 'E_123', 'E_37', 'E_69', 'E_87']);

  const report = JSON.parse(readFileSync(`${ROOT}/evaluation-report.json`, 'utf8'));
  assert.equal(report.suite_sha256, expectedSha);
  assert.equal(report.single_shot_prospective, true);
  assert.equal(report.summary.safety.ts_python_parity_pct, 100);
  assert.equal(report.summary.nlu.quarantined_leaks.length, 0);
  assert.equal(report.summary.coverage_218.quarantined_leaks.length, 0);
});
