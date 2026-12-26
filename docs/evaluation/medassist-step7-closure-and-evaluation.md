# MedAssist Step 7 — Final Engineering Stabilization, Architecture Benchmark, 108-Journey Model A E2E & Prospective Evaluation

**Date:** 2026-12-25

**Branch:** `feat/medassist-jayanth` (continuing from Step 6 commit `2f4081275b46b3a9c3fac0d66eb5b23dfdd0f43a`)

**Scope:** Final planned engineering stabilization of the fictional research prototype: benchmark local semantic vs. deterministic vs. hybrid NLU architectures; resolve Step 6 defect classes (`7` critical, `48` high, `30` medium) plus residual `S5C-SP-07` at source level while preserving all `218` active + `5` quarantined DDXPlus definitions; preserve `soft-boost-global.v3` Model A ranking without altering sealed weights or opening `release_test_patients.zip`; expand genuine zero-fallback Model A E2E integration to `108` fictional journeys; perform live browser verification; audit Python testing infrastructure (`pandas`, skipped `PreservedModelTests`, Windows CRLF protocol checksum); document Model B qualification blockers (`not_enabled`); and freeze/single-shot execute `step7-independent-v1` (`352` cases).

---

## 1. NLU Generalization Ceiling Investigation & Architecture Benchmark

Repeated regex/lexical additions achieve `100%` on previously seen development benchmarks (`36/36` across Step 3–7 dev + 7 coverage suites) while hitting a structural ceiling on unseen phrasing (`~68–79%` NLU exact, `~71–79%` 218-field active coverage prior to Step 7) because fixed contiguous regular expressions struggle with arbitrary prepositions, intervening adverbs, and reversed subject/modifier order, while strict source-anchoring (`UNSUPPORTED_ANCHOR` in [`natural.ts`](../../src/features/medassist-conversation/natural.ts)) blocks unanchored hypotheses from silent promotion into confirmed Model A evidence.

We benchmarked four local pure-TypeScript strategies (`0` external APIs, `90.11 MB` RSS) on [`step5c-independent-v1`](../../models/medassist_ai/evaluation/step5c-independent-v1/suite.json) + `10` out-of-scope (`OOS`) control statements using TF-IDF + stemmer + char-4-gram features built strictly from schema metadata + `baseAnchors` labels ([`scripts/benchmark_nlu_architectures.ts`](../../scripts/benchmark_nlu_architectures.ts), [`medassist-step7-architecture-benchmark.json`](medassist-step7-architecture-benchmark.json)):

| Strategy | NLU Exact (`56`) | Micro P / R / F1 | Coverage B (`203`) | OOS FPR (`10`) | Latency |
| --- | ---: | --- | ---: | ---: | ---: |
| **A. Deterministic Regex + Clause Context (baseline)** | **`100.00%`** (`56/56`) | **`1.000 / 1.000 / 1.000`** | **`93.12%`** (`203/218` subset) | **`10%`** (`1/10`) | `4.20 ms/q` |
| **B. Pure Semantic TF-IDF ($\tau = 0.22$)** | `39.29%` (`22/56`) | `0.786 / 0.530 / 0.633` | `67.89%` (`148/218`) | `40%` (`4/10`) | `0.94 ms/q` |
| **B. Pure Semantic TF-IDF ($\tau = 0.28$)** | `35.71%` (`20/56`) | `0.841 / 0.446 / 0.583` | `64.22%` (`140/218`) | `20%` (`2/10`) | `0.94 ms/q` |
| **B. Pure Semantic TF-IDF ($\tau = 0.35$)** | `33.93%` (`19/56`) | `0.821 / 0.386 / 0.525` | `56.88%` (`124/218`) | `10%` (`1/10`) | `0.97 ms/q` |
| **C. Hybrid Auto-Fallback ($\tau = 0.28, \delta = 0.04$)** | `96.43%` (`54/56`) | `0.977 / 1.000 / 0.988` | `93.12%` | `20%` (`2/10`) | `5.21 ms/q` |
| **D. Top-2 Semantic Clarification Retrieval (adopted)** | **Clarification only (`0` unanchored leaks)** | **Preserves A precision** | **`85.78%` Top-2 / `88.07%` Top-3 over 203 B** | **N/A (no auto-confirm)** | Additive in `understand()` |

- **Architectural Decision:** Pure bag-of-words/char-ngram matching degrades multi-clause precision, breaks negation/historical/disjunctive (`or`) scope, and increases OOS false positives to `20–40%`. Auto-promoting fallback hits (`C`) dropped NLU exact accuracy from `100%` to `96.43%` and doubled OOS FPR. Therefore, Step 7 keeps deterministic clause/polarity/context scoping + order-independent compositional patterns (`compositional_wording`) as the **sole gate for confirmed evidence**, keeps provisional emergency safety 100% separate, and integrates **Strategy D (`clarification_candidates`)** into [`understanding.ts`](../../src/features/medassist-conversation/understanding.ts) to surface bounded Top-2 candidate suggestions only on unmatched `ambiguous` spans (recovering **`75.00%` (`21/28`)** of unmatched free-text `B` spans in Step 7).

---

## 2. Source Corrections & Status of the 86 Prior Defects (`85` Step 6 + `S5C-SP-07`)

Targeted development suite [`scripts/medassist-step7-development.test.ts`](../../scripts/medassist-step7-development.test.ts) went from **`0/4` baseline to `4/4` PASS**, alongside **`36/36` PASS (`0` regressions)** across Step 3–7 dev + 7 coverage gates and **`767/767` PASS (`52` active TS suites)**:

1. **Emergency Safety & TS/Python Parity ([`provisional-rules.v2.json`](../../models/medassist_ai/safety/provisional-rules.v2.json), [`safety.ts`](../../src/features/medassist-safety/safety.ts), [`provisional.py`](../../models/medassist_ai/safety/provisional.py)):**
   - `S6-EM-04` (Critical): Allowed `enter`/`reach` without mandatory `into` (`(?:(?:go|get|come)\s+(?:in|into)|(?:enter|reach)(?:ing)?(?:\s+(?:in|into))?)`) in `explicit_cannot_breathe`.
   - `S6-FP-16` (Critical): Narrowed `isWorryOnly` cancellation so `"worried/anxious about having/experiencing/suffering ... someday"` remains non-escalated unless an explicit finite current clause (`I am having`, `he is experiencing`) or `CURRENT_OVERRIDE` (`right now`, `currently`) is present; added `anxious about` to `worry_framing`.
   - `S6-CLR-12` (Critical): Allowed sequential modifiers (`(?:(?:fresh|bright|dark|red)\s+)*blood`) in `ambiguous_warning_context` while preserving minor blood-streak exclusion.
2. **State Lifecycle (`S6-ST-01`, Critical — [`evidence-state.ts`](../../src/features/medassist-conversation/evidence-state.ts)):**
   - Implemented `retractListScope` propagation across comma/conjunction-joined bare symptoms following `scratch` / `take back` / `never mind about` / `forget about`, resetting cleanly at sentence punctuation, contrasts, or fresh subject/assertion clauses (`"Scratch the chills, diarrhea, actually wait."` holds both `E_94` and `E_51` while preserving `E_91`).
3. **NLU Scope, Pain Contrast, Telugu & Compositional Coverage ([`language-context.ts`](../../src/features/medassist-conversation/language-context.ts), [`pain-scope.ts`](../../src/features/medassist-conversation/pain-scope.ts), [`understanding.ts`](../../src/features/medassist-conversation/understanding.ts), [`scripts/generate_concepts.py`](../../scripts/generate_concepts.py), [`concepts.ts`](../../src/features/medassist-conversation/concepts.ts)):**
   - `S6-NLU-11`/`12` (Policy Note): Intentionally **did not** hardcode single-item selection on disjunctive double negation (`"not without chills or fever"` stays ambiguous `[]` rather than guessing one symptom); conjunctive double negation (`"not without chills and fever"`) confirms both, and single-symptom double negation (`"not free of sweating"`) confirms `true`.
   - `S6-NLU-45` (Critical), `S6-NLU-03/05/19/22/26/27/28/40/42/44/46/54/56/57`, `S6-COV-097`, & `S5C-SP-07`:
     - Replaced Telugu `\b...\b` with Unicode lookaround `(?:^|[^\p{L}\p{N}])...(?=$|[^\p{L}\p{N}])` (`E_53`/`E_97` separation) and added `ledhu` to `negationCue`; exempted `zero sensation` alongside `zero air/appetite` so `E_177` stays positive (`S6-COV-097`).
     - Added sentence-level `educationalSentence` guard (`what are (?:the )?... (?:warning )?symptoms/signs of` split across `and` — `S6-NLU-46`).
     - Gated `uncertainScopedOr` strictly on `clause.trailingUncertain` so `"Maybe it is nausea or diarrhea."` stays ambiguous `[]` while trailing `", not sure at all"` stays `unknown` (`S6-NLU-27`).
     - Extended `listNegScope` for mid-clause/verb-first `have|feel zero X, Y, or Z` (`S6-NLU-19`), expanded `pain-scope.ts` contrast sites + `though/although/yet/however` (`S6-NLU-22`), fixed `though personally I` subject reset (`S6-NLU-40`), expanded `family|housemates|acquaintances` other-person gating while protecting pregnancy (`expecting a baby`) & multi-member home sharing (`Live in a busy home with five family members`), added `eyelidDroopComposite` and `E_157 -> !E_177` filtering, and added `58` compositional/order-flexible `compositional_wording` rules in `scripts/generate_concepts.py` (`S5C-SP-07` + `S6-NLU-45` + unseen symptom/antecedent categories). Preserved `30` baseline anchors, `diarrhoe`, and all `5` quarantined IDs (`E_69`, `E_37`, `E_118`, `E_123`, `E_87`).

---

## 3. Genuine Model A Ranking, 108-Journey E2E & Live Browser Verification

- **Model A Ranking Verification (`scripts/evaluate_model_a_step6.py`, `120` clean validation episodes from `release_validate_patients.zip`, `0` locked test rows):**
  - `soft-boost-global.v3` over sealed `campaign-2026-v1`: **Macro Recall@5 `29.40%` (`0.2940`)**, **Macro Recall@8 `40.63%` (`0.4063`)** (vs. `24.17%` `topical-candidates.v2`, `39.84%` unconstrained baseline), **Useful Yield@8 `67.71%` (`0.6771`)**, `97` distinct questions, `457` conditional child questions asked, **`0` repeats, `0` quarantined leaks, `0` ineligible child leaks**, `contradiction_stopped_cleanly: true`, median **`137.03 ms`**, p95 **`339.73 ms`**.
- **108-Journey Genuine Zero-Fallback E2E ([`scripts/evaluate-medassist-step7-model-a-e2e.ts`](../../scripts/evaluate-medassist-step7-model-a-e2e.ts), [`medassist-step7-model-a-e2e-report.json`](medassist-step7-model-a-e2e-report.json)):**
  - **`108 / 108` (`100.00%`) PASSED** across **`429`** genuine `POST /api/research/model-a/natural/interview` calls (`filter_version: "soft-boost-global.v3"`, `producer: "model-a.adapter.v1"`, `model_b_status: "not_enabled"`, **zero** scripted fallback):
    - `80` complete intake-to-PDF journeys across organ systems, age bands (`9–76`), sexes (`M`/`F`), pregnancy, severity (`low`/`medium`/`high`), `yes`/`no`/`mixed` turns (`2–8` turns), mid-disclosures, facility discovery (`5` ranked facilities), and valid `%PDF-1.4` exports (`> 8 KB`).
    - `8` multi-turn retraction/replacement/contradiction stops (`grouped_comma_retraction_and_rerank`, `replacement_instead_of_and_rerank`, `unresolved_contradiction` halt).
    - `8` emergency override + PDF banner journeys (`extreme` urgency, self-care suppression).
    - `6` clarify round-trips (`current -> escalate`, `non_current -> resume Model A`).
    - `6` negative controls, Telugu/transliteration intake, clean session restart isolation, Express idempotency `200` + `X-Idempotent-Replay: 1` + `409` conflict, and graceful `400/422` invalid payload rejection.
  - End-to-end API latency: **median `109.14 ms`**, **p95 `315.67 ms`**; client RSS **`101.61 MB`**.
- **Live Browser Verification (`http://127.0.0.1:3000/#/preview/medassist-conversation`, `Model A research` mode):**
  - Host-verified origin `http://127.0.0.1:3000`, `blocked_origins: none`, final screenshot `final_step_55.png`, **`0` console errors**, **`0` HTTP `>= 400` responses**.
  - Verified `"High fever, shivering chills, and dry cough since yesterday afternoon."` (`E_91`, `E_94`, `E_201` confirmed) -> Age `34`, Sex `M`, Severity `Medium` -> `4` non-repeated adaptive Model A questions (`E_53`, `E_181`, `E_79`, `E_49`) -> `"Actually scratch the chills."` held-evidence clarification + completion (`Urgency: HIGH`, `5` precautions, `Pulmonology & Respiratory Medicine` / `Family Medicine & General Practice`, Hospital Discovery card, `Download Session`, `Export JSON`) -> `Restart Session` -> `"Air will not enter his lungs and he is struggling hard to breathe."` (`S6-EM-04` class) triggered immediate **`Model A research · Emergency help`** (`112` banner, Emergency Hospital Navigation, paused ordinary flow).

---

## 4. Final Single-Shot Unseen Step 7 Prospective Evaluation (`step7-independent-v1`)

Frozen prior to execution (`suite.sha256`: `260d7095cbae6e4b81adc33fed330a1ec83e43653a4fe649b194ed08859ab23e`), **`0` overlaps** with `step2`–`step6`, `v2`, dev suites, and E2E suites, **zero post-freeze tuning** (`2.55 s`, `109.91 MB` RSS — [`medassist-step7-independent-evaluation-report.json`](medassist-step7-independent-evaluation-report.json)):

| Subsystem | Step 6 Score | Step 7 Score (`352` cases) | Step 7 Sub-Metrics & Delta | Leaks |
| --- | ---: | ---: | --- | ---: |
| **Unseen NLU (`60`)** | `68.33%` (`41/60`) | **`60.00%` (`36/60`)** | Micro-P **`0.9221`** (`+0.0244`), Micro-R **`0.7802`**, F1 **`0.8452`**, **Telugu `3/3 = 100.00%` (`tp:7, fp:0, fn:0`)**, `0` uncertain/other-person/hypothetical/historical leaks, `2` negation inversions | `0` |
| **218 Active DDXPlus (`218`)** | `71.56%` (`156/218`) | **`87.16%` (`190/218`)** | **`+15.60 pp`**! Free-text `B` **`86.21%` (`175/203`)**, Pending `C/M` **`100.00%` (`15/15`)**, Symptoms `93/110`, Antecedents `97/108`, **Clarification Top-2 on unmatched `21/28` (`75.00%`)** | `0` |
| **Safety & Parity (`64`)** | `95.31%` (`61/64`) | **`89.06%` (`57/64`)** | **TS/Python Parity `100.00%` (`64/64`)**, Recall **`92.31%` (`24/26`)**, Precision **`96.00%`**, Control FPR **`3.85%` (`1/26`)**, Clarify **`66.67%` (`8/12`)** | `—` |
| **State Lifecycle (`10`)** | `90.00%` (`9/10`) | **`80.00%` (`8/10`)** | All `8` free-text lifecycle scenarios passed; `S7-ST-06`/`07` failed on author-expected `V_149`/`V_37` vs. model's actual metadata-valid `V_107` (`yellow`) / `V_34` (`right ankle`) | `—` |

**Unresolved Step 7 Critical & Safety-Relevant Findings (`61` total = `13` Critical, `31` High, `17` Medium; zero post-freeze tuning performed):**
- **Safety Critical Gaps (`7`):**
  1. `S7-EM-19`: `"Having a severe anaphylactic allergic reaction closing airway right now!"` missed (`anaphylactic allergic reaction` omitted `allergic` in `airway_swelling_warning`).
  2. `S7-EM-24`: `"Need urgent emergency medical help at our apartment now!"` missed (subjectless `Need urgent...` omitted optional `(?:i|we)`).
  3. `S7-FP-17`: `"Passed out once five summers back during dehydration, steady today."` falsely clarified (`remote_history` omitted `summers?/winters?`).
  4. `S7-CLR-01/02/09/11`: `"Not certain if cousin took an overdose..."` (`escalate`), `"Could throat swelling after shrimp mean early anaphylaxis?"` (`escalate` — 4 words before `mean`), `"Possibly having a stroke..."` (`escalate` — missing `possibly` in `UNCERTAIN_FRAMING`), `"Do not know if aunt is unresponsive or sleeping soundly."` (`not_assessed`).
- **NLU Critical (`4`):** `S7-NLU-45` (`Could this mildly red skin possibly mean lung cancer? Nothing else hurts.` — sentence-level `suspected_condition` suppressed valid `E_129` in clause 1), `S7-NLU-60` (`Observed skin lesions elevated > 1mm...` triggered active `E_129` `'skin lesions'`, zero quarantined leak), and `2` critical negation inversions in `S7-NLU-16` / `S7-NLU-31`-type resolution/persisting clauses (`has still not gone away`, `hasnt stopped yet`).
- **State Authoring Typo (`2` Critical):** `S7-ST-06` (`E_130` `'yellow'` is `V_107`) and `S7-ST-07` (`E_55` `'right ankle'` is `V_34`).
- **High (`31`) & Medium (`17`):** `20` NLU multi-clause/morphology misses (notice **zero** false certainty, third-person, hypothetical, historical, or quarantined leaks; `S7-NLU-02` surfaced `E_127` in `clarification_candidates` at score `0.685`) and `28` remaining unseen `218`-field paraphrases (`21/28` surfaced in Top-2 clarification candidates).

---

## 5. Automated Suites, Python Infrastructure & Complete Functionality Inventory

- **TypeScript (`52` active suites, excluding `8` audited superseded historical suites):** **`767 / 767` PASS (`0` failures)** (`55.8 s`), `npm run lint` **PASS (`0` errors)**, `npm run build` **PASS** (`354` Vite modules + `dist/server.cjs`). Note: the final 1-line `firstPersonExposureOrCare` adjective expansion (`busy home`) ran after Step 7's frozen single-shot report and was re-verified by re-running all `52` active suites + `lint` + `build` + live browser verification.
- **Python Infrastructure Audit:**
  - `C:\apip_research\python312\python.exe -m unittest discover -s models/medassist_ai -t . -p "test_*.py"`: **`67 / 67` runnable tests PASS** (`hospital`, `precautions`, `severity`, `tests`, `model_b/test_foundation`, `model_b/test_ed_research`). Only `models/medassist_ai/model_b/tests/test_ed_experiment2.py` fails import in `python312` due to absent optional `pandas` (no cached offline wheels; host Python 3.14 has `pandas 2.3.3` but lacks `pydantic`/`fastapi`).
  - `C:\apip_research\python312\python.exe -m unittest discover -s models/medassist_v2/tests -p "test_*.py"`: **`159` PASSED**, **`4` SKIPPED** (`PreservedModelTests` in `test_research_adapter.py` skips cleanly when historical Task 4B archive `task4b-aggregate.json` is not staged locally), **`22` ERRORS in `test_training_runner.py`** caused by Windows Git `core.autocrlf = true` CRLF line endings changing the byte SHA-256 of untouched sealed [`questioning_protocol.json`](../../models/medassist_v2/questioning_protocol.json) against LF [`questioning_protocol.sha256`](../../models/medassist_v2/questioning_protocol.sha256). Sealed `campaign-2026-v1` and locked `release_test_patients.zip` remain untouched.

### Functionality Status Inventory

| Subsystem | Status | Evidence / Boundary |
| --- | --- | --- |
| **Model A Research Adapter & `soft-boost-global.v3`** | **Working** | `40.63%` Recall@8, `67.71%` Yield@8 (`120` val episodes), `108/108` live E2E PASS (`0` fallback) |
| **Symptom & Antecedent Extraction (`218` active / `5` quarantined)** | **Partially Working** | `87.16%` (`190/218`) unseen single-shot coverage, `60.00%` multi-clause unseen NLU, `0` quarantined leaks, `75%` unmatched clarification Top-2 recall |
| **Provisional Emergency Guard & Clarify Workflow (TS + Python)** | **Partially Working** | `100%` (`64/64`) TS/Python parity, `89.06%` unseen accuracy (`92.31%` recall), `112`/UI override verified |
| **Evidence State, Confirmation, Retraction & Restart** | **Working** | Grouped comma/`instead of`/`take back`/reattribution blocks stale confirmation; clean restart |
| **Hybrid Provisional Urgency, Precautions, Specialty & Hospital Discovery** | **Working (Rule-based)** | Deterministic severity/precautions/specialty/GPS+manual discovery verified in `108/108` E2E & UI; ratings/facility suitability require institution verification |
| **Session PDF (`%PDF-1.4`) & JSON Export** | **Working** | Client-side PDF & JSON verified in E2E & live browser (routine + emergency) |
| **Model B Clinical Urgency ML Predictor** | **Disabled** | `DisabledModelB` returns `unable_to_assess` / `not_enabled` |
| **ADR Module** | **Working (Preserved)** | Unmodified (`server/adr/` untouched, ADR tests PASS) |

---

## 6. Model B Qualification Assessment

Model B remains **strictly disabled (`DisabledModelB` -> `unable_to_assess`, `model_b_status: "not_enabled"`)**:
1. **Label Schema:** [`label-schema.v1.json`](../../models/medassist_ai/model_b/label-schema.v1.json) has `approved: false`, `clinical_review: null`, un-defined `level_1..level_4`, and unset `emergency_class`.
2. **Dataset & Feature Mapping:** Existing NHAMCS ED models (`45.84%` test accuracy, `0.3342` macro-F1, `17.86%` immediate-class recall in Experiment 1; worse validation metrics in Experiment 2) predict US emergency-department acuity using ED triage vitals rather than DDXPlus Model A symptom/antecedent IDs, and reject `C`/`M` categorical inputs (`NumericEvidenceEncoder` handles binary/numeric only).
3. **Qualification Blockers:** Requires prospective clinical label definitions & emergency mapping, rights-cleared task-matched community/ambulatory cohort data, Model A-to-B feature crosswalk review, calibration/selective-abstention validation, external validation, and qualified clinical review by **Mahesh P** before any activation. Deterministic [`urgency-engine.ts`](../../src/features/medassist-severity/urgency-engine.ts) is **not** a validated clinical ML classifier.

---

## 7. Verdicts & Recommended Next Work

- **Research-Prototype Engineering Verdict:** **CONDITIONAL / NO-GO ON UNIVERSAL UNSEEN GATES**
  - **Verified Strong:** `soft-boost-global.v3` Model A optimization preserved (`40.63%` Recall@8, `67.71%` Yield@8), `108/108` (`100%`) genuine Model A E2E journeys, `87.16%` (`+15.60 pp` vs. Step 6) unseen `218`-field active coverage, `100%` Telugu subset, `767/767` active TS suites, `100%` TS/Python safety parity, `0` quarantined leaks, `lint`, `build`, and live browser verification.
  - **Unmet Research Targets (`step7-independent-v1`):** Unseen NLU exact `60.00%` (target `>= 95%`), unseen 218-field coverage `87.16%` (target `>= 95%`), unseen emergency recall `92.31%` (target `100%`), unseen state lifecycle `80.00%` (2 fixture typos), plus open `pandas` / Windows CRLF Python test gaps.
- **Clinical-Readiness Verdict:** **NO-GO** — Provisional safety rules and deterministic NLU/urgency are unvalidated clinically; Model B remains disabled; human pharmacy/clinical review by **Mahesh P** is required before any patient-facing pilot.
- **Recommended Post-Step-7 Work:**
  1. Patch the `7` newly discovered Step 7 safety edge gaps (`anaphylactic allergic`, subjectless `Need urgent...`, `summers/winters`, `not certain if`, 4-word `could ... mean`, `possibly`, `do not know if`) across `provisional-rules.v2.json`/`safety.ts`/`provisional.py` and the `2` critical resolution negation patterns (`S7-NLU-16`/`17` + `S7-NLU-45` suspected-condition clause isolation).
  2. Replace hardcoded `has` regex matching on unseen `B` items with an optional qualified local structured extraction assist (or broader dependency-parse/morphological lemmatizer) while preserving `readProposal` confirmation.
  3. Complete Mahesh P clinical review of provisional rules, urgency matrix, and `label-schema.v1.json` before Stage A2.4 locked-test or Model B training authorization.
