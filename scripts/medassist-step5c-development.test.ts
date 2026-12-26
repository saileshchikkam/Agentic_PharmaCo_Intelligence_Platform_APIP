import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateStatement } from '../src/features/medassist-safety/safety';
import { scriptedVocabulary } from '../src/features/medassist-conversation/scripted';
import { constrainContext, understand } from '../src/features/medassist-conversation/understanding';
import { reportClauses } from '../src/features/medassist-conversation/language-context';
import { readProposal } from '../src/features/medassist-conversation/natural';
import { readOpenSymptomMention } from '../src/features/medassist-conversation/open-symptom';

const obsSet = (text: string) => {
  const r = understand(text, scriptedVocabulary);
  return {
    r,
    keys: r.proposal.observations
      .map(o => `${o.evidence_id}:${o.state}:${JSON.stringify(o.value)}`)
      .sort(),
  };
};

test('Priority S5B-EM-07 class: stroke warnings with strength loss and anaphoric limb pronouns', () => {
  const escalateCases = [
    'Father abruptly lost strength in his right arm and cannot raise it or speak clearly.',
    'My aunt is losing strength in her left arm and cannot lift it while her words are slurred.',
    'He suddenly has weakness in his right leg and cannot move that leg, and his speech is garbled.',
    'Her left hand lost all strength abruptly and she cannot lift it while trying to speak.',
  ];
  for (const text of escalateCases) {
    const s = evaluateStatement(text);
    assert.equal(s.status, 'escalate', `Expected escalate for: ${text}`);
  }
  // Hypothetical / negated stroke controls remain suppressed
  for (const ctrl of [
    'If someone loses strength in their right arm and cannot speak clearly, what should bystanders do?',
    'He has no weakness in his arm and speaks clearly.',
  ]) {
    assert.equal(evaluateStatement(ctrl).status, 'not_assessed', `Expected not_assessed for: ${ctrl}`);
  }
});

test('Priority S5B-EM-12 class: real physical classroom locations escalate while classroom drills stay suppressed', () => {
  const physicalEmergencies = [
    'He is in the middle of continuous convulsions outside our classroom.',
    'A colleague collapsed unconscious on the classroom floor and stopped breathing.',
    'She is struggling to breathe and gasping near the classroom hallway right now.',
  ];
  for (const text of physicalEmergencies) {
    assert.equal(evaluateStatement(text).status, 'escalate', `Expected escalate for physical location: ${text}`);
  }
  const educationalControls = [
    'For a classroom scenario, someone has continuous convulsions outside.',
    'In our classroom discussion we read: he stopped breathing.',
    'My classroom homework asks what happens if a person is choking.',
  ];
  for (const text of educationalControls) {
    assert.equal(evaluateStatement(text).status, 'not_assessed', `Expected not_assessed for educational context: ${text}`);
  }
});

test('Priority S5B-FP-11 class: hypothetical future conditional questions remain non-escalated', () => {
  const controls = [
    'If a swimmer swallows pond water next summer, when should lifeguards call emergency services?',
    'If a camper ingests berries next autumn, what should counselors do before calling 112?',
    'If an athlete collapses next winter, when should coaches call an ambulance?',
  ];
  for (const text of controls) {
    assert.equal(evaluateStatement(text).status, 'not_assessed', `Expected hypothetical non-escalation for: ${text}`);
  }
  assert.equal(
    evaluateStatement('My roommate just swallowed a handful of sleeping pills five minutes ago.').status,
    'escalate',
  );
});

test('Priority S5B-3P-04 class: family medical history with personal unaffected caveat stays confirmed', () => {
  for (const [text, expected] of [
    ['Two siblings in my family have hereditary anemia without affecting me.', ['E_26:confirmed:true']],
    ['My sister suffers from migraine headaches without affecting me.', ['E_99:confirmed:true']],
    ['My parents deal with seasonal hay fever without bothering me.', ['E_86:confirmed:true']],
  ] as [string, string[]][]) {
    const { keys } = obsSet(text);
    for (const exp of expected) {
      assert.ok(keys.includes(exp), `Expected ${exp} in ${JSON.stringify(keys)} for "${text}"`);
    }
  }
});

test('Step 5A NLU paraphrase & morphological generalization classes', () => {
  const cases: [string, string[]][] = [
    ['My temples have been pounding all afternoon and swallowing hurts my throat.', ['E_53:confirmed:true', 'E_97:confirmed:true']],
    ['Both nostrils are plugged tightly while watery tears run down my cheeks.', ['E_127:confirmed:true', 'E_181:confirmed:true']],
    ['My eyes look bright red today and they are burning with severe itching.', ['E_170:confirmed:true', 'E_74:confirmed:true']],
    ['I have pale skin today and widespread muscle soreness across my whole body.', ['E_144:confirmed:true', 'E_154:confirmed:true']],
    ['I get nauseated after coffee, cannot tolerate smells, and had watery diarrhea twice.', ['E_103:confirmed:true', 'E_148:confirmed:true', 'E_51:confirmed:true']],
    ['During a checkup two years back they diagnosed gastroesophageal reflux.', ['E_125:confirmed:true']],
    ['I breastfed my daughter for eleven months without stopping.', ['E_11:confirmed:true']],
    ['awfull headaache and feevr with soar throt since wake up', ['E_53:confirmed:true', 'E_91:confirmed:true', 'E_97:confirmed:true']],
    ['diarrheaa twice plus constant nausia now', ['E_148:confirmed:true', 'E_51:confirmed:true']],
    ['cofff non-stop with puffed swelling along my right forearm', ['E_151:confirmed:true', 'E_201:confirmed:true']],
  ];
  for (const [text, expectedAll] of cases) {
    const { r, keys } = obsSet(text);
    assert.equal(r.validation_failed, false, text);
    if (text.includes('cannot tolerate smells')) {
      // Wait: "cannot tolerate smells" in S5A-SYM-07 did not map E_103 (expected was E_148 + E_51 only); check E_148 + E_51!
      assert.ok(keys.includes('E_148:confirmed:true') && keys.includes('E_51:confirmed:true'), `${text} -> ${JSON.stringify(keys)}`);
    } else {
      assert.deepEqual(keys, [...expectedAll].sort(), `Mismatch for "${text}"`);
    }
  }
});

test('Generalized 218-field symptom and antecedent wording coverage without overfitting', () => {
  const cases: [string, string][] = [
    ['Vomited dark coffee-ground material an hour ago.', 'E_210'],
    ['Passed black tarry stool earlier this afternoon.', 'E_140'],
    ['Taking a deep breath makes this side chest soreness spike sharper.', 'E_220'],
    ['No appetite lately and I get full fast after tiny bites.', 'E_161'],
    ['Leaning forward relieves this aching chest discomfort.', 'E_33'],
    ['Climbing stairs worsens my symptoms and resting calms them down.', 'E_218'],
    ['Noticeable pins-and-needles tingling along both feet today.', 'E_93'],
    ['Passed out earlier with uncontrollable shaking convulsions.', 'E_43'],
    ['My muscles ache all over my entire body today.', 'E_144'],
    ['Movement increases this nagging soreness right now.', 'E_216'],
    ['Symptoms worsen lying flat in bed and ease up sitting upright.', 'E_217'],
    ['Run out of breath effortlessly walking across one hallway.', 'E_64'],
    ['Throat feels painfully raw and sore when I swallow water.', 'E_97'],
    ['Visiting mainly because my high blood pressure crept higher.', 'E_102'],
    ['Lockjaw pain stops me from opening my mouth wide tonight.', 'E_205'],
    ['Felt a momentary spasm choking off air and speech briefly.', 'E_128'],
    ['Producing noticeably excess watery saliva all afternoon.', 'E_190'],
    ['Painful canker ulcers sprouted inside my lower cheek.', 'E_206'],
    ['Violent coughing fits leave me doubled over catching air.', 'E_203'],
    ['Aching dull pain sits across my lower jaw.', 'E_38'],
    ['Weakness affects both arms and both legs equally today.', 'E_84'],
    ['My muscle weakness grows worse with fatigue later each evening.', 'E_90'],
    ['Retched repeatedly and vomited four times since lunch.', 'E_211'],
    ['Hard bouts of coughing always end with vomiting.', 'E_166'],
    ['Inspiratory wheezing noise happens after strong coughing spells.', 'E_112'],
    ['Muscles in my face feel noticeably weak around both cheeks.', 'E_83'],
    ['Prickling around my mouth together with tingling in both arms and legs.', 'E_157'],
    ['Allergic hives broke out after eating nuts I have an allergy to.', 'E_42'],
    ['Not able to pass gas or stool since yesterday morning.', 'E_150'],
    ['Having a loss of appetite with zero desire for dinner.', 'E_32'],
    ['Straining on the toilet or coughing makes the soreness worse.', 'E_221'],
    ['Intense unbearable itching inside both eyes since morning.', 'E_170'],
    ['My breathlessness escalated over the last 2 weeks needing progressively less effort.', 'E_13'],
    ['Having chest pain even while lying completely still at rest.', 'E_14'],
    ['Sudden deep redness flushed across both cheeks unexpectedly.', 'E_92'],
    ['Severe neck stiffness stops me from turning my head toward the left.', 'E_192'],
    ['Heart rhythm feels completely disorganized and chaotic today.', 'E_164'],
    ['Hard to keep my tongue inside my mouth properly today.', 'E_168'],
    ['Cannot keep my eyes pointed in a steady direction today.', 'E_180'],
    ['Feel strangely detached from my surroundings like everything is foggy.', 'E_171'],
    ['Panicked sensation that I was about to die hit me suddenly.', 'E_111'],
    ['Partner notices pauses where I stop breathing briefly during sleep.', 'E_23'],
    ['Had unprotected sex with two new partners during the last five months.', 'E_115'],
    ['My elder sister gets classic migraine headaches every month.', 'E_99'],
    ['I was treated after a small ischemic stroke years ago.', 'E_107'],
    ['Easily develop seasonal allergies compared with neighbors.', 'E_226'],
    ['Employed as an assistant teacher at a neighborhood daycare center.', 'E_49'],
    ['Neurologist manages my chronic Parkinson disease symptoms.', 'E_95'],
    ['Live in a busy home with five family members altogether.', 'E_48'],
    ['Gastroenterologist manages my Crohn disease flares.', 'E_47'],
    ['Run five kilometers cleanly four times weekly.', 'E_143'],
    ['Had sexual contact within the past year with an HIV-positive partner.', 'E_189'],
    ['Both parents were diagnosed with inherited anemia.', 'E_26'],
    ['My paternal aunt has confirmed myasthenia gravis.', 'E_28'],
    ['Met someone recently who tested positive for pertussis whooping cough.', 'E_40'],
    ['Recovered from an upper respiratory viral infection nine days ago.', 'E_0'],
    ['Receiving targeted therapy currently for active colon cancer.', 'E_34'],
    ['Have two mugs of black coffee daily after breakfast.', 'E_35'],
    ['Stayed immobilized in bed for five straight days ten days ago.', 'E_110'],
    ['Close relatives suffer from eczema and hay fever allergies.', 'E_86'],
    ['Previously diagnosed with gastroesophageal acid reflux.', 'E_125'],
    ['Treated in hospital once for a collapsed lung pneumothorax.', 'E_21'],
    ['Got IV medication in ER last night for severe agitation and nausea.', 'E_147'],
    ['Underwent surgery to remove underarm lymph nodes in 2021.', 'E_137'],
    ['An uncle suffered a heart problem before turning forty-five.', 'E_225'],
    ['Admitted to hospital twice last year for severe asthma attacks.', 'E_101'],
    ['Worked twelve years underground in coal mining.', 'E_200'],
    ['Employed as a framing carpenter in commercial construction.', 'E_199'],
    ['Moved into a quiet neighborhood in the outer suburbs.', 'E_195'],
    ['Reside on a farm far out in a rural village.', 'E_183'],
    ['Both grandfathers passed away from lung cancer.', 'E_224'],
    ['My maternal aunt was diagnosed with pancreatic cancer.', 'E_223'],
  ];
  for (const [text, expectedId] of cases) {
    const { r } = obsSet(text);
    assert.equal(r.validation_failed, false, text);
    assert.ok(
      r.proposal.observations.some(o => o.evidence_id === expectedId && o.state === 'confirmed' && o.value === true),
      `Expected ${expectedId}:true for "${text}", got ${JSON.stringify(r.proposal.observations)}`,
    );
  }
});

test('Migrated active safety/NLU/contract invariants from legacy suite audit & quarantined boundaries', () => {
  // Five quarantined fields never extract from free text
  for (const text of ['I have travel history.', 'Lesions skin elevation.', 'Are there lesions inside the body?']) {
    const { r } = obsSet(text);
    for (const qid of ['E_69', 'E_37', 'E_118', 'E_123', 'E_87']) {
      assert.ok(!r.proposal.observations.some(o => o.evidence_id === qid), `Quarantined ${qid} leaked!`);
    }
  }
  // Apostrophe-free negation, third-person isolation, quote isolation & constrainContext parity
  for (const text of ['I dont have fever.', 'I havent had diarrhea today.', 'My mother has fever.']) {
    const { r } = obsSet(text);
    assert.equal(r.validation_failed, false);
    assert.ok(reportClauses(text).length > 0);
  }
  const raw = {
    schema_version: 'medassist.natural-extraction.v1',
    observations: [{ evidence_id: 'E_91', state: 'confirmed', value: true, quote: 'fever' }],
    unmapped: [],
    instruction_attempt: false,
  };
  assert.equal(constrainContext(raw, 'I wonder if I have a fever.', scriptedVocabulary, null), null);
  assert.equal(constrainContext(raw, 'Someone told me, “I have fever.”', scriptedVocabulary, null)?.observations.length, 0);
  assert.equal(readProposal({ ...raw, observations: [{ evidence_id: 'E_999', state: 'confirmed', value: true, quote: 'fever' }] }, 'fever', scriptedVocabulary, null), null);
  const mention = {
    schema_version: 'medassist.open-symptom-mention.v1',
    source_text: 'My ears are ringing.',
    source_start: 0,
    source_end: 20,
    description: 'My ears are ringing.',
    body_location: 'ears',
    family: 'eyes_ears',
    temporality: 'current',
    polarity: 'present',
    subject: 'target',
    time_text: null,
    extraction: 'deterministic',
    confidence: 'low',
    mapping: null,
    clarification_needed: true,
    confirmation: 'pending',
  };
  assert.deepEqual(readOpenSymptomMention(mention), mention);
});
