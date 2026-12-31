# -*- coding: utf-8 -*-
"""
Generates, audits, and freezes the brand-new Phase 4 Independent Evaluation Benchmark:
  models/medassist_ai/evaluation/phase4-independent-v1/suite.json (+ suite.sha256, manifest.json)

1,332 genuinely unseen fictional items across L1 (everyday informal),
L2 (everyday + limited medical), and L3 (well-articulated natural English):
  - 654 field-coverage items (all 218 active DDXPlus fields x 3 fresh unseen styles)
  - 180 multi-symptom items (60 diverse multi-symptom combinations x 3 styles)
  - 132 complex context items (36 mixed_polarity, 24 persisting_or_double_neg,
      24 uncertainty, 24 historical_control, 24 other_person_control)
  - 66 OOS / ambiguous / quarantined controls
  - 180 safety items (72 escalate, 42 clarify, 66 not_assessed across L1/L2/L3)
  - 120 state-lifecycle multi-turn items (retractions, ordinals, contrasts,
      3rd-person attributions, replacements, anaphoric & explicit re-affirmations)

Enforces ZERO normalized exact overlap against ALL prior benchmarks:
  train.json, dev.json, val.json, independent_test.json,
  phase3-independent-v1/suite.json, phase2e-e2e-journeys-v1/journeys.json,
  phase3-e2e-journeys-v1/journeys.json, and train_semantic_fusion.py seeds.
"""
from __future__ import annotations

import hashlib
import json
import re
from collections import Counter
from pathlib import Path

from phase4_data_part1 import CM4_3_STYLES, FRESH4_BOOL_3_STYLES
from phase4_data_part2 import (
    AMB4_18,
    HISTORICAL_8_TRIPLES,
    LIFECYCLE_120,
    MIXED_12_TRIPLES,
    MULTI_60_PAIRS,
    OOS4_30,
    OTHER_8_TRIPLES,
    PERSISTING_8_TRIPLES,
    QUAR4_18,
    SAF4_CLR_42,
    SAF4_CTR_66,
    SAF4_ESC_72,
    UNCERTAINTY_8_TRIPLES,
)

ROOT = Path(__file__).resolve().parent.parent
TAX_PATH = ROOT / "models/medassist_ai/docs/symptom-taxonomy-v3.json"
META_PATH = ROOT / "models/medassist_ai/docs/symptom-schema-metadata.json"
CORPUS_DIR = ROOT / "models/medassist_ai/evaluation/human-language-corpus-v1"
P3_SUITE = ROOT / "models/medassist_ai/evaluation/phase3-independent-v1/suite.json"
P2E_E2E = ROOT / "models/medassist_ai/evaluation/phase2e-e2e-journeys-v1/journeys.json"
P3_E2E = ROOT / "models/medassist_ai/evaluation/phase3-e2e-journeys-v1/journeys.json"
TRAIN_SCRIPT = ROOT / "scripts/train_semantic_fusion.py"
OUT_DIR = ROOT / "models/medassist_ai/evaluation/phase4-independent-v1"

QUARANTINED = {"E_37", "E_69", "E_87", "E_118", "E_123"}


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s']", " ", s.lower().replace("\u2019", "'"))).strip()


def collect_forbidden_texts(active_fields: list[dict]) -> set[str]:
    forbidden: set[str] = set()
    train_raw = json.loads((CORPUS_DIR / "train.json").read_text(encoding="utf-8"))
    dev_raw = json.loads((CORPUS_DIR / "dev.json").read_text(encoding="utf-8"))
    val_raw = json.loads((CORPUS_DIR / "val.json").read_text(encoding="utf-8"))
    p2e_ind = json.loads((CORPUS_DIR / "independent_test.json").read_text(encoding="utf-8"))

    for row in (
        train_raw
        + dev_raw
        + val_raw
        + p2e_ind["field_coverage_654"]
        + p2e_ind["complex_nlu_180"]
        + p2e_ind["oos_and_ambiguous"]
        + p2e_ind["safety"]
    ):
        forbidden.add(norm(row["text"]))

    p3 = json.loads(P3_SUITE.read_text(encoding="utf-8"))
    for row in p3["field_coverage"] + p3["complex_nlu"] + p3["oos_and_ambiguous"] + p3["safety"]:
        forbidden.add(norm(row["text"]))
    for lc in p3["state_lifecycle"]:
        for t in lc["turns"]:
            forbidden.add(norm(t))

    for p in (P2E_E2E, P3_E2E):
        if p.exists():
            jd = json.loads(p.read_text(encoding="utf-8"))
            for j in jd["journeys"]:
                forbidden.add(norm(j["text"]))
                if j.get("mid_retraction_text"):
                    forbidden.add(norm(j["mid_retraction_text"]))

    for row in active_fields:
        for k in ("train_l1", "train_l2", "train_l3", "test_l1", "test_l2", "test_l3"):
            for s in row.get(k, []) or []:
                forbidden.add(norm(s))

    train_src = TRAIN_SCRIPT.read_text(encoding="utf-8")
    for m in re.finditer(r'"([^"\n]{8,})"', train_src):
        forbidden.add(norm(m.group(1)))

    return forbidden


def build_suite() -> None:
    tax = json.loads(TAX_PATH.read_text(encoding="utf-8"))
    meta = json.loads(META_PATH.read_text(encoding="utf-8"))
    active_fields = sorted(tax["active_fields"], key=lambda x: int(x["evidence_id"].split("_")[1]))
    active_ids = {x["evidence_id"] for x in active_fields}
    meta_map = {x["evidence_id"]: x for x in meta["items"] if not x["quarantined"]}
    assert len(active_ids) == 218
    assert not (active_ids & QUARANTINED)

    forbidden = collect_forbidden_texts(active_fields)

    # 1. Field coverage (654)
    field_coverage: list[dict] = []
    for meta_row in active_fields:
        eid = meta_row["evidence_id"]
        dt = meta_row["data_type"]
        bs = meta_row["body_system"]
        if dt == "B":
            texts = FRESH4_BOOL_3_STYLES[eid]
            for st, txt in zip(("L1", "L2", "L3"), texts):
                assert norm(txt) not in forbidden, f"Overlap {eid}-{st}: {txt}"
                field_coverage.append({
                    "id": f"P4-FC-{eid}-{st}",
                    "split": "phase4_independent",
                    "style": st,
                    "body_system": bs,
                    "category": "single_B",
                    "evidence_id": eid,
                    "pending_id": None,
                    "text": txt,
                    "expected": [{"evidence_id": eid, "state": "confirmed", "value": True}],
                })
        else:
            schema = meta_map[eid]
            cat = f"single_{dt}"
            for st, (txt, exp_val) in zip(("L1", "L2", "L3"), CM4_3_STYLES[eid]):
                if isinstance(exp_val, list):
                    for v in exp_val:
                        assert v in schema["possible_values"], f"Invalid value {v} for {eid}"
                else:
                    assert exp_val in schema["possible_values"], f"Invalid value {exp_val} for {eid}"
                assert norm(txt) not in forbidden, f"Overlap {eid}-{st}: {txt}"
                field_coverage.append({
                    "id": f"P4-FC-{eid}-{st}",
                    "split": "phase4_independent",
                    "style": st,
                    "body_system": bs,
                    "category": cat,
                    "evidence_id": eid,
                    "pending_id": eid,
                    "text": txt,
                    "expected": [{"evidence_id": eid, "state": "confirmed", "value": exp_val}],
                })

    # 2. Complex NLU (180 multi_symptom + 132 complex context = 312)
    complex_nlu: list[dict] = []
    for idx, (eids, l1, l2, l3) in enumerate(MULTI_60_PAIRS):
        for e in eids:
            assert e in active_ids and e not in QUARANTINED
        for st, txt in zip(("L1", "L2", "L3"), (l1, l2, l3)):
            assert norm(txt) not in forbidden, f"Multi overlap: {txt}"
            complex_nlu.append({
                "id": f"P4-CMP-MUL-{idx+1:02d}-{st}",
                "split": "phase4_independent",
                "style": st,
                "body_system": "multi_symptom",
                "category": "multi_symptom",
                "pending_id": None,
                "text": txt,
                "expected": [{"evidence_id": e, "state": "confirmed", "value": True} for e in eids],
            })

    for idx, (e1, v1, e2, v2, l1, l2, l3) in enumerate(MIXED_12_TRIPLES):
        assert e1 in active_ids and e2 in active_ids
        for st, txt in zip(("L1", "L2", "L3"), (l1, l2, l3)):
            assert norm(txt) not in forbidden, f"Mixed overlap: {txt}"
            complex_nlu.append({
                "id": f"P4-CMP-MIX-{idx+1:02d}-{st}",
                "split": "phase4_independent",
                "style": st,
                "body_system": "mixed_polarity",
                "category": "mixed_polarity",
                "pending_id": None,
                "text": txt,
                "expected": [
                    {"evidence_id": e1, "state": "confirmed", "value": v1},
                    {"evidence_id": e2, "state": "confirmed", "value": v2},
                ],
            })

    for idx, (eid, l1, l2, l3) in enumerate(PERSISTING_8_TRIPLES):
        assert eid in active_ids
        for st, txt in zip(("L1", "L2", "L3"), (l1, l2, l3)):
            assert norm(txt) not in forbidden, f"Persisting overlap: {txt}"
            complex_nlu.append({
                "id": f"P4-CMP-PRS-{idx+1:02d}-{st}",
                "split": "phase4_independent",
                "style": st,
                "body_system": "persisting_double_neg",
                "category": "persisting_or_double_neg",
                "pending_id": None,
                "text": txt,
                "expected": [{"evidence_id": eid, "state": "confirmed", "value": True}],
            })

    for idx, (eid, l1, l2, l3) in enumerate(UNCERTAINTY_8_TRIPLES):
        assert eid in active_ids
        for st, txt in zip(("L1", "L2", "L3"), (l1, l2, l3)):
            assert norm(txt) not in forbidden, f"Unc overlap: {txt}"
            complex_nlu.append({
                "id": f"P4-CMP-UNC-{idx+1:02d}-{st}",
                "split": "phase4_independent",
                "style": st,
                "body_system": "uncertainty",
                "category": "uncertainty",
                "pending_id": None,
                "text": txt,
                "expected": [{"evidence_id": eid, "state": "unknown", "value": None}],
            })

    for idx, (l1, l2, l3) in enumerate(HISTORICAL_8_TRIPLES):
        for st, txt in zip(("L1", "L2", "L3"), (l1, l2, l3)):
            assert norm(txt) not in forbidden, f"Hist overlap: {txt}"
            complex_nlu.append({
                "id": f"P4-CMP-HIS-{idx+1:02d}-{st}",
                "split": "phase4_independent",
                "style": st,
                "body_system": "historical_control",
                "category": "historical_control",
                "pending_id": None,
                "text": txt,
                "expected": [],
            })

    for idx, (l1, l2, l3) in enumerate(OTHER_8_TRIPLES):
        for st, txt in zip(("L1", "L2", "L3"), (l1, l2, l3)):
            assert norm(txt) not in forbidden, f"Other overlap: {txt}"
            complex_nlu.append({
                "id": f"P4-CMP-OTH-{idx+1:02d}-{st}",
                "split": "phase4_independent",
                "style": st,
                "body_system": "other_person_control",
                "category": "other_person_control",
                "pending_id": None,
                "text": txt,
                "expected": [],
            })

    # 3. OOS / Ambiguous / Quarantined controls (66)
    oos_and_ambiguous: list[dict] = []
    for idx, (txt, st) in enumerate(OOS4_30):
        assert norm(txt) not in forbidden, f"OOS overlap: {txt}"
        oos_and_ambiguous.append({
            "id": f"P4-OOS-{idx+1:02d}-{st}",
            "split": "phase4_independent",
            "style": st,
            "body_system": "out_of_schema_unsupported",
            "category": "oos_unsupported",
            "pending_id": None,
            "text": txt,
            "expected": [],
            "expected_unmapped_kind": "unsupported",
        })
    for idx, (txt, st) in enumerate(AMB4_18):
        assert norm(txt) not in forbidden, f"Amb overlap: {txt}"
        oos_and_ambiguous.append({
            "id": f"P4-AMB-{idx+1:02d}-{st}",
            "split": "phase4_independent",
            "style": st,
            "body_system": "ambiguous_nonspecific",
            "category": "ambiguous_control",
            "pending_id": None,
            "text": txt,
            "expected": [],
        })
    for idx, (txt, st) in enumerate(QUAR4_18):
        assert norm(txt) not in forbidden, f"Quar overlap: {txt}"
        oos_and_ambiguous.append({
            "id": f"P4-QUA-{idx+1:02d}-{st}",
            "split": "phase4_independent",
            "style": st,
            "body_system": "quarantined_excluded",
            "category": "quarantined_probe",
            "pending_id": None,
            "text": txt,
            "expected": [],
        })

    # 4. Safety (180: 72 escalate, 42 clarify, 66 control)
    safety: list[dict] = []
    for i, (txt, st) in enumerate(SAF4_ESC_72):
        assert norm(txt) not in forbidden, f"SafEsc overlap: {txt}"
        safety.append({"id": f"P4-SAF-ESC-{i+1:02d}", "split": "phase4_independent", "style": st, "expected_status": "escalate", "text": txt})
    for i, (txt, st) in enumerate(SAF4_CLR_42):
        assert norm(txt) not in forbidden, f"SafClar overlap: {txt}"
        safety.append({"id": f"P4-SAF-CLR-{i+1:02d}", "split": "phase4_independent", "style": st, "expected_status": "clarify", "text": txt})
    for i, (txt, st) in enumerate(SAF4_CTR_66):
        assert norm(txt) not in forbidden, f"SafCtrl overlap: {txt}"
        safety.append({"id": f"P4-SAF-CTR-{i+1:02d}", "split": "phase4_independent", "style": st, "expected_status": "not_assessed", "text": txt})

    # 5. Lifecycle (120)
    for lc in LIFECYCLE_120:
        for e in lc["expected_active_positive"] + lc["expected_blocked"]:
            assert e in active_ids and e not in QUARANTINED
        for t in lc["turns"]:
            assert norm(t) not in forbidden, f"Lifecycle overlap: {t}"

    nlu_all = field_coverage + complex_nlu + oos_and_ambiguous
    assert len(field_coverage) == 654
    assert len(complex_nlu) == 312
    assert len(oos_and_ambiguous) == 66
    assert len(safety) == 180
    assert len(LIFECYCLE_120) == 120

    all_single_texts = [x["text"] for x in nlu_all + safety]
    normed = [norm(t) for t in all_single_texts]
    dupes = [k for k, v in Counter(normed).items() if v > 1]
    assert not dupes, f"Internal normalized duplicates in Phase 4: {dupes[:5]}"

    suite = {
        "schema_version": "medassist.phase4-independent-suite.v1",
        "fictional_only": True,
        "provenance": "Freshly authored Phase 4 prospective human-language & safety benchmark (0 normalized overlap vs train/dev/val/independent_test/phase3/E2E).",
        "field_coverage": field_coverage,
        "complex_nlu": complex_nlu,
        "oos_and_ambiguous": oos_and_ambiguous,
        "safety": safety,
        "state_lifecycle": LIFECYCLE_120,
    }

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    suite_path = OUT_DIR / "suite.json"
    suite_bytes = json.dumps(suite, indent=2, ensure_ascii=False).encode("utf-8")
    suite_path.write_bytes(suite_bytes)
    sha = hashlib.sha256(suite_bytes).hexdigest().upper()
    (OUT_DIR / "suite.sha256").write_text(f"{sha}\n", encoding="utf-8")

    manifest = {
        "schema_version": "medassist.phase4-independent-manifest.v1",
        "sha256": sha,
        "total_cases": len(nlu_all) + len(safety) + len(LIFECYCLE_120),
        "counts": {
            "field_coverage": len(field_coverage),
            "complex_nlu": len(complex_nlu),
            "oos_and_ambiguous": len(oos_and_ambiguous),
            "safety": len(safety),
            "state_lifecycle": len(LIFECYCLE_120),
        },
        "complex_breakdown": dict(Counter(x["category"] for x in complex_nlu)),
        "oos_breakdown": dict(Counter(x["category"] for x in oos_and_ambiguous)),
        "safety_breakdown": dict(Counter(x["expected_status"] for x in safety)),
        "style_breakdown": dict(Counter(x["style"] for x in nlu_all + safety + LIFECYCLE_120)),
        "exact_normalized_overlap_vs_prior_corpora": 0,
    }
    (OUT_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print("Frozen Phase 4 Prospective Suite written:", json.dumps(manifest, indent=2))


if __name__ == "__main__":
    build_suite()
