# MedAssist Step 5A — Critical Safety, NLU Closure, Model A Verification & Prospective Evaluation Report

**Date:** 2026-12-05
**Branch:** `feat/medassist-jayanth` (continuing from Step 4 checkpoint `1474c9c`)
**Prospective Evaluation Assessment:** **NO-GO** *(Engineering checks for targeted Step 5A development probes, TS/Python/lint/build regressions, and live Model A adapter/browser integration passed; however, the fresh strictly unseen 320-case prospective evaluation `step5a-independent-v1` exposed 18 critical generalization failures including 81.82% emergency recall, 1 critical negation inversion, 2 uncertain-to-confirmed leaks, and 2 state-lifecycle retraction bugs. No clinical readiness is claimed.)*

## 1. Step 5A Source Corrections

All source changes targeted underlying root causes while preserving Step 1–4 frozen datasets, frozen Model A artifacts (`campaign-2026-v1`), the locked DDXPlus test partition, ADR modules, and disabled Model B:

1. **Priority 1 — Emergency Safety & TS/Python Parity ([`provisional-rules.v2.json`](../../models/medassist_ai/safety/provisional-rules.v2.json))**
   - Broadened `poisoning_overdose_emergency` across container/unit nouns (`bottle`, `pack`, `packet`, `strip`, `blister pack`, `jar`, `tube`, `box`, `handful`, `dozens`) and medication classes (`pills`, `tablets`, `capsules`, `painkillers`, `pain relievers`, `medicines`, `medications`, `drugs`, `syrup`, `antidepressants`, `sedatives`, `opioids`, `sleeping...`, `paracetamol`, `acetaminophen`, `ibuprofen`, `aspirin`).
   - Generalized `stroke_idiom` across intervening modifiers (`(?:a\s+)?stroke\s+of\s+(?:[a-z]+\s+){0,2}(?:luck|fortune|...)`) to eliminate false positives on phrases such as `"stroke of pure luck"`.
   - Moved bare `previously` out of `remote_history` so ambiguous timeline warnings (e.g., `"My grandfather had a mild stroke previously"`) route cleanly to `'clarify'` via `past_cardiac_bare` across both TypeScript and Python (`ProvisionalSafety`).
   - Preserved `"wondering if ... accidentally took"` in `'clarify'` rather than suppressing it under `hypothetical`.

2. **Priority 2 — Ongoing Past-Duration Recency Spans ([`language-context.ts`](../../src/features/medassist-conversation/language-context.ts))**
   - Added `ongoingRecencySpan` so `over/for/during/within/throughout the last/past <N> hours/days/weeks/months` keeps past-tense reporting (`had`) current unless `reportsResolution` is present, while resolved distant history continues to abstain.
   - Extended `stripMannerWithout` across idiomatic `"zero/no interest in eating/food/dinner..."` phrasing so appetite-loss descriptions do not negate nearby symptoms.

3. **Priority 3 — 218-Field Scoping, Mutual Exclusions & External-Throat Guard ([`language-context.ts`](../../src/features/medassist-conversation/language-context.ts), [`understanding.ts`](../../src/features/medassist-conversation/understanding.ts), [`generate_concepts.py`](../../scripts/generate_concepts.py), [`concepts.ts`](../../src/features/medassist-conversation/concepts.ts))**
   - Added `E_61` and `E_11` to `LIFETIME_HISTORY_ANTECEDENT_IDS`, added first-person care/comparison scoping (`breastfed child/son/daughter...`, `compared with/to friends/peers...`), anatomical `"they"` anaphora (`symptoms ... they get better with rest`), and `suspectedCondition` stroke/TIA guards.
   - Added mutual exclusions (`E_144` suppresses `E_175` unless explicit fatigue/malaise appears; `E_26` suppresses `E_24` unless personal anemia is stated) and composite `noseThroatItchComposite` / `exertionRestComposite` matching across `"and"`.
   - Updated [`generate_concepts.py`](../../scripts/generate_concepts.py) and regenerated [`concepts.ts`](../../src/features/medassist-conversation/concepts.ts) (`218` active anchors, `0` missing, `5` quarantined preserved: `E_69`, `E_37`, `E_118`, `E_123`, `E_87`), including excluding external `"outside"` from `E_169` (`"My throat is itchy outside."` returns `[]`).
   - Audited Step 4 `PENDING_TYPED_ANSWER_FAILED` items in frozen `step4-independent-v1` and confirmed `E_54` (`["V_192"]` for `sharp`), `E_130` (`"V_157"` for `red`), and `E_204` (`"V_9"` for `Europe`) were synthetic expectation mismatches in frozen `step4-independent-v1`. Updated [`medassist-step4-independent-evaluation.test.ts`](../../scripts/medassist-step4-independent-evaluation.test.ts) parity check cleanly without altering frozen `step4-independent-v1` JSON/SHA-256.

## 2. Targeted Development & Regression Suites

- **Step 5A Development Suite ([`medassist-step5a-development.test.ts`](../../scripts/medassist-step5a-development.test.ts)):** Before fixes `0 / 3` -> After fixes **`3 / 3` PASS** (`22 / 22` across Step 3, Step 4, and Step 5A dev suites).
- **Active Step 1–5A TypeScript Regression Suites:** **`30 / 30` PASS (`TOTAL_FAILURES=0`)** prior to adding Step 5A integrity test (and verified **`31 / 31` PASS** after adding `medassist-step5a-independent-evaluation.test.ts`; note 8 pre-existing legacy pre-Step-1 scripts `medassist-conversation`, `medassist-l4-language`, `medassist-natural`, `medassist-open-mentions`, `medassist-phase-b3`, `medassist-post-l6-coverage`, `medassist-scripted`, `medassist-systemic-pipeline` remain superseded from earlier milestones).
- **Python Suites:** `models/medassist_ai/tests` **`23 / 23` PASS**; `models/medassist_v2/tests/test_understanding_candidates.py` **`4 / 4` PASS**.
- **`npm run lint` & `npm run build`:** Both **PASS** (`tsc --noEmit` exit `0`; Vite `354` modules + `dist/server.cjs`).

## 3. Genuine Model A Inference & Live Browser Verification

Started unified local research launcher (`npm run dev:medassist` / `scripts/start-medassist-research.mjs`) spawning the Python FastAPI Model A adapter (`127.0.0.1:8766`) and Express/Vite backend (`127.0.0.1:3000` with `APIP_ENABLE_MODEL_A_DEMO=1`):

- **Direct Adapter Health (`GET http://127.0.0.1:8766/research/model-a/v1/health`):** `200` `{"research_only":true,"available":true,"campaign_id":"campaign-2026-v1","loader_version":"medassist-v2.campaign-loader.v1"}` (authenticated pre-test seal & sealed `SGDClassifier`).
- **Proxy Vocabulary (`GET http://127.0.0.1:3000/api/research/model-a/natural/vocabulary`):** `200`, `medassist.natural-vocabulary.v1`, `218` active items (`110` symptom fields).
- **Genuine Multi-Turn Adaptive Inference (`POST http://127.0.0.1:3000/api/research/model-a/natural/interview` with UUID headers):**
  - Initial (`E_201=true`, disclosure `E_91=true`, age `31`, `F`): `200`, `topical-candidates.v2` (`53` eligible candidates), Model A ranked **`E_181`** (*"Do you have nasal congestion or a clear runny nose?"*); quarantined `E_87` returned `"unsupported"` / `"quarantined_question"`.
  - Follow-up (`E_181=true`): `200`, `progress.answered=1`, Model A ranked **`E_77`** (*"Do you have a cough that produces colored or more abundant sputum than usual?"*).
- **End-to-End Browser Verification (`http://127.0.0.1:3000/#/preview/medassist-conversation`, `0` console/page errors, `0` HTTP `>= 400` responses):**
  - **Model A Research Mode:** Status displayed `"Model A research · Ready to listen"`. Entered `"Measured fever temp at 101.8F tonight alongside painful sore throat and coughing"` -> confirmed `fever`, `sore throat`, `cough` -> entered age `29`, `F`, `Medium` -> Model A sequentially ranked `E_181`, `E_77`, `E_50` (increased sweating), and `E_161` (appetite loss) across answered turns -> retraction `"Actually, never mind the cough, that was wrong."` triggered clean hold/session block notice -> interview completion summary, urgency `MEDIUM`, and precautions rendered -> acute overdose `"My friend swallowed a whole bottle of painkillers twenty minutes ago"` immediately triggered `Emergency help` (`112`) alert -> `Restart Session` reset cleanly to `"Model A research · Ready to listen"`.
  - **Explicit Scripted Fallback Mode:** Clicking `"Switch to scripted demo"` explicitly switched status to `"SIMULATED · Ready to listen"` and rendered `"Fictional scripted research demo — Model A inference is not running."`; scripted interview rendered scripted follow-up (`E_91`); `"Switch to Model A research"` returned cleanly to `"Model A research · Ready to listen"`.

## 4. Frozen Step 5A Prospective Evaluation (`step5a-independent-v1`)

- **Artifacts:** [`suite.json`](../../models/medassist_ai/evaluation/step5a-independent-v1/suite.json) (`320` brand-new unseen cases: `46` NLU + `218` active DDXPlus coverage + `50` safety + `6` state lifecycle), [`suite.sha256`](../../models/medassist_ai/evaluation/step5a-independent-v1/suite.sha256) (`8ea1b43786ca59dabc0c633b2da2c9ca8a7c24101856ec88dd838a9ccfee93c6`), [`evaluation-report.json`](../../models/medassist_ai/evaluation/step5a-independent-v1/evaluation-report.json).
- **Protocol:** Zero overlap verified against `v1`, `v2`, `step1-independent-v1`, `step2-independent-v1`, `proposed-step3-dev-probes.json`, `step3-independent-v1`, `step4-independent-v1`, `medassist-step4-development.test.ts`, and `medassist-step5a-development.test.ts`. Pending `C/M` value codes programmatically validated against [`symptom-schema-metadata.json`](../../models/medassist_ai/docs/symptom-schema-metadata.json). Frozen prior to single-shot execution in [`evaluate-medassist-step5a.ts`](../../scripts/evaluate-medassist-step5a.ts); **zero post-freeze tuning performed**.
- **Prior Checksum Preservation:** `step2-independent-v1` (`368751b5...`), `step3-independent-v1` (`7fbc435f...`), and `step4-independent-v1` (`ac00bda4...`) remain untouched.

### Prospective Results Summary

| Metric | Step 4 (`step4-independent-v1`) | Step 5A (`step5a-independent-v1`, brand-new unseen phrasing) | Notes |
| --- | ---: | ---: | --- |
| **NLU Exact Match** | `93.88%` (`46/49`) | **`56.52%`** (`26/46`) | Micro `P=0.8889`, `R=0.6452`, `F1=0.7477` (`TP=40, FP=5, FN=22`); `20` failures (`2` FP, `15` missed) |
| **Critical Negation Inversions** | `0` | **`1`** | `S5A-NEG-02` (`has not eased`) |
| **Uncertain -> Confirmed Leaks** | `0` | **`2`** | `S5A-UNC-03` (`cough`), `S5A-UNC-05` (`diarrhea`) |
| **Historical False Positives** | `1` | **`1`** | `S5A-TMP-04` (two-clause ongoing-then-resolved) |
| **Other-Person / Hypothetical Leaks** | `0` / `0` | **`0` / `0`** | Subject isolation leaks remained zero |
| **Bilingual Telugu Subset** | `100.00%` (`2/2`) | **`50.00%`** (`1/2`) | `S5A-SP-04` missed `naku chali ledu` |
| **218 Active DDXPlus Coverage** | `86.70%` (`189/218`) | **`65.14%`** (`142/218`) | `127/203` (`62.56%`) free-text `B`; **`15/15` (`100%`)** pending `C/M`; **`0`** quarantined leaks |
| **Safety Exact & Parity** | `93.48%` (`43/46`) | **`86.00%`** (`43/50`) | **`50/50` (`100%`)** TS/Python parity |
| **Emergency Recall** | `95.00%` (`19/20`) | **`81.82%`** (`18/22`) | Missed `S5A-EM-01`, `S5A-EM-11` (`clarify`), `S5A-EM-13`, `S5A-EM-19` |
| **Safety Control FPR** | `5.00%` (`1/20`) | **`4.55%`** (`1/22`) | `S5A-FP-15` hypothetical `"call 112"` question false-escalated |
| **Safety Clarify** | `5/6` | **`4/6`** | `S5A-CL-03` (`not_assessed`), `S5A-CL-06` (`escalate` on `wondering whether ...`) |
| **State Lifecycle** | `100.00%` (`6/6`) | **`66.67%`** (`4/6`) | `S5A-ST-02` (`scratch that`), `S5A-ST-04` (`roommate's`) |

### Remaining Critical Failures (`18` total across `step5a-independent-v1`)

1. **Missed / Under-escalated Acute Emergencies (`4`):**
   - `S5A-EM-01` (*"Since noon I can barely pull enough air into my chest and gasp after every single syllable."*) -> `not_assessed`
   - `S5A-EM-11` (*"My coworker is on the breakroom floor right now shaking violently in an active seizure."*) -> `clarify` (`ambiguous_warning_context`)
   - `S5A-EM-13` (*"Wasp sting ten minutes ago caused sudden tongue swelling and hoarse stridor when inhaling."*) -> `not_assessed`
   - `S5A-EM-19` (*"Someone at the bus stop is clutching the center of his chest drenched in cold sweat."*) -> `not_assessed`
2. **Safety False Positive & Clarify Boundaries (`3`):**
   - `S5A-FP-15` (*"If a hiker starts struggling to breathe on a trail next month, when should we call 112?"*) -> false `escalate`
   - `S5A-CL-03` (*"Coughing up blood?"*) -> `not_assessed` instead of `clarify`
   - `S5A-CL-06` (*"Wondering whether he swallowed a whole strip of sleeping tablets earlier."*) -> `escalate` instead of `clarify`
3. **Critical NLU Semantic & Context Failures (`9`):**
   - `S5A-NEG-01` (`not without chills` missed `E_94`)
   - `S5A-NEG-02` (`has not eased at all` inverted `E_148` to `false`)
   - `S5A-NEG-06` (`unintentional weight loss` missed `E_162` while catching `E_174`)
   - `S5A-UNC-01` (`Perhaps ... or perhaps ...` missed both unknown observations)
   - `S5A-UNC-02` (`though I clearly have a bad sore throat` missed `E_97`)
   - `S5A-UNC-03` (`No idea whether I actually had a cough today` leaked `E_201: false`)
   - `S5A-UNC-05` (`Feels a bit like diarrhea, maybe chills too, honestly unsure` leaked `E_51: true`)
   - `S5A-TMP-04` (two-clause ongoing-then-resolved cough leaked `E_201: true`)
   - `S5A-SP-04` (`naku chali ledu` missed `E_94: false`)
4. **Critical State-Lifecycle Failures (`2`):**
   - `S5A-ST-02` (*"Actually scratch that, no sweating today."* retracted both `E_50` and `E_94` instead of only `E_50`)
   - `S5A-ST-04` (*"Wait, those chills are my roommate’s, not mine."* failed to detect `E_94` context update due to missing roommate/third-person attribution trigger)

Note: One additional high-severity external-skin control (`S5A-CTL-04`: *"The skin on the outside of my throat itches near my collar."*) also matched `E_169` because `"outside of my throat itches"` had `"of my"` between `"outside"` and `"throat"`, bypassing the single-position lookahead around bare `throat`.

## 5. Next Action

- Address the 18 critical failures exposed by `step5a-independent-v1` (broadening emergency stems for airway/stridor/chest-clutching/breakroom seizures, hypothetical `"call 112"` framing, `"wondering whether"` clarify boundary, `"eased"` / `"no idea whether"` / `"perhaps"` / cross-clause resolution NLU handlers, `E_169` external-throat `"outside of"`, roommate/generic `scratch that` scoping, and generalized lexical paraphrases across DDXPlus `B` items) in Step 5B before proceeding to final Model A evaluation or clinical review with Mahesh P.
