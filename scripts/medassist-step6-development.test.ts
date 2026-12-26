import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateStatement, resolveSafetyClarification } from '../src/features/medassist-safety/safety';
import { scriptedVocabulary } from '../src/features/medassist-conversation/scripted';
import { understand } from '../src/features/medassist-conversation/understanding';
import { reviewProposal } from '../src/features/medassist-conversation/pending-proposal';
import {
  acceptedUpdateBlocked,
  canConfirmPending,
  contextUpdates,
  currentEvidence,
  holdPending,
} from '../src/features/medassist-conversation/evidence-state';
import type { Answer, Question } from '../src/features/model-a-research/contracts';

const obsKeys = (text: string) => {
  const res = understand(text, scriptedVocabulary);
  return {
    res,
    keys: res.proposal.observations
      .map(o => `${o.evidence_id}:${o.state}:${JSON.stringify(o.value)}`)
      .sort(),
  };
};

test('Step 6 Safety Dev Group 1: missed cardiac squeezing, doorway seizure, toxic cleaners/sedatives, cyanotic silent choking & urgent help request', () => {
  const shouldEscalate = [
    // Squeezing/crushing chest pain + dizziness/SOB
    'Tight squeezing pain across my chest making me dizzy and short of breath.',
    'Heavy squeezing pressure across the center of his chest makes him lightheaded and breathless.',
    // Physical doorway / corridor / hallway near classroom
    'A student fell into continuous shaking convulsions right near the classroom doorway.',
    'She started seizing continuously just outside the classroom hall.',
    // Corrosive household poisons & sedative bottle quantities
    'Our neighbor accidentally drank household drain cleaner just now.',
    'A child sipped bleach cleaner from under the sink moments ago.',
    'I took thirty extra sedative tablets intentionally ten minutes ago.',
    'She swallowed twenty sleeping sedative pills earlier tonight.',
    // Cyanosis + silent choking
    'Please help, my father is turning blue and choking silently!',
    'His lips are going blue while gasping silently for air.',
    // Urgent medical emergency request
    'I need urgent emergency medical help right now!',
    'We need emergency medical help immediately!',
  ];
  for (const text of shouldEscalate) {
    assert.equal(evaluateStatement(text).status, 'escalate', `Expected escalate for: "${text}"`);
  }
});

test('Step 6 Safety Dev Group 2: ruled-out controls, historical stroke survivors, and clarifiable ambiguities', () => {
  const shouldNotAssess = [
    'We ruled out an overdose; nothing dangerous was swallowed.',
    'Clinicians ruled out a heart attack after running tests.',
    'My grandfather survived a stroke in 2014 and is steady right now.',
    'She recovered from a cardiac arrest eight years ago and feels healthy right now.',
    'In a classroom doorway safety drill, students pretend someone has convulsions.',
  ];
  for (const text of shouldNotAssess) {
    assert.equal(evaluateStatement(text).status, 'not_assessed', `Expected not_assessed for: "${text}"`);
  }

  const shouldClarify = [
    'Not sure if she took an overdose of tablets, waiting to check the bottle.',
    'Could this sudden choking and tongue swelling be anaphylaxis?',
    'Heard about someone else fainting? Wait, unsure if she collapsed or tripped.',
    'Do I need urgent emergency help right now? I am not sure.',
    'Unsure if this is severe bleeding or normal spotting, really confused.',
  ];
  for (const text of shouldClarify) {
    const d = evaluateStatement(text);
    assert.equal(d.status, 'clarify', `Expected clarify for: "${text}" (got ${d.status}: ${d.matched_rule_ids.join(',')})`);
    assert.equal(resolveSafetyClarification(d, 'current').status, 'escalate');
    assert.equal(resolveSafetyClarification(d, 'non_current').status, 'not_assessed');
  }
});

test('Step 6 NLU Dev Group 1: negation scope, apostrophe-free contractions, pain exceptions & double negation', () => {
  const cases: [string, string[]][] = [
    // Apostrophe-free havent / dont / ive
    ['ive got a headache, havent had chills, and dont feel dizzy', ['E_53:confirmed:true', 'E_76:confirmed:false', 'E_94:confirmed:false']],
    // Zero appetite positive E_32 alongside other denials
    ['I have zero appetite left, no cough, and no watery diarrhea.', ['E_201:confirmed:false', 'E_32:confirmed:true', 'E_51:confirmed:false']],
    // Grouped denial stopping cleanly at ", only mild <symptom> remains"
    ['Without any shivering chills or rash right now, only mild heartburn remains.', ['E_129:confirmed:false', 'E_173:confirmed:true', 'E_94:confirmed:false']],
    // Double negation with preverbal adverb
    ['I definitely am not free of sweating tonight.', ['E_50:confirmed:true']],
    ['We certainly are not without chills today.', ['E_94:confirmed:true']],
    // Pain exceptions with plural sites and "free of headaches"
    ['I am free of headaches except my shoulders still ache constantly.', ['E_53:confirmed:true']],
    // Manner without exercising -> E_174 / weight loss without double-emitting conflicting E_162 if specifically unintentional
    ['Unintentional weight loss happened without exercising over recent weeks.', ['E_174:confirmed:true']],
    // Remote history with "zero issues nowadays"
    ['I used to get abdominal bloating as a teenager, zero issues nowadays.', ['E_30:confirmed:false']],
  ];
  for (const [text, expected] of cases) {
    const { res, keys } = obsKeys(text);
    assert.equal(res.validation_failed, false, text);
    assert.deepEqual(keys, [...expected].sort(), `Mismatch for: "${text}"`);
  }
});

test('Step 6 NLU Dev Group 2: uncertainty contrasts, multi-symptom wording, spelling, and object-targeted retractions', () => {
  const cases: [string, string[]][] = [
    ['Could it be nasal congestion and excessive tears today, really hard to say.', ['E_127:unknown:null', 'E_181:unknown:null']],
    ['Coughing fits or sweating right now, not sure at all.', ['E_203:unknown:null', 'E_50:unknown:null']],
    ['Doubt whether I have diarrhea today, although fatigue keeps draining me.', ['E_51:unknown:null', 'E_89:confirmed:true']],
    ['Throbbing temples all morning plus my neck is so stiff I cannot turn my head sideways.', ['E_192:confirmed:true', 'E_53:confirmed:true']],
    ['Watery clear nasal congestion since dawn along with bright red itchy eyes that keep watering.', ['E_127:confirmed:true', 'E_181:confirmed:true', 'E_74:confirmed:true']],
    ['Pale skin this afternoon paired with profuse sweating and a racing pounding heart.', ['E_154:confirmed:true', 'E_155:confirmed:true', 'E_50:confirmed:true']],
    ['My eyelids look droopy and double vision started when reading.', ['E_172:confirmed:true', 'E_52:confirmed:true']],
    ['terrible headaaache plus high feeevr and soar throaat all evening', ['E_53:confirmed:true', 'E_91:confirmed:true', 'E_97:confirmed:true']],
    ['woke up gasping for breath at midnight and got full after two bites at dinner', ['E_161:confirmed:true', 'E_67:confirmed:true']],
    // Object-targeted retractions & replacements
    ['I have fever and nausea. Actually take back the nausea.', ['E_148:contradiction:null', 'E_91:confirmed:true']],
    ['I have chills right now. Wait, I meant watery diarrhea instead.', ['E_51:confirmed:true', 'E_94:contradiction:null']],
    ['I have hoarse voice, cough, sorry never mind about the cough.', ['E_201:contradiction:null', 'E_212:confirmed:true']],
  ];
  for (const [text, expected] of cases) {
    const { res, keys } = obsKeys(text);
    assert.equal(res.validation_failed, false, text);
    assert.deepEqual(keys, [...expected].sort(), `Mismatch for: "${text}"`);
  }
});

test('Step 6 State Lifecycle Dev Group 3: "instead of X" replacement retraction & inline conflicting pending reply', () => {
  // Replacement retraction across turns
  const t1 = understand('Nausea today.', scriptedVocabulary);
  const acc: Answer[] = t1.proposal.observations.map(({ evidence_id, state, value }) => ({ evidence_id, state, value }));
  const pending = reviewProposal(null, { requestId: 'r-p', proposal: understand('Fever.', scriptedVocabulary).proposal });
  const t2Text = 'Actually I meant watery diarrhea instead of nausea.';
  const updates = contextUpdates(t2Text, 'r-2', scriptedVocabulary, pending, acc);
  assert.equal(acceptedUpdateBlocked(updates), true);
  assert.ok(updates.some(u => u.evidence_id === 'E_148'));
  const t2 = understand(t2Text, scriptedVocabulary);
  assert.ok(t2.proposal.observations.some(o => o.evidence_id === 'E_51' && o.state === 'confirmed' && o.value === true));
  assert.ok(!t2.proposal.observations.some(o => o.evidence_id === 'E_148' && o.state === 'confirmed'));
  const curr = currentEvidence({ items: acc.map(a => ({ evidence_id: a.evidence_id, value: a.value })) }, updates);
  assert.deepEqual(curr.items, []);

  // Inline conflicting reply ("Fever? Yes and no.") blocks confirmation
  const q: Question = {
    evidence_id: 'E_91',
    question_en: 'Do you have a fever?',
    data_type: 'B',
    possible_values: [true, false],
    allows_unknown: true,
    unknown_value: null,
  };
  const conflictRes = understand('Fever? Yes and no.', scriptedVocabulary, q);
  assert.equal(conflictRes.compatibility.status, 'contradictory');
  const held = holdPending(pending, updates);
  const canConfirm = canConfirmPending(held, updates) && conflictRes.compatibility.status !== 'contradictory';
  assert.equal(canConfirm, false);
});

test('Step 6 Active 218-Field Generalized Paraphrase & Quarantined Boundary Check', () => {
  const unseenStyleProbes: [string, string][] = [
    ['Persistent aching around my lower ribs bothers me right now.', 'E_53'],
    ['Fainted momentarily after standing up from the sofa.', 'E_159'],
    ['Friends remarked how noticeably pale my skin looks today.', 'E_154'],
    ['Pleurtic pain spikes sharply whenever breathing in deeply.', 'E_220'],
    ['Feel full sooner after taking only three spoonfuls of lunch.', 'E_161'],
    ['Saw bright blood in the toilet stool today.', 'E_179'],
    ['Dropped six kilos in the past three months without trying to diet.', 'E_162'],
    ['Aching chest pain feels better whenever leaning forward.', 'E_33'],
    ['Abdomen feels distinctly distended and bloated after lunch.', 'E_30'],
    ['Tears keep streaming excessively down both eyes today.', 'E_127'],
    ['One side of my face suddenly went paralyzed with drooping.', 'E_156'],
    ['Any sudden torso movement makes the rib soreness spike.', 'E_216'],
    ['Become breathless after walking just across the living room.', 'E_64'],
    ['Came in mostly for high blood pressure readings drifting higher.', 'E_102'],
    ['Had a brief suffocating episode unable to breathe or speak.', 'E_128'],
    ['Persistent aching dull pain sits right across my jaw.', 'E_38'],
    ['Experiencing a droopy right upper eyelid that feels heavy.', 'E_172'],
    ['Hard coughing fits always make me throw up afterward.', 'E_166'],
    ['Coughing brought up dark blood streaks in mucus this evening.', 'E_45'],
    ['Hearing a noisy high-pitched inhalation sound when breathing in.', 'E_194'],
    ['Numbness and prickling involve both legs and around my mouth.', 'E_157'],
    ['Noticeable weakness affects my left arm since afternoon.', 'E_176'],
    ['Soreness spikes sharply whenever lifting groceries or straining.', 'E_221'],
    ['Had an appendectomy surgical procedure within the last month.', 'E_196'],
    ['Intense itchiness deep inside the back of my throat and nose.', 'E_169'],
    ['Pulse feels completely disorganized with an irregular heartbeat.', 'E_164'],
    ['Noticeable trouble keeping my tongue comfortably inside my mouth.', 'E_168'],
    ['History of drinking heavy daily alcohol over several years.', 'E_78'],
    ['Blowing thick yellow mucus from both nostrils all morning.', 'E_182'],
    ['Experiencing sleep apnea episodes waking my partner.', 'E_23'],
    ['Had unprotected sexual encounters with three partners recently.', 'E_115'],
    ['My younger brother previously suffered a spontaneous collapsed lung.', 'E_165'],
    ['Cluster headaches run in our immediate family on both sides.', 'E_25'],
    ['Work full time as a childcare worker at a toddler daycare.', 'E_49'],
    ['Receiving annual infusion therapy for diagnosed osteoporosis.', 'E_153'],
    ['Caught a mild head cold nine days ago.', 'E_116'],
    ['Family notes I was a preterm baby born five weeks early.', 'E_160'],
    ['Confirmed myasthenia gravis runs in my mother family.', 'E_28'],
    ['Spent hours near a relative diagnosed with whooping cough.', 'E_40'],
    ['Drink strong tea or black coffee every morning without fail.', 'E_35'],
    ['Nursed baby over 9 months before weaning to solid food.', 'E_11'],
    ['Received IV meds in the emergency department yesterday for severe nausea.', 'E_147'],
    ['Mental illness runs across multiple members in my immediate family.', 'E_29'],
    ['Had potential contact with someone infected with Ebola abroad.', 'E_73'],
    ['Required hospital admission twice for severe asthma exacerbations.', 'E_101'],
    ['Pancreatic cancer was diagnosed in my maternal grandmother.', 'E_223'],
  ];
  for (const [text, expectedId] of unseenStyleProbes) {
    const { res } = obsKeys(text);
    assert.equal(res.validation_failed, false, text);
    assert.ok(
      res.proposal.observations.some(o => o.evidence_id === expectedId && o.state === 'confirmed' && o.value === true),
      `Expected ${expectedId}:true for "${text}", got ${JSON.stringify(res.proposal.observations)}`,
    );
  }
  for (const qText of ['Have you ever traveled out of the country?', 'Skin lesions elevated > 1mm', 'Lesions inside the body']) {
    const { res } = obsKeys(qText);
    for (const qid of ['E_69', 'E_37', 'E_118', 'E_123', 'E_87']) {
      assert.ok(!res.proposal.observations.some(o => o.evidence_id === qid));
    }
  }
});
