# -*- coding: utf-8 -*-
"""Builds complete 223-field DDXPlus + Out-of-Schema symptom taxonomy across 10 body systems."""
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))

from taxonomy_banks.symptoms_part1 import SYMPTOMS_PART_1
from taxonomy_banks.symptoms_part2 import SYMPTOMS_PART_2
from taxonomy_banks.antecedents_part1 import ANTECEDENTS_PART_1
from taxonomy_banks.antecedents_part2 import ANTECEDENTS_PART_2
from taxonomy_banks.oos_and_safety import (
    OOS_UNSUPPORTED_ITEMS,
    AMBIGUOUS_UNDERSPECIFIED_ITEMS,
    QUARANTINED_BOUNDARY_ITEMS,
)

SOURCE_PATH = Path(r"C:\apip_research\ddxplus_v2\source\release_evidences.json")
OUT_JSON = ROOT / "models/medassist_ai/docs/symptom-taxonomy-v3.json"
OUT_MD = ROOT / "docs/evaluation/medassist-symptom-taxonomy.md"

QUARANTINED_IDS = {"E_69", "E_37", "E_118", "E_123", "E_87"}

BODY_SYSTEM_LABELS = {
    "respiratory_ent": "Respiratory, Airway & ENT",
    "cardiovascular": "Cardiovascular & Circulatory",
    "neurological_psychiatric": "Neurological, Sensory & Psychiatric",
    "gastrointestinal_hepatic": "Gastrointestinal & Hepatobiliary",
    "dermatological_allergic": "Dermatological, Mucosa & Allergic",
    "musculoskeletal": "Musculoskeletal & Pain",
    "genitourinary_reproductive": "Genitourinary, Renal & Obstetric",
    "ophthalmologic": "Ophthalmologic (Eye & Vision)",
    "constitutional_systemic": "Constitutional, Endocrine, Hematology & Infectious",
    "exposure_lifestyle_history": "Exposures, Habits, Medications & Living Context",
}

def main():
    raw = json.loads(SOURCE_PATH.read_text(encoding="utf-8"))
    all_active_banks = {}
    for bank in (SYMPTOMS_PART_1, SYMPTOMS_PART_2, ANTECEDENTS_PART_1, ANTECEDENTS_PART_2):
        overlap = set(all_active_banks) & set(bank)
        assert not overlap, f"Duplicate evidence IDs in banks: {overlap}"
        all_active_banks.update(bank)

    expected_active = {k for k in raw if k not in QUARANTINED_IDS}
    missing = expected_active - set(all_active_banks)
    extra = set(all_active_banks) - expected_active
    assert not missing, f"Missing active IDs from taxonomy banks: {sorted(missing)}"
    assert not extra, f"Unexpected IDs in taxonomy banks: {sorted(extra)}"
    assert len(all_active_banks) == 218

    records = []
    by_system = {sys_id: {"symptoms": [], "antecedents": []} for sys_id in BODY_SYSTEM_LABELS}
    for eid in sorted(all_active_banks, key=lambda x: int(x.split("_")[1])):
        src = raw[eid]
        meta = all_active_banks[eid]
        sys_id = meta["system"]
        assert sys_id in BODY_SYSTEM_LABELS, f"Unknown system {sys_id} on {eid}"
        actual_kind = "antecedent" if src.get("is_antecedent") else "symptom"
        assert meta["kind"] == actual_kind, f"Kind mismatch on {eid}: {meta['kind']} vs {actual_kind}"
        assert meta["data_type"] == src.get("data_type"), f"Type mismatch on {eid}"

        rec = {
            "evidence_id": eid,
            "kind": actual_kind,
            "data_type": src.get("data_type"),
            "body_system": sys_id,
            "question_en": src.get("question_en"),
            "canonical": meta["canonical"],
            "possible_values": src.get("possible-values", []),
            "value_labels": {k: v.get("en") for k, v in src.get("value_meaning", {}).items()},
            "train_l1": meta["train_l1"],
            "train_l2": meta["train_l2"],
            "train_l3": meta["train_l3"],
            "test_l1": meta["test_l1"],
            "test_l2": meta["test_l2"],
            "test_l3": meta["test_l3"],
        }
        records.append(rec)
        by_system[sys_id]["symptoms" if actual_kind == "symptom" else "antecedents"].append(eid)

    partially_supported = [
        {"concept": "pain_duration_onset", "handling": "Retained as unstructured duration context alongside confirmed E_53"},
        {"concept": "fever_exact_temperature", "handling": "Preserves numeric temperature without breaking sentence boundary; sets E_91 if febrile"},
        {"concept": "general_tiredness_sleep", "handling": "Clarifies unless matching E_89 (chronic unrefreshing) or E_88 (bedbound)"},
        {"concept": "isolated_vomit_denial", "handling": "Kept as unsupported unless matching E_211 (repeated vomiting) explicitly"},
        {"concept": "minor_gum_or_nose_bleed", "handling": "Distinguished from E_178 unusual bruising/bleeding or emergency hemorrhage"},
    ]

    taxonomy = {
        "schema_version": "medassist.symptom-taxonomy.v3",
        "total_ddxplus_definitions": len(raw),
        "active_count": len(records),
        "active_symptoms_count": sum(1 for r in records if r["kind"] == "symptom"),
        "active_antecedents_count": sum(1 for r in records if r["kind"] == "antecedent"),
        "quarantined_ids": sorted(QUARANTINED_IDS),
        "body_systems": BODY_SYSTEM_LABELS,
        "system_distribution": {
            k: {
                "label": BODY_SYSTEM_LABELS[k],
                "symptoms": len(v["symptoms"]),
                "antecedents": len(v["antecedents"]),
                "total": len(v["symptoms"]) + len(v["antecedents"]),
                "ids": v["symptoms"] + v["antecedents"],
            }
            for k, v in by_system.items()
        },
        "active_fields": records,
        "partially_supported_concepts": partially_supported,
        "out_of_schema_unsupported": OOS_UNSUPPORTED_ITEMS,
        "ambiguous_descriptions": AMBIGUOUS_UNDERSPECIFIED_ITEMS,
        "quarantined_probes": QUARANTINED_BOUNDARY_ITEMS,
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(taxonomy, indent=2, ensure_ascii=False), encoding="utf-8")

    md = [
        "# MedAssist Systematic Symptom & Antecedent Taxonomy (v3)",
        "",
        f"- **Total DDXPlus Schema Definitions Audited:** `{len(raw)}`",
        f"- **Supported Active Fields:** `{len(records)}` (`{taxonomy['active_symptoms_count']}` Symptoms + `{taxonomy['active_antecedents_count']}` Antecedents; `203` Boolean `B`, `15` Categorical/Multi-Choice `C`/`M`)",
        f"- **Quarantined Fields (Strictly Excluded):** `{', '.join(sorted(QUARANTINED_IDS))}`",
        f"- **Tracked Out-of-Schema Common Symptoms:** `{len(OOS_UNSUPPORTED_ITEMS)}` categories across 3 English styles",
        f"- **Tracked Ambiguous Expressions:** `{len(AMBIGUOUS_UNDERSPECIFIED_ITEMS)}` patterns",
        "",
        "## Coverage Across Human Body Systems",
        "",
        "| Body System | Symptoms | Antecedents | Total Active |",
        "| --- | ---: | ---: | ---: |",
    ]
    for sys_id, info in taxonomy["system_distribution"].items():
        md.append(f"| {info['label']} (`{sys_id}`) | {info['symptoms']} | {info['antecedents']} | {info['total']} |")
    md.extend([
        "",
        "## Coverage Boundaries",
        "- Unsupported symptoms (e.g., tinnitus, chronic hiccups, hair loss, dental molar pain, primary insomnia, halitosis, brittle nails, nocturnal calf cramps) remain explicitly classified as unsupported out-of-schema items without forced mapping into unrelated evidence IDs.",
        "- Partially supported temporal/quantitative qualifiers and unmapped details are retained cleanly in narrative context.",
    ])
    OUT_MD.write_text("\n".join(md) + "\n", encoding="utf-8")
    print(f"Taxonomy built: {len(records)} active fields across {len(by_system)} body systems; saved {OUT_JSON} and {OUT_MD}.")

if __name__ == "__main__":
    main()
