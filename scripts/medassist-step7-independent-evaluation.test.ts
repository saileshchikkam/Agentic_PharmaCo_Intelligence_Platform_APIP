/**
 * Integrity and reproducibility verification test for MedAssist Step 7 frozen independent evaluation:
 *   models/medassist_ai/evaluation/step7-independent-v1/{suite.json,suite.sha256,evaluation-report.json}
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const ROOT = 'models/medassist_ai/evaluation/step7-independent-v1';
const suiteBytes = readFileSync(`${ROOT}/suite.json`);
const suite = JSON.parse(suiteBytes.toString('utf8'));
const sha = readFileSync(`${ROOT}/suite.sha256`, 'utf8').split(/\s+/)[0];
const report = JSON.parse(readFileSync(`${ROOT}/evaluation-report.json`, 'utf8'));

test('Step 7 frozen suite checksum matches suite.sha256 and preserves 5 quarantined IDs', () => {
  const actual = createHash('sha256').update(suiteBytes).digest('hex');
  assert.equal(actual, sha);
  assert.equal(report.suite_sha256, sha);
  assert.equal(report.single_shot_prospective, true);
  assert.deepEqual(suite.quarantined_preserved, ['E_69', 'E_37', 'E_118', 'E_123', 'E_87']);
  assert.equal(suite.coverage_218_cases.length, 218);
  assert.deepEqual(report.summary.nlu.quarantined_leaks, []);
  assert.deepEqual(report.summary.coverage_218.quarantined_leaks, []);
});

test('Step 7 frozen suite has zero utterance overlap with all prior frozen suites', () => {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0c00-\u0c7f]+/g, ' ').trim();
  const prior = new Set<string>();
  for (const dir of [
    'natural-symptom-understanding-v2',
    'step2-independent-v1',
    'step3-independent-v1',
    'step4-independent-v1',
    'step5a-independent-v1',
    'step5b-independent-v1',
    'step5c-independent-v1',
    'step6-independent-v1',
  ]) {
    for (const f of ['suite.json', 'benchmark.json']) {
      try {
        const raw = JSON.parse(readFileSync(`models/medassist_ai/evaluation/${dir}/${f}`, 'utf8'));
        const walk = (v: unknown) => {
          if (!v || typeof v !== 'object') return;
          if (Array.isArray(v)) {
            v.forEach(walk);
            return;
          }
          const o = v as Record<string, unknown>;
          for (const k of ['text', 'turn1', 'turn2', 'turn3', 'pending_reply', 'pending_turn_conflict']) {
            if (typeof o[k] === 'string') prior.add(norm(o[k] as string));
          }
          Object.values(o).forEach(walk);
        };
        walk(raw);
      } catch {}
    }
  }
  const s7Texts: string[] = [
    ...suite.nlu_cases.map((c: any) => c.text),
    ...suite.coverage_218_cases.filter((c: any) => c.mode === 'free_text').map((c: any) => c.text),
    ...suite.safety_cases.map((c: any) => c.text),
  ];
  for (const t of s7Texts) {
    assert.ok(!prior.has(norm(t)), `Unexpected overlap in Step 7: "${t}"`);
  }
});

test('Step 7 safety TS/Python parity is 100% and zero unverified leakage occurred', () => {
  assert.equal(report.summary.safety.ts_python_parity_pct, 100);
  assert.equal(report.summary.nlu.uncertain_false_certainty, 0);
  assert.equal(report.summary.nlu.other_person_leakage, 0);
  assert.equal(report.summary.nlu.hypothetical_leakage, 0);
  assert.equal(report.summary.nlu.historical_false_positives, 0);
});
