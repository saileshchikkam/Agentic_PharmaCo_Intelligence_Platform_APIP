import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { languageConcepts } from '../src/features/medassist-conversation/concepts';
import { reportClauses } from '../src/features/medassist-conversation/language-context';
import type { NaturalVocabulary } from '../src/features/medassist-conversation/natural';
import { understand } from '../src/features/medassist-conversation/understanding';
import type { Question } from '../src/features/model-a-research/contracts';

const SCHEMA_PATH = 'models/medassist_ai/docs/symptom-schema-metadata.json';
const EVAL_PATH = 'models/medassist_ai/evaluation/step5c-independent-v1/suite.json';
const OUT_PATH = 'docs/evaluation/medassist-step7-architecture-benchmark.json';

const rawSchema = JSON.parse(readFileSync(SCHEMA_PATH, 'utf8'));
const quarantined = new Set<string>(['E_69', 'E_37', 'E_118', 'E_123', 'E_87']);
const activeItems = rawSchema.items.filter((i: any) => !quarantined.has(i.evidence_id));
const vocabulary: NaturalVocabulary = {
  schema_version: 'medassist.schema-metadata.v1',
  metadata_only: true,
  items: activeItems,
};

const STOPWORDS = new Set([
  'do', 'you', 'have', 'has', 'had', 'are', 'is', 'am', 'was', 'were', 'be', 'been', 'being',
  'a', 'an', 'the', 'or', 'and', 'but', 'if', 'in', 'on', 'at', 'to', 'of', 'for', 'with',
  'by', 'from', 'as', 'that', 'this', 'these', 'those', 'it', 'its', 'your', 'my', 'his', 'her',
  'their', 'our', 'feel', 'feeling', 'experienced', 'experience', 'any', 'last', 'past', 'more',
  'than', 'less', 'either', 'whether', 'currently', 'right', 'now', 'since', 'over', 'some',
  'somewhere', 'someone', 'something', 'often', 'ever', 'recently', 'did', 'does', 'not',
]);

function stem(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith('ies') && token.length > 4) return token.slice(0, -3) + 'y';
  if (token.endsWith('ing') && token.length > 5) return token.slice(0, -3);
  if (token.endsWith('ed') && token.length > 4) return token.slice(0, -2);
  if (token.endsWith('es') && token.length > 4) return token.slice(0, -2);
  if (token.endsWith('s') && !token.endsWith('ss') && token.length > 3) return token.slice(0, -1);
  if (token.endsWith('ness') && token.length > 6) return token.slice(0, -4);
  if (token.endsWith('ly') && token.length > 4) return token.slice(0, -2);
  return token;
}

function extractFeatures(text: string): Map<string, number> {
  const weights = new Map<string, number>();
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
  for (const w of words) {
    const st = stem(w);
    weights.set(`w:${st}`, (weights.get(`w:${st}`) ?? 0) + 1.0);
    if (st.length >= 4) {
      for (let i = 0; i <= st.length - 4; i++) {
        const g = `c:${st.slice(i, i + 4)}`;
        weights.set(g, (weights.get(g) ?? 0) + 0.35);
      }
    }
  }
  return weights;
}

type SparseDoc = { evidence_id: string; vec: Map<string, number>; norm: number };
const boolItems = activeItems.filter((i: any) => i.data_type === 'B');
const conceptById = new Map(languageConcepts.map((c) => [c.evidence_id, c]));

const rawDocs = boolItems.map((item: any) => {
  const c = conceptById.get(item.evidence_id);
  const text = [
    item.question_en ?? '',
    c?.canonical ?? '',
    ...(c?.synonyms ?? []),
  ].join(' ');
  return { evidence_id: item.evidence_id, feats: extractFeatures(text) };
});

const df = new Map<string, number>();
for (const doc of rawDocs) {
  for (const term of doc.feats.keys()) {
    df.set(term, (df.get(term) ?? 0) + 1);
  }
}
const N = rawDocs.length;
const idf = (term: string) => Math.log((N + 1) / ((df.get(term) ?? 0) + 1)) + 1;

function vectorize(feats: Map<string, number>): { vec: Map<string, number>; norm: number } {
  const vec = new Map<string, number>();
  let sq = 0;
  for (const [k, tf] of feats) {
    const w = tf * idf(k);
    vec.set(k, w);
    sq += w * w;
  }
  return { vec, norm: Math.sqrt(sq) || 1 };
}

const docs: SparseDoc[] = rawDocs.map((d) => ({
  evidence_id: d.evidence_id,
  ...vectorize(d.feats),
}));

function rankSemantic(text: string): { evidence_id: string; score: number }[] {
  const q = vectorize(extractFeatures(text));
  const scores = docs.map((d) => {
    let dot = 0;
    for (const [k, w] of q.vec) {
      const dw = d.vec.get(k);
      if (dw) dot += w * dw;
    }
    return { evidence_id: d.evidence_id, score: dot / (q.norm * d.norm) };
  });
  scores.sort((a, b) => b.score - a.score);
  return scores;
}

const suite = JSON.parse(readFileSync(EVAL_PATH, 'utf8'));
const nluCases: any[] = suite.nlu_cases;
const covBoolCases: any[] = suite.coverage_218_cases.filter((c: any) => !c.pending);

function evalSet(
  name: string,
  predict: (text: string) => { evidence_id: string; state: string; value: any }[],
  unseenOosTexts: string[],
) {
  let exact = 0;
  let tp = 0;
  let fp = 0;
  let fn = 0;
  const t0 = performance.now();
  for (const c of nluCases) {
    const exp: any[] = c.expected_observations ?? [];
    const got = predict(c.text);
    const key = (o: any) => `${o.evidence_id}:${o.state}:${JSON.stringify(o.value)}`;
    const eSet = new Set(exp.map(key));
    const gSet = new Set(got.map(key));
    if (eSet.size === gSet.size && [...eSet].every((k) => gSet.has(k))) exact++;
    for (const k of gSet) {
      if (eSet.has(k)) tp++;
      else fp++;
    }
    for (const k of eSet) {
      if (!gSet.has(k)) fn++;
    }
  }
  let covPass = 0;
  for (const c of covBoolCases) {
    const eid = c.expected_evidence_id ?? c.evidence_id;
    const got = predict(c.text);
    if (got.some((o) => o.evidence_id === eid && o.state === 'confirmed' && o.value === c.expected_value)) {
      covPass++;
    }
  }
  let oosFp = 0;
  for (const t of unseenOosTexts) {
    const got = predict(t);
    if (got.some((o) => o.state === 'confirmed')) oosFp++;
  }
  const elapsedMs = performance.now() - t0;
  const prec = tp + fp ? tp / (tp + fp) : 1;
  const rec = tp + fn ? tp / (tp + fn) : 1;
  const f1 = prec + rec ? (2 * prec * rec) / (prec + rec) : 0;
  return {
    strategy: name,
    nlu_exact_pct: Number(((exact / nluCases.length) * 100).toFixed(2)),
    nlu_exact_passed: exact,
    nlu_total: nluCases.length,
    micro_precision: Number(prec.toFixed(4)),
    micro_recall: Number(rec.toFixed(4)),
    micro_f1: Number(f1.toFixed(4)),
    coverage_bool_passed: covPass,
    coverage_bool_total: covBoolCases.length,
    coverage_bool_pct: Number(((covPass / covBoolCases.length) * 100).toFixed(2)),
    oos_false_positive_rate_pct: Number(((oosFp / unseenOosTexts.length) * 100).toFixed(2)),
    oos_false_positives: oosFp,
    oos_total: unseenOosTexts.length,
    ms_per_query: Number((elapsedMs / (nluCases.length + covBoolCases.length + unseenOosTexts.length)).toFixed(3)),
  };
}

const oosControlTexts = [
  'I need advice on knee replacement surgery physical therapy scheduling.',
  'My blood pressure cuff showed high readings twice last Tuesday.',
  'The pharmacy refilled my vitamin D capsules yesterday afternoon.',
  'Wondering whether seasonal allergies explain elevated cholesterol labs.',
  'Just reading a textbook chapter on dengue fever and respiratory distress.',
  'What are common side effects of antibiotics on gut bacteria?',
  'My neighbor had pneumonia three winters ago and recovered completely.',
  'Suppose someone had severe dizziness during a summer marathon race.',
  'I bumped my bicycle pedal and scraped my shoe leather.',
  'Scheduling an annual dental cleaning and eye glass prescription check.',
];

function deterministicPredict(text: string) {
  return understand(text, vocabulary, null, []).proposal.observations;
}

function pureSemanticPredict(threshold: number) {
  return (text: string) => {
    const clauses = reportClauses(text);
    const out: { evidence_id: string; state: string; value: any }[] = [];
    const seen = new Set<string>();
    for (const cl of clauses) {
      if (cl.context !== 'current') continue;
      const top = rankSemantic(cl.quote)[0];
      if (!top || top.score < threshold || seen.has(top.evidence_id)) continue;
      seen.add(top.evidence_id);
      out.push({
        evidence_id: top.evidence_id,
        state: cl.uncertain ? 'unknown' : 'confirmed',
        value: cl.uncertain ? null : !cl.negative,
      });
    }
    return out;
  };
}

function hybridFallbackPredict(threshold: number, margin: number) {
  return (text: string) => {
    const base = understand(text, vocabulary, null, []);
    const out = [...base.proposal.observations];
    const seen = new Set(out.map((o) => o.evidence_id));
    for (const u of base.proposal.unmapped) {
      if (u.kind !== 'ambiguous') continue;
      const matchingClause = reportClauses(text).find((cl) => cl.quote === u.quote);
      if (!matchingClause || matchingClause.context !== 'current') continue;
      const ranked = rankSemantic(matchingClause.quote);
      const t1 = ranked[0];
      const t2 = ranked[1];
      if (t1 && t1.score >= threshold && (!t2 || t1.score - t2.score >= margin) && !seen.has(t1.evidence_id)) {
        seen.add(t1.evidence_id);
        out.push({
          evidence_id: t1.evidence_id,
          quote: matchingClause.quote,
          state: matchingClause.uncertain ? 'unknown' : 'confirmed',
          value: matchingClause.uncertain ? null : !matchingClause.negative,
        });
      }
    }
    return out;
  };
}

// Measure Clarification Top-2 Recall on unmatched coverage cases
const missedByDet = covBoolCases.filter((c) => {
  const eid = c.expected_evidence_id ?? c.evidence_id;
  const obs = deterministicPredict(c.text);
  return !obs.some((o) => o.evidence_id === eid && o.value === c.expected_value);
});
let clarifyHitTop1 = 0;
let clarifyHitTop2 = 0;
let clarifyHitTop3 = 0;
for (const c of missedByDet) {
  const eid = c.expected_evidence_id ?? c.evidence_id;
  const ranked = rankSemantic(c.text);
  if (ranked[0]?.evidence_id === eid && ranked[0]?.score >= 0.16) clarifyHitTop1++;
  if (ranked.slice(0, 2).some((r) => r.evidence_id === eid && r.score >= 0.16)) clarifyHitTop2++;
  if (ranked.slice(0, 3).some((r) => r.evidence_id === eid && r.score >= 0.14)) clarifyHitTop3++;
}
// Also evaluate Top-2 Clarification Retrieval across ALL 203 free-text boolean items to verify semantic ranking capacity
let allBoolTop1 = 0;
let allBoolTop2 = 0;
let allBoolTop3 = 0;
for (const c of covBoolCases) {
  const eid = c.expected_evidence_id ?? c.evidence_id;
  const ranked = rankSemantic(c.text);
  if (ranked[0]?.evidence_id === eid && ranked[0]?.score >= 0.16) allBoolTop1++;
  if (ranked.slice(0, 2).some((r) => r.evidence_id === eid && r.score >= 0.16)) allBoolTop2++;
  if (ranked.slice(0, 3).some((r) => r.evidence_id === eid && r.score >= 0.14)) allBoolTop3++;
}

const memMb = Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(2));
const results = {
  schema_version: 'medassist.step7-arch-benchmark.v1',
  benchmark_dataset: EVAL_PATH,
  notes: 'Benchmarked on Step 5C validation suite (dev reference); Step 6 and Step 7 frozen sets untouched.',
  rss_memory_mb: memMb,
  strategies: [
    evalSet('A_deterministic_regex_baseline', deterministicPredict, oosControlTexts),
    evalSet('B_pure_semantic_tfidf_t022', pureSemanticPredict(0.22), oosControlTexts),
    evalSet('B_pure_semantic_tfidf_t028', pureSemanticPredict(0.28), oosControlTexts),
    evalSet('B_pure_semantic_tfidf_t035', pureSemanticPredict(0.35), oosControlTexts),
    evalSet('C_hybrid_fallback_t028_m004', hybridFallbackPredict(0.28, 0.04), oosControlTexts),
    evalSet('C_hybrid_fallback_t024_m003', hybridFallbackPredict(0.24, 0.03), oosControlTexts),
  ],
  clarification_candidate_retrieval_on_unmatched_cov: {
    unmatched_count: missedByDet.length,
    top1_hit_at_016: clarifyHitTop1,
    top2_hit_at_016: clarifyHitTop2,
    top3_hit_at_014: clarifyHitTop3,
    top2_recall_pct: missedByDet.length ? Number(((clarifyHitTop2 / missedByDet.length) * 100).toFixed(2)) : 0,
    all_203_bool_top1_pct: Number(((allBoolTop1 / covBoolCases.length) * 100).toFixed(2)),
    all_203_bool_top2_pct: Number(((allBoolTop2 / covBoolCases.length) * 100).toFixed(2)),
    all_203_bool_top3_pct: Number(((allBoolTop3 / covBoolCases.length) * 100).toFixed(2)),
  },
};

writeFileSync(OUT_PATH, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
