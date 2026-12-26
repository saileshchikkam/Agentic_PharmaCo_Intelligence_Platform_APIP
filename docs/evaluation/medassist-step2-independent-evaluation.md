# MedAssist Step 2: Independent Natural-Language Evaluation Report

- **Date:** 2026-12-03
- **Branch:** `feat/medassist-jayanth`
- **Baseline Evaluated (Unchanged):** `2f4edc7` (`implementation_modified: false`)
- **Frozen Dataset:** [suite.json](../../models/medassist_ai/evaluation/step2-independent-v1/suite.json) (`348` cases)
- **Checksum (`suite.sha256`):** `368751b5e2edda4ffa569ad81b056ecd54f47ce44d1fccfeb2c9ff1963375f7c` ([suite.sha256](../../models/medassist_ai/evaluation/step2-independent-v1/suite.sha256))
- **Machine Report:** [evaluation-report.json](../../models/medassist_ai/evaluation/step2-independent-v1/evaluation-report.json)
- **Assessment:** **NO-GO** (for unseen natural-language generalization and clinical-readiness gates; engineering evaluation only — no human clinical sign-off).

---

## 1. Audit of Step 1 Independent Evaluation & Prior Suites

Prior to constructing Step 2, existing Step 1 evaluation artifacts were audited:

1. **Step 1 Independent Suite ([step1-independent-v1/suite.json](../../models/medassist_ai/evaluation/step1-independent-v1/suite.json), SHA-256 `c8324ab5a7dc77f04452b1cf43493c3068cbdedcbcaab39496c272ebea8a4c37`, run via [medassist-step1-independent-evaluation.test.ts](../../scripts/medassist-step1-independent-evaluation.test.ts)):**
   - **Recorded Metrics:** `56/56` assertions passing (`44` safety cases: `24` escalate, `14` not_assessed, `6` clarify; `10` NLU cases; `1` TS/Python `ProvisionalSafety` parity test; `1` across-turn state test).
   - **Pre-Step-1 Baseline Failures (recorded on `44d19d7` in [2026-12-02 history](../history/2026-12-02.md)):** Step 1 development safety probes `3/11` positives escalated and `7/10` controls `not_assessed`; `medassist-understanding.test.ts` `3/5` (`nlp-115` stroke declaration miss, `coverage-08` ordering); `medassist-final-scope.test.ts` `63/64`; `medassist-post-l7-context.test.ts` `31/32`; `medassist-wording-coverage.test.ts` `247/249`; `medassist-recognition.test.ts` `8/9`.
   - **Audit Limitations:**
     - **Narrow Schema Coverage:** `nlu_cases` exercised only **7** of **218** active DDXPlus definitions (`E_91, E_201, E_97, E_74, E_51, E_148, E_53`; `3.2%`).
     - **Missing Checksum & JSON Report:** No `.sha256` lockfile or quantitative metrics report (no Precision/Recall/F1, FPR, or severity stratification).
     - **Development Coupling:** Authored inside Step 1 (`714daaf`) directly around Step 1 target patterns rather than unconstrained patient paraphrases across all 218 definitions.

2. **Natural Understanding v2 ([natural-symptom-understanding-v2/suite.json](../../models/medassist_ai/evaluation/natural-symptom-understanding-v2/suite.json) & [evaluation-report.json](../../models/medassist_ai/evaluation/natural-symptom-understanding-v2/evaluation-report.json)):**
   - **Recorded Metrics:** `240/240` (`100.00%`), `0` critical negation inversions, `0` other-person leakage, `0` missed emergencies.
   - **Audit Limitations:** Exercises only **21** distinct DDXPlus evidence IDs (`9.6%`), omitting the remaining **197** active definitions and omitting multi-turn pending retraction / `C`/`M` typed answers.

3. **Clinical Boundary:** Neither prior suite nor Step 2 uses real patient records or clinician gold labels (`clinical_labels: false`); Mahesh P pharmacy review and clinical validation remain unexecuted.

---

## 2. Step 2 Dataset Provenance & Protocol

- **Construction:** Built in [build-step2-independent-eval.ts](../../scripts/build-step2-independent-eval.ts) directly from [symptom-schema-metadata.json](../../models/medassist_ai/docs/symptom-schema-metadata.json) and patient-language challenge classes without copying prior suites or inspecting `concepts.ts` regex definitions beyond the top 60 baseline lines.
- **Anti-Overlap & Integrity Gate:** Programmatically verified `0` verbatim case overlap across `symptom-understanding-v1`, `natural-symptom-understanding-v2`, `step1-independent-v1`, `medassist-safety-step1-development.test.ts`, and `medassist-complete-coverage.test.ts`; verified full 218-field active coverage (`110` symptoms + `108` antecedents) and strict exclusion of the 5 quarantined definitions (`E_69, E_37, E_118, E_123, E_87`).
- **Frozen Before Execution:** SHA-256 locked (`368751b5e2edda4ffa569ad81b056ecd54f47ce44d1fccfeb2c9ff1963375f7c`) before running [evaluate-medassist-step2.ts](../../scripts/evaluate-medassist-step2.ts) once against unchanged commit `2f4edc7`. No code or held-out suite edits were made after viewing scores.

---

## 3. Baseline Independent Evaluation Results (`2f4edc7`)

### 3.1 Summary Scorecard

| Evaluation Area | Cases | Exact Pass | Key Quantitative Metrics |
|---|---:|---:|---|
| **NLU Suite (`nlu_cases`)** | 80 | 29 (**36.25%**) | Micro Precision **0.7544**, Recall **0.3772**, F1 **0.5029** (`TP=43, FP=14, FN=71`) |
| **218 Active DDXPlus Coverage** | 218 | 86 (**39.45%**) | Free-text `B`: **71/203 (34.98%)**; Pending `C/M`: **15/15 (100.00%)**; Quarantined leaks: **0** |
| **Emergency Safety (TS + Py)** | 44 | 26 (**59.09%**) | Emergency Recall **0.3500** (`7/20`), Precision **0.8750**, F1 **0.5000**; FPR strict **5.56%** (`1/18`), FPR any-suppress **11.11%** (`2/18`); Clarify **3/6**; TS/Py Parity **44/44 (100%)** |
| **State Lifecycle & Confirmation** | 6 | 4 (**66.67%**) | `retract_partial_pending` & `reconcile_new_confirmation` failed on comma-split retractions |

### 3.2 NLU Breakdown by Category & Stratified Dimensions

- **By Category (`passed / total`, `TP/FP/FN`):**
  - `symptom_identification_multi`: `0 / 18` (`TP=4, FP=1, FN=37`)
  - `negation_and_scope`: `3 / 14` (`TP=18, FP=4, FN=15`)
  - `uncertainty_and_hedging`: `4 / 8` (`TP=4, FP=3, FN=3`)
  - `temporal_and_historical`: `4 / 9` (`TP=1, FP=1, FN=4`)
  - `third_person_and_hypothetical`: `6 / 8` (`TP=0, FP=0, FN=3`)
  - `spelling_informal_paraphrase`: `2 / 10` (`TP=11, FP=3, FN=8`)
  - `contradictions_and_corrections`: `4 / 6` (`TP=5, FP=1, FN=1`)
  - `quarantined_and_unmapped_controls`: `6 / 7` (`TP=0, FP=1, FN=0`)
- **Negation Performance:** `20.00%` exact on negation-tagged subset; **5 critical negation inversions** across the suite (`S2-NEG-06`, 3 in `S2-NEG-13`, `S2-SP-10`).
- **Temporal Performance:** `14.29%` exact on temporal-tagged subset; `1` historical false positive (`S2-TMP-01`).
- **Speaker / Hypothetical Isolation:** **0** other-person leakage and **0** hypothetical leakage in `third_person_and_hypothetical`, though patient contrast clauses following third-person openers were dropped (`S2-3P-03`, `S2-3P-08`); note `S2-CTL-05` (`"Two of my siblings in the family have asthma."`) leaked into `E_124` (patient asthma) because `"siblings"` is missing from third-person scoping.
- **Uncertainty Performance:** `2` false-certainty leaks (`S2-UNC-02`, `S2-UNC-06`) plus `S2-UNC-05` spurious confirmation (`E_50: true`).
- **Bilingual Telugu Subset (evaluated separately):** `0 / 3` exact (`TP=3, FP=3, FN=2`).
- **218 Active DDXPlus Coverage Breakdown:** Symptoms `45 / 110`, Antecedents `41 / 108` (`108` free-text cases returned zero observations; `24` partial/wrong/safety collisions).

### 3.3 Error Counts by Severity & Type

- **Total Failures:** `203` across `348` cases (`by_section`: `nlu: 51`, `coverage_218: 132`, `safety: 18`, `state_lifecycle: 2`)
- **By Severity:** `critical: 26`, `high: 104`, `medium: 73`, `low: 0`
- **Top Error Types:** `PARAPHRASE_NOT_MAPPED: 129`, `MISSED_OBSERVATION: 41`, `MISSED_EMERGENCY_GOT_NOT_ASSESSED: 13`, `SPURIOUS_OBSERVATION: 7`, `SAFETY_EXPECTED_clarify_GOT_not_assessed: 5`, `VALIDATION_FAILED: 4`, `NEGATION_INVERSION: 3` cases (`5` tuple inversions), `CLARIFY_MISMATCH_GOT_ESCALATE: 3`, `STATE_LIFECYCLE_MISMATCH: 2`, `UNCERTAIN_TO_CONFIRMED_LEAK: 2`.

---

## 4. Detailed Root-Cause Error Analysis & Reproducible Examples

### 4.1 Whole-Message Crash via Non-Pending `C`/`M` Concept Emission (`VALIDATION_FAILED`)
- **Examples:** `S2-SYM-07` (`"Every muscle in my body aches and I broke out in a red patchy rash on my arms."`), `S2-SYM-15` (`"Deep breaths make a sharp pain flare up in my ribs, though bending forward eases it slightly."`), `S2-NEG-03` (`"There is no sign of a rash anywhere and zero swelling in my ankles."`).
- **Root Cause:** `concepts.ts` registers all 218 concepts (including `C` and `M` child fields such as `E_133` rash location, `E_54` pain character, `E_152` swelling location) in `languageConcepts`. During free-text extraction without a pending question (`understanding.ts` line 68), matching those `M`/`C` patterns emits boolean values (`true`/`false`) for typed `M`/`C` fields. `readProposal()` (`natural.ts` lines 154–156, `TYPED_VALUE`) then rejects the **entire** proposal (`validation_failed: true`), wiping out valid parent observations (`E_53`, `E_129`, `E_151`, `E_175`).

### 4.2 Pain Site Exception Desync Between `understanding.ts` and `readProposal()`
- **Example:** `S2-CON-06` (`"My back aches a lot, though I have no pain anywhere else."`) -> `observations: []`, `validation_failed: true`.
- **Root Cause:** `understanding.ts` lines 137–143 resolve `E_53` to `true` via `/anywhere else/i`, but `natural.ts` line 188 validates `SOURCE_CONFLICT` using `pain-scope.ts`'s `hasPainException(text)`, which only recognizes `apart from|except|other than` and `no pain ... but ...`. Because `"though I have no pain anywhere else"` is missing from `hasPainException`, `readProposal()` discards the entire extraction.

### 4.3 Comma-Split Retraction Bypass in Evidence State (`state_lifecycle`)
- **Examples:** `S2-ST-01` (`"I have a cough and red eyes today."` -> `"Actually, I do not have a cough."`) and `S2-ST-05` (`"Actually wait, no cough today."`) both returned `updates_eids: []`, `can_confirm_pending: true`, leaving `E_201` confirmable.
- **Root Cause:** `reportClauses()` splits at commas, turning `"Actually, I do not have a cough."` into `["Actually", "I do not have a cough"]` and `"Actually wait, no cough today."` into `["Actually wait", "no cough today"]`. `evidence-state.ts` lines 18–23 check each `clause.quote` individually for `/^(?:actually|wait|sorry|correction)[,\s]+.../`, so comma-separated retraction markers never match.

### 4.4 Negation, Uncertainty, Typo-Meta & Scope Bugs
- **Missing Negation Words (`nothing`, `zero`):** `S2-NEG-13` (`"I only have a cough—nothing else like fever, rash, or diarrhea."`) inverted `E_91`, `E_129`, `E_51` to `confirmed: true` because `negationCue` ([language-context.ts](../../src/features/medassist-conversation/language-context.ts) line 9) omits `nothing` and `zero`. Likewise in safety, `S2-FP-10` (`"Zero chest pain, no arm numbness, no sweating, and breathing completely easy."`) triggered `clarify` because [provisional-rules.v2.json](../../models/medassist_ai/safety/provisional-rules.v2.json) `negation_before` lacks `zero`.
- **Double Negation & Typo Meta:** `S2-NEG-06` (`"I cannot say I have no headache..."`) inverted `E_53` to `false`. `S2-CON-03` (`"I typed nausea by mistake, I meant sore throat."`) confirmed both `E_148` and `E_97` because `language-context.ts` lacks `safety.ts`'s `CORRECTION_META` exclusion for typo descriptions.
- **Uncertainty Leakage:** `S2-UNC-02` (`"Hard to say whether this counts as nausea..."`) confirmed `E_148: true` (`hard to say` missing from `uncertaintyCue`); `S2-UNC-05` (`"Could it be dizziness, sweating, or neither?"`) confirmed `E_50: true` because `sharedUncertainty` (`language-context.ts` line 129) only propagates across `and`, not commas; `S2-UNC-06` (`"Not convinced I have diarrhea, wait—it might just be soft stools."`) confirmed `E_51: false`.
- **Temporal & Family Scoping:** `S2-TMP-01` (`"Five winters ago I had constant coughing fits..."`) leaked `E_201: true` because `pastCue` omits seasonal nouns (`winters/summers/...`). `S2-CTL-05` (`"Two of my siblings in the family have asthma."`) leaked into `E_124` (patient asthma) because `"siblings"` is missing from the third-person regex (`language-context.ts` line 99). Conversely, valid lifetime and family-history DDXPlus antecedents (`E_107` past stroke, `E_142` mother asthma, `E_165` brother pneumothorax) are systematically blocked because `understanding.ts` line 99 discards every `context !== 'current'` clause regardless of `kind === 'antecedent'`.
- **Third-Person Contrast:** `S2-3P-03` (`"My wife has diarrhea and nausea today, while my own symptoms are chills and a headache."`) missed patient `E_94` and `E_53` because `"while"` / `"my own symptoms"` does not reset `freshSubject` back to `'target'`.

### 4.5 Bilingual Telugu Issues (Evaluated Separately)
- `S2-SP-10` (`"naku daggu ledu kani mukku karuthondi"`): **Negation inversion** (`E_201: true` instead of `false`) because Telugu post-verbal `"ledu"` / `"లేదు"` is unhandled by `negationCue`; `"mukku karuthondi"` missed `E_181`.
- `S2-SP-09` (`"నాకు విపరీతమైన తలనొప్పి మరియు వాంతులు అవుతున్నాయి"`): `"వాంతులు"` (vomiting) mapped to `E_148` (nausea).
- `S2-SP-08` (`"naku jwaram mariyu gontu noppi undi"`): Bare `"noppi"` fired `E_53` alongside `E_97` (`gontu noppi`).

### 4.6 Unseen Emergency Recognition & False-Positive Analysis
- **13 Missed Emergencies (`35.0%` recall):** Unseen realistic expressions missed both TS and Python matchers: anatomical synonyms (`sternum`, `breastbone` in `S2-EM-04/05`), color/phrase variants (`went bluish`, `cannot suck any air`, `cannot pull in air`, `take a single breath`, `struggling frantically to` in `S2-EM-01/02/03/20`), FAST variants (`sagged down`, `raise his right hand`, `tangled speech` in `S2-EM-07/09`), internal hematemesis (`vomiting ... fresh red blood` in `S2-EM-11`, `coffee grounds` in `S2-COV-E_210`), `"crumpled ... won’t open her eyes"` (`S2-EM-12`), `"violent shaking seizures"` (`S2-EM-14`), `"airway feels closing"` (`S2-EM-15`), and `"whole bottle of blood pressure pills"` (`S2-EM-18`).
- **Safety False Positives & Over-Escalation:**
  - `S2-FP-10` (`"Zero chest pain..."`) -> false `'clarify'` (missing `zero` negation).
  - `S2-FP-08` (`"...stroke of good fortune."`) -> false `'escalate'` (idiom list lacks `stroke of good fortune`).
  - `S2-COV-E_145` (`"My menstrual bleeding has been unusually heavy..."`) -> false `'escalate'` (DXXPlus benign `E_145` collides with `bleeding.{0,30}heavy`).
  - `S2-CL-02`, `S2-CL-04`, `S2-CL-06` -> over-escalated instead of `'clarify'` because `PAST_CARDIAC_BARE` (`experienced ... before`) and `UNCERTAIN_FRAMING` (`could ... mean`, `wondering if`) miss natural phrasing.

---

## 5. Safety-Critical Unresolved Issues

1. **Unseen urgent emergency paraphrase recall is `35.0%` (`7/20`)**, with critical misses in acute breathing distress, sternum/breastbone ACS descriptions, FAST stroke variants, hematemesis, active seizures, airway swelling, and pill-bottle overdose.
2. **Negation false-positive / inversion hazards:** Safety `zero` negation triggers false `clarify` (`S2-FP-10`), NLU `nothing`/`zero` omissions cause **5** positive negation inversions (`S2-NEG-13`, `S2-NEG-06`, `S2-SP-10`), and Telugu `"ledu"` flips absent symptoms positive.
3. **Comma-separated pending retractions (`"Actually, I do not have a cough."`) silently bypass `contextUpdates()`**, leaving retracted symptoms confirmable (`S2-ST-01`, `S2-ST-05`).
4. **Free-text mentions of `C`/`M` qualifiers (`"sharp pain"`, `"red rash on my arms"`, `"swelling in my ankles"`) trigger `TYPED_VALUE` crashes inside `understand()`**, dropping all valid observations in the turn (`S2-SYM-07`, `S2-SYM-15`, `S2-NEG-03`).
5. **No human clinical validation:** Provisional rules and all 218 concept mappings remain unreviewed by Mahesh P / qualified clinicians. Model B remains disabled.

---

## 6. Step 2 Assessment & Step 3 Recommendations

### Step 2 Assessment: **NO-GO**
While Step 2 confirms strong engineering guardrails in **typed pending `C`/`M` compatibility (`15/15`, `100%`)**, **TS/Python safety parity (`44/44`, `100%`)**, **zero quarantined field leakage (`0/5`)**, and **zero third-person/hypothetical leakage on focused speaker controls (`S2-3P-01..07`)**, unseen natural-language recall (`35.0%` emergency recall, `0.5029` NLU micro-F1, `34.98%` free-text 218 coverage, `4/6` state lifecycle, `3/6` clarify detection) does **not** meet reliability thresholds for generalized free-text intake.

### Recommended Actions for Step 3
*(Concrete development reproducers saved separately from the held-out suite in [proposed-step3-dev-probes.json](../../models/medassist_ai/evaluation/step2-independent-v1/proposed-step3-dev-probes.json).)*

1. **Fix `C`/`M` Free-Text Validation Crash (`understanding.ts`):** Exclude `data_type !== 'B'` definitions from boolean observation emission when `pending?.evidence_id !== c.evidence_id` (storing only parent symptom or unstructured location/character detail notes), eliminating all `TYPED_VALUE` crashes.
2. **Harmonize `pain-scope.ts` with `understanding.ts` & `natural.ts`:** Move `/anywhere else|everywhere else|nothing else|nowhere else/i` site-exception recognition into shared `hasPainException()` so `readProposal()` never rejects valid site exceptions as `SOURCE_CONFLICT`.
3. **Fix Comma-Split Retractions (`evidence-state.ts`):** Detect sentence/turn-leading retraction markers (`actually`, `wait`, `sorry`, `correction`) across adjacent comma clauses or at the sentence level rather than requiring marker + negation inside one split sub-clause.
4. **Generalize Negation, Temporal & Family Scoping (`language-context.ts`, `provisional-rules.v2.json`):**
   - Add `nothing`, `zero`, `haven't` scope patterns to both `negationCue` and `provisional-rules.v2.json`, handle `not without` / double negation cleanly, and exclude `CORRECTION_META` (`typed ... by mistake`) clauses in `language-context.ts`.
   - Extend `uncertaintyCue` (`hard to say`, `not convinced`), propagate `sharedUncertainty` across comma-separated disjunction lists, and add `siblings` + seasonal temporal units (`winters|summers|...`).
   - Support `"while my..."` subject reset back to `'target'`, and distinguish lifetime/family-history `antecedent` definitions (`E_107`, `E_142`, `E_165`, etc.) from acute symptom recency checks.
   - Add dedicated Telugu post-verbal negation (`ledu`, `లేదు`) handling and disambiguate vomiting (`వాంతులు`) vs nausea (`E_148`).
5. **Expand Safety Paraphrase & Clarify Coverage (`provisional-rules.v2.json`):**
   - Add sternum/breastbone ACS synonyms, flexible breathing-struggle/cyanosis/FAST stroke patterns, hematemesis (`vomiting ... blood`, `coffee ground`), seizure/unresponsive paraphrases, and pill-bottle overdose expressions, while excluding menstrual bleeding (`E_145`) and `stroke of good fortune`.
   - Broaden `PAST_CARDIAC_BARE` (`experienced ... before`) and `UNCERTAIN_FRAMING` (`could ... mean`, `wondering if`) so ambiguous queries route to `'clarify'` cleanly.
6. **Generalize Lexical/Syntactic Coverage Across All 218 Active DDXPlus Fields (`concepts.ts` / controlled normalization):** Expand synonym/paraphrase coverage (especially the `108` antecedents and non-core `80` symptoms) using lemma/phrase templates validated against clinical review rather than brittle exact multi-word regexes, and verify Step 3 improvements on a **brand-new Step 3 held-out set** (never tuning directly on `step2-independent-v1`).
