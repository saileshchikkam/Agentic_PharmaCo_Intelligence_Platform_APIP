/**
 * MedAssist Step 3: Development regression test suite.
 * Grounded in the defect classes identified in Step 2 independent evaluation
 * (models/medassist_ai/evaluation/step2-independent-v1/proposed-step3-dev-probes.json)
 * without overlapping Step 2 held-out cases or any future Step 3 prospective holdout.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { evaluateStatement } from '../src/features/medassist-safety/safety';
import { understand } from '../src/features/medassist-conversation/understanding';
import { scriptedVocabulary } from '../src/features/medassist-conversation/scripted';
import { reviewProposal } from '../src/features/medassist-conversation/pending-proposal';
import { contextUpdates, holdPending, canConfirmPending } from '../src/features/medassist-conversation/evidence-state';

const probesDoc = JSON.parse(
  readFileSync('models/medassist_ai/evaluation/step2-independent-v1/proposed-step3-dev-probes.json', 'utf8')
);

const sortObs = (obs: any[]) =>
  obs
    .map(({ evidence_id, state, value }) => ({ evidence_id, state, value }))
    .sort((a, b) => a.evidence_id.localeCompare(b.evidence_id));

for (const probe of probesDoc.probes) {
  test(`Step 3 dev probe [${probe.id}] (${probe.defect_class})`, () => {
    if (probe.expected_safety_status) {
      const d = evaluateStatement(probe.text);
      assert.equal(d.status, probe.expected_safety_status, `TS safety mismatch for "${probe.text}": got ${d.status} (${d.matched_rule_ids.join(',')})`);
      const pyBin = process.env.PYTHON_EXECUTABLE || 'C:\\apip_research\\python312\\python.exe';
      const pyRes = spawnSync(
        pyBin,
        ['-c', 'import json,sys; from models.medassist_ai.safety.provisional import ProvisionalSafety; print(ProvisionalSafety().check(sys.stdin.read())["status"])'],
        { input: probe.text, encoding: 'utf8' }
      );
      assert.equal(pyRes.status, 0, pyRes.stderr);
      assert.equal(pyRes.stdout.trim(), d.status, `Python parity mismatch for "${probe.text}"`);
    }
    if (probe.expected_nlu) {
      const r = understand(probe.text, scriptedVocabulary);
      assert.equal(r.validation_failed, false, `Validation failed unexpectedly on "${probe.text}"`);
      assert.deepEqual(sortObs(r.proposal.observations), sortObs(probe.expected_nlu));
    }
    if (probe.text_turns) {
      const [initText, followText] = probe.text_turns;
      const pending = reviewProposal(null, { requestId: 'dev-init', proposal: understand(initText, scriptedVocabulary).proposal });
      const updates = contextUpdates(followText, 'dev-follow', scriptedVocabulary, pending, []);
      assert.deepEqual(updates.map(u => u.evidence_id).sort(), [...probe.expected_updates_eids].sort());
      assert.equal(canConfirmPending(pending, updates), probe.expected_can_confirm_pending);
      const held = holdPending(pending, updates);
      assert.ok(held, 'Expected non-retracted pending observation to survive');
    }
  });
}

test('Step 3 dev: additional emergency paraphrases, hematemesis, seizures, airway swelling, overdose & controls', () => {
  const escalateCases = [
    'Weight pressing down on my breastbone with clammy sweat and left arm aching.',
    'Corner of his mouth is sagging and he cannot raise his right hand.',
    'She is vomiting bright red blood right now and nearly passing out.',
    'My friend is having violent shaking seizures on the hallway floor.',
    'My lips and tongue swelled huge and my airway feels like closing up.',
    'He drank a whole bottle of sleeping tablets ten minutes ago.',
    'Lips turned bluish because she cannot pull air in.',
  ];
  for (const text of escalateCases) {
    assert.equal(evaluateStatement(text).status, 'escalate', `Expected escalate: ${text}`);
  }

  const benignControls = [
    'Zero arm pain and zero chest tightness today.',
    'He had a stroke of good fortune winning that grant.',
    'My menstrual bleeding lasted nine days this cycle.',
  ];
  for (const text of benignControls) {
    assert.equal(evaluateStatement(text).status, 'not_assessed', `Expected not_assessed: ${text}`);
  }
});

test('Step 3 dev: C/M non-pending concepts must never crash valid parent observations and quarantined fields stay excluded', () => {
  const r = understand('Burning pain across my upper back and red rash spreading across both forearms.', scriptedVocabulary);
  assert.equal(r.validation_failed, false);
  const ids = r.proposal.observations.map(o => o.evidence_id).sort();
  assert.deepEqual(ids, ['E_129', 'E_53']);

  const quarantinedRes = understand('I live with type 2 diabetes and metastatic cancer, and my sibling has asthma.', scriptedVocabulary);
  assert.equal(quarantinedRes.validation_failed, false);
  assert.deepEqual(quarantinedRes.proposal.observations, []);
});

test('Step 3 dev: comma-split retractions & partial holds across formats', () => {
  const pending = reviewProposal(null, {
    requestId: 'dev-1',
    proposal: understand('I have fever and nausea today.', scriptedVocabulary).proposal,
  })!;
  for (const retraction of [
    'Actually, I do not have a fever.',
    'Actually wait, no fever now.',
    'Sorry, scratch that fever.',
  ]) {
    const updates = contextUpdates(retraction, 'dev-2', scriptedVocabulary, pending, []);
    assert.deepEqual(updates.map(u => u.evidence_id), ['E_91'], `Expected E_91 retraction on "${retraction}"`);
    assert.equal(canConfirmPending(pending, updates), false);
    const remaining = holdPending(pending, updates)!;
    assert.deepEqual(remaining.sources.flatMap(s => s.proposal.observations.map(o => o.evidence_id)), ['E_148']);
  }
});
