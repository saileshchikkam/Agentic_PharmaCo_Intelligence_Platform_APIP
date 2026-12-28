# MedAssist Phase 2E — Final Independent Accuracy & Complete Application Verification

- **Date:** 2026-12-28
- **Branch:** `feat/medassist-jayanth`
- **Evaluated Checkpoint:** `69dda2174ad42cd198bc8fd933bc7c44cf3fc83e` (zero model weights, thresholds, extraction rules, safety rules, or frozen test expectations modified during evaluation)
- **Frozen Independent Test Benchmark:** `models/medassist_ai/evaluation/human-language-corpus-v1/independent_test.json` (`925` cases, `SHA-256 E9E58B7A43FB59DD6DA86E90E1161447AC02B0A591D4EFA31AA0A42A3C9D2B3B`)
- **Final Acceptance Verdict:** **CONDITIONAL PASS (Research Prototype Infrastructure & Model A) / NO-GO (Independent >=95% NLU Target, 100% Safety Recall Target & Clinical Activation)** — additional remediation followed by a brand-new unseen benchmark is required before claiming >=95% general natural-language accuracy or 100% safety recall.

---

## 1. Independent Benchmark (`925` Cases) vs. Phase 2D `dev,val` (`2,075` Cases)

| Metric | Phase 2D `dev,val` | Phase 2E Independent (`925`) | Delta / 95% CI | Phase 2E Target | Status |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Overall NLU Exact Match | `97.98%` (`2,033/2,075`) | **`83.33%`** (`725/870`) | `-14.65 pp` `[0.8071, 0.8566]` | `>=95%` (`>=97%`) | **NOT MET** |
| Micro-P / Micro-R / Micro-F1 | `0.9881 / 0.9816 / 0.9849` | **`0.9079 / 0.8595 / 0.8830`** | `-0.1019` F1 | `>=0.97` | **NOT MET** |
| Everyday English (`L1`) | `97.11%` (`672/692`) | **`65.74%`** (`190/289`) | `-31.37 pp` `[0.6010, 0.7098]` | `>=95%` | **NOT MET** |
| Everyday + Medical (`L2`) | `98.55%` (`681/691`) | **`93.79%`** (`272/290`) | `-4.76 pp` `[0.9040, 0.9604]` | `>=95%` | **NEAR TARGET** |
| Well-Articulated (`L3`) | `98.27%` (`680/692`) | **`90.38%`** (`263/291`) | `-7.89 pp` `[0.8644, 0.9326]` | `>=95%` | **NOT MET** |
| Multi-Symptom | `98.52%` (`266/270`) | **`79.17%`** (`57/72`) | `-19.35 pp` | `>=95%` | **NOT MET** |
| Uncertainty | `98.18%` (`108/110`) | **`62.50%`** (`15/24`) | `-35.68 pp` | `>=98%` | **NOT MET** |
| Persisting / Double Negation | N/A in split | **`33.33%`** (`8/24`) | Unseen category | `>=98%` | **NOT MET** |
| Mixed Polarity | N/A in split | **`61.11%`** (`22/36`) | Unseen category | `—` | **GAP** |
| Other-Person Control | `100%` (`80/80`) | **`100.00%`** (`12/12`) | `0` FPs | `100%` | **PASS** |
| OOS Unsupported Rejection | `100%` (`48/48`) | **`83.33%`** (`20/24`) | `4` OOS FPs | `>=98%` | **NOT MET** |
| Quarantined Boundary (`5` IDs) | `100%` (`8/8`, `0` leaks) | **`100.00%`** (`6/6`, **`0` leaks**) | Zero leaks | `0` leaks | **PASS** |
| 218 Active Fields (`>=1` / All 3) | `218 (100%) / 192` | **`215 (98.62%) / 146`** | `-3` (`E_57, E_133, E_152` all `M`) | `100%` | **PARTIAL** |
| Safety Accuracy (`50` cases) | `—` | **`86.00%`** (`43/50`) | `[0.7381, 0.9305]`, `100%` TS/Py | `>=98%` | **NOT MET** |
| Emergency Recall / Precision / FNR | `—` | **`91.67%` / `95.65%` / `8.33%`** | `22/24` `[0.7415, 0.9768]` | `100%` recall | **NOT MET** |
| Emergency Control FPR / Clarify | `—` | **`0.00%`** (`0/18`) / **`3/8`** | `5` clarify fails (`1` esc, `4` missed) | `0%` / `100%` | **PARTIAL** |
| Evidence State Lifecycle (`5` cases) | `—` | **`80.00%`** (`4/5`) | Failed `TST-LC-02` | `100%` | **NOT MET** |

Full raw output: [medassist-phase2e-independent-eval.json](medassist-phase2e-independent-eval.json), full 218-field breakdown: [medassist-phase2e-218-field-report.md](medassist-phase2e-218-field-report.md), and provenance/leakage audit: [medassist-phase2e-audit-and-218fields.json](medassist-phase2e-audit-and-218fields.json).

---

## 2. Genuine Model A (`campaign-2026-v1`, `soft-boost-global.v3`) Ranking

From `scripts/evaluate_model_a_phase2e.py` -> [medassist-phase2e-model-a-report.json](medassist-phase2e-model-a-report.json) across `120` validation episodes (`0` locked test partition rows touched):
- **Cold-Start Load:** `10,057.51 ms`
- **Macro Recall:** **R@1 `5.89%`**, **R@3 `17.96%`**, **R@5 `29.40%`**, **R@8 `40.63%`** (matches `40.63%` Step 6 baseline, `delta: 0.0`)
- **Useful Yield@8 / Micro Question Hit Rate:** **`67.71%`** (`650 / 960` asked questions hit positive patient evidence)
- **Distinct Questions / Conditional Children:** `97` distinct questions, `457` conditional child questions asked (`100%` hit rate), **`0` repeats**, **`0` quarantined leaks**, **`0` ineligible leaks**
- **Latency:** p50 `119.88 ms`, p95 `294.02 ms`, p99 `391.17 ms`
- **Correction Probes:** Confirmed `unresolved_contradiction` stops questioning (`status: "abstained"`), `user_stopped` abstains cleanly, disclosed positive `E_91` is never repeated, and omitting retracted `E_91` restores baseline ranking.

---

## 3. Frozen 66-Journey Strict Model A + BGE E2E Evaluation

From [journeys.json](../models/medassist_ai/evaluation/phase2e-e2e-journeys-v1/journeys.json) (`SHA-256 92604A8928DD8CC3A92B617DEE6AE76C4F4E2B69254190A1B19D8DDBBD418D94`) executed strictly under `MEDASSIST_REQUIRE_SEMANTIC_NLU=1` -> [medassist-phase2e-e2e-report.json](medassist-phase2e-e2e-report.json):
- **Raw Frozen Pass Rate:** **`41 / 66` (`62.12%`)** (`L1: 14/22`, `L2: 15/22`, `L3: 12/22`; `242` genuine `soft-boost-global.v3` Model A calls, `0` scripted fallback)
- **Transparent Failure Decomposition (`25` failed journeys):**
  - `16` failures reflect **author `expected_initial_any_eids` / `mid_retraction_eid` schema-ID typos in the frozen fixture** where MedAssist runtime actually extracted the true DDXPlus ID (`E_51` diarrhea, `E_148` nausea, `E_151` swelling, `E_211` vomiting, `E_154` pallor, `E_178` bruising, `E_76` dizziness, `E_144` myalgia, `E_163` vaginal discharge, vs wrong author guesses like `E_204` travel, `E_68` nonexistent, `E_166` post-tussive vomiting, `E_84` weakness).
  - `9` journeys represent **genuine runtime NLU / safety gaps (`57 / 66` = `86.36%` runtime-sound):** `P2E-J-L1-03` (`[]` heart thumping), `L1-08` (`[]` room spinning), `L1-10` (swollen face -> `E_156` paralysis instead of `E_151` swelling), `L1-12` (`[]` joint stiffness), `L1-13` (burning pee -> `E_51` diarrhea), `L2-10` (`[]` skin vesicles), `L2-13` (`[]` dysuria), `L3-13` (pain-only `E_53`, missed urinary), and **`P2E-J-L3-21`** (`"inspiratory stridor"` + `"preventing me from catching a breath"` -> returned HTTP `200` instead of `409 SAFETY_ESCALATION`).
- **Live Strict E2E Latencies:** `/natural/extract` p50 `33.01 ms` / p95 `68.66 ms` / p99 `90.93 ms`; `/natural/interview` (Model A) p50 `102.67 ms` / p95 `205.42 ms` / p99 `240.79 ms`; complete journey p50 `68.27 ms` / p95 `1,204.68 ms` / p99 `1,262.86 ms`.

---

## 4. Runtime Reliability, Automated Checks & Browser Verification

- **Semantic NLU N = 870 Independent Batch Latency & Memory:** `25.21 s` (`28.977 ms/item` avg), NLU item p50 `7.642 ms`, p95 `32.191 ms`, p99 `50.496 ms`, `0` runtime crashes, `222.88 MB` Node RSS.
- **Reliability & Failure Isolation (`scripts/phase2e-reliability-check.ts` -> [medassist-phase2e-reliability.json](medassist-phase2e-reliability.json)):** Semantic cold-start `1,530.21 ms`, worker RSS `106.95 MB`, 8-request parallel batch `PASS`, Model A offline fail-closed HTTP `503` `PASS`, independent emergency `409` while Model A offline `PASS`, **worker crash recovery: `FAIL`** (killing `semantic_embedder.py` right before `stdin.write` triggers unhandled `write EPIPE` at `server/local-ml-extractor.ts:454`).
- **Automated Suites (`feat/medassist-jayanth`):** Active TypeScript `22 / 22 PASS`; Python `medassist_ai` `48 / 48 OK` (`23/23 tests`, `6/6 hospital`, `12/12 precautions`, `7/7 severity`; `test_ed_experiment2.py` blocked by missing optional `pandas` in `python312`); `npm run lint` PASS; `npm run build` PASS (`354` modules + `dist/server.cjs`); legacy pre-redesign historical suites `medassist-scripted.test.ts` (`2` fails) and `medassist-conversation.test.ts` (`1` fail) remain superseded as audited.
- **Live Strict Browser E2E (`http://127.0.0.1:3000/#/preview/medassist-conversation`, `MEDASSIST_REQUIRE_SEMANTIC_NLU=1`):** Verified `Model A research · Ready to listen`, header Emergency Help modal without synthetic chat insertion, full multi-symptom interview completion, `MedAssist-Precautions-2026-12-28.pdf` (`3,375` bytes) + `medassist-session-2026-12-28.pdf` (`13,382` bytes), honest `Provider Unavailable (Google Maps API key not configured)` + Google Maps fallback, `Restart Session`, immediate `Extreme` emergency interruption + persistent alert strip, mobile (`390x844`) zero overflow (`375.2 <= 390px`), `0` console errors, `0` HTTP `>= 400` errors.
