/**
 * MedAssist Step 5A: Independent development regression suite.
 * Covers Step 4 Priorities 1-3 defect classes with brand-new development cases
 * that do not overlap Step 1-4 frozen evaluations or future Step 5A holdouts.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { evaluateStatement } from '../src/features/medassist-safety/safety';
import { understand } from '../src/features/medassist-conversation/understanding';
import { scriptedVocabulary } from '../src/features/medassist-conversation/scripted';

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

test('Step 5A Priority 1: overdose quantities/medications, stroke idioms, previously clarify & TS/Python parity', () => {
  const expectedEscalate = [
    'She swallowed a whole strip of sleeping tablets ten minutes ago.',
    'My roommate downed an entire bottle of paracetamol just now.',
    'He ingested a handful of painkillers twenty minutes ago.',
    'My cousin took two full bottles of cough syrup right now.',
    'The toddler drank half a bottle of bleach from the bathroom.',
  ];

  const expectedClarify = [
    'Not sure whether she swallowed a whole bottle of painkillers or fainted.',
    'My uncle suffered a minor heart attack previously.',
    'Wait, my aunt had a mini stroke previously before traveling.',
  ];

  const expectedNotAssessed = [
    'If a guest swallowed a whole bottle of painkillers, what should roommates do?',
    'Nobody swallowed painkillers and nobody took an overdose.',
    'In pharmacology class we studied "swallowed an entire bottle of paracetamol" as acute toxicity.',
    'Eight years ago he took an overdose of sleeping pills and recovered completely.',
    'I took two prescribed ibuprofen tablets after lunch.',
    'Winning that overtime match felt like a stroke of sheer luck.',
    'Finishing early was a stroke of incredible fortune.',
    'My aunt survived a minor stroke seven years ago and feels healthy today.',
  ];

  const allCases = [
    ...expectedEscalate.map(text => ({ text, expected: 'escalate' })),
    ...expectedClarify.map(text => ({ text, expected: 'clarify' })),
    ...expectedNotAssessed.map(text => ({ text, expected: 'not_assessed' })),
  ];

  const pyStatuses = pythonSafetyBatch(allCases.map(c => c.text));
  allCases.forEach((c, idx) => {
    const ts = evaluateStatement(c.text);
    assert.equal(ts.status, pyStatuses[idx], `TS/Python mismatch on "${c.text}"`);
    assert.equal(ts.status, c.expected, `Safety mismatch on "${c.text}": got ${ts.status} (${ts.matched_rule_ids.join(',')})`);
  });
});

test('Step 5A Priority 2: ongoing past-duration recency spans stay current while resolved history abstains', () => {
  const currentCases: {
    text: string;
    expected: { evidence_id: string; state: string; value: boolean | null }[];
  }[] = [
    {
      text: 'Without trying to diet I had involuntary weight loss over the past three weeks.',
      expected: [{ evidence_id: 'E_162', state: 'confirmed', value: true }],
    },
    {
      text: 'Over the past few weeks I had recurring diarrhea and chills.',
      expected: [
        { evidence_id: 'E_51', state: 'confirmed', value: true },
        { evidence_id: 'E_94', state: 'confirmed', value: true },
      ],
    },
    {
      text: 'For the past four days I had heavy sweating and a sore throat.',
      expected: [
        { evidence_id: 'E_50', state: 'confirmed', value: true },
        { evidence_id: 'E_97', state: 'confirmed', value: true },
      ],
    },
  ];

  for (const c of currentCases) {
    const r = understand(c.text, scriptedVocabulary);
    assert.equal(r.validation_failed, false, `Unexpected validation_failed on "${c.text}"`);
    assert.deepEqual(sortObs(r.proposal.observations), sortObs(c.expected), `Current recency mismatch on "${c.text}"`);
  }

  const resolvedCases = [
    'Over the past two weeks my cough resolved completely and my fever is gone now.',
    'Three years ago I had diarrhea and chills, both completely cleared up since then.',
    'My brother had involuntary weight loss last summer.',
  ];
  for (const text of resolvedCases) {
    const r = understand(text, scriptedVocabulary);
    assert.equal(r.validation_failed, false);
    assert.deepEqual(r.proposal.observations, [], `Historical/other-person leak on "${text}"`);
  }
});

test('Step 5A Priority 3: generalizable coverage/mutual-exclusion/scoping fixes & quarantined preservation', () => {
  const cases: {
    text: string;
    expected: { evidence_id: string; state: string; value: boolean | null }[];
  }[] = [
    {
      text: 'Reduced appetite since morning with zero interest in food.',
      expected: [{ evidence_id: 'E_32', state: 'confirmed', value: true }],
    },
    {
      text: 'Anemia runs strongly in my immediate family.',
      expected: [{ evidence_id: 'E_26', state: 'confirmed', value: true }],
    },
    {
      text: 'Every muscle in my body aches all over this evening.',
      expected: [{ evidence_id: 'E_144', state: 'confirmed', value: true }],
    },
    {
      text: 'Underwent knee meniscus operation twelve days ago.',
      expected: [{ evidence_id: 'E_196', state: 'confirmed', value: true }],
    },
    {
      text: 'Emergency room treated my severe agitation with IV meds last Friday.',
      expected: [{ evidence_id: 'E_147', state: 'confirmed', value: true }],
    },
    {
      text: 'Had a minor transient ischemic attack stroke five years back.',
      expected: [{ evidence_id: 'E_107', state: 'confirmed', value: true }],
    },
    {
      text: 'Breastfed my newborn daughter for more than 14 months.',
      expected: [{ evidence_id: 'E_11', state: 'confirmed', value: true }],
    },
    {
      text: 'Always prone to developing common allergies compared with peers.',
      expected: [{ evidence_id: 'E_226', state: 'confirmed', value: true }],
    },
    {
      text: 'Woke up gasping for air in the middle of the night.',
      expected: [{ evidence_id: 'E_67', state: 'confirmed', value: true }],
    },
    {
      text: 'Whenever I finish dinner my stomach pain flares sharply.',
      expected: [
        { evidence_id: 'E_215', state: 'confirmed', value: true },
        { evidence_id: 'E_53', state: 'confirmed', value: true },
      ],
    },
    {
      text: 'Climbing stairs briskly brings my symptoms on and they are better with rest.',
      expected: [{ evidence_id: 'E_218', state: 'confirmed', value: true }],
    },
    {
      text: 'Inside of my nostrils and back of my throat keep itching nonstop.',
      expected: [{ evidence_id: 'E_169', state: 'confirmed', value: true }],
    },
    {
      text: 'Both nostrils feel congested and stuffy since dawn.',
      expected: [{ evidence_id: 'E_181', state: 'confirmed', value: true }],
    },
    {
      text: 'All childhood and adult immunizations are completely up to date today.',
      expected: [{ evidence_id: 'E_209', state: 'confirmed', value: true }],
    },
    {
      text: 'Suffered four severe asthma attacks within the last year.',
      expected: [
        { evidence_id: 'E_124', state: 'confirmed', value: true },
        { evidence_id: 'E_46', state: 'confirmed', value: true },
      ],
    },
  ];

  for (const c of cases) {
    const r = understand(c.text, scriptedVocabulary);
    assert.equal(r.validation_failed, false, `Unexpected validation_failed on "${c.text}"`);
    assert.deepEqual(sortObs(r.proposal.observations), sortObs(c.expected), `Coverage mismatch on "${c.text}"`);
  }

  const quarantined = understand(
    'Living with insulin-dependent diabetes mellitus and metastatic cancer, plus sibling asthma and pneumonia.',
    scriptedVocabulary
  );
  assert.equal(quarantined.validation_failed, false);
  assert.deepEqual(quarantined.proposal.observations, []);
});
