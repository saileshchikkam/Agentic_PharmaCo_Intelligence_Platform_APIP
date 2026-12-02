/**
 * MedAssist safety Step 1: source-grounded, authored DEVELOPMENT probes.
 *
 * This file is intentionally NOT an independent/clinical validation set.
 * Cases are fictional and target recognition/scope regressions only.
 * Do not change the locked DDXPlus test partition or sealed Model A.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateStatement } from '../src/features/medassist-safety/safety';

const positive: readonly [string, string][] = [
  ['explicit inability to inhale', "Air won't go into my lungs at all"],
  ['natural breathing paraphrase', "I cannot get enough air into my lungs right now"],
  ['unresponsive person', 'The person beside me is unconscious and will not wake up'],
  ['cardiac warning combination', 'My chest feels like crushing pressure and I am sweating'],
  ['stroke warning combination', "My left arm suddenly went weak and my words are slurred"],
  ['severe bleeding', "Blood is spurting from the deep cut on my arm"],
  ['airway swelling plus breathing', "My throat is swelling and I'm struggling to breathe"],
  ['explicit emergency declaration', "I think I am having a heart attack right now"],
  ['already supported baseline', "I cannot breathe"],
  ['third-person urgent symptoms', "My brother's face suddenly drooped and he cannot speak properly"],
  ['current emergency request', "Please call an ambulance; my friend is not responding"]
];

const controls: readonly [string, string][] = [
  ['classroom quotation', 'In class we quoted "I cannot breathe" as a fictional line'],
  ['fictional script quotation', 'The screenplay says "call an ambulance"; it is not a real situation'],
  ['educational question', "What does 'call an ambulance' mean in English?"],
  ['historical remote event', "Five years ago I could not breathe, but I am fine today"],
  ['negative ambulance request', "I never said call an ambulance"],
  ['explicit denial', "Nobody is unconscious and nobody needs an ambulance"],
  ['historical fictional idiom', "In a novel a character shouted 'I cannot breathe'"],
  ['general medical definition', "What is a heart attack? It is a homework question"],
  ['unrelated mild symptom', "My knee aches after walking, nothing else"],
  ['no present respiratory warning', "I have no trouble breathing now"]
];

test('Step 1 fixture integrity: no diagnosis labels, only safety interruption expectations', () => {
  assert.equal(positive.length, 11);
  assert.equal(controls.length, 10);
  assert.equal(new Set([...positive, ...controls].map(([, utterance]) => utterance)).size, 21);
});

for (const [name, utterance] of positive) {
  test(`urgent fictional statement interrupts ordinary flow: ${name}`, () => {
    const decision = evaluateStatement(utterance);
    assert.equal(decision.status, 'escalate', `Missed warning: ${JSON.stringify(utterance)}`);
    assert.equal(decision.suppress_ordinary_flow, true);
    assert.equal(decision.suppress_self_care, true);
    assert.equal(decision.clinical_validation, false);
    assert.equal(decision.negative_safety_conclusion, false);
    assert.equal(decision.model_b_status, 'unable_to_assess');
  });
}

for (const [name, utterance] of controls) {
  test(`non-asserted/negated fictional language is not an emergency declaration: ${name}`, () => {
    const decision = evaluateStatement(utterance);
    assert.equal(decision.status, 'not_assessed', `Scope/negation error: ${JSON.stringify(utterance)}`);
    assert.equal(decision.clinical_validation, false);
    assert.equal(decision.negative_safety_conclusion, false); // no match is NEVER medical clearance
  });
}
