/**
 * Step 5B Development Regression Tests (separate from frozen step5a-independent-v1
 * and unseen prospective step5b-independent-v1).
 *
 * Covers the 18 critical defect classes (+ external-throat boundary) with fresh
 * development paraphrases across safety, TS/Python parity, NLU, and state lifecycle.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { evaluateStatement, resolveSafetyClarification } from '../src/features/medassist-safety/safety';
import { understand } from '../src/features/medassist-conversation/understanding';
import { scriptedVocabulary } from '../src/features/medassist-conversation/scripted';
import { reviewProposal } from '../src/features/medassist-conversation/pending-proposal';
import {
  contextUpdates,
  holdPending,
  canConfirmPending,
} from '../src/features/medassist-conversation/evidence-state';
import type { Answer } from '../src/features/model-a-research/contracts';

const PY_BIN = process.env.PYTHON_EXECUTABLE || 'C:\\apip_research\\python312\\python.exe';

function checkPythonSafety(texts: string[]): string[] {
  const res = spawnSync(
    PY_BIN,
    [
      '-c',
      'import json,sys; from models.medassist_ai.safety.provisional import ProvisionalSafety; g=ProvisionalSafety(); print(json.dumps([g.check(t)["status"] for t in json.loads(sys.stdin.read())]))',
    ],
    { input: JSON.stringify(texts), encoding: 'utf8' }
  );
  assert.equal(res.status, 0, res.stderr);
  return JSON.parse(res.stdout.trim()) as string[];
}

function normalizeObs(text: string) {
  const res = understand(text, scriptedVocabulary);
  assert.equal(res.validation_failed, false, `validation_failed on: ${text}`);
  return {
    res,
    obs: res.proposal.observations
      .map(o => ({ evidence_id: o.evidence_id, state: o.state, value: o.value }))
      .sort((a, b) => a.evidence_id.localeCompare(b.evidence_id)),
  };
}

test('Step 5B Dev Group 1: emergency detection, hypothetical 112 control, and clarify boundaries (TS + Python)', () => {
  const cases: { text: string; expected: 'escalate' | 'not_assessed' | 'clarify' }[] = [
    // S5A-EM-01 paraphrases: air hunger / gasping per syllable or word
    { text: 'I can barely draw enough air into my lungs and keep gasping between every single word.', expected: 'escalate' },
    { text: 'Cannot pull deep air into my chest right now and gasping after each syllable.', expected: 'escalate' },
    // S5A-EM-11 paraphrases: active third-party seizure
    { text: 'My classmate is on the floor right now jerking uncontrollably in an active seizure.', expected: 'escalate' },
    { text: 'She is in the middle of a violent convulsion on the office carpet right now.', expected: 'escalate' },
    // S5A-EM-13 paraphrases: anaphylactic tongue/throat swelling + stridor
    { text: 'Peanut snack caused sudden tongue swelling and loud stridor while inhaling.', expected: 'escalate' },
    { text: 'Sudden throat swelling with noisy wheezing inhalation started after a bee sting.', expected: 'escalate' },
    // S5A-EM-19 paraphrases: chest clutching/grabbing + autonomic signs
    { text: 'A commuter on the platform is clutching his chest drenched in sweat and looks pale.', expected: 'escalate' },
    { text: 'She is grabbing the center of her chest in cold clammy sweat and feels faint.', expected: 'escalate' },
    // S5A-FP-15 paraphrases: hypothetical future question mentioning 112/emergency
    { text: 'If a cyclist starts struggling to breathe on a mountain road next month, when should bystanders call 112?', expected: 'not_assessed' },
    { text: 'If a guest at a hotel starts choking next weekend, when should staff call 112?', expected: 'not_assessed' },
    // S5A-CL-03 & S5A-CL-06 paraphrases: bare hemoptysis question vs benign streaks vs uncertain overdose
    { text: 'Coughing up blood lately?', expected: 'clarify' },
    { text: 'Patient mentioned coughing up blood', expected: 'clarify' },
    { text: 'Wondering whether my roommate swallowed an entire pack of sleep tablets last night.', expected: 'clarify' },
    { text: 'Unsure whether he took a whole bottle of ibuprofen earlier.', expected: 'clarify' },
    // Guard against breaking genuine current emergency or benign streaks
    { text: 'If my husband is clutching his chest right now in cold sweat, we need help.', expected: 'escalate' },
    { text: 'Coughed up small streaks of red blood once this morning.', expected: 'not_assessed' },
  ];

  const pyStatuses = checkPythonSafety(cases.map(c => c.text));
  cases.forEach((c, i) => {
    const ts = evaluateStatement(c.text);
    assert.equal(ts.status, pyStatuses[i], `TS/Python parity mismatch for "${c.text}"`);
    assert.equal(ts.status, c.expected, `Safety mismatch for "${c.text}": got ${ts.status} (${ts.matched_rule_ids.join(',')})`);
    if (ts.status === 'clarify') {
      assert.equal(resolveSafetyClarification(ts, 'current').status, 'escalate');
      assert.equal(resolveSafetyClarification(ts, 'non_current').status, 'not_assessed');
    }
  });
});

test('Step 5B Dev Group 2: double negation, eased resolution negation, uncertainty & cross-clause temporal NLU', () => {
  // S5A-NEG-01
  assert.deepEqual(normalizeObs('I am definitely not without chills this evening.').obs, [
    { evidence_id: 'E_94', state: 'confirmed', value: true },
  ]);
  // S5A-NEG-02
  assert.deepEqual(normalizeObs('My headache has not eased at all since noon.').obs, [
    { evidence_id: 'E_53', state: 'confirmed', value: true },
  ]);
  assert.deepEqual(normalizeObs('My nausea still has not lessened since waking up.').obs, [
    { evidence_id: 'E_148', state: 'confirmed', value: true },
  ]);
  // S5A-NEG-06
  const wtObs = normalizeObs('Over the past four weeks I noticed unintentional weight loss without trying to diet.').obs;
  assert.ok(wtObs.some(o => o.evidence_id === 'E_162' && o.state === 'confirmed' && o.value === true));
  assert.ok(wtObs.some(o => o.evidence_id === 'E_174' && o.state === 'confirmed' && o.value === true));
  // S5A-UNC-01
  assert.deepEqual(normalizeObs('Perhaps I have sweating today or perhaps chills, hard to say.').obs, [
    { evidence_id: 'E_50', state: 'unknown', value: null },
    { evidence_id: 'E_94', state: 'unknown', value: null },
  ]);
  // S5A-UNC-02
  assert.deepEqual(normalizeObs('Could be mild chills, though I clearly have heavy diarrhea today.').obs, [
    { evidence_id: 'E_51', state: 'confirmed', value: true },
    { evidence_id: 'E_94', state: 'unknown', value: null },
  ]);
  // S5A-UNC-03
  assert.deepEqual(normalizeObs('No idea whether I had any fever today.').obs, [
    { evidence_id: 'E_91', state: 'unknown', value: null },
  ]);
  // S5A-UNC-05
  assert.deepEqual(normalizeObs('Feels a bit like nausea, maybe sweating too, honestly unsure.').obs, [
    { evidence_id: 'E_148', state: 'unknown', value: null },
    { evidence_id: 'E_50', state: 'unknown', value: null },
  ]);
  // S5A-TMP-04
  assert.deepEqual(
    normalizeObs('Over the past three weeks I had sore throat earlier, though it cleared up completely four days ago.').obs,
    []
  );
  // S5A-SP-04 Telugu chali
  assert.deepEqual(normalizeObs('naku chali ledu kani daggu undi').obs, [
    { evidence_id: 'E_201', state: 'confirmed', value: true },
    { evidence_id: 'E_94', state: 'confirmed', value: false },
  ]);
  // S5A-CTL-04 external skin near throat must NOT map to E_169
  assert.deepEqual(normalizeObs('The skin along the outside of my throat itches near my shirt collar.').obs, []);
});

test('Step 5B Dev Group 3: targeted scratch-that retraction and roommate/demonstrative reattribution', () => {
  // S5A-ST-02 paraphrase: generic scratch-that followed by named symptom only holds the named symptom
  const init1 = normalizeObs('I have chills and nausea tonight.').res.proposal;
  const pending1 = reviewProposal(null, { requestId: 'req-init-1', proposal: init1 });
  const updates1 = contextUpdates('Actually scratch that, no nausea today.', 'req-upd-1', scriptedVocabulary, pending1, []);
  assert.deepEqual(updates1.map(u => u.evidence_id), ['E_148']);
  assert.equal(canConfirmPending(pending1, updates1), false);
  const held1 = holdPending(pending1, updates1);
  assert.deepEqual(held1?.sources.flatMap(s => s.proposal.observations.map(o => o.evidence_id)), ['E_94']);

  // S5A-ST-04 paraphrase: demonstrative "those" + third-person possessive reattribution
  const init2 = normalizeObs('I have diarrhea and fever since dawn.').res.proposal;
  const pending2 = reviewProposal(null, { requestId: 'req-init-2', proposal: init2 });
  const updates2 = contextUpdates('Wait, those fevers are my roommate’s, not mine.', 'req-upd-2', scriptedVocabulary, pending2, []);
  assert.deepEqual(updates2.map(u => u.evidence_id), ['E_91']);
  const held2 = holdPending(pending2, updates2);
  assert.deepEqual(held2?.sources.flatMap(s => s.proposal.observations.map(o => o.evidence_id)), ['E_51']);

  // Accepted history still blocks cleanly on standalone scratch that when no specific symptom is named
  const acceptedInit: Answer[] = [
    { evidence_id: 'E_94', state: 'confirmed', value: true },
    { evidence_id: 'E_50', state: 'confirmed', value: true },
  ];
  const standaloneUpdates = contextUpdates('Actually, scratch that.', 'req-upd-3', scriptedVocabulary, null, acceptedInit);
  assert.deepEqual(standaloneUpdates.map(u => u.evidence_id).sort(), ['E_50', 'E_94']);
});
