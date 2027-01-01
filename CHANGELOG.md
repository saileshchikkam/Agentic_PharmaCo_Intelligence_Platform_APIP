# Changelog

## 2027-01-01

### MedAssist — Targeted Multi-Symptom NLU (`90.56%`) & Correction/Retraction Lifecycle (`99.17%`) Stabilization

- Resolved polite `"please"`/`"kindly"` retraction prefixes, `"drop/remove/ignore/cancel/omit"`, guarded `"clear"`, `E_192`/`E_193` neck-spasm separation, `"instead of"` keep-part routing, INT8 dynamic quantization batch-padding drift (`server/semantic_embedder.py` `batch=1` unpadded BGE embeddings), multi-symptom segmentation (`language-context.ts`, `server/local-ml-extractor.ts`), and `SYNONYM_BRIDGES` with zero changes to emergency safety rules, sealed Model A artifacts, ADR, UI, or `main`, alongside one leak-free fusion retrain (`models/medassist_ai/nlu/nlu-fusion.v1.json`, `8.99 MB`, `val` `94.1%`, `Micro-F1 0.97`).
- Executed a single-shot locked `420`-case unseen prospective benchmark (`models/medassist_ai/evaluation/phase5-prospective-v1/suite.json`, `SHA-256 E8FD4A62...`, `0` normalized overlap vs all prior corpora and training seeds): **multiple-symptom recognition rose `+17.23 pp` to `90.56%` (`163/180`)**, **symptom correction/retraction rose `+22.50 pp` to `99.17%` (`119/120`, only `P5P-LC-013`)**, overall NLU reached `90.98%` (`232/255`, `Micro-F1 0.9702`), with strict `66/69` (`95.65%`) Model A E2E (`420` calls, `0` scripted fallback), `23/23` active TS/MJS suites, `23/23` Python `medassist_ai` tests, `npm run lint`, `npm run build`, worker reliability checks, and live Model A browser verification passing ([targeted evaluation report](docs/evaluation/medassist-phase5-targeted-evaluation.md)). Left `main` untouched and Model B `not_enabled`.

## 2026-12-31

### MedAssist Phase 4 — Accuracy Optimization Cycles, Unseen 1,332-Case Benchmark & 69-Journey Model A E2E (`NO-GO` for Clinical / `main` Merge Gates)

- Completed final safety, evidence-state, NLU, and `E_170`/`E_15` training corrections across `models/medassist_ai/safety/{provisional-rules.v2.json,provisional.py}`, `src/features/medassist-safety/safety.ts`, `src/features/medassist-conversation/{evidence-state.ts,language-context.ts,understanding.ts}`, `server/local-ml-extractor.ts`, and `scripts/{train_semantic_fusion.py,evaluate-human-language.ts}`, training 3 leak-free cycles (`models/medassist_ai/nlu/nlu-fusion.v1.json`, `8.94 MB`, `val` `93.96%`, `dev,val` **`97.06%`**, Phase 3 dev suite **`95.39%`** NLU / **`100%`** safety / **`30/30`** lifecycle).
- Authored, overlap-audited (`0` normalized overlap), froze (`SHA-256 1657FA23...` / `7EFD3468...`), and executed single-shot Phase 4 prospective benchmarks (`models/medassist_ai/evaluation/phase4-independent-v1/`, `models/medassist_ai/evaluation/phase4-e2e-journeys-v1/`): strict Model A E2E **`66/69` (`95.65%`, `420` calls, `0` scripted fallback)**, unseen emergency recall **`91.67%` (`66/72`, `+29.77 pp`, `100%` parity)**, multi-symptom **`73.33%` (`+13.61 pp`)**, lifecycle **`76.67%` (`+13.34 pp`)**, unseen NLU **`87.50%` (`903/1,032`, `217/218` fields, `0` quarantined leaks)**, alongside semantic/reliability verification, live Model A browser verification, `npm run lint`, and `npm run build` ([Phase 4 report](docs/evaluation/medassist-phase4-closure-and-evaluation.md)). Left `main` unchanged and Model B `not_enabled`.

## 2026-12-28

### MedAssist Phase 3 — Comprehensive Optimization, Remediation, Unseen 1,050-Case Evaluation & E2E Validation (`NO-GO` on Unseen Safety Recall)

- Resolved Phase 2E reliability, safety, evidence-state, and generalized NLU failure classes across `server/local-ml-extractor.ts`, `scripts/phase2e-reliability-check.ts`, `models/medassist_ai/safety/{provisional-rules.v2.json,provisional.py}`, `src/features/medassist-safety/safety.ts`, `src/features/medassist-conversation/{evidence-state.ts,language-context.ts,understanding.ts,scripted.ts}`, and `scripts/start-medassist-research.mjs`, resolving worker `EPIPE`/`ECONNRESET` recovery (`recovered_after_crash_ok: true`, `restart_count: 1`, `106.42–111.9 MB` RSS), all `50/50` Phase 2E safety checks, `5/5` Phase 2E lifecycle checks, and repairing `medassist-scripted.test.ts` (`3/3`) and `medassist-conversation.test.ts` (`9/9`).
- Executed 3 zero-leakage Cycle 1–3 sparse+dense `Xenova/bge-small-en-v1.5` LinearSVC optimization runs (`scripts/train_semantic_fusion.py` -> `models/medassist_ai/nlu/nlu-fusion.v1.json`, `8.98 MB`, `C=1.2`, `dense_scale=2.8`, `proto_alpha=0.25`, `prob_th=0.54`, `oos_th=0.44`), advancing `dev,val` exact match (`2,075` items) to **`98.12%`** (`Micro-F1: 0.9856`, `L1: 97.69%`, `L2: 98.70%`, `L3: 97.98%`, `single_M: 100%`, `other_person: 100%`, `historical: 100%`, `OOS: 100%`).
- Locked all NLU weights and rules and executed a single-shot evaluation on a freshly authored `1,050`-case unseen suite (`models/medassist_ai/evaluation/phase3-independent-v1/suite.json`, `SHA-256 8407EB68C9CBA96D2B73C8A3900D8BC213CCDE4649F246A8A498A51425B17358`, `0` normalized overlaps vs prior splits/training): **Unseen NLU `89.14%`** (`813/912`, Micro-F1 `0.9281`, **`L1` `+22.78 pp` -> `88.52%`**, **`single_M` `86.67%`**, **`217/218` active fields in `>=1` style / `185/218` in all 3**, `0` crashes, `0` quarantined leaks), **Unseen Safety `63.89%`** (`69/108`, **Emergency Recall `61.90%` (`16` missed emergencies)**, `4.76%` control FPR, `5/24` clarify, `100%` TS/Python parity), and **State Lifecycle `63.33%`** (`19/30`).
- Froze and executed `68` strict Model A + BGE E2E journeys (`models/medassist_ai/evaluation/phase3-e2e-journeys-v1/journeys.json`, `SHA-256 803453BA...`): **`64/68` (`94.12%`) PASS** (`392` `campaign-2026-v1` inference calls, `0` scripted fallbacks), alongside verified Model A `40.63%` Recall@8 preservation, live responsive browser E2E (`0` console errors, `13,443 B` session PDF), `23/26` TS suites (`3` known superseded legacy failures), Python `23/23` + `78/82` (`4` skips), `npm run lint`, and `npm run build` ([Phase 3 report](docs/evaluation/medassist-phase3-closure-and-evaluation.md)).

### MedAssist Phase 2E — Final Independent Accuracy, Model A Ranking & Application Verification

- Executed single-shot evaluation against frozen `independent_test.json` (`925` cases, `SHA-256 E9E58B7A43FB59DD6DA86E90E1161447AC02B0A591D4EFA31AA0A42A3C9D2B3B`) strictly under `MEDASSIST_REQUIRE_SEMANTIC_NLU=1` (`scripts/evaluate-human-language.ts`, `docs/evaluation/medassist-phase2e-independent-eval.json`, `docs/evaluation/medassist-phase2e-218-field-report.md`, `docs/evaluation/medassist-phase2e-audit-and-218fields.json`): **Unseen NLU `83.33%`** (`725/870`, Micro-F1 `0.8830`, L1 `65.74%`, L2 `93.79%`, L3 `90.38%`, `215/218` active fields recognized in `>=1` style / `146/218` in all 3, `0` quarantined leaks), **Safety `86.00%`** (`43/50`, `91.67%` emergency recall, `95.65%` precision, `0%` control FPR, `100%` TS/Python parity), and **State Lifecycle `80.00%`** (`4/5`, failed `TST-LC-02`).
- Evaluated genuine sealed `campaign-2026-v1` (`soft-boost-global.v3`) Model A ranking (`scripts/evaluate_model_a_phase2e.py` -> `docs/evaluation/medassist-phase2e-model-a-report.json`): `10,057.51 ms` cold start, **Recall@1 `5.89%` / @3 `17.96%` / @5 `29.40%` / @8 `40.63%`**, Useful Yield@8 `67.71%`, `0` repeats/quarantined/ineligible leaks, p50/p95/p99 `119.88 / 294.02 / 391.17 ms`.
- Froze and executed `66` end-to-end strict journeys (`models/medassist_ai/evaluation/phase2e-e2e-journeys-v1/journeys.json`, SHA-256 `92604A89...` -> `docs/evaluation/medassist-phase2e-e2e-report.json`): `41/66` (`62.12%`) raw frozen pass (`16` fixture author ID-lookup mismatches + `9` genuine runtime NLU/safety gaps including `P2E-J-L3-21`), plus runtime reliability & crash probe (`docs/evaluation/medassist-phase2e-reliability.json`), `22/22` active TS suites, `48/48` Python `medassist_ai` tests, `npm run lint`, `npm run build`, and live strict Model A browser verification (reporting verdict **NO-GO** on >=95% unseen NLU / 100% safety recall / clinical activation; [Phase 2E report](docs/evaluation/medassist-phase2e-closure-and-evaluation.md)).

### MedAssist Phases 2A–2D — 218-Field Corpus, BGE Semantic Fusion NLU, Final Optimization & Full Model Integration

- **Phase 2A–2B Corpus & Taxonomy (`models/medassist_ai/docs/symptom-taxonomy-v3.json`, `docs/evaluation/medassist-symptom-taxonomy.md`, `models/medassist_ai/evaluation/human-language-corpus-v1/`):** Built the 223-definition (`218` active: `110` symptoms + `108` antecedents; `5` quarantined excluded) three-style (`L1`/`L2`/`L3`) natural-language dataset, repaired `540` `C/M` labels, removed normalized duplicates and train/dev overlaps (`train: 8,674`, `dev: 1,074`, `val: 1,001`, zero cross-split overlap), and froze the untouched `925`-case prospective `independent_test.json` (`SHA-256 E9E58B7A43FB59DD6DA86E90E1161447AC02B0A591D4EFA31AA0A42A3C9D2B3B`) for Phase 2E.
- **Phase 2C–2D Semantic Encoder & Fusion Architecture (`scripts/benchmark_semantic_encoders.py`, `scripts/train_semantic_fusion.py`, `server/semantic_embedder.py`, `server/local-ml-extractor.ts`, `models/medassist_ai/nlu/nlu-fusion.v1.json`):** Benchmarked three local ONNX encoders and selected `Xenova/bge-small-en-v1.5` (MIT, 384-d CLS embeddings, `99.08%` Recall@8 on 218 validation fields). Completed 3 Phase 2D training/stabilization cycles (`LinearSVC C=0.8`, `dense_scale=2.2`, `proto_alpha=0.32`, `prob_th=0.54`, `oos_th=0.44`), raising hybrid `dev,val` exact-match accuracy from `84.39%` (Phase 2B) -> `93.01%` (Phase 2C) -> **`97.98%`** (`2,033/2,075`, Micro-F1 `0.9849`, `32.734 ms/item`), achieving `100%` (`80/80`) `other_person_control`, `100%` (`80/80`) `historical_control`, `100%` (`48/48`) `oos_unsupported`, `100%` (`6/6`) `ambiguous_control`, `100%` (`8/8`) `quarantined_probe`, and `218/218` active-field coverage (`192/218` across all 3 styles).
- **Language Scope, Context & Safety Parity (`src/features/medassist-conversation/{language-context.ts,concepts.ts,natural.ts,understanding.ts}`, `src/features/medassist-safety/safety.ts`, `models/medassist_ai/safety/{provisional.py,provisional-rules.v2.json}`):** Resolved comma/conjunction segmentation inside unified symptoms, third-person subject leaks (`accompanied by`), `zero` exemption lists, bare manner `without`, historical vs. ongoing lookbehinds, suspected-condition cancer framing, quarantined sibling/out-of-schema guards (`E_31`/`E_123`, `E_34`/`E_37`, `E_142`/`E_87`, tooth/halitosis/primary insomnia), and TS/Python safety rule parity.
- **Full Model A + Semantic Fusion Runtime, Strict Health & Reproducibility (`server/model-a-demo.ts`, `scripts/setup_semantic_models.py`, `models/medassist_ai/nlu/{requirements-nlu.txt,semantic-encoder-manifest.json}`, `scripts/medassist-phase2d-integration.test.ts`):** Added `/api/research/model-a/language/health`, SHA-256 encoder verification, warmup/crash self-recovery, strict `MEDASSIST_REQUIRE_SEMANTIC_NLU=1` fail-closed `503 SEMANTIC_MODEL_UNAVAILABLE` protection (without blocking independent `409 SAFETY_ESCALATION` checks), and routed free-text `/natural/extract` through genuine semantic fusion before Groq fallback while preserving `ml.complete` local handling. Verified end-to-end in live browser (`Model A research · Ready to listen`, `campaign-2026-v1`, `Precautions` + `Download Session` PDFs, Hospital Discovery honest fallback, Restart Session, immediate emergency interrupt, responsive tablet/mobile layouts, `0` console/HTTP errors) and documented results in [Phase 2D closure report](docs/evaluation/medassist-phase2d-closure-and-evaluation.md).

## 2026-12-25

- Restored the **Download Session** button below the MedAssist chat composer helper text aligned to the left (opposite right-aligned **Restart Session**) inside `.conversation-session` in [MedAssistConversation.tsx](src/features/medassist-conversation/MedAssistConversation.tsx) and [conversation.css](src/features/medassist-conversation/conversation.css), disabled until session completion and downloading the complete session report (`medassist-session-YYYY-MM-DD.pdf` via `generateSessionPdf`) without altering Precautions PDF, dialogs, sidebar, or Model A behavior.

### MedAssist — Session Completion, Emergency UX & Hospital Discovery Redesign

- Redesigned the MedAssist session completion, assessment sidebar, emergency assistance, precautions delivery, and hospital discovery flows using accessible Material 3 modal components (`M3ModalDialog.tsx`, `session-dialogs-state.ts`, `EmergencyAssistanceDialog.tsx`, `HospitalDiscoveryDialog.tsx`, `PrecautionsDialog.tsx`, `SeverityAssessmentPanel.tsx`, `SessionCompletionAction.tsx`) without altering Step 7 NLU/safety logic, Model A weights, Model B disabled state, or ADR.
- Replaced synthetic header `Emergency help` chat insertion with immediate modal opening, Shadow-DOM-aware Tab/Shift+Tab focus trapping, Escape/focus restoration, configurable `tel:108` / `112` regional telephone integration (`emergency-config.ts`, `NativeTelephoneAction.tsx`) with clipboard fallback, severity-gated auto-assistance (`low`: direct A4 PDF download; `medium`/`high`: auto assistance dialog + `PrecautionsDialog`; `extreme`/override: immediate pause + auto emergency dialog + persistent strip on dismissal), and a single-page A4 `PrecautionsPdfGenerator.ts` (`MedAssist-Precautions-YYYY-MM-DD.pdf`) excluding transcripts, debug logs, and raw `E_*` IDs.
- Verified across `npm run lint`, `npm run build`, `19 / 19` redesign/Phase C/safety tests (`scripts/medassist-redesign.test.ts` + updated `medassist-phase-c1-1.test.ts` & `medassist-phase-c2.test.ts`), `23 / 23` Model A Python tests, live `Model A research` browser E2E checks across all 6 responsive viewports (`1920x1080`, `1366x768`, `1024x768`, `768x1024`, `390x844`, `360x800`) and dark mode, plus visual verification of generated single-page PDF output ([redesign verification report](docs/evaluation/medassist-ux-redesign-and-verification.md)).

### MedAssist Step 7 — Final Stabilization, Architecture Benchmark, 108-Journey E2E & Prospective Benchmark (`CONDITIONAL / NO-GO` on unseen gate)

- Benchmarked local TF-IDF/char-4-gram retrieval architectures (`scripts/benchmark_nlu_architectures.ts`, `docs/evaluation/medassist-step7-architecture-benchmark.json`): pure/auto-fallback semantic retrieval raised OOS false positives (`20–40%`) and hurt multi-clause NLU exact accuracy (`39.29%` pure, `96.43%` hybrid vs. `100%` deterministic baseline), whereas using Top-2 TF-IDF similarity strictly for bounded `clarification_candidates` in `src/features/medassist-conversation/understanding.ts` achieved `85.78%` Top-2 recall across `203` boolean items without unanchored evidence leakage (`75.00%` on Step 7 unmatched spans).
- Resolved critical and high/medium Step 6 defect classes plus residual `S5C-SP-07` across `provisional-rules.v2.json`, `safety.ts`, `provisional.py`, `evidence-state.ts`, `pain-scope.ts`, `language-context.ts`, `understanding.ts`, `scripts/generate_concepts.py`, and `concepts.ts` (`36/36` dev + coverage suites PASS; preserving `30` baseline anchors, `diarrhoe`, and all `5` quarantined definitions `E_69`, `E_37`, `E_118`, `E_123`, `E_87`; intentionally keeping disjunctive double negation `"not without X or Y"` ambiguous `[]`).
- Preserved genuine `campaign-2026-v1` `soft-boost-global.v3` Model A ranking (**Macro Recall@8 `40.63%`, Useful Yield@8 `67.71%`**, `0` repeats/leaks across `120` validation episodes, `0` locked test rows opened) and verified **`108 / 108` (`100.00%`)** zero-fallback Model A E2E journeys (`scripts/evaluate-medassist-step7-model-a-e2e.ts`: `429` HTTP `200` calls, median `109.14 ms`, p95 `315.67 ms`) plus live `Model A research` browser verification (`0` console/HTTP `>= 400` errors, Session PDF + JSON export, `"Actually scratch the chills."` held block, restart, and `112` interrupt on `"Air will not enter his lungs..."`), **`767 / 767` PASS** across all `52` active TypeScript suites, `npm run lint`, `npm run build`, and Python suites (`67/67` runnable `medassist_ai` with `test_ed_experiment2.py` blocked by missing optional `pandas` in `python312`; `159` passed + `4` skipped `PreservedModelTests` + `22` CRLF protocol checksum errors in `test_training_runner.py`).
- Froze and single-shot executed the fresh `352`-case unseen prospective suite (`models/medassist_ai/evaluation/step7-independent-v1/{suite.json,suite.sha256,evaluation-report.json}`, SHA-256 `260d7095...`): **218-field active coverage jumped `+15.60 pp` to `87.16%` (`190/218`; `15/15` `C/M`, `0` quarantined leaks)**, NLU exact `60.00%` (`0.8452` F1, `0.9221` precision, `3/3` Telugu, `0` uncertain/other-person/hypothetical/historical leaks), Safety `89.06%` (`57/64`, **`100%` TS/Python parity**, `92.31%` recall, `96.00%` precision, `3.85%` FPR), and State Lifecycle `80.00%` (`8/10`, `2` author `V_*` code typos), while keeping Model B disabled (`not_enabled`) and documenting all remaining gaps ([Step 7 closure report](docs/evaluation/medassist-step7-closure-and-evaluation.md)).

## 2026-12-19

### MedAssist Step 6 — Model A Optimization, Step 5C Remediation, 28-Journey E2E & Prospective Benchmark (`CONDITIONAL / NO-GO` on unseen gate)

- Promoted evidence-aware global soft-boost ranking (`soft-boost-global.v3`: all protocol-eligible candidates + `+0.50` topical/child logit boost capped after `2` asked child questions) in `models/medassist_v2/research_adapter/natural.py`, `src/features/medassist-conversation/natural.ts`, and `test_understanding_candidates.py` without altering `campaign-2026-v1` sealed weights or training hashes (`scripts/benchmark_model_a_strategies.py`, `scripts/evaluate_model_a_step6.py`, `docs/evaluation/medassist-step6-model-a-ranking-report.json`): **Macro Recall@8 rose from `24.17%` (`topical-candidates.v2`) to `40.63%`** (beating the `39.84%` unconstrained baseline), **Useful Yield@8 rose from `38.75%` to `67.71%`**, with `0` repeats, `0` quarantined/ineligible leaks, and `contradiction_stopped_cleanly: true`.
- Resolved `79 / 80` (`98.75%`) Step 5C failure findings across `provisional-rules.v2.json`, `safety.ts`, `provisional.py`, `pain-scope.ts`, `language-context.ts`, `understanding.ts`, `evidence-state.ts`, `scripts/generate_concepts.py`, and `concepts.ts` (`6/6` `scripts/medassist-step6-development.test.ts` pass; `1` open residual `S5C-SP-07` bare `"woke up gasping at midnight"`), preserving all 30 baseline anchors, `diarrhoe`, and all 5 quarantined fields (`E_69`, `E_37`, `E_118`, `E_123`, `E_87`).
- Verified **`28 / 28` (`100.00%`)** genuine zero-fallback Model A E2E journeys (`scripts/evaluate-medassist-step6-model-a-e2e.ts`: `99` HTTP `200` `soft-boost-global.v3` calls, median `76.90 ms`, p95 `154.74 ms`), live `Model A research` browser verification (`/#/preview/medassist-conversation`, `0` console/HTTP `>= 400` errors, PDF `15,856` bytes & JSON `154,213` bytes downloaded, restart + `112` interrupt verified), **`760 / 760`** across all `50` active TypeScript suites, `74 / 74` Step 1–6 integrity checks, `npm run lint`, `npm run build`, and Python suites (`23/23`, `7/7`, `12/12`, `6/6`, `19/19`, `91/95` with `4` Task 4B historical-seal skips; `test_ed_experiment2.py` blocked by absent optional `pandas`).
- Froze and single-shot executed the fresh `352`-case unseen prospective suite (`models/medassist_ai/evaluation/step6-independent-v1/{suite.json,suite.sha256,evaluation-report.json}`, SHA-256 `76b1fb96...`): NLU `68.33%` (`41/60`, `0.8541` F1), `218`-field benchmark `71.56%` (`156/218`, `15/15` `C/M`, `0` leaks), Safety `95.31%` (`61/64`, **`100%` TS/Python parity**, `96.15%` emergency recall, `3.85%` FPR, `11/12` clarify), and State Lifecycle `90.00%` (`9/10`), identifying `7` critical and `78` high/medium unseen generalization items alongside disabled Model B (`not_enabled`) for final stabilization ([Step 6 report](docs/evaluation/medassist-step6-closure-and-evaluation.md)).

### MedAssist Step 5C — Stabilization, Genuine Model A Ranking & Prospective Benchmark (`CONDITIONAL / NO-GO` on unseen gate)

- Resolved Step 5B defects (`S5B-EM-07`, `S5B-EM-12`, `S5B-FP-11`, `S5B-3P-04`), all 10 Step 5A NLU paraphrase/morphology classes, `diarrhoe` regex regression, and `'Actually, I am not sure.'` trailing-uncertainty splice bug across `models/medassist_ai/safety/provisional-rules.v2.json`, `safety.ts`, `provisional.py`, `language-context.ts`, `understanding.ts`, `scripts/generate_concepts.py`, and `concepts.ts` while preserving 30 baseline anchors and the 5 quarantined definitions (`E_69`, `E_37`, `E_118`, `E_123`, `E_87`).
- Evaluated genuine sealed `campaign-2026-v1` Model A ranking (`scripts/evaluate_model_a_step5c.py`, `docs/evaluation/medassist-step5c-model-a-report.json`): cold-start `8.057 s`, `0` locked test rows opened, unconstrained Policy `Recall@8`/`@20` `39.84%` / `67.87%` vs `topical-candidates.v2` `Recall@8` `24.17%` (`0` repeats, `0` quarantined/child leaks, median `29.14`–`32.57 ms`, `4/4` incomplete/contradiction/retraction/stop probes).
- Verified `10/10` zero-fallback live Model A E2E API journeys (`30` HTTP `200` inference calls, `docs/evaluation/medassist-step5c-model-a-e2e-report.json`) and live `Model A research` browser verification (`/#/preview/medassist-conversation`, Session PDF download `15,427` bytes, `0` console/HTTP `>= 400` errors), audited all 8 superseded test suites (`209/219` pass, `10` obsolete assertions documented), passed `48/48` active TypeScript suites (`752/752`), `54/54` dev subtests, `npm run lint`, and `npm run build`, plus `116` Python unit tests (`4` skipped `PreservedModelTests`; `test_ed_experiment2.py` excluded due to optional uninstalled `pandas`).
- Froze and single-shot executed the fresh 346-case prospective suite (`models/medassist_ai/evaluation/step5c-independent-v1/{suite.json,suite.sha256,evaluation-report.json}`, SHA-256 `04f7fad8...`): NLU `66.07%` (`0.8133` F1, `3/3` Telugu, `0` quarantined leaks), 218-field benchmark `78.90%` (`157/203` free-text `B`, `15/15` pending `C/M`, `0` leaks), Safety `79.69%` (`100%` TS/Python parity, `76.92%` emergency recall, `7.14%` FPR, `5/10` clarify), and State Lifecycle `75.00%` (`6/8`), surfacing `80` newly uncovered unseen generalization defects (`19` critical, `39` high, `22` medium) handed off cleanly to Step 6 ([Step 5C report](docs/evaluation/medassist-step5c-closure-and-evaluation.md)).

### MedAssist Step 5B — Resolution of 18 Step 5A Critical Failures & Real Model A E2E Verification

- Implemented generalized source fixes across `models/medassist_ai/safety/provisional-rules.v2.json`, `src/features/medassist-conversation/language-context.ts`, `understanding.ts`, `evidence-state.ts`, `scripts/generate_concepts.py`, and `concepts.ts`: broadened `explicit_cannot_breathe`, `unresponsive_warning` (active third-party seizures), `cardiac_warning` (chest clutching + cold sweat), `airway_swelling_warning` (stridor/inhaling), `hypothetical` (`when should ... call 112`), `uncertain_framing` (`wonder(ing) if|whether`), and bare hemoptysis `clarify` separation; added `"definitely not without"`, `ease/lessen/relieve/lift/vanish` resolution stems, `no idea/clue` + `"feels a bit like"` + `?`-safe sentence uncertainty propagation, `, though/although/whereas/yet` contrast resets, cross-clause historical resolution, `perhaps X or perhaps Y` `unknown` preservation, `E_162` unintentional weight loss, `E_94` Telugu `chali`/`చలి`, `E_169` external `skin/outside ... throat` guard, targeted `"scratch that"` deferral, and demonstrative `"those/these/his/her/their"` third-person reattribution.
- Executed genuine Model A E2E evaluation (`scripts/evaluate-medassist-step5b-model-a-e2e.ts`: `10/10` journeys, `24/24` HTTP `200` `campaign-2026-v1` inference calls, zero scripted fallback) and live `Model A research` browser verification (`/#/preview/medassist-conversation`, `0` console errors, `0` HTTP `>= 400`), excluding Scripted Demo from all primary metrics while keeping Model B disabled (`not_enabled`).
- Passed `33/33` active MedAssist TypeScript suites (including `medassist-step5b-development.test.ts` `0/3 -> 3/3` and `medassist-step5b-independent-evaluation.test.ts`), Python `23/23` + `4/4`, `npm run lint`, and `npm run build`.
- Re-ran the previously-seen `step5a-independent-v1` benchmark (fixtures unmodified): resolved `18/18` original criticals (`0` remaining; `100%` Safety `50/50`, `100%` State Lifecycle `6/6`, `78.26%` NLU exact / `1.0000` Micro Precision). On the fresh unseen `step5b-independent-v1` suite (`78` cases, SHA-256 `05988399...`): `96.88%` NLU (`0.9880` F1), `100%` State Lifecycle (`6/6`), and `92.50%` Safety (`40/40` TS/Python parity, `6/6` Clarify, `16/18` Emergency Recall, `1/16` FPR), identifying `3` newly surfaced unseen criticals (`S5B-EM-07`, `S5B-EM-12`, `S5B-FP-11`) for Step 5C.

## 2026-12-05

### MedAssist Step 5A — Critical Safety/NLU Closure, Model A Verification & Prospective Benchmark (`NO-GO`)

- Implemented Step 5A targeted fixes across `models/medassist_ai/safety/provisional-rules.v2.json`, `src/features/medassist-conversation/language-context.ts`, `understanding.ts`, `scripts/generate_concepts.py`, and `concepts.ts`: broadened `poisoning_overdose_emergency` across container/medication expressions (`whole bottle/pack/strip/blister pack/handful` + `painkillers/sleeping tablets/antidepressants/syrup/opioids`), widened `stroke_idiom` across intervening modifiers (`stroke of pure luck`), removed bare `previously` from `remote_history`, added `ongoingRecencySpan` (`over/for/during/throughout the last/past <N> ...`), added `E_61`/`E_11` lifetime antecedents and `E_144`/`E_175` + `E_26`/`E_24` mutual exclusions, excluded external `"outside"` on `E_169`, and preserved 218 active + 5 quarantined DDXPlus definitions (`E_69`, `E_37`, `E_118`, `E_123`, `E_87`).
- Verified targeted Step 5A development suite (`scripts/medassist-step5a-development.test.ts`: `0/3` -> `3/3`; `22/22` across Step 3/4/5A dev suites), `31/31` active MedAssist TypeScript regression/integrity suites, Python `23/23` + `4/4`, `npm run lint`, `npm run build`, and genuine Model A FastAPI adapter health + multi-turn ranking (`campaign-2026-v1`, `medassist-v2.campaign-loader.v1`) plus live browser journeys in both **Model A Research** mode and explicit **Scripted Demo** fallback (`0` console errors).
- Audited Step 4 synthetic `V_*` code typos (`E_54`, `E_130`, `E_204`) without altering frozen `step2`–`step4` datasets, and froze a fresh strictly unseen 320-case prospective evaluation suite (`models/medassist_ai/evaluation/step5a-independent-v1/{suite.json,suite.sha256,evaluation-report.json}`, SHA-256 `8ea1b437...`, `docs/evaluation/medassist-step5a-closure-and-evaluation.md`): single-shot execution recorded `56.52%` NLU exact (`0.7477` micro-F1, `1` critical negation inversion, `2` uncertain leaks), `65.14%` 218-field coverage (`15/15` = `100%` pending `C/M`, `0` quarantined leaks), `86.00%` safety (`81.82%` emergency recall, `4.55%` FPR, `100%` TS/Python parity), and `66.67%` state lifecycle with `18` critical generalization failures (**NO-GO** for unseen prospective gates).

## 2026-12-03

### MedAssist Step 4 — Residual NLP & Safety Stabilization (`CONDITIONAL PASS`)

- Resolved Step 3 Priority 1–4 defect classes at source level across `language-context.ts`, `natural.ts`, `understanding.ts`, `evidence-state.ts`, `scripts/generate_concepts.py`, `concepts.ts`, `models/medassist_ai/safety/provisional-rules.v2.json`, `safety.ts`, and `provisional.py`: synced `doubleNegAffirm`/`hasNegationCue` in `readProposal()`, prevented `subRegex` splitting inside auxiliary/resolution predicates, exempted trailing additive `either`, reset colon-pair polarity carries, broadened `listNegScope` trailing-`or` lookahead, added decimal period & hyphenated-compound sentence protection, added per-observation validation fallback in `understand()`, widened hypothetical safety context without suppressing `!CURRENT_OVERRIDE`, narrowed pleuritic `cardiac_warning` triggers, added `without trying/dieting` manner exception, fixed exposure/witness/plural-family/cancer subject scoping, suppressed gland/partner collateral triggers (`E_9`/`E_151`, `E_189`/`E_2`), and expanded 218-field lexical/composite coverage while preserving all 5 quarantined fields.
- Preserved Step 1–3 frozen datasets unmodified (`step2-independent-v1` & `step3-independent-v1` SHA-256 verified), added separate development regression suite `scripts/medassist-step4-development.test.ts` (`0/4` -> `4/4` PASS), and froze a brand-new 319-case prospective suite (`models/medassist_ai/evaluation/step4-independent-v1/{suite.json,suite.sha256,evaluation-report.json}`, `docs/evaluation/medassist-step4-stabilization-and-evaluation.md`): NLU **93.88%** (`46/49`, **0.9799** micro-F1, **0** negation inversions, **2/2** Telugu), 218-field coverage **86.70%** (`189/218`, **87.19%** free-text `B`, `0` quarantined leaks), Safety **93.48%** (`43/46`, `95.00%` emergency recall, `5.00%` FPR, **4/4** hypothetical controls, **100%** TS/Python parity), State Lifecycle **100%** (`6/6`), **28/28** TS suites, Python `23/23` + `4/4`, `lint`, `build`, and live browser verification.

### MedAssist Step 3 — Remediation & Prospective Evaluation (`CONDITIONAL PASS`)

- Fixed Step 2 emergency safety gaps across `models/medassist_ai/safety/provisional-rules.v2.json`, `src/features/medassist-safety/safety.ts`, and `models/medassist_ai/safety/provisional.py` (`zero` air-exception negation, menstrual non-emergency bleeding guard, broadened `uncertain_framing` / `past_cardiac_bare` / `stroke_idiom`, sternum/breastbone ACS, FAST stroke, hematemesis, active seizures, airway swelling, pill-bottle overdose paraphrases).
- Fixed non-pending `C`/`M` validation crashes in `understanding.ts`, harmonized `hasPainException()` in `pain-scope.ts`, fixed comma-split pending retractions in `evidence-state.ts`, generalized `nothing`/`zero`/em-dash/Telugu contrast & post-verbal negation/typo-meta/seasonal past/family scoping in `language-context.ts`, and expanded generalized layperson/Telugu coverage in `scripts/generate_concepts.py` & `concepts.ts` while preserving 30 baseline anchors and the 5 quarantined definitions (`E_69`, `E_37`, `E_118`, `E_123`, `E_87`).
- Preserved `step2-independent-v1` untouched and froze a new 317-case prospective suite (`models/medassist_ai/evaluation/step3-independent-v1/suite.json`, `suite.sha256`, `evaluation-report.json`, `docs/evaluation/medassist-step3-remediation-and-evaluation.md`): **100.00%** emergency recall (`20/20`, `5.56%` FPR, `100%` clarify & TS/Python parity), **0.8986** NLU micro-F1 (`71.43%` exact, `0` negation inversions, `2/2` Telugu), **80.73%** 218-field coverage (`100%` pending `C/M`, `0` quarantined leaks), **100%** state lifecycle (`6/6`), **15/15** Step 3 dev probes, **27/27** TS suites, Python `23/23` + `4/4`, lint, build, and live browser checks.

### MedAssist Step 2 — Independent Natural-Language Evaluation

- Consolidated completed Step 1 work onto `feat/medassist-jayanth` (`2f4edc7`), deleted temporary branches `feat/medassist-step1-nlp-safety` and `codex/medassist-safety-step1-20261202`, and audited Step 1 independent (`step1-independent-v1`, 7 DDXPlus IDs) and `natural-symptom-understanding-v2` (21 IDs) coverage limits.
- Created, anti-overlap verified, and SHA-256-froze the fresh 348-case Step 2 evaluation suite (`models/medassist_ai/evaluation/step2-independent-v1/suite.json`, `suite.sha256`, `scripts/build-step2-independent-eval.ts`, `scripts/evaluate-medassist-step2.ts`, `scripts/medassist-step2-independent-evaluation.test.ts`).
- Evaluated unchanged baseline `2f4edc7` (`evaluation-report.json`, `docs/evaluation/medassist-step2-independent-evaluation.md`): NLU `36.25%` exact (`0.5029` micro-F1, `5` negation inversions), 218-field coverage `39.45%` (`34.98%` free-text `B`, `100%` pending `C/M`, `0` quarantined leaks), Safety `59.09%` (`0.35` emergency recall, `5.56%` strict FPR, `100%` TS/Python parity), State Lifecycle `66.67%`. Recorded **NO-GO** assessment for unseen natural-language readiness alongside separate Step 3 development probe proposals (`proposed-step3-dev-probes.json`).

## 2026-12-02

### MedAssist Step 1 — NLP & Emergency Recognition Stabilization

- Upgraded emergency safety evaluation (`models/medassist_ai/safety/provisional-rules.v2.json`, `src/features/medassist-safety/safety.ts`, `models/medassist_ai/safety/provisional.py`) with unified TypeScript/Python rules covering severe breathing paraphrases, cardiac/stroke FAST warnings, severe bleeding, unresponsiveness/convulsions, airway swelling, and overdose/poisoning, plus third-party current emergencies.
- Added assertion-scope protections masking quotation spans, educational/literary/hypothetical framing, remote historical events, typo/autocorrect mistakes, idioms, and coordinated list negations, plus `'clarify'` state and `resolveSafetyClarification` for ambiguous warnings.
- Enabled emergency-scope clarification cards and stale-evidence context-update guards (`contextUpdates`, `holdPending`, `currentEvidence`, `acceptedUpdateBlocked`) across default Model A research mode (`scripted = false`) in `MedAssistConversation.tsx` and `evidence-state.ts`.
- Stabilized NLU clause splitting, pain same-site contradiction handling, coordinated `or` denials (`I do not have fever or cough`), `colon` key-value parsing (`fever: no, cough: yes`), uncertain alternatives/exceptions, past-tense verb scoping, third-person vs target body-part attribution, and suspected-condition gating while preserving 223 DDXPlus definitions (218 active + 5 quarantined).
- Verified with `scripts/medassist-safety-step1-development.test.ts` (22/22), independent `scripts/medassist-step1-independent-evaluation.test.ts` (56/56 + TS/Python parity), all 24 TypeScript suites, Python tests (23/23 + 4/4), lint, production build, and live Model A browser tests.

## 2026-11-20

### MedAssist — Complete DDXPlus Coverage & Conversational Vocabulary Stabilization

- Completed universal coverage of all 223 DDXPlus evidence definitions: mapped all 110 symptom fields (96 root + 14 conditional child symptoms) and all 108 active antecedent fields across `concepts.ts`, `scripted.ts`, and `symptom-topic-memberships.json`.
- Strictly preserved the 5 quarantined evidence fields (`E_69`, `E_37`, `E_118`, `E_123`, `E_87`) as excluded from language extraction, question pools, and Model A feature generation.
- Generalized Natural Language Understanding (NLU): implemented comprehensive lexical matching supporting singular/plural variants, morphological inflections, colloquialisms, common spelling mistakes, and bilingual Telugu inputs (script and transliteration), while preserving all 30 baseline anchor patterns verbatim as strict supersets.
- Generalized clause partitioning (`subRegex`) and negation extraction (`denial`) in `language-context.ts`, eliminating restrictive hardcoded 6-symptom filters to accurately split and polarize multi-symptom utterances across all organ systems.
- Expanded anatomical scope in `language-context.ts` to attribute symptoms to target patients across all body systems (`head`, `stomach`, `back`, `chest`, `limbs`, `skin`, `joints`, `neck`, etc.).
- Enhanced categorical and multi-choice question answering in `understanding.ts`: seamlessly maps `value_labels` (e.g. rash colors, travel destinations, 0–10 numeric scales for pain and rash intensity, precision, and onset speed).
- Extended conditional child symptom dependency resolution across all 14 conditional children (`E_54`–`E_59` for pain, `E_130`–`E_136` for rash, `E_152` for swelling).
- Expanded clinical topics in `models/medassist_v2/research_adapter/natural.py` and `symptom-topic-memberships.json` to 218 active fields across 14 organ systems, with graceful fallback to `ref.eligible_questions` ensuring uninterrupted Model A adaptive questioning.
- Made genuine Model A research inference the default active engine in `MedAssistConversation.tsx` (`scripted = false`), with resilient fallback and a one-click "Switch to scripted demo" button when research question services are offline.
- Expanded `scripted.ts` to support all 218 active fields, eliminating script boundary exceptions.
- Authored field-by-field evidence coverage matrix artifact `docs/medassist-complete-coverage-matrix.md`.
- Verified via comprehensive test suite `scripts/medassist-complete-coverage.test.ts` (7/7 gates passing), `scripts/medassist-natural-evaluation.test.ts` (240/240 passing, 100%), and browser preview verification.

## 2026-11-17

### MedAssist Phase C2 — Intelligent Nearest Hospital Recommendation (Final Phase)

- Completed final MedAssist development milestone: intelligent symptom-based hospital matching connecting confirmed symptoms, clinical urgency, and specialty recommendations to suitable healthcare facilities.
- **Acceptance Check 1 (Specialty Evidence)**: Implemented strict provider evidence checks (`hasSpecialtyEvidence`) in `server/medassist-maps-provider.ts` and `src/features/medassist-discovery/discovery-engine.ts`. Never assigns the searched specialty to a facility without provider evidence (name or types); general hospital candidates lacking explicit department evidence are classified as `unverified_candidate` with rank penalty and prominent warning: `⚠️ Specialty Match: Unverified in listing — general healthcare facility; verify availability before travel`.
- **Acceptance Check 2 (Genuine ER & 24x7 Validation)**: Decoupled search urgency from facility capabilities in `mapGooglePlaceToFacility`. Never marks a hospital as emergency-capable or 24x7 solely because the search is an emergency search; `emergency_capable` strictly requires emergency room types or trauma keywords, and `is_24x7` strictly requires explicit 24-hour opening hours evidence (`extract24x7Evidence`). Standard clinics returned during an emergency query are strictly excluded from emergency recommendations.
- **Acceptance Check 3 (Simulated Hospital Card Removal in Normal Results)**: When live lookup fails or `GOOGLE_MAPS_API_KEY` is not configured on the server, simulated hospital cards are completely removed from normal recommendation results (`displayedFacilities = []`) to avoid presenting non-existent clinics to users. Renders a prominent notice explaining the omission and retains the direct, specialty-specific Google Maps external search fallback button (`Search Google Maps for "${effectiveService}" Near ${place || 'You'} ↗`).
- **Acceptance Check 4 (Zero Paid Service Activation)**: Verified that genuine discovery operates with server-side keys when configured, without activating any paid services or cloud resources without user authorization. Verified zero client-side key exposure.
- **Acceptance Check 5 (Honest Live Traffic Labeling)**: Configured Google Routes API with `routingPreference: 'TRAFFIC_AWARE'` and field mask `routes.staticDuration`. Travel duration is only labeled as `(live traffic)` when traffic-aware data was evaluated by Routes API; static routes are labeled `(estimated driving, traffic unverified)`, and straight-line approximations are labeled `~X.X km (approx. straight-line)` with `travel_duration_text: null`.
- Implemented dual location acquisition options in `HospitalNavigation`: explicit browser GPS acquisition ("Use My Location") and manual locality search ("Enter City / Area / PIN Code") without fictional default locations (e.g., eliminated "Central City").
- Implemented emergency safety prioritization: extreme acuity immediately displays Call Emergency (112) and Call Ambulance (108) buttons, prioritizes 24x7 Emergency Departments & Trauma Centers, excludes outpatient-only clinics, and warns against delaying emergency care.
- Positioned hospital recommendations immediately after the Recommended Precautions box in `.conversation-assessment` upon session completion (`finished === true`) or emergency override, while maintaining immediate emergency navigation in the main chat turn.
- Fully verified via comprehensive test suite `scripts/medassist-phase-c2.test.ts` (Gate 1–6 passing) and live browser preview verification.

### MedAssist Phase C1.1 — Chat Scrolling and Precaution Refinement

- Implemented bounded height for `.conversation-workspace` (`height: clamp(520px, calc(100vh - 190px), 820px)`) and `.conversation-layout` (`align-items: start`), constraining the conversation thread to internal scrolling (`overflow-y: auto`) and keeping the composer input bar and buttons permanently anchored.
- Added user-scroll position tracking (`isNearBottomRef`, `handleMessagesScroll`): auto-scroll triggers only when the user is within 100px of the bottom, permitting free upward scrolling to review previous messages without forced jumps.
- Bounded right-side assessment drawer (`max-height: clamp(520px, calc(100vh - 190px), 820px); overflow-y: auto`), preventing page elongation and layout shifting.
- Preserved Box 1 ("Your Reported Severity") and Box 2 ("Symptom-Based Assessment") in their entirety: 4-level vertical list, colored dots, dark-mode outline, selection highlighting, and clinical rationale.
- Gated Box 3 ("Recommended Precautions") visibility: completely omitted from DOM during the ongoing questionnaire, rendered only upon session completion (`finished`) or immediate emergency override (`emergency`).
- Ensured "Restart Session" immediately hides the precautions box, clears session state, and resets chat scroll to top.
- Developed `src/features/medassist-precautions/simplified-precautions.ts` (`generateSimplifiedPrecautions`): delivers 4–7 concise, actionable, symptom-grounded bullet points in plain English, with safety red-flag highlighting and zero medication prescriptions. Full evidence-based guidance is preserved in client-side PDF export.
- Added automated verification suite `scripts/medassist-phase-c1-1.test.ts` (4/4 gates passing).

### MedAssist Phase C1 — Assessment Content Refinement & Stabilization

- Renamed restart action from "Restart fictional interview" to "Restart Session" across the conversation UI and completion views.
- Updated Box 1 ("Your Reported Severity"): displays vertical list of all 4 severity tiers (Low, Medium, High, Extreme) with circular colored dots (Low `#22C55E`, Medium `#EAB308`, High `#EF4444`, Extreme `#000000` with subtle contrasting outline for dark theme). When assessed, highlights the selected row with matching colored border, tinted background, semibold text, and right-aligned checkmark (`✓`); non-selected rows remain visible but visually muted. Displays neutral gray indicator when unassessed or inconclusive.
- Updated Box 2 ("Symptom-Based Assessment"): displays vertical list of all 4 severity tiers with circular colored dots and independent highlighting matching assessed urgency, paired with concise explanation of the result, risk factors, and emergency safety override alerts.
- Updated Box 3 ("Recommended Precautions"): provides clear, actionable, evidence-grounded precautions in properly formatted bulleted sections: When to Seek Medical Attention, What to Do, What to Avoid, and Warning Signs (Red Flags).
- Eliminated silent precautions truncation: removed arbitrary `.slice(0, 4)` limits in both the UI rendering tree and PDF generator, ensuring all clinically matched precautions, comfort guidance, exclusions, and red flags are fully displayed and exported.
- Implemented zero-dependency native browser PDF generator (`src/features/medassist-conversation/pdf-export.ts`) utilizing Web standard `TextEncoder` byte offsets with zero Node.js `Buffer` calls.
- Preserved Telugu Unicode script and transliterated clinical gloss (`TELUGU_GLOSSARY`) in PDF exports ensuring accessibility and clinical readability across standard document viewers.
- Added "Download Emergency Session Summary" directly in emergency override cards and enabled PDF session export on `(finished || emergency)`.
- Preserved existing overall interface, RHS drawer dimensions, theme compatibility, emergency overrides, specialist recommendations, and facility discovery.

### MedAssist — Final Integration & Release Readiness

- Verified the complete multi-phase MedAssist pipeline: natural symptom intake → deterministic confirmation → Model A adaptive questioning (65,537 learned parameters) → patient-reported severity → hybrid urgency assessment → symptom-specific precautions → healthcare specialty mapping → care facility discovery via Google Maps Platform.
- Verified Model A and Model B research integration: immediate emergency override precedence ensures critical statements (e.g., severe dyspnea, anaphylaxis) immediately halt adaptive questioning and trigger emergency guidance regardless of low self-reported discomfort.
- Built unified multi-process launcher `scripts/start-medassist-research.mjs` (registered as `npm run dev:medassist` in `package.json`) supporting automatic port conflict detection (8766, 3000), loopback health checks, environment propagation, and coordinated SIGINT/SIGTERM shutdown.
- Eliminated machine-specific paths across integration code and test configuration (`scripts/medassist-phase-a2-3.test.ts`, `scripts/check_stage6_status.py`, `scripts/verify_equivalence.py`) using environment variables `MEDASSIST_A_RUN_ROOT` and `MEDASSIST_A_METADATA_ROOT` with portable fallbacks and graceful test-skip handling.
- Authored production-ready deployment architecture and operational plan (`docs/architecture/medassist-deployment-architecture.md`) detailing 4-tier network topology, non-root sandboxing, read-only root filesystems, zero external internet egress for inference, fail-closed incident response, and strict compliance with the INR 500/month planning ceiling (~108 MB RAM, ~0.8 ms CPU, 0 GPU).
- Audited mobile responsiveness (360px–1280px viewports), reduced motion support (`prefers-reduced-motion: reduce`), accessible labels, sanitized error UI presentation, and offline/fixture fallbacks.
- Phase A2.4 locked test partition (`release_test_patients.zip`) remains protected and unopened; production routes remain disabled (`RESEARCH_DEMO_DISABLED`).

### MedAssist Model A Phase A2.3 — trained model integration and campaign sealing verification

- Verified Phase A2.2 Stage 6 completion receipt (`stage6_completion.json`), `pre-test-seal.json`, `pre-test-seal-hash.json` (`693326df4acf0d83543b91a124c968576fb7161fa4a98dddaa9958a826f498bc`), `campaign-provenance.json`, and 100% SHA-256 integrity across all 17 sealed campaign artifacts in `C:\apip_research\campaign_2026\run_01`.
- Verified final validation metrics across 132,448 patients and 529,792 trajectories: selected SGDClassifier model ($\alpha = 10^{-5}$, exact learned parameter count: 65,537; 65,536 weights + 1 intercept) achieved `macro_recall@10` 0.5635, `macro_recall@20` 0.7719, and `useful_yield@20` 0.4540, strictly satisfying all research acceptance criteria with zero invalid selections (`invalid_rate = 0.0000`) and zero repeat selections (`repeat_rate = 0.0000`).
- Hardened `models/medassist_v2/research_adapter/campaign_loader.py` `ALLOWED_PICKLE_GLOBALS` with NumPy 2.x `_frombuffer` array deserializers, ensuring safe, bounded unpickling of the fitted `SGDClassifier` weights on Python 3.12 / NumPy 2.x without permitting arbitrary execution.
- Connected authenticated loopback FastAPI Model A adapter (`127.0.0.1:8766`) to Express development proxy (`127.0.0.1:3000`), integrating Model A question ranking seamlessly with the downstream Model B workflow (Phase B1 severity understanding & hybrid urgency assessment, Phase B2 precautions & specialty routing, Phase B3/B4 facility navigation) while preserving strict immediate emergency override precedence.
- Authored Phase A2.3 integration and verification test suite (`scripts/medassist-phase-a2-3.test.ts`), verifying artifact sealing, validation metrics superiority, fail-closed security guards, and end-to-end pipeline execution (4/4 tests passing).
- Executed browser CDP verification on `http://127.0.0.1:3000/#/preview/medassist-conversation`, confirming live Model A research mode activation, symptom extraction, user confirmation, ranked question delivery ("How old is this fictional person, in years?"), and reactive specialty updating to Pulmonology & Respiratory Medicine.
- Maintained locked test dataset isolation: `release_test_patients.zip` remains unopened and sealed for Phase A2.4 evaluation. Production route remains strictly disabled (`RESEARCH_DEMO_DISABLED`).

## 2026-11-15

### MedAssist Phase B4 — final integration, safety verification, and release preparation

- Expanded deterministic NLP natural understanding layer with Unicode property escapes and Unicode boundary matching, adding verified Telugu transliteration and Telugu script aliases for primary symptoms (`E_201` cough: daggu/దగ్గు; `E_91` fever: jwaram/జ్వరం; `E_53` headache/pain: talanoppi/తలనొప్పి/కడుపునొప్పి; `E_51` diarrhea: virechanalu/విరేచనాలు; `E_148` nausea: vanthulu/వాంతులు; `E_97` sore throat: gonthu noppi/గొంతు నొప్పి) with 100% pass rate maintained across 240 evaluation cases.
- Implemented fictional facility action safeguards and explicit labeling: added `[Simulated Research Fixture]` badge on simulated facility cards, disabled real telephone dialing (`tel:...`) in favor of in-UI simulated action alerts preventing accidental outbound phone calls, replaced external route dispatch with simulated in-UI route previews, and added clear server environment configuration guidance when `GOOGLE_MAPS_API_KEY` is missing.
- Built comprehensive Phase B4 end-to-end integration and safety test suite (`scripts/medassist-phase-b4.test.ts`), verifying the complete conversational pipeline from natural description through confirmation, adaptive questioning, patient severity, hybrid urgency, precautions, specialty mapping, and care facility discovery.
- Verified clinical safety audit: critical emergency override precedence (low discomfort never downgrades emergency warning signs), Telugu negation preservation (`value: false`), and vulnerable population floors (pediatric under 2–5 years, geriatric 65+ with systemic illness).
- Maintained Model A and Model B isolation: Model A Stage 6 background worker PID 14752 continues uninterrupted in `C:\apip_research\campaign_2026\run_01` (4,641+ CPU seconds), genuine Model A inference remains fail-closed pending final seal, and ML-based Model B remains strictly disabled.

### MedAssist Phase B3 — symptom-matched healthcare facility discovery and Google Maps integration

- Established versioned facility discovery contracts (`medassist.facility-discovery-request.v1` and `medassist.facility-discovery.v1`) consuming Phase B2 navigation requirements with strict privacy guarantees (zero PII, symptoms, or transcripts transmitted).
- Implemented 5-priority intelligent facility ranking engine across all 10 healthcare facility tiers (clinics/polyclinics, PHCs, CHCs, nursing homes, district hospitals, multi-specialty, super-specialty, medical colleges, diagnostic centres, emergency departments) enforcing clinical capability, urgency availability, duration, road distance, and accessibility tier suitability.
- Enforced core accessibility ranking rule: a nearby single-doctor clinic ranks ahead of distant large hospitals for routine/outpatient urgency.
- Implemented wrong-specialty rejection, diagnostic centre restriction, and emergency department capability filtering (routine clinics excluded for emergencies; 24x7 ERs prioritized).
- Built server-side Google Maps Platform integration (`server/medassist-maps-provider.ts` and `models/medassist_ai/hospital/maps_provider.py`) supporting Places API (New) Text Search (`places:searchText`) and Routes API (`computeRoutes`), with deterministic multi-tier reference fixture fallback when API keys are unconfigured.
- Upgraded `HospitalNavigation.tsx` into an interactive discovery panel displaying provider status, verified registry filter, facility cards with distance, drive time, operating hours, address, match reasons, and action links ("Open in Maps", "Get Directions", "Call").
- Verified 10/10 TypeScript tests, 6/6 Python unit tests, `npm run lint`, `npm run build`, and live browser CDP preview flow.

### MedAssist Phase B2 — symptom-specific precautions and healthcare specialty intelligence

- Implemented structured, evidence-backed precautions knowledge base covering all 11 core symptom categories (respiratory, fever & general, headache & neurological, digestive & abdominal, skin, ENT, eye & ophthalmic, musculoskeletal, dental & oral, urinary & renal, pediatric & pregnancy).
- Each precaution record incorporates symptom triggers, applicability, exclusions, safe actionable comfort steps, explicit red-flag warning signs, what to avoid, authoritative references (NICE, NHS, WHO, CDC), provisional clinical review status (`provisional_research_rule_unreviewed`), and versioning. Strictly no drug prescriptions, dosages, or definitive clinical diagnoses.
- Implemented urgency-based guidance engine tailoring monitoring advice, doctor preparation, immediate comfort actions, first-aid safety steps, and what NOT to do across Low, Medium, High, Extreme, and Unable to Assess tiers.
- Implemented deterministic healthcare specialty mapping across all 12 medical specialties (General Medicine, Family Medicine, Pulmonology, ENT, Dermatology, Ophthalmology, Orthopaedics, Gastroenterology, Dentistry, Paediatrics, Obstetrics & Gynaecology, Emergency Medicine) with primary + alternative recommendations, clinical rationales, and emergency overrides.
- Established downstream contract `medassist.facility-navigation.v1` for Phase B3 Google Maps care facility routing across all 10 healthcare facility tiers without commercial brand or size bias.
- Integrated specialty recommendation and precaution guidance into `MedAssistConversation.tsx` reactive assessment drawer and exported session JSON.
- Verified 12/12 Python unit tests, 13/13 TypeScript tests, `npm run lint`, `npm run build`, and live browser CDP preview flow.

### MedAssist Phase B1 — patient-reported severity and hybrid urgency assessment

- Added natural conversational discomfort question ("How uncomfortable are your symptoms right now?") with 5 selectable options (Low, Medium, High, Extreme, Not sure) within the 8–10 question target.
- Added deterministic natural language severity parsing supporting typos, colloquial Indian English, negations, corrections, and symptom-specific severity breakdowns.
- Implemented rule-based hybrid urgency assessment engine separating self-reported severity from evaluated urgency, with documented rule provenance (`rules.json`).
- Enforced strict emergency safety precedence: emergency warning signs immediately override ordinary severity and questioning; Low self-reported severity never downgrades an identified emergency.
- Established versioned downstream output contract (`medassist.urgency-assessment.v1`) for Phase B2 and B3.
- Added comprehensive unit tests in Python (7/7 passed) and TypeScript (9/9 passed).
- Launched background execution for Model A Stage 6 validation cache and sealed pre-test integrity.

## 2026-11-12

### MedAssist — natural symptom understanding improvements, v2 evaluation suite, and Stage 6 recovery runner

- Hardened deterministic NLP ingress with expanded allowlisted whole-token spellings, Indian English colloquial descriptors, and priority diffuse muscle pain handling (`E_144` vs `E_53`).
- Added concept-bounded sub-clause lookahead splitting across contrastive boundaries (`without`, `except`, `only`, `yes|no`), typo-tolerant uncertainty cues, bare-noun third-person attribution, contrastive pain exception handling, and self-contradiction retention.
- Added phonetic and colloquial variants for breathing emergencies and ambulance calls to provisional safety rules.
- Authored and cryptographically sealed 240-case evaluation suite v2 (`suite.json` with SHA-256 seal `18c05418...`), achieving 240/240 (100.00%) accuracy with 0 critical negation inversions, 0 other-person leakage, 0 unconfirmed Model A leakage, and 0 missed emergency cases.
- Added Stage 6 recovery runner `resume_stage6_only` in `models/medassist_v2/campaign_runner.py` for resumption from verified Stage 5 artifacts without refitting models or opening locked-test records.
- Verified 5/5 understanding tests, 36/36 language variation tests, 6/6 safety tests, 8/8 campaign runner tests, 10/10 loader tests, and `tsc --noEmit` cleanly.

## 2026-11-10

### MedAssist — accelerated Model A Prompts 3 and 4 recovery audit and verification

- Completed exhaustive audit of Model A Task 4B sealed artifacts, protocol manifests, host storage, and Python runtime dependencies.
- Recorded exact blockers: physical model binaries (`model-1e-05.pkl`, `pre-test-seal.json`) are absent from local host storage (historically on external media), and host runtime (Python 3.14 / scikit-learn 1.7.2) does not match the pinned protocol environment (Python 3.12.2 / scikit-learn 1.9.1).
- Preserved strict fail-closed boundary: no mock ranker or fabricated weights substituted; research proxy continues to return `RESEARCH_DEMO_DISABLED`.
- Verified Stage 3 deterministic conversation, open-ended symptom mentions (`eligible_for_model_a: false`), M05/M13 safeguards, 117 Stage 3/proxy tests, 80 Python protocol tests, and live browser CDP verification across mixed symptoms, confirmation, and export.

## 2026-11-08

### MedAssist — Prompt 2 open-ended symptom capture

- Retain unsupported scripted-language source spans as visible, source-grounded page-memory descriptions; keep them separate from confirmed nine-field evidence and Model A eligibility.
- Add explicit session-export provenance for those records and verify the live mixed cough/ear-ringing workflow and JSON download. [Implementation limits and evidence](docs/evaluation/medassist-open-mention-integration-report.md)

### MedAssist — accelerated systemic language audit

- Reproduced the local scripted browser pipeline, repaired shared apostrophe-free negation handling, and added nine-field/multi-symptom/context pipeline tests.
- Froze balanced fictional development and withheld ten-family language corpora before measurement; retained the 2 development and 7 withheld mismatches as Prompt 2 work.
- Added an unintegrated, source-grounded open-symptom intake contract and architecture design. No Model A inference, Model B, emergency behavior, legacy ontology, clinical capability or provider integration changed.

## MedAssist Prompt 1 final scoped Stage 3 remediation — 2026-11-08

- Interpret clear general-pain exceptions, reduce needless discourse/anatomy clarification, retain explicit speaker switches and ask for HA expansion without choosing its meaning.
- Preserve accepted-history/UNKNOWN and stale-evidence safeguards; 718 tests, all 20 known L7 browser journeys and 20 actual downloads verified. Known L3/L5/L7: 34/34, 80/80, 97/110. [Full scope, remaining failures and evaluation readiness](docs/evaluation/medassist-final-scope-report.md)

## MedAssist post-L7 bounded English coverage — 2026-11-08

- Recognize additional allowlisted spelling, grammar and colloquial symptom descriptions, clarify vague wording and exclude a software-runs collision without expanding the nine-field script.
- Preserve stale-evidence protection and explicit confirmation; 629 checks, all 20 known L7 browser journeys and 20 actual JSON downloads verified. Known L7 improves 73→87/110, with 23 failures still reported. [Full results](docs/evaluation/medassist-wording-remediation-report.md)

## MedAssist post-L7 context and evidence integrity — 2026-11-08

- Hold resolved/retracted proposals out of current evidence, preserve unrelated drafts and accepted history, and require explicit pending reconciliation. Block accepted context changes without silently replacing accepted values.
- Correct bounded negation, uncertainty, attribution and temporal scope. Verified M13, M05, five downloaded exports and 348 checks. [Results and remaining limitations](docs/evaluation/medassist-post-l7-remediation-report.md)

## MedAssist Stage 3 / L7 evaluation — 2026-11-07

- Independently authored/froze 110 fictional English descriptions and 20 journeys before measurement; scored 61/110 full matches and 19/20 journeys without implementation tuning. Recorded incorrect context/polarity proposals, stale pending evidence, rubric limitations and separate safety gaps. [Complete report](docs/evaluation/medassist-l7-english-report.md)

## MedAssist post-L6 English coverage — 2026-11-07

- Added bounded spelling and conversational phrases, scoped continuity, and useful vague/pain clarification while preserving unconfirmed evidence. Passed 290 focused tests and 15/15 browser journeys; known L5 comparison is 79/80. [Results and remaining limits](docs/evaluation/medassist-post-l6-coverage-report.md)

## MedAssist Stage 3 / L6 evidence integrity — 2026-11-06

- Corrected scoped language interpretation and kept pending proposals through clarification, with explicit review of conflicting drafts. [Evaluation](docs/evaluation/medassist-l6-integrity-report.md)

## MedAssist Stage 3 / L4 scoped language remediation — 2026-11-06

- Preserve negation, uncertainty, past and conditional scope, quotations and immediate retractions in scripted proposals. Add bounded English variants and clarification for partial evidence. [Known-case comparison](docs/evaluation/medassist-l4-english-report.md)

## MedAssist scripted English robustness — 2026-11-06

- Added bounded colloquial, short-form and spelling support within the existing ontology. Preserved literal onset and symptom denials, and improved contrast-clause and explicit correction handling. [Development verification](docs/history/2026-11-06.md)

## Local MedAssist scripted preview — 2026-11-05

- Restore interactive fictional interviews in the development conversation, with an explicit switch to the separately gated Model A research mode.
- Keep scripted exports distinct from live research evidence. Verified confirmation, negative and unknown answers, early stop, conflict handling, and the local preview restart. [Verification](docs/history/2026-11-05.md#medassist-phase-0-follow-up--scripted-preview-and-question-service)

## ADR-1A final corrections - 2026-11-04

- Fitting PvPI exports now contain the original two pages. Referenced continuations carry only excess confirmed information.
- Guided reporting uses clearer question text, keyboard progression and grouped review. Login and signup lead to the dashboard. [Verification and limits](docs/adr/10-adr-1a-final-corrections.md).

## ADR-1A official PDF recovery - 2026-11-03

- Added deterministic native filling of the original PvPI Version 1.4 AcroForm, complete widget inventory, explicit text/checkbox appearances, medication rows and continuation pages.
- Added owner/revision-checked download, editable review/regeneration and an accessible top-to-bottom reveal with Skip and reduced-motion support.
- English fictional PDF, ownership, responsive browser, TypeScript and build checks pass. Unsupported scripts and multiple seriousness selections remain explicit export limits; ADR-1B was not started. [Results and remaining gate](docs/adr/09-adr-1a-checkpoint.md).

## ADR-1A guided intake checkpoint - 2026-11-03

- Added six-stage Material Web fictional intake, explicit field confirmation, repeatable medicines, structured live preview and corrections.
- Added owner-isolated SQLite cases/history and configurable local extraction with deterministic manual fallback.
- Official PvPI template/PDF checkpoint blocked by missing supplied `ADRRF_2.pdf`; no official form or PDF fidelity claim. [Details and tests](docs/adr/09-adr-1a-checkpoint.md).

## Authenticated read-only Model A protocol compatibility — 2026-10-26

- Accept only authenticated CRLF/LF protocol representations, preserving original pins, frozen study code and exact binary/implementation hashes.
- Add tampering tests and migrate read-only adapter/fixture/smoke entry points. Fresh-checkout verification remains a separate readiness gate. [Guarantees](docs/model-a-protocol-portability.md).

## Main reconciliation prepared; merge blocked — 2026-10-26

- Resolved README and ignore-rule conflicts in an isolated integration branch; preserved contributor documentation and both commit histories.
- Preserved canonical contributor file bytes with scoped attributes; no model/provider or frozen-study changes.
- TypeScript/HTTP, types/build and responsive regressions pass, but fresh-checkout Python fails the existing protocol checksum gate. Main remains unmerged pending a separately reviewed integrity-preserving repair. [Evidence and next action](docs/reconciliation-2026-10-26.md).

## MedAssist verified checkpoint consolidation — 2026-10-25

- Synchronized current README, setup, architecture, capability gates and safety status with the implemented fictional conversation, without rewriting historical verification receipts.
- Preserved byte hashes for newly tracked research sources/reports using scoped Git attributes, and excluded Python caches. Frozen Model A protocol portability remains unresolved.
- Consolidated pending adapter, modular research, language/reliability, evidence, UI and evaluation work for a reviewed feature-branch checkpoint. Recovered contributor data/weights remain local and already available in the cited remote-main history. See [scope, checks and exclusions](models/medassist_ai/docs/checkpoint-2026-10-25.md).

## MedAssist symptom understanding and evidence integrity — 2026-10-25

- Added exact schema/language/question-target inventory, deterministic supported-English normalization and source/context provenance without new model features.
- Added typed/anatomical question compatibility, bounded clarification outside the eight-question budget, full-source polarity validation and explicit v2 conversation export with unchanged v1 evidence handoff.
- Preserved actual sealed Model A ranking, disabled clinical Model B and the existing UI. Fictional development/mocked checks and real-model integration are separated; two unchanged emergency-rule misses remain blockers. [Evidence and limitations](models/medassist_ai/docs/symptom-understanding.md).

## MedAssist P0 submission and provider recovery — 2026-10-25

- Prevented duplicate description bubbles, confirmations and question transitions through stable request IDs and bounded local replay.
- Replaced permanent temporary-rate blocking with categorized failures, Retry-After recovery, bounded transient retries and sanitized development diagnostics.
- Preserved strict evidence validation, explicit confirmation, unsupported wording and independent emergency help. Live/recorded integration and confirmed Groq TPM limits are separated in the [verification report](models/medassist_ai/docs/p0-reliability.md). No UI redesign or clinical activation.

## MedAssist symptom recognition and bounded fallback — 2026-10-25

- Added the existing general-pain field to the constrained language catalogue; actual stomach-pain/headache cases now reach confirmation and real Model A pain questions without inventing anatomical codes.
- Added bounded, phase-aware clarification for repeated/equivalent wording and already-recorded facts; separated provider/quota, timeout, invalid-output, mapping and question-service failures.
- Display trusted source labels for encoded answer choices while preserving original values and UNKNOWN. Preserved the eight-question stop, independent safety, disabled Model B and all sealed research protections. [Actual evidence and limitations](models/medassist_ai/docs/recognition-fix.md).

## MedAssist natural conversation and topical questions — 2026-10-25

- Reused the existing Material 3 chat with document scrolling, an accessible sticky composer, neutral progress and a concise natural summary.
- Added a separate experimental Groq sparse-language profile, explicit rich-reply confirmation and traceable session export; actual coverage is 28 anchors, not universal symptom understanding.
- Added an eight-routine-question topical wrapper around unchanged sealed Model A, preserving original research endpoints, frozen protocol and evidence contract. Verified real-model sequences, UNKNOWN, emergency precedence, responsive layout and consent/failure navigation. Clinical use remains blocked. See [current evidence and limitations](models/medassist_ai/docs/natural-conversation.md).

## MedAssist conversational experience — 2026-10-25

- Replaced research-form controls with a Material 3 chat, one animated/reduced-motion greeting, inline confirmation and explicit fictional-context questions, typed answers, retry, summary and unchanged evidence export.
- Added neutral desktop/mobile assessment status without enabling Model B; made Maps contextual while preserving immediate independent emergency help. Fixed shared-preview CSS height collision and offscreen-focus page growth.
- Verified five responsive widths, 20-question history, safety/failure behavior, four actual Model A conversations and one fictional live qualified Groq integration. Preserved all 17 sealed artifacts and frozen implementation/protocol. See [exact evidence and limitations](models/medassist_ai/docs/chat-verification.json).

## Provisional MedAssist safety and navigation — 2026-10-25

- Added independent emergency-statement precedence across both fictional previews and backend extraction, including pending/offline models. Shared rules remain provisional and unreviewed; no clinical clearance or urgency prediction is enabled.
- Added separately consented location-only Maps search with permission/network failure handling and explicit unverified-facility semantics. Existing layout, confirmed evidence and Model A question authority are preserved.
- Completed 43 TypeScript and 15 Python tests, responsive safety and 20-question browser regressions, actual Model A smoke and fresh verification of all 17 sealed artifacts/frozen code and protocol. See [scope and release blockers](models/medassist_ai/docs/safety-navigation.md).

## NHAMCS ED Experiment 2 — 2026-10-24

- Compared two fixed, training-weighted Extra Trees configurations on the existing training/validation partitions, excluding the previously exposed test from prediction and scoring. Neither improved macro-F1 or severe recall; no model was selected.
- Documented source-imputation leakage, corrected age-flag interpretation and preserved Experiment 1 artifacts/results. Four-class Model B stays disabled; all 17 Model A sealed artifact hashes and frozen code/protocol matched before and after.

## NHAMCS five-class ED research baseline — 2026-10-24

- Trained one isolated real-data multinomial logistic-regression baseline with explicit missing states and stratified duplicate-group separation; documented held-out errors, calibration, abstention, source limitations and reproducible artifact hashes.
- Test accuracy 45.84%, macro-F1 0.3342 and immediate-class recall 17.86% keep clinical integration NO-GO. Four-class Model B remains disabled; all 17 sealed Model A artifacts and frozen code/protocol matched before and after.

## MedAssist extraction qualification and bounded comparison — 2026-10-21

- Compared three installed local models on 20 identical fictional cases using two fixed variants; preserved baseline and all failures. No candidate qualified.
- Added hash/digest-bound qualification, stricter uncertainty/negative validation and fast rejection of unqualified live language requests. Explicit structured Model A interviews and the existing UI are preserved.
- Verified actual Model A, 17 sealed artifacts and untouched official test/ledger protections. No training, downloads or Git publication.

## Explicit local MedGemma fictional integration — 2026-10-21

- Added an opt-in installed-only loopback Ollama provider, constrained extraction guards and existing-chat confirmation bridge to real Model A; preserved UI layout and frozen contracts.
- Preserved both 20-case development runs and disclosed failed extraction-quality gates, latency, memory limits and strengthened hallucination guards. No clinical enablement, downloads, training or Git publication.

## MedAssist intelligence evidence and governed boundaries — 2026-10-21

- Froze a 48-case fictional extraction benchmark, strict evaluation-only contract and promotion gates; implemented a capped local-only installed-model evaluator and preserved failed screen results without provider enablement.
- Verified actual sealed Model A over 20 follow-ups, UNKNOWN/dependency/duplicate/export behaviour and all 17 artifact hashes; froze the UI and existing evidence contract.
- Recorded blocked Model B label/data readiness and defined unavailable clinician-review/precautions/consented-navigation interfaces. No training, official test/ledger access, downloads or Git publication.

## MedAssist compact conversation UI correction — 2026-10-21

- Kept the normal conversation within a responsive viewport shell, with bounded scrollable history, one accessible composer and optional summary/privacy details; developer evidence remains exclusive to the separate inspector.
- Verified 20-turn layouts at 390/820/1440px, keyboard replies/history navigation, unchanged evidence semantics and focused tests. No frozen/research data changes or Git publication.


## MedAssist L2 implementation 1 — limited fictional conversation — 2026-10-21

- Added a DEV-only conversational page in the existing APIP shell and navigation, separate from the developer lab; confirmed supported symptoms feed actual preserved Model A follow-ups and unchanged evidence semantics.
- Added an exact metadata-verified initial vocabulary and strict candidate-extraction boundary. No language model is configured or selected; ambiguous/unsupported text clarifies, and clinical capabilities remain unavailable.
- Verified focused tests, local actual-model/browser behaviour and preservation gates; no training, official test/ledger access or Git publication. Full L2 remains open pending comparative language evaluation and clinical wording review.

## MedAssist sprint Day 2 — fictional adaptive question lab — 2026-10-21

- Added a DEV-only Material Web workflow using the preserved actual Model A: authored fixture start, typed B/C/M answers, UNKNOWN/conflict handling, stop/reset, evidence summary and unchanged versioned evidence export.
- Added a development-only guarded loopback proxy with server-side token, bounded validated transport and no production/patient inference integration. Fixed overlapping fixture startup reads discovered in browser smoke; inference remains serialized.
- Verified focused lifecycle/isolation tests and short real-model loopback/browser checks. Model B remains disabled; no training, official locked test, ledger claim or commit/merge/push.

## MedAssist sprint Day 1 review and evidence contract — 2026-10-20

- Reviewed the preserved 21-file Task 5A patch; fixed unsupported false binary initial complaints while preserving explicit negative follow-up answers and frozen ranker behavior.
- Defined a separate versioned research evidence handoff with positive/negative/value/unknown/not-asked/unsupported/conflict provenance; 28 focused tests passed. No Model B or clinical output was enabled.
- Verified existing NHAMCS availability without parsing records; clinical Model B data readiness remains NO-GO. Planned Days 2–5 around a nonclinical fallback; no commit, merge or push.

## Model A research integration prototype for review — 2026-10-20

- Added an isolated, opt-in loopback FastAPI adapter using the existing sealed selected v2 ranker and frozen features/eligibility, with versioned fictional request/response/evidence contracts and safe abstention.
- Added focused contract/safety/parity tests and local latency/memory measurements; no production routes, model fitting, validation replay, official patient decoding or locked-test access. Frozen assets remain unchanged; the patch is uncommitted pending review.

## MedAssist v2 official validation and verified pre-test seal — 2026-10-20

- Completed the original single campaign with 132,448 validation interviews and 529,792 cached policy trajectories; selected alpha 0.00001 using the frozen validation rule without refitting.
- Recorded full/sensitivity baseline comparisons, subgroup support and paired cluster-bootstrap uncertainty; full-validation synthetic recall@20 is 77.1866% versus 59.5172% training frequency.
- Independently verified all 17 sealed artifacts and five sources; original process exited 0, locked test/ledger remained unopened, and existing monitor was paused. Preserved the unresolved fresh-checkout CRLF/LF protocol-digest caveat. No application or clinical functionality changed.

## MedAssist v2 official fitting milestone — 2026-10-19

- Verified sources/environment/parity and prepared frozen training/validation cohorts and 1,048,576 training pairs; all three real SGD alpha fits completed without recorded warnings or numerical failures.
- Validation-only selection remains in progress. No winner, baseline comparison, full uncertainty report, pre-test seal or locked-test result is claimed; the original campaign is preserved without retraining.

## MedAssist v2 frozen runner and software preflight — 2026-10-19

- Implemented frozen training-reference/prefix/grid/selection/seal/test-cache/report stages with durable one-use test governance and aggregate subgroup/paired-bootstrap calculations.
- Passed 22 distinct focused tests, fictional end-to-end dry runs with a non-learning estimator and source/environment-only official preflight. No DDXPlus fitting, official validation/test outcomes, protocol change or application integration occurred.

## MedAssist v2 adaptive-questioning protocol freeze — 2026-10-19

- Froze the restricted 218-question synthetic collection task, unknown/default/conditional semantics, training-only overlap reference, prefix sampling, three baselines, lightweight ranking grid and one-time test design.
- Added checksum/metadata/protocol validation and synthetic leakage tests. Five unresolved history questions remain quarantined; no model training, corpus rescan or application behavior changed.

## MedAssist v2 official data acquisition and audit — 2026-10-19

- Verified all five pinned English v2 sources externally and audited 1,292,579 records without changing official partitions; published aggregate checksums, duplicate/coverage findings and Task 4 design gates.
- Fixed the official extensionless CSV-member format without relaxing archive/record/oracle checks; added acquisition/audit tooling and ten focused regressions. No model training or application behavior changed.

## MedAssist v2 read-only loader and simulator — 2026-10-19

- Added pinned source-size/hash verification, safe bounded CSV-in-ZIP streaming and deterministic staged answers with separate hidden oracle/evaluator data.
- Added 19 Task 2 synthetic regressions and a truthful missing-data report with manual acquisition commands. No source files downloaded, models trained or application behavior changed.

## MedAssist Symptom Assessment v2 foundation — 2026-10-19

- Added an isolated research directory with verified English DDXPlus v2 provenance, structured interview and separate proposed urgency-label contracts.
- Added source/evidence/provenance checks, aggregate quality and group-split feasibility, external storage guards and synthetic regressions. Original Phase 1–4A artifacts and application behavior remain unchanged; no training or patient-data download occurred.

## MedAssist Phase 4A error audit and validation design — 2026-10-19

- Added a read-only cached-prediction auditor with preservation checks and synthetic regression tests; frozen Phase 3 models, thresholds, assignments and protocol remain unchanged.
- Documented development versus opened-test error patterns, feature/target mismatch, nine-source feasibility, a clinician-reviewable independent study and research risks. No training, clinical rules or application inference changed.

## Profile editability and hospital requirements — 2026-10-18

- Fixed Material controls staying disabled after profile loading by controlling each field and checkbox explicitly. Added a browser regression fixture.
- Recorded Mahesh-attributed hospital ADR requirements, current module gaps, source uncertainties and phased integration without enabling clinical workflows or changing the database schema.

## Local database and authentication — 2026-10-18

- Connected development signup/sign-in, server-side cookie sessions and durable SQLite health profiles without Docker or cloud services.
- Added real HTTP integration checks for ownership, persistence across restart, validation, expiry, logout and rate limits; retained the optional Supabase adapter.

## Account/profile foundation — 2026-10-18

- Added configuration-gated patient signup/sign-in, Google provider integration, shared health-profile editing/deletion, per-layer sharing choices and owner-enforced PostgreSQL bootstrap with local isolation tests. Hosted connection remains pending.
- Switched active MedAssist/ADR interfaces to English only. Preserved existing saved draft text and historical evaluation records.
- Recorded zero-paid-service and all-age/caregiver scope, replacing earlier bilingual/budget assumptions.

Notable product and developer-facing changes. Entries describe completed work; plans belong in the [roadmap](docs/roadmap.md). An unreleased entry does not imply a release or clinical readiness.

## Unreleased

### Guided MedAssist symptom conversation and local AI — 2026-10-17

- Added English/Telugu symptom follow-ups, explicit unknown answers, review/edit, stable question-level Back, and discard protection.
- Connected a local Ollama source-quote helper after explicit fictional-case consent, with bounded requests, strict quote validation, cancellation, and preserved originals on failure. Two live fictional source/unknown checks passed; clinical urgency remains unassessed.
- Added location-only Google Maps hospital-search handoff with manual entry and optional permission-based location, without sending symptom statements.
- Corrected the next model research task to symptom/urgency data, documented primary dataset candidates, and retained clinical assessment/precautions as pending review/evaluation.

### MedAssist conversation design preview — 2026-10-17

- Added a responsive Material 3 conversation shell with English/Telugu interface text and consistent Back/ADR navigation.
- Marked the experience as a design preview: fictional messages remain in page memory and no model, persistence, or clinical guidance is connected.
- Documented that public pharmacovigilance datasets do not supply symptom-urgency labels, and recorded current openFDA/VigiBase access limitations.

### Delete saved fictional ADR drafts — 2026-10-17

- Added a per-draft Delete action with a centered confirmation dialog, cancel support, accessible focus restoration, and English/Telugu copy.
- Persisted confirmed deletions to the browser-local draft collection; failures keep the draft and report the storage error.
- Added an empty-list message after the last draft is removed and documented that browser-profile users share these fictional drafts.

### Shared navigation and stable page layout — 2026-10-17

- Added text-style Home, For patients, and Log in links to a shared header, including the developer reference.
- Kept Back in one fixed page row, connected ADR Back to its review/editor steps, and reserved scrollbar space so routes do not shift horizontally.
- Shared Google Sans Flex typography and inline appearance controls; prevented duplicate history entries and preserved modified-link behaviour.
- Added navigation regression checks and corrected the reference workflow tracker overflowing at tablet widths.

### Page-level back control placement — 2026-10-17

- Moved the shared Back action out of the app header and into a left-aligned page navigation row beneath it, reducing header crowding across preview pages.
- Restored centered welcome, patient, sign-in, and ADR layouts after adding the page wrapper; aligned the Back row to each screen's content width.

### Consistent back navigation — 2026-10-17

- Added a shared in-app Back control that follows the previous APIP screen and uses a safe parent route when a page is opened directly.
- Added ADR step/list back actions and a discard confirmation for unsaved draft edits; updated preview route links to retain browser history behavior.

### Multiple fictional ADR drafts — 2026-10-17

- Added an in-page Material 3 list to open saved fictional drafts or start another, with each draft retaining its own review/confirmation state.
- Migrated existing single-draft browser storage into the list in memory; new saves use a validated versioned collection.
- Clearly disclosed that drafts are shared by users of the same browser profile because sign-in is not implemented.

### ADR draft review and confirmation — 2026-10-17

- Split fictional ADR entry into a two-step flow: enter details, review reporter-originated values with unknowns preserved, then explicitly confirm and save in this browser.
- Added draft schema v2 with a user-confirmed status and timestamp; legacy v1 drafts migrate as unconfirmed.
- Kept professional review, authentication, server persistence, AI, and report submission out of the preview.

### Fictional ADR intake preview — 2026-10-17

- Mounted the existing English/Telugu fictional draft form at `#/preview/adr-report`, lazy-loaded it from the selected ADR sign-in preview, and added a clear return to patient home.
- Kept draft storage in this browser only and the explicit fictional-use notice; no authentication, AI, submission, or professional review was added.
- Updated the app route title, keyboard focus, and layer/architecture documentation.

### Appearance palette and header spacing — 2026-10-17

- Replaced the blue/black/green accent choices with familiar Google-inspired blue, red, yellow, and green highlights; only primary roles change with the selected accent.
- Lifted dark surfaces to readable Chrome-like charcoal greys and tuned the patient-home Help button's Material icon spacing.
- Preserved existing green and dark-mode preferences; retired black preferences return to the default blue.

### Patient home UI preview — 2026-10-17

- Added a responsive patient home with MedAssist and direct suspected-ADR reporting choices, plus patient-oriented header help and a clear preview label.
- Centered the Help dialog in the viewport on desktop and phones.
- Linked the patient sign-in view to the home preview without simulating authentication; task actions explain their implementation status.
- Corrected the shared button wrapper to place trailing icons in Material Web's supported icon slot and trailing-icon state.
- Added visible patient-home Help in the header and task-specific sign-in navigation that carries the requested destination while clearly stating authentication is unavailable.

### Access header refinements — 2026-10-17

- Restored Material Web capsule-button spacing and clarified the welcome header action as **Log in**.
- Moved access-page appearance controls into the existing header with a short, reduced-motion-aware transition, accessible theme toggles, and no page displacement.

### Welcome and sign-in interface — 2026-10-17

- Added a simple main-page sign-in action and shared Material 3 Patient, Specialist, and Developer sign-in views.
- Preserved the developer component library through an explicit preview route; no authentication or authorization is implied.
- Added responsive one/two-column layouts, local field feedback, password visibility, short reduced-motion-aware transitions, and licensed self-hosted Google Sans Flex assets.
- Kept credentials ephemeral and unsubmitted; preview submission honestly reports that sign-in is pending.


### Developer design reference and appearance — 2026-10-17

- Restored the component/token showcase as the running developer reference and removed the product-prototype tabs from its navigation.
- Replaced the teal palette with white neutral surfaces and default blue highlights; settings offer blue, black, green, and optional dark mode with browser persistence.
- Centralized colour roles in the shared tokens, kept the token inspector aligned, and honoured reduced-motion preferences.
- Fixed Material Web button boolean handling so enabled buttons are no longer disabled by a serialized `false` attribute.
- Recorded the developer-only access requirement as pending; no login or authorization is claimed.
- Updated the phase handoff sequence before further product/model work.


### Fictional ADR draft prototype — 2026-10-17

- Replaced the misleading simulated report submission with a bilingual local draft flow using the existing Material Web wrappers.
- Preserved reporter-entered medicine, dose, reaction, and timing statements in a versioned browser-local draft; omitted optional values remain unknown.
- Kept the prototype separate from mock professional records and explicitly limited it to fictional evaluation.
- Corrected the displayed APIP expansion to Agentic Pharma Co-intelligence Platform.
- Marked the shared interface as a design demo and removed unverified clinical/regulatory claims from its header and footer.
- Added root ignore rules for dependencies, generated output, environment files, and common machine artifacts.
- The draft is not authenticated, user-isolated, server-persisted, reviewed, or submitted. Frozen dependency installation, frontend lint, and the production build passed; Vite reported a 741 kB JavaScript chunk above its 500 kB advisory threshold.

### Free-tier medical-model availability — 2026-10-17

- Recorded Groq free-tier evaluation as approved direction and distinguished its general models from medical specialists.
- Verified Ollama medical candidates, Hugging Face model/provider status, a community ZeroGPU demo, and author repositories.
- Corrected the earlier Hugging Face USD 0.10 credit assumption: its live pricing page now lists no included credits for free users.
- Updated catalogues and references without enabling providers, installing models, or changing application routing.

### Model and dataset research — 2026-10-16

- Inventoried five installed Ollama models and added separate local/API catalogues without changing application model routing.
- Added a dependency-free local diagnostic and saved four fictional English/Telugu extraction observations, including one incorrect Telugu medicine field.
- Recorded model/provider candidates, free-tier limitations, dataset rights/task suitability, and a likely MALADE reference.
- Confirmed the INR 500 monthly planning budget and recorded Mahesh's reported pharmacy-reviewer role with limited availability; AI checks remain distinct from human clinical sign-off.

### Detailed implementation planning — 2026-10-16

- Expanded the milestone roadmap with indicative working-day windows, first-day steps, proposed responsibilities, inputs needed, review gates, and fallback scope.
- Added a linked guide for local/API model comparison, custom ML training/evaluation, bilingual RAG, and four-agent implementation.
- Recorded the selected English/Telugu fictional-case scope and provisional INR 500 monthly planning ceiling.
- Kept model/architecture choices proposed and clinical/public deployment dependent on evidence; no application behavior or dependency changed.

### Repository automation — 2026-10-16

- Added a task-completion helper that commits explicitly selected files with a required dated history update.
- Added an installed checkout-local post-commit hook for automatic ordinary pushes to the matching branch of the reviewed origin.
- Preserved unrelated work and local commits on push failure; destination changes and existing custom hooks require review.
- Recorded standing user authorization for routine completed-work commits and GitHub sync without repeated confirmation.
- Verified the workflow with ten integration tests against isolated local Git repositories and remotes.

### Documentation — 2026-10-16

- Established the canonical product name, vision, connected layers, and four-agent direction.
- Rewrote the README to explain the demonstration baseline and guide contributors.
- Consolidated incomplete and repeated planning files into architecture, setup, layer, milestone, decision, research, and validation documentation.
- Established dated development history and required documentation updates alongside code.
- Preserved useful origin, research, future ideas, prior findings, and dependencies without publishing local chat/workspace identifiers.
- Replaced calendar-bound planning with ongoing milestones and acceptance gates.

Application code and dependency versions are unchanged. See [dated history](docs/history/2026-10-16.md) for scope and verification.

## Earlier repository history

- [`5400696`](https://github.com/saileshchikkam/Agentic_PharmaCo_Intelligence_Platform_APIP/commit/54006967a0325acdae83e46f04a84b4ce1ad4f92): Material 3 component views and shared tokens.
- `4b0e6e3`: initial pharmacovigilance prototype and documentation, as recorded in Git.

Earlier templates did not establish a reliable release history. No version tags or completion dates are invented for that work.

## 2026-10-18 — Local account ADR persistence

- Added owner-isolated fictional ADR drafts with unfinished save, reopen/edit, explicit user confirmation and revision-checked deletion.
- Preserved legacy browser drafts in a separate demo; no automatic import or cloud provision.
- Added HTTP persistence/ownership/migration checks and a separate UI failure regression fixture. Hospital review/submission remains unimplemented.

## 2026-10-18 — Restrict legacy agents and startup exposure

- Disabled legacy APIs by default and permanently in production; trusted local opt-in precedes parsing/provider work and adds non-clinical metadata.
- Removed global permissive CORS; development HTTP/HMR bind to loopback.
- Added explicit Windows-compatible mode launchers, validated bind configuration and focused security tests.

## 2026-10-19 — Open-access MedAssist dataset strategy

- Verified NHAMCS 2022 IMMEDR labels, published class/missingness marginals, source terms and leakage risks.
- Added a pinned metadata manifest and separate real-acuity/synthetic-question experiment plan with three structured-model candidates and explicit uncertainty/evaluation gates.
- Kept MIMIC-IV-ED Demo smoke-only; no restricted data, training or patient-facing changes.

## 2026-10-19 — MedAssist ML Phase 1 data engineering

- Implemented isolated Python acquisition, Stata decoding, missingness/provenance audits and deterministic group-disjoint candidate partitions, with 14 passing synthetic tests.
- Acquired official NHAMCS 2022 outside Git; actual 16,025 visits/913 columns and all IMMEDR counts reconcile exactly. Committed safe aggregate reports/receipt summaries only.
- Verified supporting DDXPlus/MIMIC demo metadata without patient archives. Documented sparse Immediate support, symptom-filter selection, age provenance and timing blockers requiring Phase 1 review before training.
- Preserved application/ADR behavior and unrelated untracked work; no estimator training or clinical deployment.

## 2026-10-19 — MedAssist Phase 2 baseline protocol freeze

- Froze primary binary all-labelled and exploratory five-class symptom tasks, preserving existing group-disjoint outer partitions and matched vitals comparisons.
- Added no-RFV initial-vitals features, explicit zero/provenance cleaning, saved-assignment/source checks and fit-only CV/support preflight.
- Fixed LR/RF/HGB grids, primary-only calibration/threshold procedures and locked evaluation/rare-class safeguards. Twenty-three focused synthetic tests passed with warnings treated as errors.
- Recorded offline-only training readiness; no models trained or patient-facing MedAssist/ADR behavior changed.

## 2026-10-19 — MedAssist Phase 3 offline training and locked evaluation

- Implemented fold-local LR/RF/HGB pipelines, bounded candidate workers, convergence/failure logs, primary frozen-base calibration, development-only thresholds and all-task pre-test hashing/sealing.
- Completed all 60 configurations/180 CV fold fits, 12 final models and six calibrators under unchanged v1, then evaluated each frozen model once. No recorded training warnings/failures.
- Added 15 synthetic regressions (38 total), actual cached-result/threshold verification, aggregate comparisons/calibration/evaluation reports, four research model cards and reproducibility hashes. Raw data, private predictions and fitted artifacts remain external.
- Recorded material negative findings: primary vitals CV winner missed 86/411 high and 7/26 Immediate cases; every five-class variant missed exact Immediate class on all ten cases. Singleton strata suppress intervals. No clinical/app/ADR integration or safety behavior changed.


### 2026-10-21 — MedAssist conversational refinement (uncommitted)

- Removed duplicate initial confirmation bubbles and duplicate follow-up headings; added a shared exact-answer composer, retry locking and client replay rejection.
- Kept the provider disabled; added a validated suggestion-only evaluation seam and current candidate feasibility notes. L2 remains partial with clinical features unavailable.
- Verified 15 Node and 18 authored Python tests, type/build checks and three-width Chrome lifecycle with response stubs; actual-model/LLM benchmarking remains open.

### MedAssist Groq fictional extraction — 2026-10-23

Added a backend-only, explicitly enabled, hash-qualified Groq provider with sparse evidence validation and confirmation before frozen Model A inference. Qwen passed the bounded 20-case gate; real browser smoke passed. See [evaluation and limitations](models/medassist_intelligence/groq-v1/README.md). Clinical functions remain disabled; no UI layout redesign.

### Modular MedAssist research architecture — 2026-10-23

Added injectable component registry/orchestrator, canonical Model A adapter, qualified Groq OOP wrapper and safe operational metadata, evidence boundaries, pinned disabled Jayanth adapter, and disabled urgency/safety/hospital interfaces. Existing routes/UI and frozen assets remain preserved. [Implementation and checks](models/medassist_ai/README.md).

### Jayanth canonical artifact recovery — 2026-10-24

Verified remote merge ancestry and restored 16 missing canonical ML/data/dependency files from pinned remote main without merging or overwriting work. Adapter integrity now checks Git blob identity and SHA-256; Joblib execution stays disabled. [Recovery evidence](models/medassist_ai/docs/artifact-recovery.md).

### Jayanth compatibility and leakage validation — 2026-10-24

Reproduced declared dependencies in an isolated hash-locked environment, added literal-only vocabulary inspection and deterministic explicit-unknown normalization, and audited duplicate-group leakage. Disease execution and clinical guidance remain disabled. [Evidence and limitations](models/medassist_ai/docs/jayanth-technical-validation.md).

### Model B gated readiness foundation — 2026-10-24

Added provisional urgency schema, provenance-gated ingestion, group-safe splits, offline trainer/evaluator and research-only registration. Synthetic checks do not train or clinically validate Model B; the active provider remains disabled. [Implementation and gates](models/medassist_ai/model_b/README.md).
