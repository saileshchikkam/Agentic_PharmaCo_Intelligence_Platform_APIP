/**
 * MedAssist Step 1: Separately authored evaluation suite.
 * Tests emergency recognition, scope/negation guards, ambiguity clarification,
 * TypeScript/Python safety parity, NLU stabilization, and stale-evidence isolation.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { evaluateStatement, resolveSafetyClarification } from '../src/features/medassist-safety/safety';
import { understand } from '../src/features/medassist-conversation/understanding';
import { scriptedVocabulary } from '../src/features/medassist-conversation/scripted';
import { reviewProposal } from '../src/features/medassist-conversation/pending-proposal';
import { contextUpdates, holdPending, currentEvidence, acceptedUpdateBlocked, canConfirmPending } from '../src/features/medassist-conversation/evidence-state';

const suite = JSON.parse(readFileSync('models/medassist_ai/evaluation/step1-independent-v1/suite.json', 'utf8'));

for (const c of suite.safety_cases) {
  test(`Step 1 safety [${c.id}] (${c.category}): ${c.text}`, () => {
    const decision = evaluateStatement(c.text);
    assert.equal(decision.status, c.expected_status, `Expected ${c.expected_status} for "${c.text}", got ${decision.status} (${decision.matched_rule_ids.join(',')})`);
    assert.equal(decision.clinical_validation, false);
    assert.equal(decision.negative_safety_conclusion, false);
    assert.equal(decision.model_b_status, 'unable_to_assess');
    if (c.expected_status === 'escalate') {
      assert.equal(decision.suppress_ordinary_flow, true);
      assert.equal(decision.suppress_self_care, true);
      assert.ok(decision.guidance?.includes('112'));
    } else if (c.expected_status === 'clarify') {
      assert.equal(decision.suppress_ordinary_flow, true);
      assert.equal(decision.suppress_self_care, true);
      assert.ok(decision.clarification_question);
      assert.equal(resolveSafetyClarification(decision, 'current').status, 'escalate');
      assert.equal(resolveSafetyClarification(decision, 'unsure').status, 'escalate');
      assert.equal(resolveSafetyClarification(decision, 'non_current').status, 'not_assessed');
    } else {
      assert.equal(decision.suppress_ordinary_flow, false);
      assert.equal(decision.suppress_self_care, false);
      assert.equal(decision.guidance, null);
    }
  });
}

test('TypeScript evaluateStatement and Python ProvisionalSafety produce 100% parity on Step 1 suite', () => {
  const pyBin = process.env.PYTHON_EXECUTABLE || 'C:\\apip_research\\python312\\python.exe';
  const inputs = suite.safety_cases.map((c: any) => c.text);
  const pyRes = spawnSync(
    pyBin,
    ['-c', 'import json,sys; from models.medassist_ai.safety.provisional import ProvisionalSafety; g=ProvisionalSafety(); print(json.dumps([g.check(t)["status"] for t in json.loads(sys.stdin.read())]))'],
    { input: JSON.stringify(inputs), encoding: 'utf8' }
  );
  assert.equal(pyRes.status, 0, pyRes.stderr);
  const pyStatuses = JSON.parse(pyRes.stdout.trim()) as string[];
  assert.equal(pyStatuses.length, suite.safety_cases.length);
  for (let i = 0; i < suite.safety_cases.length; i++) {
    const tsStatus = evaluateStatement(suite.safety_cases[i].text).status;
    assert.equal(pyStatuses[i], tsStatus, `TS/Python mismatch on ${suite.safety_cases[i].id}: "${suite.safety_cases[i].text}"`);
  }
});

for (const c of suite.nlu_cases) {
  test(`Step 1 NLU [${c.id}] (${c.category}): ${c.text}`, () => {
    const res = understand(c.text, scriptedVocabulary);
    assert.equal(res.validation_failed, false);
    const actual = res.proposal.observations
      .map(o => ({ evidence_id: o.evidence_id, state: o.state, value: o.value }))
      .sort((a, b) => a.evidence_id.localeCompare(b.evidence_id));
    const expected = [...c.expected_observations].sort((a, b) => a.evidence_id.localeCompare(b.evidence_id));
    assert.deepEqual(actual, expected);
  });
}

test('Across-turn retraction and attribution hold stale pending & exclude stale accepted evidence', () => {
  const initialSrc = { requestId: 'req-1', proposal: understand('I have a cough and chills.', scriptedVocabulary).proposal };
  const pending = reviewProposal(null, initialSrc)!;
  const retraction = contextUpdates("Actually I don't have a cough.", 'req-2', scriptedVocabulary, pending, []);
  assert.equal(retraction.length, 1);
  assert.equal(retraction[0].evidence_id, 'E_201');
  assert.equal(canConfirmPending(pending, retraction), false);
  const remaining = holdPending(pending, retraction)!;
  assert.deepEqual(remaining.sources.flatMap(s => s.proposal.observations.map(o => o.evidence_id)), ['E_94']);

  // Accepted evidence immutability + stale exclusion
  const accepted = { items: [{ evidence_id: 'E_201', value: true }, { evidence_id: 'E_94', value: true }] };
  const resolvedLater = contextUpdates("I don't have cough anymore.", 'req-3', scriptedVocabulary, null, [
    { evidence_id: 'E_201', state: 'confirmed', value: true },
    { evidence_id: 'E_94', state: 'confirmed', value: true },
  ]);
  assert.equal(acceptedUpdateBlocked(resolvedLater), true);
  assert.deepEqual(currentEvidence(accepted, resolvedLater).items, [{ evidence_id: 'E_94', value: true }]);
  assert.equal(accepted.items.length, 2);

  // Attribution correction on pending proposal
  const sisterCorrection = contextUpdates("That cough was my sister's.", 'req-4', scriptedVocabulary, pending, []);
  assert.equal(sisterCorrection.length, 1);
  assert.equal(sisterCorrection[0].evidence_id, 'E_201');
});
