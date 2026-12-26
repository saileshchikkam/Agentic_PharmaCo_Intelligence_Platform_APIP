# MedAssist Step 5C — Stabilization, Genuine Model A Evaluation, Legacy Suite Audit & Prospective Benchmark

**Date:** 2026-12-19
**Branch:** `feat/medassist-jayanth` (continuing from Step 5B commit `037c32f`)
**Scope:** Resolve all Step 5B unseen critical/high defects (`S5B-EM-07`, `S5B-EM-12`, `S5B-FP-11`, `S5B-3P-04`) and the 10 remaining Step 5A NLU/coverage defect classes at source level; evaluate genuine `campaign-2026-v1` Model A ranking quality on clean non-test validation trajectories; audit the 8 superseded test suites; assess Model B readiness; verify full zero-fallback Model A API + browser workflows; and execute a single-shot unseen prospective benchmark (`step5c-independent-v1`, 346 cases).

---

## 1. Separation of Subsystems, Genuine Model A & Integrated Application

Scripted Demo (`src/features/medassist-conversation/scripted.ts`) received zero development effort and is **excluded** from all primary accuracy and end-to-end metrics. Results are reported across four distinct layers:

### 1.1 Genuine Model A Question-Ranker Performance ([`medassist-step5c-model-a-report.json`](medassist-step5c-model-a-report.json))

Measured directly against the sealed `campaign-2026-v1` ranker (`selected_alpha_1e-5`, 65,537 hashed features) loaded via `load_campaign_model`. **Zero locked test rows opened (`locked_test_rows_opened: 0`); zero sealed artifacts altered.**

- **Cold-start Load:** `8.057 s` (including 17-artifact SHA-256 verification and DDXPlus metadata validation).
- **120 Stratified Validation Trajectories (`partition: "validation"`, stride `250`):**

| Evaluator Mode | Macro Recall@5 | Macro Recall@8 | Macro Recall@10 | Macro Recall@20 | Useful Yield (@8 / @20) | Repeats | Quarantined Leaks | Ineligible Child Leaks | Latency (Median / p95) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Unconstrained Policy (`service.next`, 20q)** | `29.38%` | `39.84%` | `45.95%` | `67.87%` | `45.83%` (@20) | `0` | `0` | `—` | `32.57 ms` / `59.74 ms` |
| **Conversational Topical (`natural.interview`, `topical-candidates.v2`, 8q)** | `17.55%` | `24.17%` | `—` | `—` | `38.75%` (@8) | `0` | `0` | `0` (`234` valid child questions from `23` parent unlocks) | `29.14 ms` / `66.56 ms` |

- **Robustness Probes (all 4 passed):**
  - Incomplete all-`unknown` 5-turn trajectory: `PASS` (no crashes, repeats, or ineligible child questions).
  - Unresolved contradiction termination (`state: "contradiction"`): `PASS` (`status: "abstained"`, `reason: "unresolved_contradiction"`).
  - Explicit negative + rerank survival (`E_91=false` preserved): `PASS`.
  - Clean user-stop termination (`stop: "user_stopped"`): `PASS` (`status: "abstained"`, `reason: "user_stopped"`).
- **Comparison Against Full Official Validation Baselines (`132,448` validation rows):**
  - `ranker`: macro recall@5 `36.89%`, @10 `56.35%`, @20 `77.19%`, micro recall@20 `74.54%`, useful yield@20 `45.40%`, `repeat_rate: 0.0`, `invalid_rate: 0.0`, `unknown_rate: 52.58%`.
  - `training-frequency`: macro recall@20 `59.52%` | `random-eligible`: `7.07%` | `lexical`: `3.94%`.
- **Key Scientific Finding & Retraining / Candidate Methodology Note:** When a patient enters with only a single initial symptom (zero volunteered initial disclosures), the `topical-candidates.v2` heuristic restricts Model A to same-topic questions and detailed pain/skin/swelling child follow-ups (`234` child questions across 120 interviews), lowering early `Recall@8` from `39.84%` (unconstrained policy) to `24.17%`. Sealed campaign artifacts were preserved untouched; Step 6 optimization should evaluate loosening `topical-candidates.v2` after initial child slots (or cross-topic exploration after 2–3 questions) alongside any separate experimental retraining campaign kept isolated from `campaign-2026-v1`. Question-ranking scores measure synthetic DDXPlus evidence recovery, **not** clinical diagnostic accuracy.

### 1.2 Live Integrated Application & Browser E2E Verification (`Model A research` only)

- **Zero-Fallback API Integration (`scripts/evaluate-medassist-step5c-model-a-e2e.ts`, [`medassist-step5c-model-a-e2e-report.json`](medassist-step5c-model-a-e2e-report.json)):** **`10 / 10` (`100.00%`)** multi-turn journeys passed (`30` HTTP `200` `campaign-2026-v1` inference calls, `frozen_feature_encoding: true`, `producer: "model-a.adapter.v1"`, `model_b_status: "not_enabled"`, zero scripted fallback).
- **Live Browser Verification (`http://127.0.0.1:3000/#/preview/medassist-conversation`, `Model A research` mode):**
  - Verified `"Model A research · Ready to listen"` before and after resets (`0` console errors, `0` page errors, `0` HTTP responses `>= 400`).
  - Tested diffuse muscle pain + chills + denied fever intake (`E_144`, `E_94`, `E_91=false`) -> Age `34`, Source Sex `F`, Severity `Medium` -> 3 live Model A follow-ups (`E_53 -> E_56 -> E_58 -> E_55` queued) -> `"End this fictional interview"` -> Urgency `MEDIUM`, Precautions (5 items), Specialty (`Orthopaedics & Musculoskeletal Medicine` / `General Medicine`), Nearest Hospital discovery card, and Session PDF download (`medassist-session-2026-12-19.pdf`, `15,427` bytes).
  - Verified `"Actually scratch the nausea."` retraction holding `E_148` out while keeping `E_91`; hypothetical lifeguard future question non-escalation; acute third-party stroke strength+pronoun `"Father abruptly lost strength in his right arm and cannot raise it or speak clearly."` triggering `"Model A research · Emergency help"` + `112` banner + `"Download Emergency Session Summary"`; and clean `"Restart Session"`.

### 1.3 Development & Active Regression Suites (After Final Edit)

- **Step 5C Development Regressions (`scripts/medassist-step5c-development.test.ts`):** `1 / 7` pre-fix baseline -> **`7 / 7` PASS** (all `54 / 54` subtests across Step 1 + Step 3 + Step 4 + Step 5A + Step 5B + Step 5C development suites PASS).
- **All Active TypeScript Suites (`48` non-superseded suites):** **`752 / 752` PASS (`0` failures)** (including restored `diarrhoe` in `medassist-wording-coverage.test.ts` and `"I have nausea. Actually, I am not sure."` in `medassist-l6-integrity.test.ts`).
- **Python Test Suites:**
  - `models/medassist_ai/tests`: `23 / 23` OK
  - `models/medassist_ai/severity/tests`: `7 / 7` OK
  - `models/medassist_ai/precautions/tests`: `12 / 12` OK
  - `models/medassist_ai/hospital/tests`: `6 / 6` OK
  - `models/medassist_ai/model_b/tests` (`test_foundation`, `test_ed_research`): `19 / 19` OK *(Note: `test_ed_experiment2.py` fails import only because optional `pandas` is absent in the pinned local `python312` runtime; no dependency was installed unrequested.)*
  - `models/medassist_v2/tests` (6 active modules): `53` run, `49` passed, `4` skipped (`PreservedModelTests` without explicit env root paths).
- **Build & Typecheck:** `npm run lint` (`tsc --noEmit`) **PASS** (`0` errors); `npm run build` (`vite build` 354 modules + `esbuild` `dist/server.cjs`) **PASS**.

### 1.4 Previously-Seen Regression Comparison vs. Fresh Unseen Step 5C Prospective Evaluation

Previously-seen suites (`step5a-independent-v1` and `step5b-independent-v1`, fixtures unmodified) were measured in memory only for regression comparison and are **not** counted as unseen validation:
- On previously-seen `step5a-independent-v1`: NLU `46 / 46` (`100.00%`, up from `36/46` Step 5B / `26/46` Step 5A), `coverage_218` NLU `218 / 218` (`100.00%`, strict safety alignment `211 / 218` due to 7 acute safety-escalation expectations).
- On previously-seen `step5b-independent-v1`: NLU `32 / 32` (`100.00%`), Safety `40 / 40` (`100.00%`, `18/18` emergency recall, `0/16` FPR).

**Fresh Single-Shot Unseen `step5c-independent-v1` (`346` cases, SHA-256 `04f7fad8301f679d22550bcef3139a313b9724f70845a8cfde75e0c546e6f6f8`, ZERO post-freeze tuning):**

| Section | Cases | Metric / Exact Result | Micro / Sub-Metrics | Quarantined Leaks |
| --- | ---: | --- | --- | ---: |
| **Unseen NLU** | `56` | **`66.07%`** (`37 / 56`) | Micro-P **`0.9104`**, Micro-R **`0.7349`**, F1 **`0.8133`**, Telugu **`3 / 3` (`100%`)**, `0` uncertain/other-person/hypo/historical leaks, `2` negation inversions | `0` |
| **218 Active DDXPlus Benchmark** | `218` | **`78.90%`** (`172 / 218`) | Free-text `B` **`77.34%`** (`157 / 203`), Pending `C/M` **`100.00%`** (`15 / 15`), Symptoms `83 / 110`, Antecedents `89 / 108` | `0` |
| **Emergency Safety & Parity** | `64` | **`79.69%`** (`51 / 64`) | TS/Python Parity **`100.00%` (`64 / 64`)**, Emergency Recall **`76.92%` (`20 / 26`)**, Control FPR **`7.14%` (`2 / 28`)**, Clarify **`50.0%` (`5 / 10`)** | `—` |
| **Multi-turn State Lifecycle** | `8` | **`75.00%`** (`6 / 8`) | Retraction/block, comma retraction, `0`/unknown/multichoice pending `C/M`, contradiction halt | `—` |

**Reconciled Non-Overlapping `step5c-independent-v1` Failure Inventory (`80` total = `19` Critical, `39` High, `22` Medium, `0` Low):**
- **Critical (`19`):** `13` safety failures (`6` missed emergencies: `S5C-EM-06` squeezing chest pain + dizzy/SOB, `S5C-EM-15` classroom doorway seizure, `S5C-EM-20` drain cleaner ingestion, `S5C-EM-21` thirty sedative tablets, `S5C-EM-24` turning blue + choking silently, `S5C-EM-25` urgent emergency medical help; `2` false escalations/clarifies: `S5C-FP-11` ruled-out overdose, `S5C-FP-20` survived stroke 2014 + `right now`; `5` clarify mismatches: `S5C-CLR-02/04/08/09/10`), `4` critical NLU (`S5C-NEG-04` grouped denial bleeding across `"only mild heartburn remains"`, `S5C-NEG-06` overlapping `E_162`/`E_174`, `S5C-NEG-10` `"definitely am not free of"`, `S5C-UNC-01` `"could it be X and Y, hard to say"`), and `2` state lifecycle (`S5C-ST-03` `"instead of nausea"`, `S5C-ST-08` `"Fever? Yes and no."` inline question+conflict).
- **High (`39`) & Medium (`22`):** `15` NLU failures (`S5C-NLU-01/02/04/06`, `S5C-NEG-03/05`, `S5C-UNC-03/06`, `S5C-TMP-01`, `S5C-SP-01/07/08`, `S5C-COR-01/03/04` — notably `"take back the X"`, `"instead of X"`, `"never mind about the X"`, and `"zero appetite left"`), plus `46` unseen `coverage_218` free-text paraphrases (`27` symptoms, `19` antecedents).

*(Per strict evaluation discipline, `step5c-independent-v1` was NOT tuned against after its single-shot run; these exact 80 findings form the clean engineering backlog for Step 6.)*

---

## 2. Root Causes Fixed in Step 5C (Pre-Freeze Engineering Work)

1. **`models/medassist_ai/safety/provisional-rules.v2.json`, `safety.ts`, `provisional.py` (100% TS/Python parity preserved):**
   - `stroke_warning`: added `(?:lost|losing|no)\s+strength` and anaphoric limb-pronoun patterns (`arm|hand|leg ... cannot raise it/them/that leg`).
   - `educational_or_meta`: scoped `classroom` to genuine educational contexts (`(?:in|for|during|inside) (?:our )?classroom(?! floor|door|hall|hallway|wall)` / `classroom scenario|drill|homework`) plus carried `educational_or_meta` across contrast clauses and introductory colon phrases so physical classroom emergencies escalate while `"For a classroom scenario, ..."` and `"classroom discussion: ..."` remain suppressed.
   - `hypothetical`: expanded verb morphology (`swallows?|drinks?|ingests?|takes?|faints?|bleeds?`), seasonal future spans (`next summer|winter|spring|fall|autumn|season`), and general role questions (`when should lifeguards/coaches/... call`).
2. **`src/features/medassist-conversation/language-context.ts`:**
   - Added `without stopping|interruption|taking a break` and `without affecting/harming/bothering me` in `stripMannerWithout`, plus protected inability predicates (`not able to pass gas/stools`) from polarity inversion.
   - Added `clinicianDiagnosticTeam` (`"they diagnosed ..."`) and expanded `witnessAboutI` (`"Partner notices pauses where I stop breathing"`), `compared with neighbors/population`, and `sexual contact ... with HIV-positive partner`.
   - Protected acute `minutes/hours ago`, bare same-day `earlier`, `"once/twice"` episodes without remote cues, and `"was about to die"` from historical drops; generalized `active <organ> cancer` and `treated/admitted after stroke` in `suspectedCondition`.
   - Fixed trailing-uncertainty splice (`language-context.ts`) from swallowing `"I am not sure"` after a standalone `"Actually"` / `"Wait"` correction marker.
3. **`src/features/medassist-conversation/understanding.ts` & `scripts/generate_concepts.py` (`concepts.ts`):**
   - Added `E_99` to `FAMILY_ANTECEDENT_IDS`, `RECENT_EVENT_ANTECEDENT_IDS` (`E_0`, `E_116`, `E_196`) for `"recovered from viral infection"` antecedents, `suffocateSpeechComposite` for `"choking off air and speech"`, widened `eyePronounSpan` (`0,35`), added `E_221` modifier guard against spurious `E_201`, and broadened 218-field morphology/typos/family/antecedent regexes while preserving `diarrhoe` (`diarrh(?:e+a+|o+e+a*)`), all 30 baseline anchors, and all 5 quarantined exclusions (`E_69`, `E_37`, `E_118`, `E_123`, `E_87`).

---

## 3. Audit of the 8 Superseded Historical Test Suites

All `8` superseded historical suites (`219` total tests) were executed and audited: **`209 / 219` pass**, with **`10` obsolete assertions** confirmed superseded by intentional architectural advances:

1. `scripts/medassist-conversation.test.ts`: `4/5` active (`readVocabulary`, `validateInitialExtraction`, proxy guards, `parseQuickReply`, `pendingQuestionIsFresh`); `1` obsolete regex check asserting `.conversation-messages { overflow: visible }` (intentionally replaced by `overflow-y: auto` in Phase C1.1 bounded scrolling).
2. `scripts/medassist-l4-language.test.ts`: `23/24` pass; `1` obsolete case expecting `"my throat is scratchy"` to remain unmapped (now mapped to `E_97`). Remaining polarity/quote/constrainContext invariants active in `medassist-step5c-development.test.ts`.
3. `scripts/medassist-natural.test.ts`: `9/10` pass; `1` legacy mock fixture failed because simplified test vocab omitted `value_labels` required for typed `E_55` validation. Remaining Groq cap, schema rejection, and injection gates remain valid.
4. `scripts/medassist-open-mentions.test.ts`: `4/5` pass; `1` obsolete case expected `"My hands are swollen."` to stay unmapped open-mention (now mapped to `E_151` swelling under 218-field coverage).
5. `scripts/medassist-phase-b3.test.ts`: fails `1` assertion expecting `'simulated_fixtures'` when Maps credentials are missing (intentionally replaced in Phase C2 by `'live_api_pending_credentials'` so fake clinics are never shown).
6. `scripts/medassist-post-l6-coverage.test.ts`: `154/156` pass; `2` obsolete cases expected old 9-symptom abstention (`"Head spinning"` -> now `E_76`; `"I used to have cgh today."` contradiction resolved toward current `"today"`).
7. `scripts/medassist-scripted.test.ts`: `1/3` pass; `2` obsolete cases assumed the old `9`-symptom scripted vocabulary (expanded to `218` fields; scripted mode is excluded from Step 5C primary acceptance).
8. `scripts/medassist-systemic-pipeline.test.ts`: `5/6` pass; `1` SHA mismatch caused by CRLF vs LF line-ending difference on `medassist-systemic-development-v1.json`. Valid `readOpenSymptomMention` and apostrophe-free negation invariants are covered in `scripts/medassist-step5c-development.test.ts`.

---

## 4. Model B Readiness & Outstanding Blockers

Clinical **Model B remains strictly disabled (`not_enabled` / `unable_to_assess`)**. Reviewing [`real_data_training.md`](../../models/medassist_ai/model_b/docs/real_data_training.md) and [`dataset_qualification.md`](../../models/medassist_ai/model_b/docs/dataset_qualification.md), the remaining gates blocking Model B enablement are:
1. **Data & Target Approval:** [`label-schema.v1.json`](../../models/medassist_ai/model_b/label-schema.v1.json) retains 4 unapproved technical target slots (`approved: false`), no reviewed emergency mapping, and separate `unable_to_assess`. Existing NHAMCS ED 5-class logistic regression experiments (`45.84%` test accuracy, `0.3342` macro-F1, `17.86%` immediate recall) measure US ED immediacy rather than community care-seeking urgency and do not map to DDXPlus Model A evidence IDs.
2. **Feature Crosswalk & Clinical Review:** No reviewed Model A-to-B feature crosswalk or adjudicated Indian/all-age community cohort is authorized, and fictional Model A exports carry `human_clinical_review: false`.
3. **Safety, Calibration & Human Sign-Off:** Independent rare-class sensitivity, calibration, abstention policy verification, and human clinical sign-off (Mahesh P) remain outstanding before any Model B training or activation.

---

## 5. Verdict & Step 6 Scope

- **Development Regressions, Active Suites, Genuine Model A E2E & Browser UI:** **PASS** (`54/54` dev tests, `752/752` across `48` active TS suites, `lint` & `build` pass, `10/10` live Model A E2E + browser checks pass with zero fallback).
- **Universal Unseen Prospective Benchmark & Clinical Release Gate:** **NO-GO / CONDITIONAL** — Single-shot unseen `step5c-independent-v1` surfaced **80 newly discovered generalization defects** (`19` critical across emergency triggers like `"turning blue and choking silently"`, `"drain cleaner"`, `"thirty extra sedative tablets"`, `"survived a stroke in 2014 ... right now"`, grouped denial `"only mild heartburn remains"`, and `"instead of nausea"` replacement retractions, plus `39` high and `22` medium NLU/`coverage_218` gaps), while Model A's conversational `topical-candidates.v2` wrapper restricts early `Recall@8` to `24.17%` vs `39.84%` unconstrained and clinical Model B stays disabled.
- **Recommended Next Action (Step 6):** Remediate the 19 critical and high-priority generalization findings exposed by `step5c-independent-v1`, resolve `"take back the X"` / `"instead of X"` object-targeted retractions, tighten `"survived a stroke"` vs `right now` overrides, review conversational `topical-candidates.v2` exploration after child slots, and obtain pharmacy reviewer sign-off (Mahesh P) alongside any newly frozen Step 6 independent benchmark.
