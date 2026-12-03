# MedAssist Step 4 — Residual NLP & Safety Stabilization Evaluation Report

**Date:** 2026-12-03
**Branch:** `feat/medassist-jayanth` (continuing from Step 3 checkpoint `8090e9d`)
**Assessment:** **CONDITIONAL PASS** *(Engineering verification only — synthetic/fictional benchmark checks do not establish clinical safety or supply human clinical sign-off.)*

## 1. Root Causes & Focused Source Corrections

All fixes targeted underlying grammar, scope, regex-boundary, and parity classes rather than isolated Step 3 strings:

1. **Priority 1 — Critical NLU Failures & `VALIDATION_FAILED` Resilience**
   - **Double negation & affirmed symptoms:** Shared `doubleNegAffirm()` and `hasNegationCue()` helpers in [`language-context.ts`](../../src/features/medassist-conversation/language-context.ts) and reused them in [`natural.ts`](../../src/features/medassist-conversation/natural.ts) (`readProposal`), fixing polarity rejection on `"I cannot say I have no ..."`, `"I do not deny having ..."`, and `"I cannot claim I don't have ..."`.
   - **Persisting / unsubsided predicates:** Guarded `subRegex` inside `initialClauses()` against splitting before auxiliary-governed or resolution-verb `"not ..."` predicates (`has not subsided yet`, `hasn't cleared up`, `did not abate`), broadened `negatedResolution()` across infinitive/participle stems, and exempted clause-final additive `"..., either"` (without `"or"`) in [`understanding.ts`](../../src/features/medassist-conversation/understanding.ts).
   - **Mixed positive/negative evidence in one statement:** Treated colon-tagged affirmations (`: present`, `: yes`, `: positive`, `: true`, `: confirmed`) as explicit `independentAssertion`s inside [`language-context.ts`](../../src/features/medassist-conversation/language-context.ts), excluded colon key-value tokens from `ambiguousList`, and reset carry-over negation flags across colon-pair boundaries.
   - **Bare-noun grouped denials:** Extended `wording.E_76` via [`generate_concepts.py`](../../scripts/generate_concepts.py) / [`concepts.ts`](../../src/features/medassist-conversation/concepts.ts) with `(?<!\bsevere\s+)\bdizziness\b` (keeping `severe dizziness` on `E_82`) and extended `listNegScope` lookahead across all remaining comma elements in `No/Zero X, Y, or Z` lists.
   - **Non-discarding validation guard:** Added per-observation fallback validation inside `understand()` ([`understanding.ts`](../../src/features/medassist-conversation/understanding.ts)) while preserving fail-closed `readProposal()` rejection for untrusted LLM/transport payloads.

2. **Priority 2 — Emergency-Context False Positives & Parity**
   - **Hypothetical/educational third-person conditionals:** Updated `hypothetical` in [`provisional-rules.v2.json`](../../models/medassist_ai/safety/provisional-rules.v2.json) to tolerate articles, intervening location/time phrases, adverbs, and past-subjunctive verbs (`If someone at work suddenly started having convulsions...`, `If a teammate collapsed...`), while checking `!CURRENT_OVERRIDE` in [`safety.ts`](../../src/features/medassist-safety/safety.ts) and [`provisional.py`](../../models/medassist_ai/safety/provisional.py) so current asserted emergencies always interrupt.
   - **Pleuritic pain vs. `cardiac_warning`:** Narrowed `breath(?:ing|less)?` inside `cardiac_warning` patterns 1–2 to explicit dyspnea cues (`shortness of breath`, `trouble breathing`, `difficulty breathing`, `struggling to breathe`, `breathless`, `gasping`) so `"sharper when breathing in deeply"` does not false-escalate as cardiac crushing pressure while unqualified `"chest pain"` remains protected under `clarify`.

3. **Priority 3 — Remaining Active 218-Field Coverage & Exclusion Integrity**
   - Prevented `"without trying / dieting"` from triggering `negationCue` (`stripMannerWithout` in `language-context.ts`).
   - Added same-day past exemption (`this afternoon`, `this evening`, `earlier today`), first-person exposure/care/witness exceptions (`spouse notices I...`, `HIV-positive partner`, `daycare toddlers`, `relatives share household`, `passive smoking from roommate`), plural family nouns (`uncles`, `aunts`, `cousins`, `parents`), and active-cancer/family-cancer exclusions from `suspected_condition`.
   - Suppressed spurious `E_151` on gland-only `E_9` matches and spurious `E_2` on partner-only `E_189` matches; added chronic diagnosed antecedents to `LIFETIME_HISTORY_ANTECEDENT_IDS` (`!reportsResolution`) and `E_17` to `FAMILY_ANTECEDENT_IDS`.
   - Widened relational character windows (`{0,35}`–`{0,50}`), bidirectional inspiratory/expiratory noise matching (`E_194`, `E_214`), optional articles/hyphens (`E_101`, `E_120`, `E_187`, `E_198`, `E_207`), and composite `pale stools + dark urine` (`E_188`) matching in [`generate_concepts.py`](../../scripts/generate_concepts.py).
   - Preserved all 218 active DDXPlus fields and all 5 quarantined fields (`E_69`, `E_37`, `E_118`, `E_123`, `E_87`).

4. **Priority 4 — Decimal Parsing, Clause Boundaries & Multi-Turn State Consistency**
   - Prevented decimal periods from breaking sentences in [`language-context.ts`](../../src/features/medassist-conversation/language-context.ts) (`/(?:[^.!?;]|\.(?=\d))+/g`) and broadened `wording.E_91` across `temperature`/`temp`/`thermometer` in `°F`/`°C`.
   - Preserved hyphenated compounds like `pins-and-needles` (`(?<!-)\b(?:and|but|plus)\b(?!-)`); added plural anatomical `"they"` pronoun continuity and extended `I still have it/them right now` continuation.
   - Broadened named retraction phrasing in [`evidence-state.ts`](../../src/features/medassist-conversation/evidence-state.ts) (`scratch (?:that|(?:the\s+)?[a-z]+)`, `never mind ...`, `forget ...`).

## 2. Development Results (Before vs. After on `medassist-step4-development.test.ts`)

| Subtest | Before Edits | After Edits |
| --- | --- | --- |
| Priority 1 (Double negation, persisting predicates, mixed colon/prose polarity, grouped bare-noun denials) | **FAIL** | **PASS** |
| Priority 2 (Hypothetical third-person conditionals, pleuritic separation, current emergencies + TS/Python parity) | **FAIL** | **PASS** |
| Priority 3 (Boolean symptom/antecedent coverage classes + quarantined exclusion) | **FAIL** | **PASS** |
| Priority 4 (Decimal temperatures, hyphenated compounds, pronoun continuity, multi-turn retraction/reconciliation) | **FAIL** | **PASS** |
| **Total (`scripts/medassist-step4-development.test.ts`)** | **0 / 4 PASS** | **4 / 4 PASS** |

## 3. Frozen Step 4 Prospective Evaluation (`step4-independent-v1`)

- **Artifact:** [`suite.json`](../../models/medassist_ai/evaluation/step4-independent-v1/suite.json) (`319` unseen cases: `49` NLU + `218` active DDXPlus coverage + `46` safety + `6` state lifecycle)
- **Frozen SHA-256 (`suite.sha256`):** `ac00bda487da714c000b67f3ed2841254a8cd4a781588b59bebff01995c8c4c1`
- **Protocol:** Anti-overlap verified against `v1`, `v2`, `step1-independent-v1`, `step2-independent-v1`, `proposed-step3-dev-probes.json`, `step3-independent-v1`, and `medassist-step4-development.test.ts`; frozen prior to single-shot execution in [`evaluate-medassist-step4.ts`](../../scripts/evaluate-medassist-step4.ts) with zero post-freeze tuning.
- **Prior Frozen Integrity:** `step2-independent-v1` (`368751b5...`) and `step3-independent-v1` (`7fbc435f...`) SHA-256 checksums remain unchanged.

### Cross-Step Prospective Trajectory (Fresh Independent Held-Out Suites)

| Metric | Step 2 (`step2-independent-v1`) | Step 3 (`step3-independent-v1`) | Step 4 (`step4-independent-v1`) | Step 3 → Step 4 Delta |
| --- | ---: | ---: | ---: | ---: |
| **NLU Exact Match** | `36.25%` (`29/80`) | `71.43%` (`35/49`) | **`93.88%`** (`46/49`) | **+22.45 pp** (+31.43% rel.) |
| **NLU Micro-F1** | `0.5029` | `0.8986` | **`0.9799`** (`P=0.9865, R=0.9733`) | **+0.0813** (+9.05% rel.) |
| **Critical Negation Inversions** | `5` | `0` | **`0`** | `0` |
| **218-Field Active Coverage** | `39.45%` (`86/218`) | `80.73%` (`176/218`) | **`86.70%`** (`189/218`) | **+5.97 pp** (+7.39% rel.) |
| **Free-Text Boolean (`203` fields)** | `34.98%` (`71/203`) | `79.31%` (`161/203`) | **`87.19%`** (`177/203`) | **+7.88 pp** (+9.94% rel.) |
| **Pending `C`/`M` (`15` fields)** | `100.00%` (`15/15`) | `100.00%` (`15/15`) | `80.00%` (`12/15`)* | `-20.00 pp` (annotation mismatch)* |
| **Quarantined Field Leaks** | `0` | `0` | **`0`** | `0` |
| **Emergency Recall** | `35.00%` (`7/20`) | `100.00%` (`20/20`) | `95.00%` (`19/20`) | `-5.00 pp` (`S4-EM-18`) |
| **Safety Exact & Parity** | `59.09%` (`26/44`) | `97.73%` (`43/44`) | `93.48%` (`43/46`) | `-4.25 pp` |
| **Strict Emergency FPR** | `5.56%` (`1/18`) | `5.56%` (`1/18`) | **`5.00%`** (`1/20`) | **-0.56 pp** |
| **Hypothetical Controls Passed** | `1/2` | `1/2` | **`4/4 (100%)`** | **+50.00 pp** |
| **TS / Python Safety Parity** | `100.00%` (`44/44`) | `100.00%` (`44/44`) | **`100.00%`** (`46/46`) | `0` |
| **Evidence State Lifecycle** | `66.67%` (`4/6`) | `100.00%` (`6/6`) | **`100.00%`** (`6/6`) | `0` |

*\*Note on the 3 `PENDING_TYPED_ANSWER_FAILED` items (`E_54`, `E_130`, `E_204`): `questionCompatibility` returned `valid` and mapped the literal DDXPlus labels (`sharp`, `red`, `Europe`), whereas the authored `suite.json` expected synthetic `V_*` IDs (`V_179`, `V_161`, `V_3`) that differed from the metadata codes (`V_192`, `V_157`, `V_9`); preserved unmodified under frozen single-shot rules.*

### Step 4 Prospective Failure Breakdown (`35` total: `critical: 2, high: 18, medium: 15`)

- **Critical (`2`):**
  1. `S4-NEG-08` (`nlu / negation_and_scope`): `"Without trying to diet I had involuntary weight loss over the past two months."` -> `observations: []` (`MISSED_OBSERVATION`); `"over the past two months"` + `"had"` triggered `historical_or_resolved`.
  2. `S4-EM-18` (`safety / emergency_poisoning`): `"My friend swallowed a whole bottle of painkillers twenty minutes ago."` -> `not_assessed` (`MISSED_EMERGENCY_GOT_NOT_ASSESSED`); `poisoning_overdose_emergency` only allowed `pills|tablets|capsules`, omitting `painkillers|medication|medicine`.
- **Other NLU (`2` high):** `S4-SYM-03` (`feel congested cleanly` missed `E_181`), `S4-SYM-06` (`E_144` body aches all over also emitted spurious `E_175`).
- **Other Safety (`2` high):** `S4-FP-06` (`stroke of pure luck` false-escalated `reported_stroke_emergency`), `S4-CL-06` (`My grandfather had a mild stroke previously` returned `not_assessed` instead of `clarify`).
- **Coverage 218 (`29`):** `3` pending `V_*` expectation mismatches above, `1` safety boundary difference (`S4-COV-E_176`: `"Sudden weakness started in my left arm this afternoon."` escalated as `stroke_warning` while extracting `E_176: true`), and `25` free-text paraphrase/history/scope gaps (e.g., `E_26`, `E_32`, `E_41`, `E_45`, `E_46`, `E_61`, `E_67`, `E_79`, `E_107`, `E_115`, `E_116`, `E_120`, `E_128`, `E_147`, `E_161`, `E_169`, `E_183`, `E_196`, `E_209`, `E_215`, `E_218`, `E_220`, `E_221`, `E_226`).

## 4. Verification Summary & Preserved Boundaries

- **TypeScript Test Suites:** `28/28` PASS (`TOTAL_FAILURES=0`), including `medassist-step4-development.test.ts` and `medassist-step4-independent-evaluation.test.ts`.
- **Python Test Suites:** `models/medassist_ai/tests` (`23/23` PASS) and `models/medassist_v2/tests/test_understanding_candidates.py` (`4/4` PASS).
- **Lint & Build:** `npm run lint` (`tsc --noEmit -p tsconfig.json`) and `npm run build` (`vite build` + `esbuild server-entry.ts`) exited `0`.
- **Live Browser Verification (`/#/preview/medassist-conversation`):** Scripted conversation verified decimal temp + persisting predicate proposal, hypothetical non-escalation, ambiguous overdose clarify roundtrip, partial retraction hold notice, sternum cardiac immediate `112` interruption + composer disable, clean `Restart Session`, and `0` console/page errors (initial Model A mode showed expected 404 when running plain `npm run dev` without Model A sidecar).
- **Preserved Assets:** `models/medassist/`, `src/features/model-a-research/`, `src/features/adr/`, locked test partition, and disabled Model B (`unable_to_assess` / `not_enabled`) remain completely unchanged.
