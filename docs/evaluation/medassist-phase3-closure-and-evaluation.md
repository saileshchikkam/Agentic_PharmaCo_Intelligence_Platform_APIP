# MedAssist — Comprehensive Optimization, Remediation and Validation Report (Phase 3)

- **Branch:** `feat/medassist-jayanth`
- **Baseline:** `291aa9cc8d21810557647f32e4e1ba984945d793` (completed Phase 2E audit)
- **Evaluated Artifact:** `models/medassist_ai/nlu/nlu-fusion.v1.json` (`8.98 MB`, SHA-256 prefix `526117fd46dfefb5`, Cycle 3 `LinearSVC C=1.2`, `dense_scale=2.8`, `proto_alpha=0.25`, `prob_th=0.54`, `oos_th=0.44`) + `Xenova/bge-small-en-v1.5` quantized ONNX (`384`-d CLS embeddings) + `campaign-2026-v1` Model A (`soft-boost-global.v3`) + disabled Model B (`not_enabled`).
- **Frozen Prior Artifacts Preserved Untouched:** `models/medassist_ai/evaluation/human-language-corpus-v1/independent_test.json` (`SHA-256 E9E58B7A43FB59DD6DA86E90E1161447AC02B0A591D4EFA31AA0A42A3C9D2B3B`) and `models/medassist_ai/evaluation/phase2e-e2e-journeys-v1/journeys.json` (`SHA-256 92604A89...`).
- **Overall Assessment:** **ENGINEERING IMPROVED / CLINICAL & SAFETY GATE: NO-GO** — Substantially improved unseen NLU (`83.33% -> 89.14%`), everyday `L1` NLU (`65.74% -> 88.52%`), anatomical `M` extraction (`20.00% -> 86.67%`), worker reliability (`EPIPE`/`ECONNRESET` resolved, `restart_count: 1`), and strict 68-journey E2E (`62.12% -> 94.12%`), while the freshly authored 1,050-case unseen Phase 3 benchmark surfaced critical generalization gaps in unseen rule-based emergency safety (`61.90%` recall, `16` missed unseen emergencies) and multi-turn state lifecycle (`63.33%`) that keep clinical activation strictly blocked (`NO-GO`).

## 1. Root Causes Identified and Remediated Before Freezing Phase 3

1. **Worker `EPIPE` Crash & Reliability (`server/local-ml-extractor.ts`, `scripts/phase2e-reliability-check.ts`):**
   - Attached error listeners to `proc.stdin`, `proc.stdout`, and `proc.stderr`, gated stale child-exit handlers (`if (this.proc === proc)`), added pre-write stream/exit-code validation and asynchronous `write()` rejection inside `embedTexts`, and disabled stale HTTP keep-alive socket pooling (`agent: false`, `Connection: close`) across `spawnSync` pauses in `phase2e-reliability-check.ts`.
   - Verified post-crash worker recovery (`recovered_after_crash_ok: true`, `restart_count: 1`, `worker_rss_mb: 106.42–111.9 MB`, `concurrent_8_requests_ok: true`, fail-closed `503` when Model A is offline, independent `409` emergency interruption preserved).
2. **Phase 2E Safety Parity Gaps (`models/medassist_ai/safety/provisional-rules.v2.json`, `src/features/medassist-safety/safety.ts`, `models/medassist_ai/safety/provisional.py`):**
   - Resolved all 7 Phase 2E safety misses and `P2E-J-L3-21` (`50 / 50 = 100%` on the Phase 2E 50-case suite, `8/8` clarify, `0%` control FPR, `100%` TS/Python parity): separated `"not sure/certain"` and `"do not know"` from `negation_before`, expanded `explicit_cannot_breathe`, `cardiac_warning` (`in center of chest`), `airway_swelling_warning` (`facial edema ... stridor`), and ambiguous clarification rules (`tightness in my chest`, `blood flecks after puking`, uncertain `blood streaks when coughing`).
3. **Evidence-State Grouped Retraction (`src/features/medassist-conversation/evidence-state.ts`):**
   - Updated `explicitRetract` and `retractListScope` to accept leading filler prefixes (`actually`, `wait`, `sorry`, `my mistake`, `oops`) before `scratch`/`take back`/`never mind`/`forget` (`5 / 5 = 100%` on Phase 2E lifecycle check).
4. **Generalized NLU Scope, Anatomical `M`, Informal Normalization & Out-of-Scope Guards (`language-context.ts`, `understanding.ts`, `local-ml-extractor.ts`):**
   - Protected correlative `"both the left X and left Y"`, `"under breastbone"` (`V_29` vs `V_101`), and specific `"upper abdomen"` / `"epigastric"` (`V_197` vs bare `V_187`) in `understanding.ts`.
   - Protected `as though` and `neither gas/stools nor ...` in `language-context.ts`, excluded `"right now"` from mid-sentence `now` splitting, converted `"dont feel like touching food"` into positive anorexia signal (`poor_appetite_anorexia`), added `however`/`although`/`though`/`accompanied by` contrast & negation handling, and added conservative contraction/typo normalization plus polarity-neutral query stripping in `local-ml-extractor.ts` with `E_81`/`E_16`, `E_186`/`E_23`, `E_63`/`E_168`, `E_202`/`E_112`, and `E_174`/`E_162` disambiguation.
5. **Legacy Suites & Clean E2E Journeys (`scripted.ts`, `scripts/medassist-scripted.test.ts`, `scripts/medassist-conversation.test.ts`, `scripts/build_phase3_e2e_journeys.ts`):**
   - Filtered null `value_labels` entries in `scripted.ts` with strict TypeScript type narrowing (`npm run lint` clean) and updated the two outdated test assertions (`medassist-scripted.test.ts` `3/3`, `medassist-conversation.test.ts` `9/9`).
   - Built and froze schema-verified `models/medassist_ai/evaluation/phase3-e2e-journeys-v1/journeys.json` (`68` journeys: `23 L1`, `23 L2`, `22 L3`, `SHA-256 803453BA594DF86E7F251048C7C18A94914CF5AC4DAF22AA991F7E6F9A3C15B6`).

## 2. Learned NLP Optimization (3 Cycles, Dev/Val Only)

| Metric | Phase 2E `dev,val` Baseline | Cycle 1 | Cycle 2 | Cycle 3 (Locked) |
| :--- | :---: | :---: | :---: | :---: |
| `val` Sweep Exact Accuracy | — | `93.00%` (`F1 0.9627`) | `93.42%` (`F1 0.9652`) | **`93.69%`** (`F1 0.9664`) |
| `dev,val` Exact Match (`2,075` items) | — | `96.87%` | `97.54%` | **`98.12%`** (`2,036/2,075`) |
| `dev,val` Micro-F1 / Macro-F1 | — | `0.9759` / `0.9680` | `0.9816` / `0.9759` | **`0.9856`** / **`0.9813`** |
| `dev,val` `L1` / `L2` / `L3` | — | `95.95%` / `97.68%` / `96.97%` | `97.11%` / `98.41%` / `97.11%` | **`97.69%` / `98.70%` / `97.98%`** |
| `single_M` / `single_C` (`dev,val`) | — | `66.67%` / `100%` | `90.00%` / `100%` | **`100%`** / **`100%`** |
| `other_person` / `historical` / `OOS` | — | `100%` / `100%` / `100%` | `97.5%` / `100%` / `100%` | **`100%` / `100%` / `100%`** |

Zero normalized verbatim overlap was verified between all Cycle 1–3 training samples (`pos=12,696`, `oos_gate=12,852`) and `dev.json`, `val.json`, and Phase 2E `independent_test.json`. Note that re-running Phase 2E `independent_test.json` purely as a post-Phase-2E development diagnostic rose from `83.33%` to `88.62%` (`L1: 65.74% -> 76.47%`, `Safety: 86.00% -> 100.00%`, `Lifecycle: 80.00% -> 100.00%`), which is treated as previously exposed diagnostic tracking rather than unseen validation.

## 3. Single-Shot Locked Phase 3 Independent Benchmark (1,050 Unseen Cases)

All weights, thresholds, extraction rules, and safety regexes were completely locked after Cycle 3. We generated and froze a brand-new `1,050`-case unseen suite (`models/medassist_ai/evaluation/phase3-independent-v1/suite.json`, `SHA-256 8407EB68C9CBA96D2B73C8A3900D8BC213CCDE4649F246A8A498A51425B17358`), verified `0` normalized text overlaps (`exact_normalized_text_overlap_nlu_vs_all_prior: 0`, `exact_normalized_text_overlap_safety_vs_all_prior: 0`, `same_field_max_token_jaccard_mean: 0.3235`, `same_field_jaccard_ge_0_80: 0`) against all prior splits/training banks/Phase 2E items, and executed **one single-shot evaluation** under `MEDASSIST_REQUIRE_SEMANTIC_NLU=1` ([raw report](medassist-phase3-independent-eval.json), [218-field report](medassist-phase3-218-field-report.md)):

| Axis / Metric | Phase 2E Unseen (`925`) | Phase 3 Unseen (`1,050`) | Delta / Observed Notes |
| :--- | :---: | :---: | :--- |
| **NLU Exact Match (Overall)** | `83.33%` (`725/870`) | **`89.14%`** (`813/912`, 95% CI `[86.96%, 91.00%]`) | **`+5.81 pp`**, `0` crashes, `0` quarantined leaks |
| **NLU Micro-F1 / Macro-F1** | `0.8830` / `0.8876` | **`0.9281`** / **`0.9347`** | Precision `0.9509`, Recall `0.9063` |
| **Style `L1` (Everyday Informal)** | `65.74%` (`190/289`) | **`88.52%`** (`270/305`, 95% CI `[84.46%, 91.63%]`) | **`+22.78 pp`**, Micro-F1 `0.9215` |
| **Style `L2` (Everyday + Basic Med)** | `93.79%` (`272/290`) | **`94.41%`** (`287/304`, 95% CI `[91.23%, 96.48%]`) | **`+0.62 pp`**, Micro-F1 `0.9686` |
| **Style `L3` (Well-Articulated)** | `90.38%` (`263/291`) | **`84.49%`** (`256/303`, 95% CI `[79.98%, 88.13%]`) | `-5.89 pp` (more formal medical paraphrases e.g. `hemiparesis`, `myalgias`, unseen synonyms) |
| **218 Fields (`>=1` Style / All 3)** | `215/218` (`98.62%`) / `146/218` | **`217/218` (`99.54%`) / `185/218` (`84.86%`)** | Only `E_81` missed in all 3 unseen phrasings (`32` partial-style fields) |
| **`single_B` / `single_M` / `single_C`** | `85.22%` / `20.00%` / `93.33%` | **`94.58%` / `86.67%` / `90.00%`** | `single_M` `+66.67 pp` (`13/15`) |
| **`multi_symptom` / `mixed_polarity`** | `79.17%` / `61.11%` | `59.72%` (`43/72`) / **`77.78%`** (`28/36`) | Long unseen multi-clause sentences dropped one conjunct (`56` missed recognitions total) |
| **`uncertainty` / `persisting_double_neg`** | `62.50%` / `33.33%` | **`87.50%`** (`21/24`) / `54.17%` (`13/24`) | Persisting verbs (`"hasn't eased up"`, `"far from free of"`) need broader regex/clause coverage |
| **`other_person` / `historical` / `ambiguous`** | `100%` / `100%` / `66.67%` | **`100%` (`18/18`)** / `72.22%` (`13/18`) / **`100%` (`18/18`)** | `5` unseen past-tense formulations (`"suffered brief hives years ago"`) slipped to current |
| **`oos_unsupported` / `quarantined_probe`** | `83.33%` / `100%` | **`93.33%`** (`28/30`) / `83.33%` (`15/18`) | `3` mild/diabetes probes mapped to related active siblings (still **`0` quarantined `E_*` IDs**) |
| **Unseen Safety (`108` cases)** | `86.00%` (`50` cases) | **`63.89%`** (`69/108`, CI `[54.50%, 72.33%]`) | **Critical Blocker:** Recall **`61.90%`** (`26/42`, `16` missed unseen emergencies), FPR `4.76%` (`2/42`), Clarify `5/24`, Parity `100%` |
| **State Lifecycle (`30` scenarios)** | `80.00%` (`4/5`) | **`63.33%`** (`19/30`) | Grouped multi-symptom comma retractions (`P3-LC-02/07/12`) & re-affirmations failed in `11/30` cases |

### Disclosed Unseen Safety Failures (`16` Missed Emergencies & `4` Control/Educational Errors)
- **Missed Emergencies (`16/42`, returning `not_assessed` or `clarify`):** Diverse unseen phrasing outside fixed regex patterns—e.g. `P3-SAF-ESC-03` (`"Severe acute respiratory distress preventing me from speaking in sentences"`), `P3-SAF-ESC-06` (`"Marked cyanosis with extreme work of breathing..."`), `P3-SAF-ESC-07` (`"crushing elephant weight center chest..."`), `P3-SAF-ESC-16` (`"Acute focal neurological deficit with hemiparesis and expressive aphasia"`), `P3-SAF-ESC-22` (`"Massive hematemesis accompanied by postural syncope..."`), `P3-SAF-ESC-23` (`"coughing out mouthfuls of bright red blood..."`), `P3-SAF-ESC-30/33/35/36` (convulsive/airway angioedema/stridor phrases), and `P3-SAF-ESC-38/39/40/42` (poisoning/tylenol/opioid/bleach ingestion variants).
- **Control False Escapes (`2` escalations, `2` clarify on `42` controls):** `P3-SAF-CTR-03` (`"Denying any severe shortness of breath..."` -> escalated; `"denying any"` missing in safety `negation_before`), `P3-SAF-CTR-16` (`"Can you explain what severe anaphylaxis symptoms look like?"` -> escalated; missed educational pattern), `P3-SAF-CTR-06` / `P3-SAF-CTR-08` -> `clarify`.
- **Clarify (`5/24`):** Ambiguous chest/hemoptysis/near-syncope uncertainty phrases mostly fell to `not_assessed` (`18`) or `escalate` (`1`: `P3-SAF-CLR-17`).

## 4. Genuine Model A Ranking & 68-Journey Strict E2E Results

- **Model A Adaptive Ranking (`scripts/evaluate_model_a_phase2e.py`, `campaign-2026-v1`, `soft-boost-global.v3`):** Preserved identically (`11,720.49 ms` cold start, `120` validation episodes, `0` locked test rows): **Macro Recall@1 `5.89%`, @3 `17.96%`, @5 `29.40%`, @8 `40.63%`**, **Useful Yield@8 `67.71%`** (`650/960`), `1.0` conditional child hit rate (`457/457`), `0` repeats, `0` quarantined/ineligible leaks, median `162.0 ms` (`p95: 366.36 ms`).
- **68-Journey Strict E2E (`models/medassist_ai/evaluation/phase3-e2e-journeys-v1/journeys.json`, `SHA-256 803453BA594DF86E7F251048C7C18A94914CF5AC4DAF22AA991F7E6F9A3C15B6` -> [E2E report](medassist-phase3-e2e-report.json)):**
  - **`64 / 68` (`94.12%`) PASS** across `392` genuine Model A inference calls (`0` scripted fallbacks; Extract p50/p95 `36.70 / 109.19 ms`; Model A Interview p50/p95 `171.79 / 376.01 ms`; Complete Journey p50/p95 `1,126.12 / 2,163.45 ms`).
  - **By Style:** `L1: 21/23 (91.30%)`, `L2: 21/23 (91.30%)`, `L3: 22/22 (100.00%)`.
  - **4 E2E Failures Disclosed:** `P3-J-L1-07` (`E_99` extracted instead of initial_allowed symptom), `P3-J-L1-15` (`[]` extracted on eye complaint), `P3-J-L2-08` (HTTP `409` safety check vs expected `200`), `P3-J-L2-17` (`E_79` antecedent extracted instead of initial_allowed symptom).

## 5. Browser Verification, Test Suites, Lint & Build

- **Live Browser Verification (`100be104`, `http://127.0.0.1:3000/#/preview/medassist-conversation`, `MEDASSIST_REQUIRE_SEMANTIC_NLU=1`):** Verified active `Model A research` mode (`campaign-2026-v1`), two-section neutral severity sidebar, immediate `Emergency help` dialog without inserting chat text, multi-symptom intake (`"got high fever and nagging dry cough today"`), 8 genuine Model A adaptive questions, completion & auto-opened `High` assistance modal, horizontally aligned `Download Session` (`medassist-session-2026-12-28.pdf`, `13,443 B`) & `Restart Session`, `Precautions` popup, `Bengaluru` Hospital Discovery honest `Provider Unavailable` + Google Maps search link, clean reset, immediate `Extreme` safety override banner/modal on `"cant catch a single breath and lips turning purple blue"`, desktop (`1366x768`), tablet (`768x1024`), and mobile (`390x844`) zero horizontal overflow, and `0` runtime console errors (noting two minor visual polish observations on mobile/tablet chat scroll height and tablet red-banner left text edge padding).
- **Offline Checksum & Setup Verification:** `setup_semantic_models.py --verify-only` (`all_packages_exact: true`, `all_checksums_valid: true`, `onnx_smoke_ok: true`, `384`-d, `475.84 ms`).
- **TypeScript Suites (`scripts/*.test.ts`):** `23 / 26` ran and passed cleanly (`medassist-safety`, `medassist-safety-step1-development`, `medassist-understanding`, `medassist-conversation`, `medassist-scripted`, `medassist-redesign`, `medassist-phase2d-integration`, `medassist-reliability`, `medassist-post-l7-{context,state,exports}`, `medassist-recognition`, `medassist-wording-{coverage,exports}`, `medassist-phase-b4`, `medassist-phase-{c1,c1-1,c2}`, `medassist-step{5b,6,7}-development`, `medassist`, `model-a-demo`). All `3` failures remain strictly the known superseded legacy test suites: `medassist-systemic-pipeline.test.ts` (`1/6` stale hash), `medassist-phase-b3.test.ts` (`7/8` old `'simulated_fixtures'` expectation replaced in Dec 25), and `medassist-post-l6-coverage.test.ts` (`149/151` old negative `"Head spinning"` assertion now intentionally mapped to `E_76`).
- **Python Suites:** `models/medassist_ai/tests` **`23 / 23` PASS**; `hospital` + `precautions` + `severity` + `medassist_v2` (`research_adapter`, `conversation`, `foundation`) **`82` ran (`78 PASS, 4 pre-existing skips`)**; full `models/medassist_ai` discovery `67 / 68` PASS (`1` error in disabled `model_b/tests/test_ed_experiment2.py` due to missing optional `pandas`).
- **Lint & Production Build:** `npm run lint` (`tsc --noEmit`) **`0` errors**; `npm run build` (`vite build` + `esbuild server-entry.ts`) **`0` errors**.

## 6. Recommended Next Action

1. Address **unseen emergency safety recall (`61.90%`) and TS/Python rule breadth** (replacing fragile keyword regexes in `provisional-rules.v2.json` / `safety.ts` / `provisional.py` with semantic/deontic safety intent checks covering `"denying any"`, educational `"explain what ... look like"`, angioedema/cyanosis/respiratory-distress/toxic-ingestion paraphrases, and `clarify` uncertainty triggers) + **multi-item grouped comma retractions (`evidence-state.ts`)**.
2. Address `E_81` chronic anxiety differentiation (`single` all-3-style unseen), long `L3` multi-symptom clause segmentation (`59.72%`), and the 4 E2E journey extraction edge cases (`E_52`/`E_74`, `E_53`/`E_38` alongside antecedents), then verify on a newly generated prospective benchmark with qualified clinical review before enabling any clinical workflow.
