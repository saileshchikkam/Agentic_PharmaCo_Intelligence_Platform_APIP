# MedAssist Phase 2D — Final Optimization, Semantic Integration & Verification Report

- **Date:** 2026-12-28
- **Branch:** `feat/medassist-jayanth` (baseline `f6e8812edb6750e70699869b2153a2c47f735ccb`)
- **Primary Objective:** Complete Phases 2A–2D semantic NLU optimization, full `Xenova/bge-small-en-v1.5` + calibrated LinearSVC + Model A `campaign-2026-v1` end-to-end integration, strict fail-closed health safeguards, offline reproducibility, and full browser verification while keeping `independent_test.json` (`925` cases) strictly frozen and unexecuted for Phase 2E.

---

## 1. Corpus & Frozen Prospective Gate Preservation

- **Active Schema Preserved:** `223` DDXPlus definitions (`110` active symptoms + `108` active antecedents = `218` active fields; `5` quarantined fields excluded: `E_37`, `E_69`, `E_87`, `E_118`, `E_123`).
- **Validated Corpus Partitions (`scripts/validate_phase2a_corpus.py`):**
  - `train.json`: `8,674` items (`0` normalized duplicates, `218/218` active fields)
  - `dev.json`: `1,074` items (`218/218` active fields)
  - `val.json`: `1,001` items (`218/218` active fields)
  - Cross-split normalized overlaps (`train` vs `dev` vs `val` vs `independent_test`): **`0`**
  - **Frozen Prospective Gate (`independent_test.json`):** `925` items (`654` field coverage + `180` complex NLU + `36` OOS/ambiguous + `50` safety + `5` state lifecycle), **UNRUN and UNMODIFIED** (`SHA-256 E9E58B7A43FB59DD6DA86E90E1161447AC02B0A591D4EFA31AA0A42A3C9D2B3B`).

## 2. Semantic Encoder Benchmark & Phase 2B -> 2C -> 2D Trajectory

From `docs/evaluation/medassist-phase2c-encoder-benchmark.json`:

| Encoder | License | Dim | Size (MB) | 218-Field R@1 / R@8 | Batch Latency | OOS AUC |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `all-MiniLM-L6-v2` | Apache-2.0 | 384 | 21.91 | `87.46%` / `98.17%` | `1.954 ms/item` | `0.8241` |
| **`bge-small-en-v1.5`** *(Selected)* | **MIT** | **384** | **32.44** | **`88.23%` / `99.08%`** | **`4.065 ms/item`** | **`0.8815`** |
| `SapBERT-PubMedBERT-fulltext` | MIT | 768 | 104.98 | `80.43%` / `96.64%` | `11.668 ms/item` | `0.8623` |

Hybrid pipeline progression on `dev,val` (`2,075` items; `docs/evaluation/medassist-phase2b-cycle3-devval.json`, `medassist-phase2c-final-devval.json`, `medassist-phase2d-final-devval.json`):

| Metric (`dev,val`, `N = 2,075`) | Phase 2B (Sparse Only) | Phase 2C (Fusion Cycle 1) | Phase 2D (Final Cycle 3) | Delta (2C -> 2D) |
| :--- | :---: | :---: | :---: | :---: |
| Exact Match | `84.39%` (`1,751/2,075`) | `93.01%` (`1,930/2,075`) | **`97.98%` (`2,033/2,075`)** | `+4.97 pp` |
| Micro Precision / Recall / F1 | `0.9303` / `0.8676` / `0.8979` | `0.9534` / `0.9538` / `0.9536` | **`0.9881` / `0.9816` / `0.9849`** | `+0.0313 F1` |
| Everyday English (`L1`, `692`) | `86.85%` | `92.49%` | **`97.11%`** (`672/692`) | `+4.62 pp` |
| Everyday + Medical (`L2`, `691`) | `89.15%` | `95.37%` | **`98.55%`** (`681/691`) | `+3.18 pp` |
| Well-Articulated (`L3`, `692`) | `77.17%` | `91.18%` | **`98.27%`** (`680/692`) | `+7.09 pp` |
| Multi-Symptom (`270`) | `67.78%` | `86.67%` | **`98.52%`** (`266/270`) | `+11.85 pp` |
| Negation (`165`) / Uncertainty (`110`) | `80.00%` / `89.09%` | `94.55%` / `92.73%` | **`98.18%` / `98.18%`** | `+3.63 / +5.45 pp` |
| Historical (`80`) / Third-Person (`80`) | `96.25%` / `100%` | `100%` / `98.75%` | **`100%` / `100%`** | Restored `100%` |
| OOS Rejection (`48`) / Ambiguous (`6`) | `95.83%` / `100%` | `93.75%` / `100%` | **`100%` / `100%`** | Restored `100%` |
| Quarantined Probe (`8`, leaks) | `100%` (`0` leaks) | `100%` (`0` leaks) | **`100%` (`0` leaks)** | Preserved |
| Active Fields (`>=1` / All 3 Styles) | `218` / `103` | `218` / `153` | **`218` / `192`** | `+39` fields all-style |
| Remaining `dev,val` Failures | `324` | `145` | **`42`** (`33 single_B`, `4 multi`, `3 neg`, `2 unc`) | `-103` failures |
| Batch NLU Latency | `13.659 ms/item` | `29.191 ms/item` | `32.734 ms/item` (`170.06 MB` RSS) | Bounded CPU |

> [!NOTE]
> All `97.98%` figures above are development/validation measurements used to finalize Phase 2D (`LinearSVC C=0.8`, `dense_scale=2.2`, `proto_alpha=0.32`, `prob_th=0.54`, `oos_th=0.44`). Representative unseen generalization performance can only be stated after running frozen `independent_test.json` in Phase 2E.

## 3. Production Runtime Integration & Verification

- **Strict Semantic Mode & Endpoint Integration (`server/model-a-demo.ts`, `server/local-ml-extractor.ts`):**
  - Free-text `/natural/extract` requests run the full `Xenova/bge-small-en-v1.5` + calibrated LinearSVC semantic fusion pipeline (`X-Extraction-Method: local_ml_calibrated.v1`, `X-Semantic-Fusion: active`) while preserving local `ml.complete` handling (no spurious cloud fallback on resolved/historical text) and pending-question deterministic typing.
  - Under `MEDASSIST_REQUIRE_SEMANTIC_NLU=1`, missing/corrupted ONNX weights or worker unavailability fails explicitly with HTTP `503 SEMANTIC_MODEL_UNAVAILABLE` rather than silently degrading, while emergency safety checks (`409 SAFETY_ESCALATION`) execute independently before extraction.
  - **Setup & Integrity Check (`scripts/setup_semantic_models.py --verify-only`):** `all_packages_exact: true`, `all_checksums_valid: true`, `onnx_smoke_ok: true` (`dim: 384`, `tokenizer.json` + `onnx/model_quantized.onnx` SHA-256 verified).
- **Live Strict Model A + Semantic Fusion Browser E2E Verification (`http://127.0.0.1:3000/#/preview/medassist-conversation`):**
  - Active adapter confirmed: `campaign-2026-v1` (`medassist-v2.campaign-loader.v1`), `/language/health?warmup=1` (`worker_ready: true`, `strict_mode: true`, `111.37 MB` RSS).
  - UI remained strictly in `Model A research` mode (`Ready to listen`, no Scripted Demo), accepted multi-symptom input (`E_52`, `E_91`, `E_201`), processed a mid-interview correction/retraction (`Actually scratch the chills` declined cleanly via clarification buttons), completed `10` adaptive Model A questions (`stopping_reason: "question_budget"`), rendered clean `PrecautionsDialog`, exported valid `medassist-session-2026-12-28.pdf` (`13,713` bytes) and `MedAssist-Precautions-2026-12-28.pdf` (`3,595` bytes), displayed honest Google Maps fallback for Bengaluru (`GOOGLE_MAPS_API_KEY` unconfigured), verified `Restart Session`, verified immediate client-side `Extreme` emergency override (`Call Ambulance tel:108` / `112` + persistent `role="alert"` banner), and passed `1366x768`, `768x1024`, and `390x844` overflow checks with `0` console errors and `0` unexpected HTTP `>= 400` responses.
