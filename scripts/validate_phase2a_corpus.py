# -*- coding: utf-8 -*-
"""
Phase 2A Corpus & Baseline Validation Utility.
Validates existing taxonomy & split files without modifying or regenerating any dataset:
  - 218 active evidence fields + 5 quarantined exclusions
  - Partition sizes (train, dev, val, independent_test)
  - Style (L1/L2/L3), body system, and category counts
  - Within-split exact/normalized duplicates and cross-split leakage into independent_test
  - Label consistency & known synthetic template anomalies (documented honestly)
"""
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TAX_PATH = ROOT / "models/medassist_ai/docs/symptom-taxonomy-v3.json"
CORPUS_DIR = ROOT / "models/medassist_ai/evaluation/human-language-corpus-v1"
OUT_PATH = ROOT / "docs/evaluation/medassist-phase2a-validation-report.json"
QUARANTINED = {"E_69", "E_37", "E_118", "E_123", "E_87"}


def norm_text(t: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]+", " ", t.lower())).strip()


def main():
    tax = json.loads(TAX_PATH.read_text(encoding="utf-8"))
    active_ids = {d["evidence_id"] for d in tax["active_fields"]}
    assert len(active_ids) == 218
    assert not (active_ids & QUARANTINED)

    train = json.loads((CORPUS_DIR / "train.json").read_text(encoding="utf-8"))
    dev = json.loads((CORPUS_DIR / "dev.json").read_text(encoding="utf-8"))
    val = json.loads((CORPUS_DIR / "val.json").read_text(encoding="utf-8"))

    ind_bytes = (CORPUS_DIR / "independent_test.json").read_bytes()
    ind_sha_actual = hashlib.sha256(ind_bytes).hexdigest()
    ind_sha_expected = (CORPUS_DIR / "independent_test.sha256").read_text(encoding="utf-8").strip()
    assert ind_sha_actual == ind_sha_expected, "independent_test SHA mismatch"
    ind = json.loads(ind_bytes.decode("utf-8"))

    ind_nlu = ind["field_coverage_654"] + ind["complex_nlu_180"] + ind["oos_and_ambiguous"]
    ind_all_count = len(ind_nlu) + len(ind["safety"]) + len(ind["state_lifecycle"])

    splits = {"train": train, "dev": dev, "val": val, "independent_test_nlu": ind_nlu}

    split_summary = {}
    for name, items in splits.items():
        norms = [norm_text(x["text"]) for x in items]
        norm_counts = Counter(norms)
        dups = sum(c - 1 for c in norm_counts.values() if c > 1)
        covered_fields = {
            o["evidence_id"]
            for x in items
            for o in x.get("expected", [])
            if o["evidence_id"] in active_ids
        } | {x["evidence_id"] for x in items if x.get("evidence_id") in active_ids}
        quarantined_expected = [
            x["id"] for x in items if any(o["evidence_id"] in QUARANTINED for o in x.get("expected", []))
        ]
        # Label sanity: placeholder expected vs explicit value in C/M dev/val & L3 HST/OTH artifact count
        cm_items = [x for x in items if x.get("category") in ("single_C", "single_M")]
        cm_placeholder_suspects = sum(
            1 for x in cm_items
            if (x["category"] == "single_C" and x["expected"] and x["expected"][0]["value"] in (5, "V_9", "V_12", "V_157") and name in ("train", "dev", "val"))
            or (x["category"] == "single_M" and x["expected"] and x["expected"][0]["value"] in (["V_123"], ["V_181"]) and name in ("train", "dev", "val"))
        )
        broken_l3_concat = sum(
            1 for x in items
            if x.get("category") in ("historical_control", "other_person_control") and "., " in x["text"]
        )
        split_summary[name] = {
            "count": len(items),
            "unique_normalized_texts": len(norm_counts),
            "within_split_normalized_duplicates": dups,
            "active_fields_covered": len(covered_fields),
            "quarantined_expected_count": len(quarantined_expected),
            "styles": dict(Counter(x["style"] for x in items)),
            "categories": dict(Counter(x["category"] for x in items)),
            "cm_items_count": len(cm_items),
            "cm_generic_expected_labels": cm_placeholder_suspects,
            "synthetic_period_comma_concat_artifacts": broken_l3_concat,
        }

    # Cross-split leakage checks (only check NLU overlap counts without printing independent_test items)
    train_norms = {norm_text(x["text"]) for x in train}
    dev_norms = {norm_text(x["text"]) for x in dev}
    val_norms = {norm_text(x["text"]) for x in val}
    ind_norms = {norm_text(x["text"]) for x in ind_nlu}

    overlap = {
        "train_vs_dev": len(train_norms & dev_norms),
        "train_vs_val": len(train_norms & val_norms),
        "dev_vs_val": len(dev_norms & val_norms),
        "train_vs_independent_test": len(train_norms & ind_norms),
        "dev_vs_independent_test": len(dev_norms & ind_norms),
        "val_vs_independent_test": len(val_norms & ind_norms),
    }

    report = {
        "schema_version": "medassist.phase2a-validation.v1",
        "taxonomy": {
            "total_ddxplus_definitions": tax["total_ddxplus_definitions"],
            "active_count": tax["active_count"],
            "active_symptoms_count": tax["active_symptoms_count"],
            "active_antecedents_count": tax["active_antecedents_count"],
            "quarantined_ids": tax["quarantined_ids"],
            "body_system_distribution": tax["system_distribution"],
        },
        "corpus_totals": {
            "train": len(train),
            "dev": len(dev),
            "val": len(val),
            "independent_test_total": ind_all_count,
            "independent_test_breakdown": {
                "field_coverage_654": len(ind["field_coverage_654"]),
                "complex_nlu_180": len(ind["complex_nlu_180"]),
                "oos_and_ambiguous": len(ind["oos_and_ambiguous"]),
                "safety": len(ind["safety"]),
                "state_lifecycle": len(ind["state_lifecycle"]),
            },
            "grand_total_all_splits": len(train) + len(dev) + len(val) + ind_all_count,
            "independent_test_sha256": ind_sha_actual,
        },
        "splits": split_summary,
        "cross_split_normalized_overlap": overlap,
    }
    OUT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
