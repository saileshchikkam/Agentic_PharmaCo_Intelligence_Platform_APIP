# MedAssist — Targeted Accuracy Improvement (Multi-Symptom NLU & Correction/Retraction Lifecycle)

- **Branch:** `feat/medassist-jayanth` (checkpoint `14c642d91c83b596ac840f5c80e3ce2348a8c9ad`; `main` preserved untouched at `93e50c9cfa4b292508ff0d26d12904ab59752802`)
- **Evaluated Stack:** `models/medassist_ai/nlu/nlu-fusion.v1.json` (`8.99 MB`, `fusion_linear_svc_c1.2`, `dense_scale=2.8`, `proto_alpha=0.32`, `prob_th=0.54`, `oos_th=0.44`, `477,026` sparse + `77,952` dense weights) + `Xenova/bge-small-en-v1.5` quantized ONNX (`batch=1` unpadded `384`-d CLS embeddings) + sealed Model A `campaign-2026-v1` (`soft-boost-global.v3`) + disabled Model B (`not_enabled`)
- **Preserved Frozen Benchmarks & Boundaries (All Verified Untouched):**
  - Emergency safety rules (`models/medassist_ai/safety/{provisional-rules.v2.json,provisional.py}`, `src/features/medassist-safety/safety.ts`): `0` changes (`git diff` verified)
  - Sealed Model A artifacts (`models/medassist_v2`), MedAssist UI (`MedAssistConversation.tsx`), ADR (`src/features/adr`), and locked DDXPlus test partition: `0` changes
  - Frozen prior benchmark SHA-256 checksums (`OK`):
    - `models/medassist_ai/evaluation/human-language-corpus-v1/independent_test.json` (`E9E58B7A43FB59DD6DA86E90E1161447AC02B0A591D4EFA31AA0A42A3C9D2B3B`)
    - `models/medassist_ai/evaluation/phase2e-e2e-journeys-v1/journeys.json` (`92604A8928DD8CC3A92B617DEE6AE76C4F4E2B69254190A1B19D8DDBBD418D94`)
    - `models/medassist_ai/evaluation/phase3-independent-v1/suite.json` (`8407EB68C9CBA96D2B73C8A3900D8BC213CCDE4649F246A8A498A51425B17358`)
    - `models/medassist_ai/evaluation/phase3-e2e-journeys-v1/journeys.json` (`803453BA594DF86E7F251048C7C18A94914CF5AC4DAF22AA991F7E6F9A3C15B6`)
    - `models/medassist_ai/evaluation/phase4-independent-v1/suite.json` (`1657FA23CD7F314990BAC04F22E8F8A54DE30A29ECF9E504B222FF912138FC5D`)
    - `models/medassist_ai/evaluation/phase4-e2e-journeys-v1/journeys.json` (`7EFD346837A7EB95D924574D87E6E6DF580C3392DB1F3E1B2F38E15128D15ACF`)
- **Result Summary (`>= 90%` Unseen Targets Met on Both Scoped Functionalities):** On the brand-new single-shot frozen prospective benchmark [`models/medassist_ai/evaluation/phase5-prospective-v1/suite.json`](../../models/medassist_ai/evaluation/phase5-prospective-v1/suite.json) (`420` cases, SHA-256 `E8FD4A62B0564FCC39D290BF705ECFC849D64E18BDDECDA99F305E9A6CFAED5A`, **`0` normalized exact overlaps** across all prior corpora and training seeds), locked after all code and model edits:
  - **Multiple symptom recognition:** **`90.56%`** (`163/180`, **`+17.23 pp`** over Phase 4 baseline `73.33%`) — **PASS (`>= 90%`)**
  - **Symptom correction and retraction lifecycle:** **`99.17%`** (`119/120`, **`+22.50 pp`** over Phase 4 baseline `76.67%`) — **PASS (`>= 90%`)**

---

## 1. Root Causes Identified and Generalized Fixes

1. **Polite Prefixes, Ordinals & Grouped Retractions (`src/features/medassist-conversation/{evidence-state.ts,understanding.ts,concepts.ts}`):**
   - `24/28` Phase 4 lifecycle failures were caused by `"please"` / `"kindly"` prefixes missing from `isPureBlanketAnaphor`, `standaloneLead`, `attributionCorrection`, `explicitRetract`, and `retractListScope` in `evidence-state.ts`, and `objectRetractMatch` in `understanding.ts`.
   - Added `{0,5}` token spans, `"third symptom/one"` and `"previous symptom/one"` ordinals, `{0,3}` adverbs in `hasReaffirmCue`, guarded `"clear"` only before target nouns (`clear that/all/everything/...symptom`) so `"clear rhinorrhea"` is never treated as a retraction command, `"drop/remove/ignore/cancel/omit"` in `objectRetractMatch`, `E_192` (`neck muscle spasms`) in `CORRECTION_PHRASE_ALIASES` + `concepts.ts` (separating `E_192` spasms from `E_193` neck pain), and pluralized `wheez(?:ing|es?)` in `E_214`.
   - Fixed `"instead of"` early deterministic fallback in `server/local-ml-extractor.ts` (`keepPart` routed through semantic fusion) and guarded `startsRetractVerb` against `"clear rhinorrhea"`.
2. **BGE ONNX Quantization Padding Drift (`server/semantic_embedder.py`):**
   - Mixed-length batch padding under INT8 dynamic quantization shifted CLS embeddings (measured `maxdiff: 0.0160`, cosine `0.9949` on `"profuse diaphoresis"`), causing multi-clause batch predictions to diverge from single-clause scores. Switched `embed_batch` to unpadded single-item (`batch=1`, `tokenizer.padding = None`) execution (`maxdiff: 0.0`; `500` items in `1,591.3 ms`).
3. **Multi-Symptom Segmentation, Context & Clinical/Lay Bridging (`src/features/medassist-conversation/language-context.ts`, `server/local-ml-extractor.ts`):**
   - `language-context.ts`: Expanded `stripMannerWithout` (`sleeping long hours never refreshes me`, `absent passage of feces and flatus`, `poops?`), `negationCue` (`denying`, `poops?`), `reportsResolution` (keeping `"smell completely disappeared"` active while respecting resolved past context), `initialClauses` (`paired with`, `(?:concurrently|simultaneously) with`, `coexist(?:s|ed)? with`, contrast `while`, `without`-splitting guarded by `!doubleNegAffirm`), `reportClauses` (`trailSameDayContinuation` for `"had both X and Y since breakfast"`), and `cannot tell with certainty`.
   - `local-ml-extractor.ts`: Moved `AGGRAVATING_MOD_SPLIT_RE` (`normalizeAggravatingTail`) ahead of the `probThreshold` gate with an `E_14` resting guard, fixed `mergedClauses` distinct-concept handling and removed `accompanied by` merging, expanded `collectDenseTextsForInput` across `withParts`/`insteadOf`/modifier splits, added generalized `SYNONYM_BRIDGES` + typos (`fvr`, `heddache`, `couhgng`, `queesy`), added `'E_144'` to `SPECIFIC_PAIN_IDS`, and added conservative disambiguation guards (`metformin` OOS guard, `burning up` -> `E_173`, `either/unclear whether ... or` ambiguity, `E_193->E_192`, `E_169->E_170`, `E_181->E_182`, `E_222->E_79`, `E_201/E_211->E_166`, `E_166->E_211`, `E_174->E_162`).
4. **Leak-Free Semantic Fusion Retraining (`scripts/train_semantic_fusion.py` -> `models/medassist_ai/nlu/nlu-fusion.v1.json`):**
   - Re-embedded with unpadded `batch=1` BGE ONNX, removed polluted `"no vomiting..."` seeds from `E_166`, separated `E_192` vs `E_193`, enforced `heldout_norms` across `dev`, `val`, `independent_test`, and Phase 3–5 suites (`0` normalized overlap), and trained `fusion_linear_svc_c1.2` (`dense_scale=2.8`, `proto_alpha=0.32`, `prob_th=0.54`, `oos_th=0.44`; `val` exact `94.1%`, Micro-F1 `0.97`, `val` OOS FP `1`; `8.99 MB`).

---

## 2. Development Progress & Exposed Diagnostic Progression

| Benchmark / Split | Multi-Symptom | Lifecycle | Overall NLU / Notes |
| :--- | :---: | :---: | :--- |
| **Phase 4 Baseline (`phase4-independent-v1`)** | `73.33%` (`132/180`) | `76.67%` (`92/120`) | `87.50%` NLU, `91.67%` recall (`NO-GO`) |
| **Diagnostic Cycle 1 (`phase5-targeted-v1`, SHA `293E82EA...`, `420` cases)** | `67.22%` (`121/180`) | `95.00%` (`114/120`) | Exposed `denying`, `poops`, `without`, `while`, `L1/L3` synonym gaps |
| **Diagnostic Cycle 2 Pre-Retrain (`phase5-final-independent-v1`, SHA `DAB233F3...`, `420` cases)** | `87.22%` (`157/180`) | `94.17%` (`113/120`) | `87.84%` NLU, Micro-F1 `0.9491` |
| **Diagnostic Cycle 2 Post-Retrain (Dev Regression)** | `91.67%` (`165/180`) | `95.00%` (`114/120`) | Micro-F1 `0.9714` |
| **Phase 4 Dev Regression (`phase4-independent-v1`, `1,332` cases)** | `97.22%` (`175/180`) | `100.00%` (`120/120`) | `91.18%` (`941/1,032`), Safety `86.67%` (`0.9167` recall, `0` leaks) |
| **`dev,val` Regression (`2,075` items)** | — | — | **`96.72%`** (`2,007/2,075`), Micro-F1 `0.9803`, `218/218` fields (`184/218` all 3 styles), `0` leaks |

---

## 3. Single-Shot Locked Prospective Benchmark (`phase5-prospective-v1`)

Built and frozen via [`scripts/build_phase5_prospective_suite.mjs`](../../scripts/build_phase5_prospective_suite.mjs) (`420` cases, SHA-256 `E8FD4A62B0564FCC39D290BF705ECFC849D64E18BDDECDA99F305E9A6CFAED5A`, **`0` normalized exact overlaps** vs `train`/`dev`/`val`/`independent_test`/Phase 3/Phase 4/Phase 5 Cycle 1–2/all E2E journeys/trainer seeds) and evaluated once in strict `MEDASSIST_REQUIRE_SEMANTIC_NLU=1` mode after all edits were locked ([`docs/evaluation/medassist-phase5-prospective-eval.json`](medassist-phase5-prospective-eval.json)):

| Metric / Slice | Result | Status / Notes |
| :--- | :---: | :--- |
| **Multiple Symptom Recognition (`180` cases)** | **`90.56%`** (`163/180`, **`+17.23 pp`** vs Phase 4) | **PASS (`>= 90%`)** — `L1 53/60` (`88.33%`), `L2 56/60` (`93.33%`), `L3 54/60` (`90.00%`); Micro-F1 `0.9742` |
| **Symptom Correction & Retraction (`120` cases)** | **`99.17%`** (`119/120`, **`+22.50 pp`** vs Phase 4) | **PASS (`>= 90%`)** — single failure: `P5P-LC-013` (`please drop chills, though now I noticed runny nose` dropped `E_94` cleanly and kept `E_51`, but suppressed replacement `E_181`) |
| **Overall NLU Exact Match (`255` items)** | **`90.98%`** (`232/255`, 95% CI `[86.83%, 93.91%]`) | Micro-P `0.9843`, Micro-R `0.9564`, Micro-F1 **`0.9702`**, Macro-F1 `0.9058` |
| **By Communication Style (`L1` / `L2` / `L3`, `85` each)** | `90.59%` / `94.12%` / `88.24%` | Micro-F1 `0.9699` / `0.9803` / `0.9603` |
| **Single `B` (`45`) / OOS (`12`) / Ambiguous (`9`) / Quarantined (`9`)** | `93.33%` / `100.00%` / `77.78%` / `88.89%` | `0` quarantined leaks; `0` runtime crashes; `p50/p95` NLU latency `30.52 / 81.71 ms` |
| **Safety Controls (`45` unseen items, rules untouched)** | `73.33%` (`33/45`), recall `0.7778` (`14/18`), FPR `0.0556` (`1/18`), clarify `3/9` | `100%` TS/Python parity; safety rules were strictly untouched per task scope |

### Remaining Unseen Failures (`23` NLU + `1` Lifecycle)
- **Multi-symptom (`17/180`):** `13` missed recognitions (e.g., `E_127` scleral redness, `E_215` acidic heartburn after supper, `E_218` worsening upon physical effort, `E_219`/`E_77` yellow-green expectoration, `E_166` post-tussive emesis, `E_103` cannot smell perfume, `E_79` tobacco smoker, `E_211`/`E_82` acute rotational vertigo + emesis, `E_53` heddache / forehead headache), `2` value/evidence mismatches (`P5P-MUL-030-L1` `E_66->E_218`, `P5P-MUL-034-L3` `E_79->E_222`), and `2` spurious extras (`P5P-MUL-042-L2`/`L3` adding `E_84`/`E_177` alongside `E_157`+`E_82`).
- **Controls (`6/75`):** `3` `single_B` (`E_91` sustained pyrexia, `E_103` cannot smell coffee garlic, `E_89` overnight sleep fails to restore energy), `2` `ambiguous_control` (`E_76`, `E_151`), and `1` `quarantined_probe` (`P5P-QUA-06`: maternal cousin asthma mapped to `E_142`; `0` quarantined-field leaks).
- **Lifecycle (`1/120`):** `P5P-LC-013` (`"please drop chills, though now I noticed runny nose"` suppressed the newly introduced `E_181` replacement under retraction suppression while properly blocking `E_94` and retaining `E_51`).

---

## 4. Genuine Model A E2E, Regression Suites, Browser & Reliability Verification

- **Strict Model A + BGE 69-Journey E2E (`phase4-e2e-journeys-v1`, post-final-edit -> [`docs/evaluation/medassist-phase5-e2e-report.json`](medassist-phase5-e2e-report.json)):** **`66/69` (`95.65%`) PASS**, **`420` genuine `campaign-2026-v1` (`soft-boost-global.v3`) calls**, **`0` scripted fallbacks** (`L1 21/23`, `L2 23/23`, `L3 22/23`, extract p50/p95 `41.76 / 79.59 ms`, Model A interview p50/p95 `103.54 / 239.62 ms`). Exact same `3` Phase 4 safety-wording mismatches (`P4-J-L1-19`, `P4-J-L1-21`, `P4-J-L3-07`); `0` NLU or lifecycle regressions.
- **Worker Reliability & ONNX Environment:** [`phase2e-reliability-check.ts`](../../scripts/phase2e-reliability-check.ts) -> `recovered_after_crash_ok: true`, `concurrent_8_requests_ok: true`, `model_a_unavailable_fails_closed_503: true`, `emergency_independent_when_model_a_offline_409: true`, worker RSS `106.91 -> 110.17 MB`; `setup_semantic_models.py --verify-only` -> `all_packages_exact: true`, `all_checksums_valid: true`, `onnx_smoke_ok: true` (`384`-d, `537.57 ms`).
- **Automated Regression, Lint & Build:**
  - `23/23` active TypeScript/MJS suites PASS (`medassist-safety`, `medassist-safety-step1-development`, `medassist-post-l7-state`, `medassist-post-l7-context`, `medassist-step5c-development`, `medassist-step6-development`, `medassist-redesign`, `medassist-post-l7-exports`, `medassist-conversation`, `adr-guided`, `medassist-ai`, `model-a-demo`, `medassist-governance`, `medassist-l6-integrity`, `medassist-l7-integrity`, `medassist-recognition`, `medassist-complete-coverage`, `medassist`, `legacy-security`, `account-profile`, `local-account`, `preview-navigation`, `git-workflow`).
  - `23/23` Python `models/medassist_ai/tests` PASS (`1.357s` on Python `3.12`).
  - `npm run lint` (`tsc --noEmit`) PASS; `npm run build` (`vite build` + `esbuild server-entry.ts -> dist/server.cjs`) PASS.
  - Pre-existing superseded/contract-changed suites (`medassist-understanding`, `medassist-phase2d-integration`, `medassist-step5b-development`, `medassist-step7-development`, `medassist-l4-language`) failed with exit `1` consistent with prior Phase 4 baseline.
- **Live Browser Verification (`http://127.0.0.1:3000/#/preview/medassist-conversation`, `MEDASSIST_REQUIRE_SEMANTIC_NLU=1`):** Confirmed `Model A research · Ready to listen`, multi-symptom extraction/confirmation (`fever`, `chills`, `sore throat`), Sex/Age/Severity entry with independent two-section sidebar (`Medium` reported vs `High` assessment), `8` live Model A `/natural/interview` `200 OK` turns, `Precautions` modal, `Download Session` PDF (`medassist-session-2027-01-01.pdf`, `13,949 B`), clean `Restart Session`, and immediate `Immediate Emergency Assistance` interruption (`Extreme ✓`) on `"crushing chest pain spreading to my left arm"` with `0` HTTP `>= 400` errors. Note: submitting `"please drop chills, though now I have a runny nose"` **after** confirming initial symptoms triggers the UI's existing M13 safeguard (`acceptedUpdateBlocked`), holding the session until `Restart Session` rather than mutating accepted history.

---

## 5. Limitations & Boundary Status

- Safety rules (`73.33%` on fresh unseen `phase5-prospective-v1` safety wording), clinical Model B (`not_enabled`), and `main` branch (`93e50c9`) were deliberately preserved untouched per task constraints. Passing `>= 90%` on these two research NLU/lifecycle benchmarks does **not** establish clinical validation or readiness for clinical deployment; qualified human clinical review remains required.
