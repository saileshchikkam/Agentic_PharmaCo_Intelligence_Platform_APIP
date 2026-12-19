# MedAssist Step 5B — Critical Resolution, Real Model A End-to-End Verification & Unseen Evaluation Report

**Date:** 2026-12-19
**Branch:** `feat/medassist-jayanth` (continuing from Step 5A checkpoint `f6596ee`)
**Scope:** Resolved all 18 original critical failures from Step 5A with generalized fixes, verified complete end-to-end Model A inference (zero Scripted Demo fallback), re-benchmarked the previously-seen `step5a-independent-v1` suite, and executed a fresh unseen 78-case evaluation (`step5b-independent-v1`).

## 1. Separation of Primary Real-Model Metrics vs. Deterministic Subsystems

Scripted Demo (`scripted.ts`) received no feature work and is **strictly excluded** from all Step 5B primary accuracy and performance calculations. Metrics below distinguish:

1. **Model A Genuine Inference Metrics** (`127.0.0.1:8766` -> `127.0.0.1:3000/api/research/model-a`, `campaign-2026-v1`, `medassist-v2.campaign-loader.v1`):
   - **Health & Vocabulary:** `GET /health` -> `200`, `available: true`, `218` active DDXPlus fields loaded via `/api/research/model-a/natural/vocabulary`.
   - **Inference Execution (`model-a-live-e2e-report.json`):** **`24 / 24` (`100%`)** genuine `POST /api/research/model-a/natural/interview` calls succeeded (`frozen_feature_encoding_verified: true`, `e87_quarantined_always_excluded: true`, `model_b_always_not_enabled: true`), including dynamic conditional child ranking (`E_133 -> E_130 -> E_135`) and multi-turn respiratory/pain/constitutional/GI trajectories.
   - *Model Boundary Note:* Model A is an adaptive question ranker (`recall@20` on synthetic DDXPlus trajectories); question-ranking accuracy is **not** clinical diagnostic accuracy, and Model B remains **disabled** (`not_enabled` / `unable_to_assess`).

2. **Complete End-to-End Integrated Application Metrics (Zero Scripted Fallback):**
   - **API + Subsystem Integrated Journeys ([`evaluate-medassist-step5b-model-a-e2e.ts`](../../scripts/evaluate-medassist-step5b-model-a-e2e.ts)):** **`10 / 10` (`100.00%`)** journeys passed across real Model A adaptive questioning (`7` multi-turn Model A journeys), hypothetical non-escalation control (`E2E-HYPO-06`), uncertain overdose clarification (`E2E-CLARIFY-07`), acute third-party seizure emergency interrupt (`E2E-EMERG-08`), and targeted `"scratch that"` retraction (`E2E-RETRACT-09` -> `E_91 -> E_161`).
   - **Live Browser E2E Verification (`Model A research` mode only, `http://127.0.0.1:3000/#/preview/medassist-conversation`):** Verified `"Model A research · Ready to listen"`, eased-resolution NLU extraction (`nausea`, `chills`, `fever`), 3 real Model A adaptive follow-up turns (`E_161`, `E_50`, `E_88` -> `E_89`), `"End this fictional interview"`, `Urgency: MEDIUM`, Precautions, Specialty Recommendation (`Gastroenterology & Hepatology`), Hospital Discovery card, `"Download Session"`, targeted `"scratch that"` hold on `sweating`, hypothetical `112` non-escalation, uncertain overdose clarify round-trip, acute breakroom seizure `Emergency help` (`112`) + `"Download Emergency Session Summary"`, and `"Restart Session"` with **`0` console errors, `0` page errors, and `0` HTTP `>= 400` responses**.

3. **Deterministic Subsystem Metrics:**
   - **Step 5B Dev Regression Suite ([`medassist-step5b-development.test.ts`](../../scripts/medassist-step5b-development.test.ts)):** Before fixes `0 / 3` -> After fixes **`3 / 3` PASS** (`25 / 25` combined across Step 3, Step 4, Step 5A, and Step 5B dev probes).
   - **Regression Comparison on Previously-Seen `step5a-independent-v1` (320 cases, fixtures untouched):**

| Metric (`step5a-independent-v1`, seen benchmark) | Step 5A Baseline | Step 5B Post-Fix | Delta |
| --- | ---: | ---: | ---: |
| **Critical Failures (of 18 original)** | `18` | **`0`** | **18 -> 0 resolved** |
| **Safety Exact & TS/Python Parity** | `86.00%` (`43/50`) | **`100.00%`** (`50/50`) | **+14.00 pp** |
| **Safety Emergency Recall** | `81.82%` (`18/22`) | **`100.00%`** (`22/22`) | **+18.18 pp** |
| **Safety Control FPR** | `4.55%` (`1/22`) | **`0.00%`** (`0/22`) | **-4.55 pp** |
| **Safety Clarify** | `4/6` | **`6/6`** | **100%** |
| **State Lifecycle** | `66.67%` (`4/6`) | **`100.00%`** (`6/6`) | **+33.33 pp** |
| **NLU Exact Match (`46` cases)** | `56.52%` (`26/46`) | **`78.26%`** (`36/46`) | **+21.74 pp** |
| **NLU Micro Precision / Recall / F1** | `0.8889 / 0.6452 / 0.7477` | **`1.0000 / 0.7903 / 0.8829`** | **0 FP (`+0.1352` F1)** |
| **Negation / Uncertainty / Historical Leaks** | `1 / 2 / 1` | **`0 / 0 / 0`** | **Zero leaks** |
| **Bilingual Telugu Subset** | `50.00%` (`1/2`) | **`100.00%`** (`2/2`) | **+50.00 pp** |
| **218 Active DDXPlus Coverage** | `65.14%` (`142/218`) | `65.14%` (`142/218`) | Unchanged (`0` leaks) |

   - **Fresh Unseen Step 5B Evaluation ([`step5b-independent-v1`](../../models/medassist_ai/evaluation/step5b-independent-v1/evaluation-report.json), `78` cases, SHA-256 `05988399ae31c23ad341a40b81e6e5fbae1b163d7ad5a5c3ef9f147ee50432d6`, single-shot zero tuning):**
     - **NLU (`32` cases):** **`96.88%`** exact (`31/32`), Micro Precision **`1.0000`**, Recall **`0.9762`**, F1 **`0.9880`**, `0` negation inversions, `0` uncertain-to-confirmed leaks, `0` other-person/hypothetical/historical leaks, `2/2` bilingual Telugu, `0` quarantined leaks, `S5B-CTL-03` external throat skin itch cleanly rejected (`1` high miss: `S5B-3P-04` `"without affecting me"`).
     - **State Lifecycle (`6` cases):** **`100.00%` (`6/6`)**.
     - **Safety (`40` cases):** **`92.50%`** (`37/40`), TS/Python Parity **`100.00%` (`40/40`)**, Clarify **`6/6`**, Emergency Recall **`88.89%` (`16/18`)**, Control FPR **`6.25%` (`1/16`)**.

## 2. Newly Exposed Unseen Generalization Defects (Step 5C Scope)

1. `S5B-EM-07` (**Critical**): `"Father abruptly lost strength in his right arm and cannot raise it or speak clearly."` -> missed because `stroke_warning` required repeating the anatomical noun (`raise arm`) rather than pronoun `"it"` / `"lost strength"` after an earlier arm reference.
2. `S5B-EM-12` (**Critical**): `"He is in the middle of continuous convulsions outside our classroom."` -> suppressed because bare `"classroom"` in `educational_or_meta` overrode a real-world physical location (`"outside our classroom"`).
3. `S5B-FP-11` (**Critical**): `"If a swimmer swallows pond water next summer, when should lifeguards call emergency services?"` -> missed because `hypothetical` checked past-tense `"swallowed"` (not present-tense `"swallows"`), lacked `"next summer"`, and omitted `"lifeguards"` from `"when should <role> call"`.
4. `S5B-3P-04` (**High**): `"Two siblings in my family have hereditary anemia without affecting me."` -> `"without affecting me"` triggered `hasNegationCue`, dropping `E_26`.

## 3. Acceptance Gate Honesty

- Original 18 Step 5A criticals resolved in dev & seen regression (`18/18`), `33/33` active TS suites pass, Python `23/23` + `4/4` pass, `lint` & `build` pass, and live Model A E2E + browser checks pass (`10/10` E2E, `24/24` Model A calls).
- **Acceptance blocker for full unseen gate closure:** Because the fresh single-shot unseen `step5b-independent-v1` benchmark still showed `3` newly surfaced unseen critical safety edge cases (`S5B-EM-07`, `S5B-EM-12`, `S5B-FP-11`), final universal unseen clearance remains **blocked** and handed off explicitly as **Step 5C scope**.
