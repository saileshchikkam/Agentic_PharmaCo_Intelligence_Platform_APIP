import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateStatement, resolveSafetyClarification } from '../src/features/medassist-safety/safety';
import { scriptedVocabulary } from '../src/features/medassist-conversation/scripted';
import { understand } from '../src/features/medassist-conversation/understanding';
import {
  acceptedUpdateBlocked,
  contextUpdates,
  currentEvidence,
} from '../src/features/medassist-conversation/evidence-state';
import type { Answer } from '../src/features/model-a-research/contracts';

const obsKeys = (text: string) => {
  const res = understand(text, scriptedVocabulary);
  return {
    res,
    keys: res.proposal.observations
      .map((o) => `${o.evidence_id}:${o.state}:${JSON.stringify(o.value)}`)
      .sort(),
  };
};

test('Step 7 Safety Dev Group 1: S6-EM-04 air entering lungs without "into", S6-FP-16 future worry about having/suffering, S6-CLR-12 fresh+red hemoptysis', () => {
  const shouldEscalate = [
    'Air will not enter his lungs and he is struggling hard to breathe.',
    'Air cannot reach my chest and I have severe difficulty breathing right now.',
    'Worried because right now I am having crushing chest pressure and cold sweat.',
  ];
  for (const text of shouldEscalate) {
    assert.equal(evaluateStatement(text).status, 'escalate', `Expected escalate: "${text}"`);
  }

  const shouldNotAssess = [
    'Just worried about having a stroke one day because my uncle smoked.',
    'Simply worried about experiencing a heart attack someday since my dad had one.',
    'Anxious about suffering cardiac arrest eventually because of family risk.',
  ];
  for (const text of shouldNotAssess) {
    const d = evaluateStatement(text);
    assert.equal(d.status, 'not_assessed', `Expected not_assessed: "${text}" (got ${d.status}: ${d.matched_rule_ids.join(',')})`);
  }

  const shouldClarify = [
    'Coughed up fresh bright red blood earlier this afternoon.',
    'Coughed up fresh red blood after lunch.',
    'Coughing up dark red fresh blood before dinner.',
  ];
  for (const text of shouldClarify) {
    const d = evaluateStatement(text);
    assert.equal(d.status, 'clarify', `Expected clarify: "${text}" (got ${d.status})`);
    assert.equal(resolveSafetyClarification(d, 'current').status, 'escalate');
    assert.equal(resolveSafetyClarification(d, 'non_current').status, 'not_assessed');
  }
});

test('Step 7 State Lifecycle Dev Group 2: S6-ST-01 comma-grouped retraction propagates across all listed items', () => {
  const t1 = understand('High fever, watery diarrhea, and chills right now.', scriptedVocabulary);
  const acc: Answer[] = t1.proposal.observations.map(({ evidence_id, state, value }) => ({
    evidence_id,
    state,
    value,
  }));
  const updates = contextUpdates('Scratch the chills, diarrhea, actually wait.', 'req-2', scriptedVocabulary, null, acc);
  const updatedIds = updates.map((u) => u.evidence_id).sort();
  assert.deepEqual(updatedIds, ['E_51', 'E_94'], `Expected both E_51 and E_94 held, got ${JSON.stringify(updatedIds)}`);
  assert.equal(acceptedUpdateBlocked(updates), true);
  const surviving = currentEvidence({ items: acc.map((a) => ({ evidence_id: a.evidence_id, value: a.value })) }, updates);
  assert.deepEqual(
    surviving.items.map((i) => i.evidence_id),
    ['E_91'],
  );

  // Also test grouped "take back X, Y" and "forget about X, Y"
  const updates2 = contextUpdates('Wait, I take back the fever, diarrhea right now.', 'req-3', scriptedVocabulary, null, acc);
  assert.deepEqual(
    updates2.map((u) => u.evidence_id).sort(),
    ['E_51', 'E_91'],
  );
});

test('Step 7 NLU Dev Group 3: mid-clause zero list, pain contrast though, scoped uncertain or, edu-question split, Telugu, zero sensation', () => {
  const cases: [string, string[]][] = [
    // Conjunctive double negation must confirm both; disjunctive must stay ambiguous ([])
    ['I certainly am not without chills and fever tonight.', ['E_91:confirmed:true', 'E_94:confirmed:true']],
    ['I am not free of nausea or sweating tonight.', []],
    // S6-NLU-19 class: mid-clause "i have zero X, Y, or Z"
    ['Right now i have zero cough, chills, or nausea.', ['E_148:confirmed:false', 'E_201:confirmed:false', 'E_94:confirmed:false']],
    ['Currently have zero fever, diarrhea, or sore throat.', ['E_51:confirmed:false', 'E_91:confirmed:false', 'E_97:confirmed:false']],
    // S6-NLU-22 class: chest pain contrast with "though ... pain in ..."
    ['No chest pain right now, though I have dull pain in my lower back.', ['E_53:confirmed:true']],
    ['No headache today, though I have sharp pain in my shoulder.', ['E_53:confirmed:true']],
    // S6-NLU-27 class: "Maybe A or B." stays ambiguous [], while trailing ", not sure at all" stays unknown
    ['Maybe it is nausea or diarrhea.', []],
    ['Coughing fits or sweating right now, not sure at all.', ['E_203:unknown:null', 'E_50:unknown:null']],
    // S6-NLU-46 class: educational question split on "and"
    ['What are the textbook symptoms of fever and profuse sweating? Can you explain?', []],
    ['What are common warning signs of chills and nausea?', []],
    // S6-NLU-56 & S6-NLU-57: Telugu ledhu and sore throat without generic E_53 duplication
    ['Chali ledhu kani jwaram undi right now', ['E_91:confirmed:true', 'E_94:confirmed:false']],
    ['గొంతు నొప్పి ఉంది, దగ్గు లేదు', ['E_201:confirmed:false', 'E_97:confirmed:true']],
    // S6-COV-097 class: "zero sensation" is numbness (positive E_177), NOT negation of E_177
    ['Odd zero sensation numbness covers both feet today.', ['E_177:confirmed:true', 'E_93:confirmed:true']],
    // S6-NLU-28 / weight loss without dieting
    ['Lost five kilos over two months without trying to diet.', ['E_162:confirmed:true']],
    // S5C-SP-07 class: waking up gasping at midnight without "for air/breath"
    ['I woke up gasping at midnight and could not catch air for a minute.', ['E_67:confirmed:true']],
  ];

  for (const [text, expected] of cases) {
    const { res, keys } = obsKeys(text);
    assert.equal(res.validation_failed, false, `Unexpected validation_failed for "${text}"`);
    assert.deepEqual(keys, [...expected].sort(), `Mismatch for: "${text}"`);
  }
});

test('Step 7 Compositional 218-Field Dev Group 4: unseen paraphrase classes across symptoms & antecedents', () => {
  const probes: [string, string][] = [
    // Symptoms
    ['Yellowish thick mucus draining out of my nostrils.', 'E_182'],
    ['Both upper eyelids feel heavy and drooping.', 'E_172'],
    ['Completely stuffed nose blocking all air.', 'E_181'],
    ['Sore canker ulcers inside both cheeks.', 'E_206'],
    ['Blotchy red itchy spots covering both arms.', 'E_129'],
    ['Skin looks noticeably pale in the mirror.', 'E_154'],
    ['Soreness along my chest sharpens whenever breathing in deeply.', 'E_220'],
    ['Red streaks of blood spotted inside the toilet stool.', 'E_179'],
    ['Symptoms flare on stair exertion yet ease up resting quietly.', 'E_218'],
    ['Too exhausted to climb out of bed for basic daily chores.', 'E_88'],
    ['Right half of face feels drooping and paralyzed.', 'E_156'],
    ['Muscles ache all over arms, hips, and legs.', 'E_144'],
    ['Movement intensifies rib soreness right now.', 'E_216'],
    ['Belly discomfort gets worse right after finishing dinner.', 'E_215'],
    ['Winded after walking across a single room.', 'E_64'],
    ['Unexpected extra weight gained rapidly in two months.', 'E_96'],
    ['Food feels stuck halfway down throat while swallowing.', 'E_65'],
    ['Words come out slurred trying to speak clearly.', 'E_63'],
    ['Perceiving overlapping double images of signs.', 'E_52'],
    ['Deep soreness sits along lower jaw when chewing.', 'E_38'],
    ['Muscle weakness grows worse with evening tiredness.', 'E_90'],
    ['Whistling wheezing right after hard coughing spells.', 'E_112'],
    ['Spontaneous dark bruises showing up easily on legs.', 'E_178'],
    ['Noisy high-pitched whistling sound while breathing in deeply.', 'E_194'],
    ['Muscles around my eyes feel weak smiling.', 'E_83'],
    ['Have not been able to pass stool or gas since morning.', 'E_150'],
    ['Appetite dropped to low poor levels today.', 'E_32'],
    ['Rib soreness flares sharply lifting heavy boxes.', 'E_221'],
    ['One eye itches fiercely and uncomfortably.', 'E_170'],
    ['Resting chest pain even while lying completely still.', 'E_14'],
    ['Red flushed cheeks appeared suddenly this afternoon.', 'E_92'],
    ['Heartbeat feels chaotic in erratic flutter bursts.', 'E_164'],
    ['Unable to steer eyes steadily when reading.', 'E_180'],
    ['Terrified feeling of impending doom like dying.', 'E_111'],
    ['Sleep apnea breathing pauses disturb my spouse.', 'E_23'],
    // Antecedents
    ['Expecting a baby in week fourteen of pregnancy.', 'E_167'],
    ['Unprotected sexual encounters with multiple partners recently.', 'E_115'],
    ['Close family relatives suffer cluster headaches.', 'E_25'],
    ['Survived an ischemic stroke four years back.', 'E_107'],
    ['Prone to breaking out in seasonal allergies.', 'E_226'],
    ['Using stimulant medications every weekend.', 'E_62'],
    ['Caught a head cold ten nights ago.', 'E_116'],
    ['Share a house with six relatives.', 'E_48'],
    ['Medication keeps my immune system suppressed.', 'E_227'],
    ['Injecting intravenous street drugs currently.', 'E_61'],
    ['Jog five miles five mornings every week.', 'E_143'],
    ['Arrived premature six weeks before due date.', 'E_160'],
    ['Myasthenia gravis runs on my mother side relatives.', 'E_28'],
    ['Spent evening indoors with someone battling whooping cough.', 'E_40'],
    ['Adult vaccinations are fully up to date.', 'E_209'],
    ['Drink coffee or brewed tea daily.', 'E_35'],
    ['Parents are of South Asian ancestry.', 'E_17'],
    ['Nursed my baby over ten months.', 'E_11'],
    ['Managed by endocrinology for hormonal dysfunction.', 'E_158'],
    ['Exposed indoors daily to secondhand cigarette smoke.', 'E_222'],
    ['Underwent lymph node dissection surgery previously.', 'E_137'],
    ['Psychiatric illness affects two close relatives.', 'E_29'],
    ['Close contact abroad with someone infected with Ebola.', 'E_73'],
    ['Admitted twice this year for asthma flares.', 'E_101'],
    ['Diagnosed with chronic recurring sinusitis previously.', 'E_119'],
    ['Doctor spotted polyps inside my nostrils.', 'E_120'],
    ['Treated previously for fluid around lungs.', 'E_5'],
    ['Coworkers nearby coughing with similar illness all week.', 'E_41'],
    ['Lung cancer diagnosed in my uncle.', 'E_224'],
  ];

  for (const [text, expectedId] of probes) {
    const { res } = obsKeys(text);
    assert.equal(res.validation_failed, false, `validation_failed for "${text}"`);
    assert.ok(
      res.proposal.observations.some((o) => o.evidence_id === expectedId && o.state === 'confirmed' && o.value === true),
      `Expected ${expectedId}:true for "${text}", got ${JSON.stringify(res.proposal.observations)}`,
    );
  }
});
