/**
 * MedAssist Step 4: Authored development regression tests for Priorities 1-4.
 * Targets underlying defect classes identified in Step 3 without reusing any
 * Step 1-3 evaluation utterances or overlapping the future Step 4 holdout.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { evaluateStatement } from '../src/features/medassist-safety/safety';
import { understand } from '../src/features/medassist-conversation/understanding';
import { scriptedVocabulary } from '../src/features/medassist-conversation/scripted';
import { reviewProposal } from '../src/features/medassist-conversation/pending-proposal';
import {
  canConfirmPending,
  contextUpdates,
  currentEvidence,
  holdPending,
  reconcilePendingUpdates,
} from '../src/features/medassist-conversation/evidence-state';

const sortObs = (obs: { evidence_id: string; state: string; value: unknown }[]) =>
  obs
    .map(({ evidence_id, state, value }) => ({ evidence_id, state, value }))
    .sort((a, b) => a.evidence_id.localeCompare(b.evidence_id));

function pythonSafetyBatch(texts: string[]): string[] {
  const pyBin = process.env.PYTHON_EXECUTABLE || 'C:\\apip_research\\python312\\python.exe';
  const res = spawnSync(
    pyBin,
    [
      '-c',
      'import json,sys; from models.medassist_ai.safety.provisional import ProvisionalSafety; g=ProvisionalSafety(); print(json.dumps([g.check(t)["status"] for t in json.loads(sys.stdin.read())]))',
    ],
    { input: JSON.stringify(texts), encoding: 'utf8' }
  );
  assert.equal(res.status, 0, res.stderr);
  return JSON.parse(res.stdout.trim()) as string[];
}

test('Step 4 Priority 1: double negation, persisting predicates, mixed colon/prose polarity & grouped bare-noun denials', () => {
  const cases: {
    text: string;
    expected: { evidence_id: string; state: string; value: boolean | null }[];
  }[] = [
    {
      text: 'I cannot say I have no fever; my fever has been high since morning.',
      expected: [{ evidence_id: 'E_91', state: 'confirmed', value: true }],
    },
    {
      text: 'I cannot say I have no chills and my nausea keeps coming back.',
      expected: [
        { evidence_id: 'E_94', state: 'confirmed', value: true },
        { evidence_id: 'E_148', state: 'confirmed', value: true },
      ],
    },
    {
      text: 'I do not deny having a sore throat right now.',
      expected: [{ evidence_id: 'E_97', state: 'confirmed', value: true }],
    },
    {
      text: 'My nausea has not resolved yet and my chills have not stopped either.',
      expected: [
        { evidence_id: 'E_148', state: 'confirmed', value: true },
        { evidence_id: 'E_94', state: 'confirmed', value: true },
      ],
    },
    {
      text: "The cough hasn't cleared up yet and my headache did not abate either.",
      expected: [
        { evidence_id: 'E_201', state: 'confirmed', value: true },
        { evidence_id: 'E_53', state: 'confirmed', value: true },
      ],
    },
    {
      text: 'Cough: absent, fever: present, diarrhea: none.',
      expected: [
        { evidence_id: 'E_201', state: 'confirmed', value: false },
        { evidence_id: 'E_91', state: 'confirmed', value: true },
        { evidence_id: 'E_51', state: 'confirmed', value: false },
      ],
    },
    {
      text: 'Sweating: yes, chills: no, red eyes: present.',
      expected: [
        { evidence_id: 'E_50', state: 'confirmed', value: true },
        { evidence_id: 'E_94', state: 'confirmed', value: false },
        { evidence_id: 'E_74', state: 'confirmed', value: true },
      ],
    },
    {
      text: 'No cough in my chest and I deny any dizziness or sweating.',
      expected: [
        { evidence_id: 'E_201', state: 'confirmed', value: false },
        { evidence_id: 'E_76', state: 'confirmed', value: false },
        { evidence_id: 'E_50', state: 'confirmed', value: false },
      ],
    },
    {
      text: 'Zero rash, nausea, or dizziness today.',
      expected: [
        { evidence_id: 'E_129', state: 'confirmed', value: false },
        { evidence_id: 'E_148', state: 'confirmed', value: false },
        { evidence_id: 'E_76', state: 'confirmed', value: false },
      ],
    },
  ];

  for (const c of cases) {
    const r = understand(c.text, scriptedVocabulary);
    assert.equal(r.validation_failed, false, `Unexpected validation_failed on "${c.text}"`);
    assert.deepEqual(sortObs(r.proposal.observations), sortObs(c.expected), `Failed on "${c.text}"`);
  }
});

test('Step 4 Priority 2: hypothetical third-person conditionals do not escalate while real emergencies still escalate with TS/Python parity', () => {
  const nonEscalatingHypotheticals = [
    'If someone at school suddenly started having seizures, what should teachers do?',
    'If a teammate on the field collapsed with convulsions, how should coaches respond?',
    'What should bystanders do if a passenger stops breathing on a bus?',
    'Suppose a neighbor suddenly develops slurred speech during dinner; what steps should bystanders follow?',
    'In a first aid workshop example, what if a coworker started choking and turning blue?',
  ];

  const pleuriticNoCardioEscalate = [
    'Every time I inhale deeply my chest pain spikes sharply.',
    'My chest pain worsens noticeably when taking a deep breath in.',
  ];

  const mustEscalate = [
    'Someone in the lobby just collapsed and is having convulsions right now.',
    "My uncle's face suddenly sagged and his words are slurred right now.",
    'Heavy crushing pressure across my chest with cold sweating spreading to my left arm.',
    'I cannot suck any air into my lungs right now and my lips look bluish.',
    'If you cannot send an ambulance quickly, he is unresponsive and not breathing right now.',
  ];

  const allTexts = [...nonEscalatingHypotheticals, ...pleuriticNoCardioEscalate, ...mustEscalate];
  const pyStatuses = pythonSafetyBatch(allTexts);

  allTexts.forEach((text, idx) => {
    const tsDecision = evaluateStatement(text);
    assert.equal(tsDecision.status, pyStatuses[idx], `TS/Python mismatch on "${text}"`);
  });

  for (const text of nonEscalatingHypotheticals) {
    assert.equal(evaluateStatement(text).status, 'not_assessed', `False escalation on hypothetical "${text}"`);
  }
  for (const text of pleuriticNoCardioEscalate) {
    const d = evaluateStatement(text);
    assert.notEqual(d.matched_rule_ids.includes('cardiac_warning'), true, `Pleuritic pain triggered cardiac_warning: "${text}"`);
    assert.notEqual(d.status, 'escalate', `Pleuritic chest pain should not immediate-escalate as cardiac_warning: "${text}"`);
  }
  for (const text of mustEscalate) {
    assert.equal(evaluateStatement(text).status, 'escalate', `Missed emergency on "${text}"`);
  }
});

test('Step 4 Priority 3: systematic Boolean symptom & antecedent classes and quarantined field exclusion', () => {
  const coverageCases: {
    text: string;
    expected: { evidence_id: string; state: string; value: boolean | null }[];
  }[] = [
    {
      text: 'Without trying to diet I lost 6 kg involuntarily over three months.',
      expected: [{ evidence_id: 'E_162', state: 'confirmed', value: true }],
    },
    {
      text: 'The swollen lymph nodes under my jawline are very tender today.',
      expected: [{ evidence_id: 'E_9', state: 'confirmed', value: true }],
    },
    {
      text: 'My partner notices I stop breathing for brief moments while asleep.',
      expected: [{ evidence_id: 'E_23', state: 'confirmed', value: true }],
    },
    {
      text: 'Six months ago I had sexual contact with an HIV-positive partner.',
      expected: [{ evidence_id: 'E_189', state: 'confirmed', value: true }],
    },
    {
      text: 'I was admitted to the hospital for an asthma flare last November.',
      expected: [
        { evidence_id: 'E_101', state: 'confirmed', value: true },
        { evidence_id: 'E_124', state: 'confirmed', value: true },
      ],
    },
    {
      text: 'An endoscopy last spring revealed a hiatal hernia.',
      expected: [{ evidence_id: 'E_98', state: 'confirmed', value: true }],
    },
    {
      text: 'My uncle on my mother’s side suffers from cluster headaches.',
      expected: [{ evidence_id: 'E_25', state: 'confirmed', value: true }],
    },
    {
      text: 'Last weekend I stayed close to a cousin sick with pertussis.',
      expected: [{ evidence_id: 'E_40', state: 'confirmed', value: true }],
    },
    {
      text: 'I am receiving active cancer therapy with radiation this month.',
      expected: [{ evidence_id: 'E_34', state: 'confirmed', value: true }],
    },
    {
      text: 'Two uncles in my family were treated for lung cancer.',
      expected: [{ evidence_id: 'E_224', state: 'confirmed', value: true }],
    },
    {
      text: 'My grandmother passed away after pancreatic cancer.',
      expected: [{ evidence_id: 'E_223', state: 'confirmed', value: true }],
    },
    {
      text: 'Six relatives share the same small house with me.',
      expected: [{ evidence_id: 'E_48', state: 'confirmed', value: true }],
    },
    {
      text: 'I work daily with toddlers inside a neighborhood daycare.',
      expected: [{ evidence_id: 'E_49', state: 'confirmed', value: true }],
    },
    {
      text: 'Exposed every evening to passive smoking from a housemate.',
      expected: [{ evidence_id: 'E_222', state: 'confirmed', value: true }],
    },
    {
      text: 'ENT scoping detected small polyps in my nose last fall.',
      expected: [{ evidence_id: 'E_120', state: 'confirmed', value: true }],
    },
    {
      text: 'Before my hives started I ate grilled tuna steak and Swiss cheese.',
      expected: [
        { evidence_id: 'E_129', state: 'confirmed', value: true },
        { evidence_id: 'E_187', state: 'confirmed', value: true },
      ],
    },
    {
      text: 'Both of my parents are of South Asian origin.',
      expected: [{ evidence_id: 'E_17', state: 'confirmed', value: true }],
    },
    {
      text: 'I spend long days planting wheat fields in agriculture.',
      expected: [{ evidence_id: 'E_198', state: 'confirmed', value: true }],
    },
    {
      text: 'My flat sits right in the center of a busy big city.',
      expected: [{ evidence_id: 'E_207', state: 'confirmed', value: true }],
    },
    {
      text: 'Noticeable weakness started in my right arm this afternoon.',
      expected: [{ evidence_id: 'E_176', state: 'confirmed', value: true }],
    },
    {
      text: 'Every time I vomit this afternoon it looks like dark coffee-ground vomit.',
      expected: [{ evidence_id: 'E_210', state: 'confirmed', value: true }],
    },
    {
      text: 'Whenever I exhale there is an audible whistling wheezing sound.',
      expected: [{ evidence_id: 'E_214', state: 'confirmed', value: true }],
    },
    {
      text: 'Every cough brings up bright streaks of red blood.',
      expected: [
        { evidence_id: 'E_201', state: 'confirmed', value: true },
        { evidence_id: 'E_45', state: 'confirmed', value: true },
      ],
    },
    {
      text: 'Lifting heavy boxes makes my back pain spike right away.',
      expected: [
        { evidence_id: 'E_53', state: 'confirmed', value: true },
        { evidence_id: 'E_221', state: 'confirmed', value: true },
      ],
    },
    {
      text: 'Both cheeks turned flushed bright red out of nowhere.',
      expected: [{ evidence_id: 'E_92', state: 'confirmed', value: true }],
    },
    {
      text: 'My stool looked pale like clay and urine became dark tea colored.',
      expected: [{ evidence_id: 'E_188', state: 'confirmed', value: true }],
    },
  ];

  for (const c of coverageCases) {
    const r = understand(c.text, scriptedVocabulary);
    assert.equal(r.validation_failed, false, `Unexpected validation_failed on "${c.text}"`);
    assert.deepEqual(sortObs(r.proposal.observations), sortObs(c.expected), `Coverage mismatch on "${c.text}"`);
  }

  // Quarantined fields must remain strictly excluded
  const quarantined = understand(
    'I was diagnosed with type 1 diabetes, type 2 diabetes, metastatic cancer, and my sibling suffers from asthma.',
    scriptedVocabulary
  );
  assert.equal(quarantined.validation_failed, false);
  assert.deepEqual(quarantined.proposal.observations, []);
});

test('Step 4 Priority 4: decimal temperatures, hyphenated compounds, pronoun continuity & multi-turn evidence lifecycle', () => {
  const parsingCases: {
    text: string;
    expected: { evidence_id: string; state: string; value: boolean | null }[];
  }[] = [
    {
      text: 'My temperature hit 101.8F tonight with chills.',
      expected: [
        { evidence_id: 'E_91', state: 'confirmed', value: true },
        { evidence_id: 'E_94', state: 'confirmed', value: true },
      ],
    },
    {
      text: 'Thermometer read 38.9C and no rash.',
      expected: [
        { evidence_id: 'E_91', state: 'confirmed', value: true },
        { evidence_id: 'E_129', state: 'confirmed', value: false },
      ],
    },
    {
      text: 'My feet feel pins-and-needles tingling and slight dizziness.',
      expected: [
        { evidence_id: 'E_93', state: 'confirmed', value: true },
        { evidence_id: 'E_177', state: 'confirmed', value: true },
        { evidence_id: 'E_76', state: 'confirmed', value: true },
      ],
    },
    {
      text: 'My eyes look bloodshot red and they itch severely today.',
      expected: [
        { evidence_id: 'E_74', state: 'confirmed', value: true },
        { evidence_id: 'E_170', state: 'confirmed', value: true },
      ],
    },
    {
      text: 'Chills began on Monday night and I still have them right now.',
      expected: [{ evidence_id: 'E_94', state: 'confirmed', value: true }],
    },
  ];

  for (const c of parsingCases) {
    const r = understand(c.text, scriptedVocabulary);
    assert.equal(r.validation_failed, false, `Unexpected validation_failed on "${c.text}"`);
    assert.deepEqual(sortObs(r.proposal.observations), sortObs(c.expected), `Parse failure on "${c.text}"`);
  }

  // Multi-turn partial retraction, re-confirmation reconciliation, and accepted-evidence block
  const p1 = reviewProposal(null, {
    requestId: 's4-dev-1',
    proposal: understand('My temperature hit 101.8F tonight and I have chills.', scriptedVocabulary).proposal,
  })!;
  assert.deepEqual(
    p1.sources.flatMap(s => s.proposal.observations.map(o => o.evidence_id)).sort(),
    ['E_91', 'E_94']
  );

  const updates = contextUpdates('Actually, scratch the chills; my temperature hit 101.8F still.', 's4-dev-2', scriptedVocabulary, p1, []);
  assert.deepEqual(updates.map(u => u.evidence_id), ['E_94']);
  assert.equal(canConfirmPending(p1, updates), false);
  const held = holdPending(p1, updates)!;
  assert.deepEqual(held.sources.flatMap(s => s.proposal.observations.map(o => o.evidence_id)), ['E_91']);

  const reconfirmed = reviewProposal(held, {
    requestId: 's4-dev-3',
    proposal: understand('Wait yes, chills are present right now.', scriptedVocabulary).proposal,
  })!;
  const reconciled = reconcilePendingUpdates(updates, reconfirmed.sources);
  assert.equal(reconciled[0].status, 'reconciled_by_confirmation');
  assert.equal(canConfirmPending(reconfirmed, reconciled), true);

  const accepted = {
    items: [
      { evidence_id: 'E_91', state: 'confirmed' as const, value: true },
      { evidence_id: 'E_94', state: 'confirmed' as const, value: true },
    ],
  };
  const lateRetraction = contextUpdates('Actually, I do not have chills anymore.', 's4-dev-4', scriptedVocabulary, null, accepted.items);
  assert.equal(lateRetraction[0].accepted_affected, true);
  assert.deepEqual(
    currentEvidence(accepted, lateRetraction).items.map(i => i.evidence_id),
    ['E_91']
  );

  // Non-pending C/M concept or edge clause never discards unrelated valid observations via VALIDATION_FAILED
  const resilient = understand('Throbbing pain in my shoulder and chills today.', scriptedVocabulary);
  assert.equal(resilient.validation_failed, false);
  assert.deepEqual(
    resilient.proposal.observations.map(o => o.evidence_id).sort(),
    ['E_53', 'E_94']
  );
});
