# MedAssist Step 6 — Model A Optimization, Step 5C Defect Resolution, Integrated E2E & Prospective Benchmark

**Date:** 2026-12-19

**Branch:** `feat/medassist-jayanth` (continuing from Step 5C commit `82ab350ca39cc5dd53526ca107c29b25efcab97f`)

**Scope:** Diagnose and optimize genuine `campaign-2026-v1` Model A conversational candidate selection (`topical-candidates.v2` -> `soft-boost-global.v3`); resolve the 80 Step 5C independent failure inventory items at source level across emergency safety (`TS` + `Python` parity), clarify boundaries, negation, uncertainty, pain-scope, object-targeted/replacement retractions, state lifecycle, and 218-field active coverage while preserving the 5 quarantined definitions (`E_69`, `E_37`, `E_118`, `E_123`, `E_87`); run a 28-journey zero-fallback integrated Model A E2E benchmark and live browser verification; investigate Python testing infrastructure gaps; assess Model B feasibility; and freeze/single-shot execute a fresh 352-case unseen prospective suite (`step6-independent-v1`).

---

## 1. Genuine Model A Candidate-Selection Optimization

### 1.1 Root Cause of Step 5C `topical-candidates.v2` Bottleneck (`24.17%` vs. `39.84%`)

In [`models/medassist_v2/research_adapter/natural.py`](../../models/medassist_v2/research_adapter/natural.py), `topical-candidates.v2` restricted `candidates(service, view)` strictly to topical buckets (`TOPICS`) + conditional children of positive parents whenever that subset was non-empty. On realistic single-disclosure starting interviews (`120` stratified validation episodes from `release_validate_patients.zip`, stride `250`, zero locked test rows opened), this prevented the trained `SGDClassifier` from scoring cross-topic high-information-gain questions and over-concentrated early turns inside narrow topic pools (`234` child questions, `24.17%` Macro Recall@8). Importantly, `natural.py` is outside `IMPL_HASH_KEYS` in [`training/data.py`](../../models/medassist_v2/training/data.py), allowing wrapper candidate-selection improvements without altering any sealed training or validation hash.

### 1.2 Benchmark Comparison of Six Strategies (`120` Clean Validation Episodes)

| Strategy | Macro Recall@5 | Macro Recall@8 | Useful Yield@8 | Distinct Qs | Conditional Children | Repeats / Leaks | Latency |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `topical_candidates_v2` (Step 5C baseline) | `17.55%` | `24.17%` | `38.75%` | `118` | `234` | `0 / 0 / 0` | `6.97 ms` (step) |
| `unconstrained_eligible` | `29.38%` | `39.84%` | `67.81%` | `90` | `459` | `0 / 0 / 0` | `26.11 ms` (step) |
| `hybrid_2topical_6global` | `25.21%` | `40.13%` | `66.77%` | `96` | `454` | `0 / 0 / 0` | `23.86 ms` (step) |
| `soft_boost_0.25_global` | `29.23%` | `39.52%` | `67.40%` | `93` | `458` | `0 / 0 / 0` | `23.59 ms` (step) |
| **`soft_boost_0.50_global` (promoted: `soft-boost-global.v3`)** | **`29.40%`** | **`40.63%`** | **`67.71%`** | **`97`** | **`457`** | **`0 / 0 / 0`** | `29.75 ms` (step) / `110.48 ms` (full `interview`) |
| `soft_boost_neg_child_cap` | `29.38%` | `39.84%` | `67.81%` | `90` | `459` | `0 / 0 / 0` | `31.30 ms` (step) |

- **Adopted Change (`soft-boost-global.v3`):** `candidates(service, view)` now exposes all protocol-eligible questions (`ref.eligible_questions(view, service.p)`), and `ranked(service, view)` scores the full eligible set with the sealed `SGDClassifier` while adding an evidence-aware `+0.50` logit boost to topical items and eligible children capped after `2` asked conditional children (`asked_children < 2`). Accepted in schema validation ([`natural.ts`](../../src/features/medassist-conversation/natural.ts)) and verified on [`medassist-step6-model-a-ranking-report.json`](medassist-step6-model-a-ranking-report.json): **Macro Recall@8 improved from `24.17%` to `40.63%` (`+16.46 pp`, exceeding the `39.84%` unconstrained baseline target), Useful Yield@8 improved from `38.75%` to `67.71%` (`+28.96 pp`), with `0` repeats, `0` quarantined leaks, `0` ineligible child leaks, and `contradiction_stopped_cleanly: true`.**

---

## 2. Source Fixes & Resolution Status of the 80 Step 5C Failures

Implemented across source modules with dedicated development tests (`scripts/medassist-step6-development.test.ts`: `0/6` baseline -> **`6/6` PASS**):
1. **Emergency Safety & TS/Python Parity ([`provisional-rules.v2.json`](../../models/medassist_ai/safety/provisional-rules.v2.json), [`safety.ts`](../../src/features/medassist-safety/safety.ts), [`provisional.py`](../../models/medassist_ai/safety/provisional.py)):**
   - Cardiac warning: extended `cardiac_warning` to squeezing/tight pain across/in the center of the chest plus `lightheaded`.
   - Classroom/doorway convulsions: expanded `educational_or_meta` `classroom` negative lookahead (`doorway|corridor|steps|stairs|entrance|exit`), added `fell into ... convulsions` and intervening modifiers on continuous seizures (`S5C-EM-15`).
   - Toxic cleaners & sedatives: added `sipped`, numeric/word pill counts directly before sedatives/tablets, and household cleaners (`drain|bleach|oven|toilet|chemical cleaner`, `antifreeze`).
   - Cyanotic silent choking & urgent requests: added person/breathing-linked `turning|going blue|purple` + `choking silently`, and `(?:i|we) need urgent emergency medical help` + `do (?:i|we) need ... help` (`S5C-EM-24/25`).
   - Control & Clarify precision: added `ruled out` / `no evidence of` / `negative for` to `negation_before` with `\bnot(?!\s+(?:sure|certain)\b)` guarding uncertain `"not sure if..."`; expanded `resolved_override` (`steady|stable|healthy right now`) for `REMOTE_HISTORY` (`S5C-FP-20`); stripped uncertain-`if` prefixes (`not sure|unsure|wondering if`) before `HYPOTHETICAL`; widened `uncertain_framing` (`could it/this ... be`) and added `severe_bleeding_warning` to uncertain-to-clarify routing (`S5C-CLR-02/04/08/09/10`).
2. **NLU, Pain-Scope & State Lifecycle ([`pain-scope.ts`](../../src/features/medassist-conversation/pain-scope.ts), [`language-context.ts`](../../src/features/medassist-conversation/language-context.ts), [`understanding.ts`](../../src/features/medassist-conversation/understanding.ts), [`evidence-state.ts`](../../src/features/medassist-conversation/evidence-state.ts)):**
   - `pain-scope.ts`: allowed plural anatomical sites (`shoulders|knees|headaches`), `free of` exceptions, and stripped trailing sentence punctuation before match.
   - `language-context.ts`: allowed adverb-before-copula double negation (`definitely am not free of`), stripped `zero appetite|hunger` manner phrases, reset grouped negation at `, remains` / `, only ...`, fixed apostrophe-free `havent|hasnt|didnt` historical checks, moved contrast reset before `ambiguousList`, promoted explicit `zero issues nowadays` resolved summaries into current negative evidence (`E_30:false`), fixed trailing-uncertainty propagation across multi-concept `or` (`S5C-UNC-01/03`), added `in the past N months` to `ongoingRecencySpan`, and broadened first-person care/work/sleep-partner triggers (`S5C-COV` antecedents).
   - `understanding.ts` & `evidence-state.ts`: fixed `questionCompatibility` for `Question? Yes and no.` conflicts (`S5C-ST-08`), supported object-targeted retractions (`take back the <X>`, `never mind about the <X>`), replacement retractions (`instead of <X>`, `Wait, I meant <Y> instead`) with verbatim text substrings so `readProposal` retains `contradiction:null` while clearing stale accepted claims (`S5C-ST-03`, `S5C-COR-01/03/04`), added `numbnessMouthLimbComposite`, suppressed bare `E_201` on unmodified `coughing fits`, and added `E_73`/`E_78` to `LIFETIME_HISTORY_ANTECEDENT_IDS`.
3. **218-Field Generalized Coverage ([`scripts/generate_concepts.py`](../../scripts/generate_concepts.py), [`concepts.ts`](../../src/features/medassist-conversation/concepts.ts)):** Resolved `46 / 46` Step 5C `coverage_218` misses cleanly without benchmark-sentence hardcoding; preserved all 30 baseline anchors, `diarrhoe`, and all 5 quarantined fields (`E_69`, `E_37`, `E_118`, `E_123`, `E_87`).
- **Resolution Check on Previously-Seen `step5c-independent-v1`:** **`79 / 80` (`98.75%`) resolved** (`19/19` original criticals resolved; `13/13` safety, `2/2` state lifecycle, `46/46` `coverage_218`, and `18/19` NLU resolved). Single residual `S5C-SP-07` (`"woke up gasping at midnight..."` without `"for breath"` after `"gasping"`).

---

## 3. Integrated Genuine Model A E2E & Browser Verification (Zero Fallback)

- **API Integration Evaluator ([`scripts/evaluate-medassist-step6-model-a-e2e.ts`](../../scripts/evaluate-medassist-step6-model-a-e2e.ts), [`medassist-step6-model-a-e2e-report.json`](medassist-step6-model-a-e2e-report.json)):**
  - **`28 / 28` (`100.00%`)** complete integrated Model A workflows passed (`99` genuine `POST /api/research/model-a/natural/interview` calls, **zero** scripted fallback, `filter_version: "soft-boost-global.v3"`, `producer: "model-a.adapter.v1"`, `model_b_status: "not_enabled"`).
  - End-to-end API latency: median **`76.90 ms`**, p95 **`154.74 ms`**.
  - Verified intake, confirmation, demographics/severity, adaptive Model A follow-ups (including 8-turn budget exhaustion, mid-interview disclosures, retraction + re-rank, `instead of` replacement, contradiction stop), urgency + precautions + specialty selection, hospital discovery ranking, PDF generation (`%PDF-1.4` verified across routine and emergency sessions), Telugu/English intake, emergency interrupt, clarify round-trips, and clean session restart.
- **Live Browser Verification (`http://127.0.0.1:3000/#/preview/medassist-conversation`, `Model A research` mode):**
  - Host-verified origin `http://127.0.0.1:3000`, `0` console errors, `0` failed HTTP requests (`>= 400`), `POST /natural/extract` `200`, `6/6` `POST /natural/interview` `200`, zero scripted fallback.
  - Verified `"High fever and hacking cough since morning, also nausea."` intake -> `"Actually take back the nausea."` retraction -> Age `32`, Sex `F`, Severity `Medium` -> 4 answered Model A follow-ups (`E_53`, `E_181`, `E_49`, `E_79`, next `E_48`) -> `URGENCY: HIGH` -> `5` precautions -> `Pulmonology & Respiratory Medicine` -> Hospital Discovery UI -> `medassist-session-2026-12-19.pdf` (`15,856` bytes) & JSON (`154,213` bytes) download -> clean `Restart Session` -> cardiac squeezing emergency interrupt (`112` alert, Emergency Navigation, disabled composer).

---

## 4. Fresh Single-Shot Unseen Step 6 Prospective Evaluation (`step6-independent-v1`)

Frozen prior to execution (`suite.sha256`: `76b1fb964c3894b259e0b3932603cc8c3893a58806d65a4315d07bc18f12a711`), **0** overlaps with `step2`–`step5c`, `v2`, and all dev tests, **0 post-freeze tuning** ([`medassist-step6-independent-evaluation-report.json`](medassist-step6-independent-evaluation-report.json)):

| Subsystem | Cases | Exact Pass / Score | Sub-Metrics | Quarantined Leaks |
| --- | ---: | --- | --- | ---: |
| **Unseen NLU** | `60` | **`68.33%`** (`41 / 60`) | Micro-P **`0.8977`**, Micro-R **`0.8144`**, F1 **`0.8541`**, Telugu `1/3` (`tp:5, fp:2, fn:1`), `0` uncertain/other-person/hypothetical/historical leaks, `2` negation inversions | `0` |
| **218 Active DDXPlus Benchmark** | `218` | **`71.56%`** (`156 / 218`) | Free-text `B` **`69.46%`** (`141 / 203`), Pending `C/M` **`100.00%`** (`15 / 15`), Symptoms `76 / 110`, Antecedents `80 / 108` | `0` |
| **Emergency Safety & Parity** | `64` | **`95.31%`** (`61 / 64`) | **TS/Python Parity `100.00%` (`64 / 64`)**, **Emergency Recall `96.15%` (`25 / 26`)**, Precision **`96.15%`**, Control FPR **`3.85%` (`1 / 26`)**, Clarify **`91.67%` (`11 / 12`)** | `—` |
| **State Lifecycle** | `10` | **`90.00%`** (`9 / 10`) | Grouped/object retractions, `instead of` replacement, `C`/`M`/numeric pending, conflict halt, third-party reattribution | `—` |

**Newly Discovered `step6-independent-v1` Failure Inventory (`85` total = `7` Critical, `48` High, `30` Medium, `0` Low):**
- **Critical (`7`):**
  1. `S6-EM-04`: `"Air will not enter her lungs and she has severe difficulty breathing."` missed (`enter (?:my|his|her) lungs` lacked `"into"` in `explicit_cannot_breathe`).
  2. `S6-FP-16`: `"Simply worried about having a heart attack someday because my uncle smokes."` false escalation (`!having` in `worry_framing` overrode `"worried about having ... someday"`).
  3. `S6-CLR-12`: `"Coughed up fresh red blood before lunch."` missed clarify match (`ambiguous_warning_context`).
  4. `S6-ST-01`: `"Scratch the chills, diarrhea, actually wait."` retracted `chills` (`E_94`) without carrying scratch scope to `, diarrhea` (`E_51`).
  5. `S6-NLU-11` & `S6-NLU-12`: `"I certainly am not without chills or fever"` / `"I definitely am not free of nausea or sweating"` dropped the second item after `or` in double-negation scope (`concept` count / `or` split).
  6. `S6-NLU-45`: `"Could I have pneumonia or skin cancer? So far only mildly red skin."` suppressed or misclassified suspected-condition `or` scope.
- **High (`48`) & Medium (`30`):** `16` NLU generalization edge cases (`2` Telugu transliteration/script misses, `E_182`, `E_172`, `E_161`/`E_67`, zero/bare-noun lists, `E_157` around lips) and `62` completely unseen free-text `B` paraphrases across symptoms (`34`) and antecedents (`28`).

---

## 5. Automated Engineering Checks & Python Infrastructure Findings

- **Active TypeScript Suites (`50` non-superseded suites):** **`760 / 760` PASS (`0` failures)** (all 8 superseded historical suites remain documented in the Step 5C audit).
- **Step 1–6 Frozen Integrity Checks:** **`74 / 74` PASS** (`step1`–`step6` SHA-256 checksums, zero overlap, TS/Python parity preserved).
- **Build & Typecheck:** `npm run lint` (`tsc --noEmit -p tsconfig.json`) **PASS (`0` errors)**; `npm run build` (`vite build` 354 modules + `esbuild dist/server.cjs`) **PASS**.
- **Python Suites (`C:\apip_research\python312\python.exe` with `-t .`):**
  - `models/medassist_ai/tests`: **`23 / 23` OK**
  - `models/medassist_ai/severity/tests`: **`7 / 7` OK**
  - `models/medassist_ai/precautions/tests`: **`12 / 12` OK**
  - `models/medassist_ai/hospital/tests`: **`6 / 6` OK**
  - `models/medassist_ai/model_b/tests` (`test_foundation`, `test_ed_research`): **`19 / 19` OK** (`test_ed_experiment2.py` fails import because optional **`pandas`** is not installed in the pinned `python312` runtime).
  - `models/medassist_v2/tests` (`6` active adapter/protocol/loader suites): **`95` run, `91` passed, `4` skipped (`OK (skipped=4)`)**. The `4` skipped tests in `PreservedModelTests` verify the historical Task 4B external artifact seal (`bd93cb17...`), whereas the active research directory (`run_01`) holds `campaign-2026-v1` (`693326df...`); `test_training_runner.py` requires standalone source/checksum fixtures.

---

## 6. Model B Feasibility & Qualification Assessment

Model B remains **strictly disabled (`not_enabled` / `unable_to_assess`)**. Reviewing [`label-schema.v1.json`](../../models/medassist_ai/model_b/label-schema.v1.json), [`real_data_training.md`](../../models/medassist_ai/model_b/docs/real_data_training.md), and [`dataset_qualification.md`](../../models/medassist_ai/model_b/docs/dataset_qualification.md):
1. `label-schema.v1.json` remains unapproved (`approved: false`, 4 technical slots without clinical definitions, `clinical_review: null`).
2. Existing NHAMCS ED experiments (`45.84%` accuracy, `0.3342` macro-F1, `17.86%` immediate recall in Experiment 1; worsened validation metrics in Experiment 2) predict US emergency-department immediacy using ED vitals/triage variables rather than DDXPlus Model A symptom/antecedent evidence IDs, and there is no validated Model A-to-B feature crosswalk or community-urgency cohort.
3. Distinguishing the three subsystems clearly: **Model A** ranks DDXPlus interview questions (`soft-boost-global.v3` Macro Recall@8 `40.63%`); **Provisional Urgency Engine** computes deterministic rule-based urgency; **Model B** (clinical prediction classifier) remains blocked until target schema approval, cohort qualification, calibration/rare-class evaluation, and pharmacy reviewer sign-off (Mahesh P).

---

## 7. Verdict & Final Stabilization Handoff Scope

- **Engineering Progress Verdict:** **CONDITIONAL / NO-GO ON UNIVERSAL UNSEEN GATES**
  - **Passed:** Model A optimization (`24.17% -> 40.63%` Recall@8, `67.71%` Yield@8, `0` repeats/leaks), `79/80` Step 5C failures resolved, `28/28` (`100%`) genuine Model A E2E journeys, live browser workflow, `760/760` active TS tests, `162` Python tests (`4` historical-seal skips, `test_ed_experiment2.py` blocked on missing `pandas`), `lint`, and `build`.
  - **Unmet Unseen Prospective Targets (`step6-independent-v1`):** Safety Recall `96.15%` (target `100%`), Control FPR `3.85%`, NLU Exact `68.33%` (target `>= 95%`), 218 Active Field Coverage `71.56%` (target `>= 95%`), State Lifecycle `90.00%` (target `100%`), and `7` critical + `78` high/medium unseen generalization items + Model B clinical qualification.
- **Recommended Final Stabilization Scope:** Fix all `7` critical unseen Step 6 defects (`S6-EM-04` `enter lungs`, `S6-FP-16` `worried about having ... someday`, `S6-CLR-12` blood-cough clarify, `S6-ST-01` comma-scoped scratch lists, `S6-NLU-11/12` double-negation `or` lists, `S6-NLU-45` suspected-condition `or`), expand generalizable synonym/morphological coverage across the `62` missed unseen `B` paraphrases & `S5C-SP-07`, verify `soft-boost-global.v3` E2E + browser again, obtain Mahesh P clinical review before any clinical claim, and resolve whether `pandas` / historical Task 4B archive should be staged for `test_ed_experiment2.py` & `PreservedModelTests`.
