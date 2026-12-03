# MedAssist Step 3: Remediation & Prospective Independent Evaluation Report

- **Date:** 2026-12-03
- **Branch:** `feat/medassist-jayanth`
- **Starting Checkpoint:** `d155039`
- **Prospective Frozen Suite:** [suite.json](../../models/medassist_ai/evaluation/step3-independent-v1/suite.json) (`317` brand-new cases)
- **Prospective Checksum (`suite.sha256`):** `7fbc435f9cae9110f198ff38d622042a2feaebf40bca4fa176721a4cf316057f` ([suite.sha256](../../models/medassist_ai/evaluation/step3-independent-v1/suite.sha256))
- **Prospective Machine Report:** [evaluation-report.json](../../models/medassist_ai/evaluation/step3-independent-v1/evaluation-report.json)
- **Step 2 Immutable Suite Preserved:** [step2-independent-v1](../../models/medassist_ai/evaluation/step2-independent-v1/suite.json) (`suite.sha256`: `368751b5e2edda4ffa569ad81b056ecd54f47ce44d1fccfeb2c9ff1963375f7c`, unmodified)
- **Assessment:** **CONDITIONAL PASS** (engineering remediation verified across separate development tests, all regressions, live browser checks, and single-shot prospective evaluation with `100%` emergency recall and `0` negation inversions; human clinical sign-off remains pending and Model B remains disabled).

---

## 1. Root Causes Fixed (Phases A–E)

1. **Emergency Recognition & TS/Python Parity (`models/medassist_ai/safety/provisional-rules.v2.json`, `src/features/medassist-safety/safety.ts`, `models/medassist_ai/safety/provisional.py`):**
   - Added `zero(?!\s+(?:air|oxygen|breath(?:ing)?)\b)` negation protection (eliminating false clarification on `"Zero chest pain..."` while keeping `"Zero air reaching my lungs"` escalating).
   - Added idiomatic exclusions (`stroke of (?:good |bad )?(?:luck|fortune|genius|...)`), benign menstrual-bleeding filtering (`MENSTRUAL_BLEEDING_ONLY` without acute hemorrhage cues), broader `uncertain_framing` (`could ... mean`, `wondering if`, `not sure if`), and broader `past_cardiac_bare` (`experienced|suffered ... before`, `mild|minor|mini stroke|heart attack`).
   - Expanded breathing distress (`suck air`, `pull in air`, `take a single breath`, adverbial `struggling ... to`, `went bluish`, `gasping silently`), ACS sternum/breastbone/anvil/weight pressure combinations, FAST stroke variants (`sagged`, `raise ... hand`, `tangled speech`), hematemesis (`vomiting ... red blood`, `coffee ground`), active convulsions/unresponsiveness, airway swelling, and pill-bottle overdose patterns across unified JSON rules loaded identically in TypeScript and Python.
2. **NLU `C`/`M` Validation Crash & Pain-Scope Desync (`src/features/medassist-conversation/understanding.ts`, `src/features/medassist-conversation/pain-scope.ts`):**
   - Filtered non-pending free-text clause extraction in `understanding.ts` to boolean (`data_type === 'B'`) definitions (retaining `C`/`M` strictly for typed pending-question resolution), eliminating `TYPED_VALUE` crashes inside `readProposal()` when free text contains `"sharp back pain"`, `"red rash on forearms"`, or `"swelling in ankle"`.
   - Harmonized `/\b(?:no\s+pain|without\s+pain)\b[^.!?;]{0,28}\b(?:anywhere else|everywhere else|nowhere else|rest of (?:my |the )?body)\b/i` inside shared `hasPainException()` in `pain-scope.ts` so `readProposal()` validates valid site-exception complaints without `SOURCE_CONFLICT`.
3. **Language Scoping, Em-Dash Lists, Telugu Contrast & Lifetime/Family Antecedents (`src/features/medassist-conversation/language-context.ts`, `src/features/medassist-conversation/understanding.ts`):**
   - Fixed em-dash clause splitting (`—|--` without requiring surrounding `\b`), added `nothing` and `zero` negation cues alongside explicit comma list-negation scoping (`nothing else like X, Y, or Z`), added Telugu post-verbal negation (`ledu`, `kaadu`, `కాదు`, `లేదు`) and Telugu clause contrast separators (`కానీ`, `మరియు`, `kani`, `kaani`, `mariyu`).
   - Added `hard to say`, `not convinced`, `could (?:it|this) be` to `uncertaintyCue` and extended `sharedUncertainty` across comma disjunction lists (`Could it be X, Y, or neither?`).
   - Added seasonal temporal markers (`winters?|summers?|springs?|autumns?`, `teenager`), typo-correction meta exclusions (`typed ... by mistake`), third-person `"while my own"` subject resets, `"siblings"`/`"relatives"`/`"grandparents"` in `other_person` scoping, and selective allowance of explicit lifetime/family DDXPlus `antecedent` definitions while keeping quarantined `E_87` (`siblings ... asthma`) and patient `E_124` strictly blocked.
4. **Comma-Split Pending Retractions (`src/features/medassist-conversation/evidence-state.ts`):**
   - Added intra-sentence `correctionLead` state across adjacent comma-separated clauses so `"Actually, I do not have a cough."`, `"Sorry wait, no nausea now."`, and `"Sorry, scratch that fever."` populate `contextUpdates`, set `canConfirmPending = false`, and hold withdrawn items out of confirmable pending drafts.
5. **218-Field Active Coverage (`scripts/generate_concepts.py`, `src/features/medassist-conversation/concepts.ts`):**
   - Generalized morphological/layperson patterns and Telugu nasal discharge expressions across the 218 active fields while strictly preserving the 30 baseline anchor orderings, all 256 frozen `wording-coverage` assertions, and the 5 quarantined definitions (`E_69, E_37, E_118, E_123, E_87`).

---

## 2. Step 2 Baseline vs. Prospective Step 3 Results

> Note: Step 2 ([step2-independent-v1](../../models/medassist_ai/evaluation/step2-independent-v1/suite.json)) remained strictly immutable (`2f4edc7`). Step 3 was benchmarked in a single pass against a **brand-new, zero-overlap 317-case prospective evaluation suite** ([step3-independent-v1](../../models/medassist_ai/evaluation/step3-independent-v1/suite.json)) frozen prior to execution.

| Metric | Step 2 Unchanged Baseline (`step2-independent-v1`) | Step 3 Prospective (`step3-independent-v1`) |
|---|---:|---:|
| **Safety Exact Accuracy (`44` cases)** | 59.09% (`26/44`) | **97.73%** (`43/44`) |
| **Emergency-Warning Recall (`20` cases)** | 35.00% (`7/20`) | **100.00%** (`20/20`) |
| **Emergency Precision / F1** | 0.8750 / 0.5000 | **0.9524 / 0.9756** |
| **Safety Control FPR (`18` controls)** | 5.56% strict / 11.11% any-suppress | **5.56% strict / 5.56% any-suppress** (`1/18`) |
| **Clarify Detection & Round-Trip (`6` cases)** | 3/6 | **6/6 (100.00%)** |
| **TS / Python Safety Parity** | 44/44 (100.00%) | **44/44 (100.00%)** |
| **NLU Exact-Case Match** | 36.25% (`29/80`) | **71.43%** (`35/49`) |
| **NLU Observation Micro P / R / F1** | 0.7544 / 0.3772 / **0.5029** | **0.9841 / 0.8267 / 0.8986** |
| **Critical Negation Inversions** | 5 | **0** |
| **Other-Person / Hypothetical / Historical / Uncertain Leaks** | 0 / 0 / 1 / 2 | **0 / 0 / 0 / 0** |
| **Bilingual Telugu Subset** | 0/3 | **2/2 (100.00%)** |
| **218 Active Fields Overall** | 39.45% (`86/218`) | **80.73%** (`176/218`) |
| **203 Free-Text Boolean Fields** | 34.98% (`71/203`) | **79.31%** (`161/203`) |
| **15 Pending Typed `C`/`M` Compatibility** | 100.00% (`15/15`) | **100.00%** (`15/15`) |
| **Quarantined Field Leakage** | 0 | **0** |
| **State Lifecycle Accuracy (`6` cases)** | 66.67% (`4/6`) | **100.00%** (`6/6`) |

---

## 3. Unresolved Prospective Failures (`step3-independent-v1`)

Total failures: `57 / 317` (`critical: 4`, `high: 33`, `medium: 20`):
- **Safety False Positive (`S3-FP-16`, hypothetical):** `"If someone at work suddenly started having convulsions, what should coworkers do?"` escalated on `unresponsive_warning` because `HYPOTHETICAL` does not allow intervening prepositional phrases (`at work`) or `started` between `"if someone"` and `"starts"`.
- **Double-Negation Validator Mismatch (`S3-NEG-04`):** `"I cannot say I have no cough..."` flipped cleanly in `language-context.ts` (`negative: false`), but `readProposal()` (`natural.ts` line 176) lacks `doubleNegAffirm` and failed closed (`VALIDATION_FAILED`, `0` inversions, dropped positive `E_201`).
- **Remaining NLU Structural Gaps (`S3-SYM-02`, `S3-NEG-05`, `S3-NEG-06`, `S3-SYM-03..14`, `S3-3P-04`, `S3-TMP-03`):**
  - Decimal temperature splitting (`102.4F` split at `.` inside `[^.!?;]+` in `reportClauses`).
  - `subRegex` (`\bnot\s+...`) splitting inside negated resolution phrases (`"has not subsided yet"`, `"has not stopped either"`).
  - Colon positive reset (`"chills: present"` after `"Diarrhea: absent,"`) misclassified as `ambiguousList`.
  - Remaining lexical paraphrases across `14` NLU items and `40` `coverage_218` free-text phrases (e.g., `"Mother suffers from chronic asthma"`, `"watery tears keep rolling"`, `"they itch severely"`, `"pin-and-needles"` on feet, `"swollen and tender"` without `"nodes"` adjacency), plus `S3-COV-E_128` (`brief suffocation` escalated conservatively as `explicit_cannot_breathe`).

---

## 4. Preservation & Runtime Verification
- **Model A & Model B Preserved:** Sealed Model A artifacts, `release_test_patients.zip`, Model B disabled status (`unable_to_assess`), and 223 DDXPlus definitions (`218` active + `5` quarantined) remain untouched.
- **Automated Suites Executed After Final Edit:**
  - Step 3 Dev Tests (`medassist-step3-development.test.ts`): **15/15 PASS**
  - Step 1, Step 2 & Step 3 Integrity/Evaluation Tests (`medassist-step1-independent-evaluation.test.ts` **56/56**, `medassist-safety-step1-development.test.ts` **22/22**, `medassist-step2-independent-evaluation.test.ts` **3/3**, `medassist-step3-independent-evaluation.test.ts` **3/3**)
  - Full TypeScript Regression Sweep: **27/27 scripts PASS (exit 0)** (including `medassist-understanding`, `medassist-recognition`, `medassist-natural-evaluation` `240/240`, `medassist-complete-coverage` `7/7`, `medassist-language-variation`, `medassist-post-l7-*`, `medassist-final-scope` `64/64`, `medassist-wording-coverage` `256/256`, `medassist-phase-a2-3..c2`, `medassist-ai`, `medassist-chat`, `medassist-governance`, `medassist-reliability`)
  - Python Tests: `models/medassist_ai/tests` **23/23 PASS**, `models/medassist_v2/tests/test_understanding_candidates.py` **4/4 PASS**
  - `npm run lint` (`tsc --noEmit`) & `npm run build`: **PASS**
  - Live Browser Check (`http://localhost:3000/#/preview/medassist-conversation`): verified non-crashing `C`/`M` extraction, comma-split retraction holding, ambiguous clarification resolution, immediate cardiac sternum-sweat escalation (`112`), clean session restart, and `0` uncaught page/console errors.
