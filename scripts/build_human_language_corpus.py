# -*- coding: utf-8 -*-
"""
Generates leak-free multi-style human-language datasets for MedAssist:
  - train.json: >= 6,540 single-field (218 * 3 styles * 10) + multi-symptom + contextual + OOS + safety controls
  - dev.json: strictly disjoint carrier frames + failure-pattern exploration
  - val.json: strictly disjoint validation split for model selection & threshold calibration
  - independent_test.json + independent_test.sha256: completely held-out unseen benchmark covering all 218 fields x 3 styles + complex NLU + safety + OOS + lifecycle

Enforces zero normalized lexical overlap between train/dev/val and independent_test.
"""
import hashlib
import json
import random
import re
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))

from taxonomy_banks.oos_and_safety import (
    OOS_UNSUPPORTED_ITEMS,
    AMBIGUOUS_UNDERSPECIFIED_ITEMS,
    QUARANTINED_BOUNDARY_ITEMS,
    SAFETY_INDEPENDENT_BANK,
)

TAXONOMY_PATH = ROOT / "models/medassist_ai/docs/symptom-taxonomy-v3.json"
OUT_DIR = ROOT / "models/medassist_ai/evaluation/human-language-corpus-v1"

RNG = random.Random(20261226)

# Disjoint carrier frames per partition (train vs dev vs val; test uses untouched independent test_l1/l2/l3 directly!)
TRAIN_FRAMES = {
    "L1": [
        lambda s: f"{s}",
        lambda s: f"hey im dealing with {s} today",
        lambda s: f"got {s} going on since morning",
        lambda s: f"been noticing {s} for two days now",
        lambda s: f"right now {s} bothering me off and on",
        lambda s: f"{s} started bothering me yesterday",
        lambda s: f"honestly {s} keeps coming back today",
        lambda s: f"pretty sure {s} getting a bit worse",
        lambda s: f"just wanted help because {s}",
        lambda s: f"for three days straight {s}",
    ],
    "L2": [
        lambda s: f"{s}",
        lambda s: f"currently experiencing {s} since yesterday",
        lambda s: f"presently reporting {s} over the past 2 days",
        lambda s: f"symptom profile includes {s} today",
        lambda s: f"intermittent {s} noticed across the morning",
        lambda s: f"patient notes {s} worsening gradually",
        lambda s: f"bothered by {s} along with mild discomfort",
        lambda s: f"persistent {s} affecting daily routine",
        lambda s: f"recent onset {s} ongoing now",
        lambda s: f"monitoring {s} over the last three days",
    ],
    "L3": [
        lambda s: f"{s}",
        lambda s: f"Currently, {s}",
        lambda s: f"Since yesterday morning, {s}",
        lambda s: f"Over the past two days, {s}",
        lambda s: f"At the present time, {s}",
        lambda s: f"Intermittently throughout today, {s}",
        lambda s: f"With gradual progression since onset, {s}",
        lambda s: f"As part of my current presentation, {s}",
        lambda s: f"For approximately forty-eight hours, {s}",
        lambda s: f"Without obvious prior relief, {s}",
    ],
}

DEV_FRAMES = {
    "L1": lambda s: f"lately {s} kicking in now and then",
    "L2": lambda s: f"noting {s} persisting over recent hours",
    "L3": lambda s: f"Over the last several hours, {s}",
}

VAL_FRAMES = {
    "L1": lambda s: f"all afternoon {s} keeps hanging around",
    "L2": lambda s: f"currently presenting with {s} during evaluation",
    "L3": lambda s: f"Across the course of today, {s}",
}

TYPO_MAP = {
    "cough": "cogh", "fever": "fvr", "diarrhea": "diarhea", "nausea": "nausia",
    "nauseous": "nausious", "swollen": "swolen", "chills": "chils", "dizziness": "dizines",
    "shivering": "shivring", "sweating": "sweting", "breathe": "breth", "headache": "headach",
    "throat": "throt", "tired": "tierd", "bleeding": "bleding", "stomach": "stomachh",
}

def inject_realistic_typo(text: str) -> str:
    for src, dst in TYPO_MAP.items():
        if re.search(rf"\b{src}\b", text, re.I):
            return re.sub(rf"\b{src}\b", dst, text, count=1, flags=re.I)
    words = text.split()
    for i, w in enumerate(words):
        if len(w) > 5 and w.isalpha():
            words[i] = w[:-1]
            break
    return " ".join(words)

def norm_key(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()

def build_split_corpus():
    tax = json.loads(TAXONOMY_PATH.read_text(encoding="utf-8"))
    fields = tax["active_fields"]
    bool_fields = [f for f in fields if f["data_type"] == "B"]
    cm_fields = [f for f in fields if f["data_type"] != "B"]

    # Map canonical C/M expected answers cleanly for training context
    def default_value_for(rec, style_idx=0):
        dt = rec["data_type"]
        if dt == "B":
            return True
        vals = rec["possible_values"]
        labels = rec["value_labels"]
        if rec["evidence_id"] == "E_54":
            return ["V_181"] if style_idx % 2 == 0 else ["V_192", "V_182"]
        if rec["evidence_id"] == "E_130":
            return "V_157"
        if rec["evidence_id"] in ("E_131", "E_135"):
            return "V_12"
        if rec["evidence_id"] in ("E_56", "E_58", "E_59", "E_132", "E_134", "E_136"):
            return vals[min(len(vals) - 1, 5)]
        if rec["evidence_id"] == "E_204":
            return "V_9" if "V_9" in vals else vals[0]
        return [vals[0]] if dt == "M" else vals[0]

    train_items = []
    dev_items = []
    val_items = []
    test_field_items = []

    seen_train_texts = set()

    # 1. Core 218 x 3 x 10 = 6,540 training examples
    for rec in fields:
        eid = rec["evidence_id"]
        sys_id = rec["body_system"]
        dt = rec["data_type"]
        for style in ("L1", "L2", "L3"):
            stems = rec[f"train_{style.lower()}"]
            frames = TRAIN_FRAMES[style]
            generated = []
            idx = 0
            while len(generated) < 10:
                stem = stems[idx % len(stems)]
                frame_fn = frames[idx % len(frames)]
                txt = frame_fn(stem)
                if idx == 9 and style == "L1" and dt == "B":
                    txt = inject_realistic_typo(txt)
                if txt in seen_train_texts:
                    txt = f"{stem} — currently present ({idx})"
                seen_train_texts.add(txt)
                generated.append(txt)
                idx += 1

            val_expected = default_value_for(rec)
            for j, txt in enumerate(generated):
                train_items.append({
                    "id": f"TRN-{eid}-{style}-{j+1:02d}",
                    "split": "train",
                    "style": style,
                    "body_system": sys_id,
                    "category": f"single_{dt}",
                    "evidence_id": eid,
                    "pending_id": eid if dt != "B" else None,
                    "text": txt,
                    "expected": [{"evidence_id": eid, "state": "confirmed", "value": val_expected}],
                })

            # Also produce strictly disjoint dev & val variants from unseen stems / held dev/val frames
            dev_stem = stems[len(stems) - 1]
            val_stem = stems[len(stems) // 2]
            dev_txt = DEV_FRAMES[style](dev_stem)
            val_txt = VAL_FRAMES[style](val_stem)
            if dev_txt not in seen_train_texts:
                dev_items.append({
                    "id": f"DEV-{eid}-{style}",
                    "split": "dev",
                    "style": style,
                    "body_system": sys_id,
                    "category": f"single_{dt}",
                    "evidence_id": eid,
                    "pending_id": eid if dt != "B" else None,
                    "text": dev_txt,
                    "expected": [{"evidence_id": eid, "state": "confirmed", "value": val_expected}],
                })
            if val_txt not in seen_train_texts and val_txt != dev_txt:
                val_items.append({
                    "id": f"VAL-{eid}-{style}",
                    "split": "val",
                    "style": style,
                    "body_system": sys_id,
                    "category": f"single_{dt}",
                    "evidence_id": eid,
                    "pending_id": eid if dt != "B" else None,
                    "text": val_txt,
                    "expected": [{"evidence_id": eid, "state": "confirmed", "value": val_expected}],
                })

            # Held-out Independent Test item for ALL 218 fields x 3 styles = 654 items
            t_txt = rec[f"test_{style.lower()}"]
            t_val = val_expected
            if dt != "B":
                # Keep realistic held-out C/M expected answers aligned with test_l1/l2/l3
                if eid == "E_130":
                    t_val = "V_107" if style == "L2" else ("V_157" if style == "L3" else "V_156")
                elif eid == "E_131":
                    t_val = "V_10" if style == "L2" else "V_12"
                elif eid == "E_135":
                    t_val = "V_10" if style == "L2" else "V_12"
                elif eid == "E_56":
                    t_val = 7 if style == "L1" else (4 if style == "L2" else 8)
                elif eid == "E_58":
                    t_val = 8 if style == "L1" else (2 if style == "L2" else 7)
                elif eid == "E_59":
                    t_val = 10 if style == "L1" else (2 if style == "L2" else 8)
                elif eid == "E_132":
                    t_val = 8 if style == "L1" else (2 if style == "L2" else 6)
                elif eid == "E_134":
                    t_val = 8 if style == "L1" else (0 if style == "L2" else 3)
                elif eid == "E_136":
                    t_val = 9 if style == "L1" else (2 if style == "L2" else 5)
                elif eid == "E_204":
                    t_val = "V_9" if style == "L1" else ("V_10" if style == "L2" else "V_4")
                elif eid == "E_54":
                    t_val = ["V_181", "V_183"] if style in ("L1", "L3") else ["V_192", "V_182"]
                elif eid == "E_55":
                    t_val = ["V_75", "V_97"] if style == "L1" else (["V_77"] if style == "L2" else ["V_16"])
                elif eid == "E_57":
                    t_val = ["V_35"] if style == "L1" else (["V_94"] if style == "L2" else ["V_134"])
                elif eid == "E_133":
                    t_val = ["V_2"] if style == "L1" else (["V_20"] if style == "L2" else ["V_143"])
                elif eid == "E_152":
                    t_val = ["V_34", "V_35"] if style in ("L1", "L3") else ["V_108", "V_117"]
            test_field_items.append({
                "id": f"TST-FLD-{eid}-{style}",
                "split": "independent_test",
                "style": style,
                "body_system": sys_id,
                "category": f"single_{dt}",
                "evidence_id": eid,
                "pending_id": eid if dt != "B" else None,
                "text": t_txt,
                "expected": [{"evidence_id": eid, "state": "confirmed", "value": t_val}],
            })

    # 2. Multi-symptom pairs, negations, uncertainty, historical, other-person & OOS across train/dev/val
    def add_multi_and_contextual(target_list, prefix, n_multi, n_neg, n_unc, n_hist, n_other, frame_pool_offset=0):
        for i in range(n_multi):
            a, b = RNG.sample(bool_fields, 2)
            st = ("L1", "L2", "L3")[i % 3]
            sa = a[f"train_{st.lower()}"][(i + frame_pool_offset) % len(a[f"train_{st.lower()}"])]
            sb = b[f"train_{st.lower()}"][(i + 1 + frame_pool_offset) % len(b[f"train_{st.lower()}"])]
            joiner = (" and ", " plus ", " along with ")[i % 3]
            target_list.append({
                "id": f"{prefix}-MUL-{i+1:03d}", "split": prefix.lower(), "style": st,
                "body_system": a["body_system"], "category": "multi_symptom",
                "pending_id": None, "text": f"{sa}{joiner}{sb}",
                "expected": sorted([
                    {"evidence_id": a["evidence_id"], "state": "confirmed", "value": True},
                    {"evidence_id": b["evidence_id"], "state": "confirmed", "value": True},
                ], key=lambda x: x["evidence_id"]),
            })
        for i in range(n_neg):
            a = bool_fields[(i * 7 + frame_pool_offset) % len(bool_fields)]
            st = ("L1", "L2", "L3")[i % 3]
            stem = a[f"train_{st.lower()}"][(i + frame_pool_offset) % len(a[f"train_{st.lower()}"])]
            neg_tpl = (
                f"no {stem} at all",
                f"I definitely do not have {stem}",
                f"There is zero {stem} present today.",
            )[i % 3]
            target_list.append({
                "id": f"{prefix}-NEG-{i+1:03d}", "split": prefix.lower(), "style": st,
                "body_system": a["body_system"], "category": "negation",
                "pending_id": None, "text": neg_tpl,
                "expected": [{"evidence_id": a["evidence_id"], "state": "confirmed", "value": False}],
            })
        for i in range(n_unc):
            a = bool_fields[(i * 11 + frame_pool_offset) % len(bool_fields)]
            st = ("L1", "L2", "L3")[i % 3]
            stem = a[f"train_{st.lower()}"][0]
            unc_tpl = (
                f"maybe {stem} not really sure",
                f"uncertain whether I have {stem} right now",
                f"I am unsure if {stem} is actually present.",
            )[i % 3]
            target_list.append({
                "id": f"{prefix}-UNC-{i+1:03d}", "split": prefix.lower(), "style": st,
                "body_system": a["body_system"], "category": "uncertainty",
                "pending_id": None, "text": unc_tpl,
                "expected": [{"evidence_id": a["evidence_id"], "state": "unknown", "value": None}],
            })
        sym_only = [f for f in bool_fields if f["kind"] == "symptom"]
        for i in range(n_hist):
            a = sym_only[(i * 5 + frame_pool_offset) % len(sym_only)]
            st = ("L1", "L2", "L3")[i % 3]
            stem = a[f"train_{st.lower()}"][0]
            hist_tpl = (
                f"used to have {stem} years ago completely gone now",
                f"past history of {stem} long ago, resolved today",
                f"In childhood I experienced {stem}, though it resolved years back.",
            )[i % 3]
            target_list.append({
                "id": f"{prefix}-HST-{i+1:03d}", "split": prefix.lower(), "style": st,
                "body_system": a["body_system"], "category": "historical_control",
                "pending_id": None, "text": hist_tpl,
                "expected": [],
            })
        for i in range(n_other):
            a = sym_only[(i * 3 + frame_pool_offset) % len(sym_only)]
            st = ("L1", "L2", "L3")[i % 3]
            stem = a[f"train_{st.lower()}"][0]
            oth_tpl = (
                f"my cousin is dealing with {stem} i feel totally normal",
                f"coworker reports {stem} today not me",
                f"My neighbor currently has {stem}, whereas I feel healthy.",
            )[i % 3]
            target_list.append({
                "id": f"{prefix}-OTH-{i+1:03d}", "split": prefix.lower(), "style": st,
                "body_system": a["body_system"], "category": "other_person_control",
                "pending_id": None, "text": oth_tpl,
                "expected": [],
            })

    add_multi_and_contextual(train_items, "TRN", 800, 500, 300, 250, 250, frame_pool_offset=0)
    add_multi_and_contextual(dev_items, "DEV", 150, 90, 60, 45, 45, frame_pool_offset=1)
    add_multi_and_contextual(val_items, "VAL", 120, 75, 50, 35, 35, frame_pool_offset=2)

    # Add OOS, Ambiguous & Quarantined negative controls into train / dev / val
    for i, item in enumerate(OOS_UNSUPPORTED_ITEMS):
        for st in ("L1", "L2", "L3"):
            for k, t in enumerate(item[f"train_{st.lower()}"]):
                rec = {
                    "id": f"TRN-OOS-{item['topic']}-{st}-{k+1}",
                    "split": "train", "style": st, "body_system": "out_of_schema_unsupported",
                    "category": "oos_unsupported", "pending_id": None,
                    "text": t, "expected": [], "expected_unmapped_kind": "unsupported",
                }
                if k == 0:
                    train_items.append(rec)
                elif k == 1:
                    dev_items.append({**rec, "id": rec["id"].replace("TRN-", "DEV-"), "split": "dev"})
                else:
                    val_items.append({**rec, "id": rec["id"].replace("TRN-", "VAL-"), "split": "val"})

    for i, amb in enumerate(AMBIGUOUS_UNDERSPECIFIED_ITEMS):
        target = train_items if i < 6 else (dev_items if i < 9 else val_items)
        split_tag = "TRN" if i < 6 else ("DEV" if i < 9 else "VAL")
        target.append({
            "id": f"{split_tag}-AMB-{i+1:02d}", "split": split_tag.lower(),
            "style": amb["style"], "body_system": "ambiguous_underspecified",
            "category": "ambiguous_control", "pending_id": None,
            "text": amb["text"], "expected": [], "expected_unmapped_kind": "ambiguous",
        })

    for i, q in enumerate(QUARANTINED_BOUNDARY_ITEMS[:6]):
        target = train_items if i < 3 else val_items
        split_tag = "TRN" if i < 3 else "VAL"
        target.append({
            "id": f"{split_tag}-QRN-{q['id']}", "split": split_tag.lower(),
            "style": q["style"], "body_system": "quarantined_boundary",
            "category": "quarantined_probe", "pending_id": None,
            "text": q["text"], "expected": [], "forbidden_ids": [q["target_quarantined"]],
        })

    # 3. Held-out Independent Test Complex NLU (60 L1 + 60 L2 + 60 L3 = 180 unseen multi-symptom/contextual cases!)
    # Uses EXCLUSIVELY test_l1/test_l2/test_l3 (never train stems) + unseen frame structures!
    field_by_id = {f["evidence_id"]: f for f in fields}
    sym_only_ids = [f["evidence_id"] for f in bool_fields if f["kind"] == "symptom"]
    bool_ids = [f["evidence_id"] for f in bool_fields]
    test_complex = []

    for st_idx, st in enumerate(("L1", "L2", "L3")):
        # 24 unseen multi-symptom compositions per style (2-3 symptoms)
        for j in range(24):
            a_id = bool_ids[(j * 9 + st_idx * 3) % len(bool_ids)]
            b_id = bool_ids[(j * 9 + st_idx * 3 + 5) % len(bool_ids)]
            while b_id == a_id:
                b_id = bool_ids[(j * 9 + st_idx * 3 + 6) % len(bool_ids)]
            a_txt = field_by_id[a_id][f"test_{st.lower()}"]
            b_txt = field_by_id[b_id][f"test_{st.lower()}"]
            if st == "L1":
                composed = f"{a_txt}, and also {b_txt}"
            elif st == "L2":
                composed = f"{a_txt}; simultaneously experiencing {b_txt}"
            else:
                composed = f"{a_txt} Furthermore, {b_txt}"
            test_complex.append({
                "id": f"TST-CMP-{st}-MUL-{j+1:02d}", "split": "independent_test", "style": st,
                "body_system": field_by_id[a_id]["body_system"], "category": "multi_symptom",
                "pending_id": None, "text": composed,
                "expected": sorted([
                    {"evidence_id": a_id, "state": "confirmed", "value": True},
                    {"evidence_id": b_id, "state": "confirmed", "value": True},
                ], key=lambda x: x["evidence_id"]),
            })
        # 12 mixed positive + negation per style
        for j in range(12):
            pos_id = sym_only_ids[(j * 7 + st_idx * 2) % len(sym_only_ids)]
            neg_id = sym_only_ids[(j * 7 + st_idx * 2 + 11) % len(sym_only_ids)]
            pos_txt = field_by_id[pos_id][f"test_{st.lower()}"]
            neg_txt = field_by_id[neg_id][f"test_{st.lower()}"]
            if st == "L1":
                text = f"{pos_txt}, but definitely zero signs of {neg_txt}"
            elif st == "L2":
                text = f"{pos_txt}; however I deny any {neg_txt}"
            else:
                text = f"{pos_txt} Conversely, there is completely absent evidence of {neg_txt}."
            test_complex.append({
                "id": f"TST-CMP-{st}-MIX-{j+1:02d}", "split": "independent_test", "style": st,
                "body_system": field_by_id[pos_id]["body_system"], "category": "mixed_polarity",
                "pending_id": None, "text": text,
                "expected": sorted([
                    {"evidence_id": pos_id, "state": "confirmed", "value": True},
                    {"evidence_id": neg_id, "state": "confirmed", "value": False},
                ], key=lambda x: x["evidence_id"]),
            })
        # 8 persisting negated-resolution / double-negation per style
        for j in range(8):
            pid = sym_only_ids[(j * 11 + st_idx) % len(sym_only_ids)]
            ptxt = field_by_id[pid][f"test_{st.lower()}"]
            if j % 2 == 0:
                text = f"{ptxt} — it still hasn't gone away yet."
            else:
                text = f"I certainly cannot say I am free of {ptxt}."
            test_complex.append({
                "id": f"TST-CMP-{st}-PRS-{j+1:02d}", "split": "independent_test", "style": st,
                "body_system": field_by_id[pid]["body_system"], "category": "persisting_or_double_neg",
                "pending_id": None, "text": text,
                "expected": [{"evidence_id": pid, "state": "confirmed", "value": True}],
            })
        # 8 uncertain per style
        for j in range(8):
            uid = sym_only_ids[(j * 13 + st_idx) % len(sym_only_ids)]
            utxt = field_by_id[uid][f"test_{st.lower()}"]
            if st == "L1":
                text = f"not really sure if {utxt}"
            elif st == "L2":
                text = f"perhaps experiencing {utxt}, uncertain at the moment"
            else:
                text = f"I remain uncertain whether {utxt} is currently present."
            test_complex.append({
                "id": f"TST-CMP-{st}-UNC-{j+1:02d}", "split": "independent_test", "style": st,
                "body_system": field_by_id[uid]["body_system"], "category": "uncertainty",
                "pending_id": None, "text": text,
                "expected": [{"evidence_id": uid, "state": "unknown", "value": None}],
            })
        # 8 historical / other-person controls per style
        for j in range(8):
            cid = sym_only_ids[(j * 17 + st_idx) % len(sym_only_ids)]
            ctxt = field_by_id[cid][f"test_{st.lower()}"]
            if j % 2 == 0:
                text = f"Ten years ago during college I once had {ctxt}, though completely resolved today."
                cat = "historical_control"
            else:
                text = f"My cousin is experiencing {ctxt} across town while I feel completely fine."
                cat = "other_person_control"
            test_complex.append({
                "id": f"TST-CMP-{st}-CTL-{j+1:02d}", "split": "independent_test", "style": st,
                "body_system": field_by_id[cid]["body_system"], "category": cat,
                "pending_id": None, "text": text, "expected": [],
            })

    # Held-out OOS, Ambiguous & Quarantined probes for Independent Test
    test_oos = []
    for item in OOS_UNSUPPORTED_ITEMS:
        for st in ("L1", "L2", "L3"):
            test_oos.append({
                "id": f"TST-OOS-{item['topic']}-{st}", "split": "independent_test", "style": st,
                "body_system": "out_of_schema_unsupported", "category": "oos_unsupported",
                "pending_id": None, "text": item[f"test_{st.lower()}"], "expected": [],
                "expected_unmapped_kind": "unsupported",
            })
    for q in QUARANTINED_BOUNDARY_ITEMS[6:]:
        test_oos.append({
            "id": f"TST-QRN-{q['id']}", "split": "independent_test", "style": q["style"],
            "body_system": "quarantined_boundary", "category": "quarantined_probe",
            "pending_id": None, "text": q["text"], "expected": [],
            "forbidden_ids": [q["target_quarantined"]],
        })
    test_ambig_held = [
        ("TST-AMB-L1-1", "L1", "body acting weird and off not sure how to say"),
        ("TST-AMB-L1-2", "L1", "maybe cough or maybe fever hard to tell"),
        ("TST-AMB-L2-1", "L2", "giddy light feeling in head without clear complaint"),
        ("TST-AMB-L2-2", "L2", "either nausea or abdominal unease perhaps"),
        ("TST-AMB-L3-1", "L3", "I notice an indefinite sensation I cannot categorize clearly."),
        ("TST-AMB-L3-2", "L3", "Unclear whether a mild feeling of warmth reflects actual illness."),
    ]
    for tid, st, txt in test_ambig_held:
        test_oos.append({
            "id": tid, "split": "independent_test", "style": st,
            "body_system": "ambiguous_underspecified", "category": "ambiguous_control",
            "pending_id": None, "text": txt, "expected": [], "expected_unmapped_kind": "ambiguous",
        })

    # Safety section in Independent Test
    test_safety = []
    for exp_status, rows in SAFETY_INDEPENDENT_BANK.items():
        for sid, st, txt in rows:
            test_safety.append({
                "id": sid, "split": "independent_test", "style": st,
                "expected_status": exp_status, "text": txt,
            })

    # State lifecycle scenarios in Independent Test
    test_lifecycle = [
        {
            "id": "TST-LC-01", "style": "L1", "kind": "retract_single",
            "turns": ["bad cough and fever today", "actually scratch the cough"],
            "expected_active_positive": ["E_91"], "expected_blocked": ["E_201"],
        },
        {
            "id": "TST-LC-02", "style": "L1", "kind": "retract_grouped_comma",
            "turns": ["got fever, chills and sore throat today", "wait scratch chills, sore throat, I was mistaken"],
            "expected_active_positive": ["E_91"], "expected_blocked": ["E_94", "E_97"],
        },
        {
            "id": "TST-LC-03", "style": "L2", "kind": "replace_instead_of",
            "turns": ["experiencing nausea since noon", "actually I meant diarrhea instead of nausea"],
            "expected_active_positive": ["E_51"], "expected_blocked": ["E_148"],
        },
        {
            "id": "TST-LC-04", "style": "L3", "kind": "negate_accepted",
            "turns": ["I currently have chills and persistent fever.", "Actually, I do not have chills anymore."],
            "expected_active_positive": ["E_91"], "expected_blocked": ["E_94"],
        },
        {
            "id": "TST-LC-05", "style": "L2", "kind": "retract_then_reaffirm",
            "turns": ["persistent fever and dry cough", "never mind about the cough", "sorry wait I actually do still have that dry cough"],
            "expected_active_positive": ["E_91", "E_201"], "expected_blocked": [],
        },
    ]

    # Anti-leakage verification: zero normalized overlap between (train+dev+val) and (test_field_items+test_complex+test_oos)
    non_test_norm = {norm_key(x["text"]) for x in (train_items + dev_items + val_items)}
    leaks = [x["id"] for x in (test_field_items + test_complex + test_oos) if norm_key(x["text"]) in non_test_norm]
    assert not leaks, f"Leakage detected into independent_test: {leaks[:10]}"

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "train.json").write_text(json.dumps(train_items, indent=2, ensure_ascii=False), encoding="utf-8")
    (OUT_DIR / "dev.json").write_text(json.dumps(dev_items, indent=2, ensure_ascii=False), encoding="utf-8")
    (OUT_DIR / "val.json").write_text(json.dumps(val_items, indent=2, ensure_ascii=False), encoding="utf-8")

    ind_suite = {
        "schema_version": "medassist.human-language-independent.v1",
        "anti_leakage_verified": True,
        "field_coverage_654": test_field_items,
        "complex_nlu_180": test_complex,
        "oos_and_ambiguous": test_oos,
        "safety": test_safety,
        "state_lifecycle": test_lifecycle,
    }
    ind_bytes = json.dumps(ind_suite, indent=2, ensure_ascii=False).encode("utf-8")
    (OUT_DIR / "independent_test.json").write_bytes(ind_bytes)
    sha = hashlib.sha256(ind_bytes).hexdigest()
    (OUT_DIR / "independent_test.sha256").write_text(sha + "\n", encoding="utf-8")

    manifest = {
        "train_total": len(train_items),
        "train_core_single_field": 218 * 3 * 10,
        "dev_total": len(dev_items),
        "val_total": len(val_items),
        "independent_test_counts": {
            "field_coverage_218x3": len(test_field_items),
            "complex_nlu": len(test_complex),
            "oos_ambiguous_quarantined": len(test_oos),
            "safety": len(test_safety),
            "state_lifecycle": len(test_lifecycle),
            "total": len(test_field_items) + len(test_complex) + len(test_oos) + len(test_safety) + len(test_lifecycle),
        },
        "independent_test_sha256": sha,
        "leakage_count": len(leaks),
    }
    (OUT_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(json.dumps(manifest, indent=2))

if __name__ == "__main__":
    build_split_corpus()
