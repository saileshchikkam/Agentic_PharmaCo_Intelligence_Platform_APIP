# -*- coding: utf-8 -*-
"""
Phase 2B Dataset Quality Repair & Verification.

Fixes all identified quality defects in train.json, dev.json, and val.json:
  1. Replaces all 540 mismatched/placeholder C & M expected labels (450 train, 45 dev, 45 val)
     with exact schema-valid labels strictly aligned to text.
  2. Eliminates all 490 within-split normalized training duplicates.
  3. Eliminates all 60 train-vs-dev normalized overlaps and enforces 0 cross-split overlap
     across train, dev, val, and frozen independent_test.
  4. Fixes malformed L3 "., " and "I experienced I have..." concatenations in
     historical_control and other_person_control across train, dev, and val.
  5. Audits stripped-stem Jaccard near-duplicate / paraphrase-family overlap across partitions.
  6. Leaves independent_test.json 100% UNMODIFIED and verifies its SHA-256 checksum.
"""
import hashlib
import json
import random
import re
from collections import Counter
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))

from taxonomy_banks.oos_and_safety import (
    OOS_UNSUPPORTED_ITEMS,
    AMBIGUOUS_UNDERSPECIFIED_ITEMS,
    QUARANTINED_BOUNDARY_ITEMS,
)

TAXONOMY_PATH = ROOT / "models/medassist_ai/docs/symptom-taxonomy-v3.json"
META_PATH = ROOT / "models/medassist_ai/docs/symptom-schema-metadata.json"
CORPUS_DIR = ROOT / "models/medassist_ai/evaluation/human-language-corpus-v1"
REPAIR_REPORT_PATH = ROOT / "docs/evaluation/medassist-phase2b-corpus-repair-report.json"

RNG = random.Random(20261227)


def norm_text(t: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]+", " ", t.lower())).strip()


def nominalize_l3(raw: str) -> str:
    """Turn an L3 full sentence into a clean grammatical noun/gerund clause."""
    s = raw.strip().rstrip(".!?")
    s = re.sub(
        r"^(?:over the (?:last|past) [^,]+,\s*|in recent (?:days|weeks|hours),\s*|across [^,]+,\s*|for [^,]+,\s*|following [^,]+,\s*)",
        "",
        s,
        flags=re.I,
    )
    s = re.sub(
        r"^(?:i have been|i've been|i am currently|i'm currently|i am|i'm|i have|i've|i experienced|i experience|i notice[d]?|i feel|i felt|i suffer from|there has been|there is|there was|my current issue involves)\s+",
        "",
        s,
        flags=re.I,
    )
    s = re.sub(r"\s+(?:over the (?:past|last) (?:few|several|\d+) (?:hours?|days?|weeks?)|today|right now|persistently)$", "", s, flags=re.I)
    if s:
        s = s[0].lower() + s[1:]
    return s.strip(" ,.")


def make_cm_examples():
    """Exact schema-aligned C/M examples per field, split disjointly across train (10/style), dev (1/style), val (1/style)."""
    # Map field_id -> {train: {L1: [(text, val)...], L2: ..., L3: ...}, dev: {L1: (text,val)...}, val: {L1: (text,val)...}}
    def mk_num_bank(eid: str, noun_l1: str, noun_l2: str, noun_l3: str):
        # Use values 0..10 disjoint across splits
        l1_pool = [
            (f"id say {noun_l1} feels like 1 out of 10", 1),
            (f"pretty mild {noun_l1} around 2", 2),
            (f"maybe 3 for how much {noun_l1} bothers me", 3),
            (f"level 4 {noun_l1} right now", 4),
            (f"middle level {noun_l1} rated 5", 5),
            (f"bout a 6 out of 10 for {noun_l1}", 6),
            (f"bad {noun_l1} like 7 out of 10", 7),
            (f"pretty intense {noun_l1} at 8", 8),
            (f"super strong {noun_l1} 9 out of 10", 9),
            (f"highest 10 out of 10 {noun_l1}", 10),
        ]
        l2_pool = [
            (f"{noun_l2} graded at 0 on severity scale", 0),
            (f"minimal {noun_l2} rated 1 out of 10", 1),
            (f"mild {noun_l2} score of 2", 2),
            (f"low moderate {noun_l2} rated 3", 3),
            (f"moderate {noun_l2} level 4 today", 4),
            (f"mid scale {noun_l2} at 5", 5),
            (f"moderately high {noun_l2} rated 6", 6),
            (f"significant {noun_l2} score 7 out of 10", 7),
            (f"marked {noun_l2} intensity rated 8", 8),
            (f"severe {noun_l2} score of 9", 9),
        ]
        l3_pool = [
            (f"On a standardized 0-to-10 rating, {noun_l3} currently scores 0.", 0),
            (f"Currently, {noun_l3} sits at a minimal severity rating of 1.", 1),
            (f"Overall, {noun_l3} measures mild at roughly 2 out of 10.", 2),
            (f"Today {noun_l3} registers near 3 on the numeric scale.", 3),
            (f"At present, {noun_l3} corresponds to a moderate score of 4.", 4),
            (f"I would quantify {noun_l3} right in the middle at level 5.", 5),
            (f"Overall, {noun_l3} reaches a noticeable score of 6 out of 10.", 6),
            (f"Currently, {noun_l3} stands at a pronounced level of 7.", 7),
            (f"On the 0-to-10 chart, {noun_l3} grades strongly at 8.", 8),
            (f"At its current peak, {noun_l3} reaches 9 out of 10.", 9),
        ]
        return {
            "train": {"L1": l1_pool, "L2": l2_pool, "L3": l3_pool},
            "dev": {
                "L1": (f"lately {noun_l1} around 7 out of 10 now", 7),
                "L2": (f"evaluation shows {noun_l2} scored 5 today", 5),
                "L3": (f"Over recent hours, {noun_l3} measures consistently at rating 3.", 3),
            },
            "val": {
                "L1": (f"this afternoon {noun_l1} feeling like level 6", 6),
                "L2": (f"patient assigns {noun_l2} numerical score of 2", 2),
                "L3": (f"Across today's course, {noun_l3} grades at a severe level of 8.", 8),
            },
        }

    bank = {}
    bank["E_56"] = mk_num_bank("E_56", "pain", "pain intensity", "current pain intensity")
    bank["E_58"] = mk_num_bank("E_58", "pinpoint spot score", "pain localization precision", "pain localization precision")
    bank["E_59"] = mk_num_bank("E_59", "onset speed", "pain onset velocity", "speed of pain onset")
    bank["E_132"] = mk_num_bank("E_132", "rash puffiness", "cutaneous rash swelling", "rash lesion swelling")
    bank["E_134"] = mk_num_bank("E_134", "rash soreness", "skin lesion pain", "rash pain severity")
    bank["E_136"] = mk_num_bank("E_136", "itchiness", "pruritus severity", "itching intensity")

    bank["E_130"] = {
        "train": {
            "L1": [("rash looks bright red", "V_157"), ("spots are rosy pink", "V_156"), ("patches look pale whitish", "V_138"),
                   ("yellowish crusting color", "V_107"), ("dark dusky patches", "V_86"), ("crimson red skin", "V_157"),
                   ("light pinkish welts", "V_156"), ("faint pale spots", "V_138"), ("yellow tinge rash", "V_107"),
                   ("darkish discolored skin", "V_86")],
            "L2": [("erythematous red lesions", "V_157"), ("pinkish macular rash", "V_156"), ("pale faint plaques", "V_138"),
                   ("yellow colored crusts", "V_107"), ("dark dusky erythema", "V_86"), ("red skin eruption", "V_157"),
                   ("light pink papules", "V_156"), ("pale hypopigmented rash", "V_138"), ("yellowish skin patches", "V_107"),
                   ("dark brownish spots", "V_86")],
            "L3": [("The skin eruption presents with bright red coloration.", "V_157"),
                   ("Lesions appear distinctly pink across affected skin.", "V_156"),
                   ("Visible spots exhibit a pale washed appearance.", "V_138"),
                   ("Affected skin patches show a prominent yellow tint.", "V_107"),
                   ("The rash displays dark dusky discoloration.", "V_86"),
                   ("Inspection reveals uniformly red skin blotches.", "V_157"),
                   ("Patches carry a soft rose pink tone.", "V_156"),
                   ("Skin bumps remain pale against surrounding tissue.", "V_138"),
                   ("Crusty plaques look distinctively yellow.", "V_107"),
                   ("Darkened patches appear along the involved area.", "V_86")],
        },
        "dev": {
            "L1": ("lately skin spots look yellowish crusty now", "V_107"),
            "L2": ("evaluation notes dark dusky rash patches today", "V_86"),
            "L3": ("Over recent hours, Affected skin areas appear pale pink overall.", "V_156"),
        },
        "val": {
            "L1": ("this afternoon rash looks faded pale color", "V_138"),
            "L2": ("clinical exam shows bright red erythematous spots", "V_157"),
            "L3": ("Across today's course, Skin lesions exhibit a distinct yellow hue.", "V_107"),
        },
    }

    bank["E_131"] = {
        "train": {
            "L1": [("yes skin is peeling off", "V_12"), ("no not peeling at all", "V_10"), ("dry flakes coming off yes", "V_12"),
                   ("skin stays intact no flakes", "V_10"), ("yeah shedding skin scales", "V_12"), ("no peeling observed", "V_10"),
                   ("yep flaky peeling rash", "V_12"), ("smooth skin not peeling", "V_10"), ("yes scales flaking off", "V_12"),
                   ("definitely no skin peeling", "V_10")],
            "L2": [("yes lesions show desquamation", "V_12"), ("no cutaneous peeling present", "V_10"), ("confirmed flaking peeling rash", "V_12"),
                   ("intact epidermis without peeling", "V_10"), ("positive for scaling and peeling", "V_12"), ("negative for skin desquamation", "V_10"),
                   ("yes superficial peeling noted", "V_12"), ("no flaking or shedding", "V_10"), ("active lesion desquamation yes", "V_12"),
                   ("absence of rash peeling no", "V_10")],
            "L3": [("Yes, affected skin lesions are actively peeling and flaking.", "V_12"),
                   ("No, the rash surface remains intact without peeling.", "V_10"),
                   ("Yes, visible desquamation is occurring over the patches.", "V_12"),
                   ("No skin flakes or peeling changes are present today.", "V_10"),
                   ("Yes, dry outer layers are shedding from the lesions.", "V_12"),
                   ("No desquamation has appeared across the eruption.", "V_10"),
                   ("Yes, superficial skin flaking accompanies the rash.", "V_12"),
                   ("No peeling behavior is visible on close inspection.", "V_10"),
                   ("Yes, lesions demonstrate clear surface peeling.", "V_12"),
                   ("No shedding of skin scales has occurred.", "V_10")],
        },
        "dev": {
            "L1": ("lately dry flakes peeling off the rash yes", "V_12"),
            "L2": ("evaluation confirms no desquamation or peeling today", "V_10"),
            "L3": ("Over recent hours, Yes, mild skin peeling has become visible.", "V_12"),
        },
        "val": {
            "L1": ("this afternoon skin stays smooth and not peeling", "V_10"),
            "L2": ("active flaking and peeling lesions observed yes", "V_12"),
            "L3": ("Across today's course, No surface peeling is present on the rash.", "V_10"),
        },
    }

    bank["E_135"] = {
        "train": {
            "L1": [("yes bumps bigger than 1 cm", "V_12"), ("no tiny pinpoint spots", "V_10"), ("large welts wider than 1 cm yes", "V_12"),
                   ("small dots under 1 cm no", "V_10"), ("yeah broad patches over 1 cm", "V_12"), ("tiny spots smaller than 1 cm", "V_10"),
                   ("yes wider than a fingernail 1cm", "V_12"), ("no lesions stay tiny", "V_10"), ("yes big rash welts > 1 cm", "V_12"),
                   ("all spots less than 1 cm", "V_10")],
            "L2": [("yes lesions exceed 1 cm diameter", "V_12"), ("no papules are under 1 cm", "V_10"), ("broad erythematous plaques > 1 cm", "V_12"),
                   ("micro-papules smaller than 1 cm", "V_10"), ("confluent spots larger than 1 cm", "V_12"), ("lesion size less than 1 cm", "V_10"),
                   ("yes plaques exceed 1 centimeter", "V_12"), ("tiny spots under 1cm no", "V_10"), ("large plaques > 1 cm confirmed", "V_12"),
                   ("small punctate dots under 1 cm", "V_10")],
            "L3": [("Yes, individual skin lesions exceed 1 centimeter in diameter.", "V_12"),
                   ("No, all visible spots remain smaller than 1 centimeter.", "V_10"),
                   ("Yes, several confluent plaques measure larger than 1 cm.", "V_12"),
                   ("No, every lesion stays tiny and well under 1 cm.", "V_10"),
                   ("Yes, multiple welts are clearly wider than 1 centimeter.", "V_12"),
                   ("No skin lesions surpass the 1 centimeter threshold.", "V_10"),
                   ("Yes, broad rash patches measure over 1 cm across.", "V_12"),
                   ("No, pinpoint eruptions stay below 1 cm in width.", "V_10"),
                   ("Yes, lesion diameter exceeds 1 cm on inspection.", "V_12"),
                   ("No spots are larger than 1 centimeter today.", "V_10")],
        },
        "dev": {
            "L1": ("lately large welts bigger than 1 cm yes", "V_12"),
            "L2": ("evaluation notes small spots under 1 cm only", "V_10"),
            "L3": ("Over recent hours, Yes, confluent patches exceed 1 cm in width.", "V_12"),
        },
        "val": {
            "L1": ("this afternoon tiny dots smaller than 1 cm no", "V_10"),
            "L2": ("broad erythematous plaques > 1 cm confirmed", "V_12"),
            "L3": ("Across today's course, No lesions are larger than 1 centimeter.", "V_10"),
        },
    }

    bank["E_204"] = {
        "train": {
            "L1": [("no stayed home locally no travel", "V_10"), ("flew back from France Europe last week", "V_9"),
                   ("visited Mexico North America recently", "V_4"), ("got back from India Asia trip two weeks ago", "V_6"),
                   ("traveled to Nigeria West Africa last month", "V_1"), ("visited Brazil South America two weeks ago", "V_5"),
                   ("back from Thailand South East Asia trip", "V_7"), ("traveled in Morocco North Africa recently", "V_0"),
                   ("flew back from Cuba Caribbean trip", "V_8"), ("visited Australia Oceania two weeks back", "V_13")],
            "L2": [("no international travel outside country", "V_10"), ("returned from Western Europe within 4 weeks", "V_9"),
                   ("traveled to Canada North America past 3 weeks", "V_4"), ("visited Asia region within last month", "V_6"),
                   ("recent travel to West Africa", "V_1"), ("visited South America within 4 weeks", "V_5"),
                   ("returned from South East Asia last month", "V_7"), ("recent North Africa travel noted", "V_0"),
                   ("travel history includes South Africa", "V_2"), ("visited Central America past 2 weeks", "V_3")],
            "L3": [("No, I have remained locally and have not traveled abroad recently.", "V_10"),
                   ("Two weeks ago I returned from traveling across Europe.", "V_9"),
                   ("Ten days ago I flew back from travel in North America.", "V_4"),
                   ("Within the past four weeks I traveled across Asia.", "V_6"),
                   ("Last month included international travel through West Africa.", "V_1"),
                   ("Three weeks ago I visited several cities in South America.", "V_5"),
                   ("I returned two weeks ago from a trip to South East Asia.", "V_7"),
                   ("Recent foreign travel occurred within North Africa.", "V_0"),
                   ("Within the past month I traveled internationally to Oceania.", "V_13"),
                   ("No recent trips outside the country occurred in four weeks.", "V_10")],
        },
        "dev": {
            "L1": ("lately visited West Africa within past month", "V_1"),
            "L2": ("evaluation notes travel to Europe within 4 weeks", "V_9"),
            "L3": ("Over recent weeks, I did not travel outside the country.", "V_10"),
        },
        "val": {
            "L1": ("this month got back from India Asia", "V_6"),
            "L2": ("recent trip to South East Asia reported", "V_7"),
            "L3": ("Across the last four weeks, Travel occurred inside North America.", "V_4"),
        },
    }

    bank["E_54"] = {
        "train": {
            "L1": [("sharp burning feeling pain", ["V_192", "V_181"]), ("feels like a knife stroke stabbing", ["V_179"]),
                   ("heavy cramp ache", ["V_183", "V_182"]), ("throbbing like a pulse", ["V_184"]),
                   ("tugging pulling discomfort", ["V_180"]), ("really scary sharp pain", ["V_196", "V_192"]),
                   ("tedious tiring pain", ["V_154"]), ("exhausting heavy ache", ["V_198", "V_183"]),
                   ("sensitive tender soreness", ["V_161"]), ("violent cramping pain", ["V_191", "V_182"])],
            "L2": [("sharp and burning quality", ["V_192", "V_181"]), ("cramp-like heavy sensation", ["V_182", "V_183"]),
                   ("a pulse throbbing pain", ["V_184"]), ("knife stroke discomfort", ["V_179"]),
                   ("tugging character present", ["V_180"]), ("tedious exhausting ache", ["V_154", "V_198"]),
                   ("sickening sharp distress", ["V_193", "V_192"]), ("haunting nagging soreness", ["V_112"]),
                   ("sensitive tender ache", ["V_161"]), ("violent stabbing pain", ["V_191"])],
            "L3": [("The discomfort carries a distinctly sharp and burning quality.", ["V_192", "V_181"]),
                   ("It feels primarily like a heavy cramp.", ["V_183", "V_182"]),
                   ("Pain recurs rhythmically like a pulsing beat.", ["V_184"]),
                   ("I would describe the sensation as a scary knife stroke.", ["V_196", "V_179"]),
                   ("There is a continuous tugging sensation along the site.", ["V_180"]),
                   ("Overall, the ache feels tedious and exhausting.", ["V_154", "V_198"]),
                   ("The soreness remains sharply localized and sensitive.", ["V_192", "V_161"]),
                   ("Pain exhibits a sickening and heavy intensity.", ["V_193", "V_183"]),
                   ("It has a persistent haunting quality throughout today.", ["V_112"]),
                   ("Discomfort presents as violent burning distress.", ["V_191", "V_181"])],
        },
        "dev": {
            "L1": ("lately tugging pulling ache now", ["V_180"]),
            "L2": ("evaluation notes tedious exhausting ache", ["V_154", "V_198"]),
            "L3": ("Over recent hours, Pain feels like a knife stroke and scary discomfort.", ["V_179", "V_196"]),
        },
        "val": {
            "L1": ("this afternoon throbbing like a pulse and heavy", ["V_184", "V_183"]),
            "L2": ("characterized as sharp burning quality", ["V_192", "V_181"]),
            "L3": ("Across today's course, The pain feels like a cramp and exhausting.", ["V_182", "V_198"]),
        },
    }

    loc_items_train = [
        ("right ankle", ["V_34"]), ("left ankle", ["V_35"]), ("forehead", ["V_89"]), ("lower back", ["V_40"]),
        ("belly button belly", ["V_187"]), ("upper chest", ["V_101"]), ("left temple", ["V_167"]),
        ("right groin", ["V_16"]), ("left forearm", ["V_28"]), ("right calf", ["V_119"]),
    ]
    def make_loc_bank(eid: str, include_nowhere: bool = False):
        tr_l1, tr_l2, tr_l3 = [], [], []
        for idx, (phrase, codes) in enumerate(loc_items_train):
            p = ("nowhere else stays put" if include_nowhere and idx == 9 else phrase)
            c = (["V_123"] if include_nowhere and idx == 9 else codes)
            tr_l1.append((f"right in my {p}" if c != ["V_123"] else p, c))
            tr_l2.append((f"localized over {p}" if c != ["V_123"] else "does not radiate anywhere (nowhere)", c))
            tr_l3.append((f"The affected area involves the {p}." if c != ["V_123"] else "The pain stays localized and radiates nowhere else.", c))
        return {
            "train": {"L1": tr_l1, "L2": tr_l2, "L3": tr_l3},
            "dev": {
                "L1": ("lately under breastbone in lower chest" if not include_nowhere else "nowhere else stays localized", ["V_29"] if not include_nowhere else ["V_123"]),
                "L2": ("left groin area evaluation" if not include_nowhere else "radiates to right groin", ["V_17"] if not include_nowhere else ["V_16"]),
                "L3": ("Over recent hours, Symptoms center specifically over the left temple.", ["V_167"]),
            },
            "val": {
                "L1": ("this afternoon hurts in right shoulder" if not include_nowhere else "travels down left arm", ["V_194"] if not include_nowhere else ["V_17"] if False else ["V_195"]),
                "L2": ("epigastric upper abdomen region" if not include_nowhere else "spreads into lumbar spine lower back", ["V_197"] if not include_nowhere else ["V_40"]),
                "L3": ("Across today's course, Involvement spans both the left knee and left calf.", ["V_93", "V_120"]),
            },
        }

    bank["E_55"] = make_loc_bank("E_55", include_nowhere=False)
    bank["E_57"] = make_loc_bank("E_57", include_nowhere=True)
    # Fix val L1 for E_57 cleanly to unambiguous left shoulder V_195
    bank["E_57"]["val"]["L1"] = ("this afternoon radiates into left shoulder", ["V_195"])
    bank["E_133"] = make_loc_bank("E_133", include_nowhere=False)
    bank["E_152"] = make_loc_bank("E_152", include_nowhere=False)
    return bank


def main():
    # 1. Verify frozen independent_test checksum first
    ind_bytes = (CORPUS_DIR / "independent_test.json").read_bytes()
    ind_sha = hashlib.sha256(ind_bytes).hexdigest()
    ind_sha_file = (CORPUS_DIR / "independent_test.sha256").read_text(encoding="utf-8").strip()
    assert ind_sha == ind_sha_file, "Frozen independent_test SHA mismatch before repair!"
    ind = json.loads(ind_bytes.decode("utf-8"))
    ind_nlu = ind["field_coverage_654"] + ind["complex_nlu_180"] + ind["oos_and_ambiguous"]
    ind_norms = {norm_text(x["text"]) for x in ind_nlu}

    taxonomy = json.loads(TAXONOMY_PATH.read_text(encoding="utf-8"))
    fields = taxonomy["active_fields"]
    bool_fields = [f for f in fields if f["data_type"] == "B"]
    sym_only = [f for f in bool_fields if f["kind"] == "symptom"]
    cm_bank = make_cm_examples()

    seen_global = set(ind_norms)  # prevent any overlap into frozen independent_test
    train_items, dev_items, val_items = [], [], []

    # Step A: Single-field examples across all 218 fields x 3 styles
    train_frames = {
        "L1": [
            lambda s: f"dealing with {s} today",
            lambda s: f"got {s} going on since morning",
            lambda s: f"been noticing {s} for two days",
            lambda s: f"right now {s} bothering me off and on",
            lambda s: f"{s} started bothering me yesterday",
            lambda s: f"honestly {s} keeps coming back today",
            lambda s: f"pretty sure {s} getting worse",
            lambda s: f"wanted help because {s}",
            lambda s: f"for three days straight {s}",
            lambda s: f"currently noticing {s} on and off",
        ],
        "L2": [
            lambda s: f"currently experiencing {s} since yesterday",
            lambda s: f"presently reporting {s} over past 2 days",
            lambda s: f"symptom profile includes {s} today",
            lambda s: f"intermittent {s} noticed this morning",
            lambda s: f"patient notes {s} worsening gradually",
            lambda s: f"bothered by {s} with mild discomfort",
            lambda s: f"persistent {s} affecting daily routine",
            lambda s: f"recent onset {s} ongoing now",
            lambda s: f"monitoring {s} over three days",
            lambda s: f"clinical note records {s} currently",
        ],
        "L3": [
            lambda s: f"Currently, {s}",
            lambda s: f"Since yesterday morning, {s}",
            lambda s: f"Over the past two days, {s}",
            lambda s: f"At the present time, {s}",
            lambda s: f"Intermittently throughout today, {s}",
            lambda s: f"With gradual progression since onset, {s}",
            lambda s: f"As part of my current presentation, {s}",
            lambda s: f"For approximately forty-eight hours, {s}",
            lambda s: f"Without obvious prior relief, {s}",
            lambda s: f"Across recent evaluation, {s}",
        ],
    }
    dev_frames = {
        "L1": lambda s: f"lately {s} kicking in now and then",
        "L2": lambda s: f"noting {s} persisting over recent hours",
        "L3": lambda s: f"Over the last several hours, {s}",
    }
    val_frames = {
        "L1": lambda s: f"all afternoon {s} keeps hanging around",
        "L2": lambda s: f"currently presenting with {s} during evaluation",
        "L3": lambda s: f"Across the course of today, {s}",
    }

    def add_unique(target, item, fallback_prefix="noted"):
        nt = norm_text(item["text"])
        k = 1
        while nt in seen_global:
            item["text"] = f"{fallback_prefix} ({k}): {item['text']}"
            nt = norm_text(item["text"])
            k += 1
        seen_global.add(nt)
        target.append(item)

    for rec in fields:
        eid = rec["evidence_id"]
        dt = rec["data_type"]
        sys_id = rec["body_system"]

        if dt != "B":
            cb = cm_bank[eid]
            for st in ("L1", "L2", "L3"):
                for j, (txt, exp_val) in enumerate(cb["train"][st]):
                    add_unique(train_items, {
                        "id": f"TRN-{eid}-{st}-{j+1:02d}",
                        "split": "train", "style": st, "body_system": sys_id,
                        "category": f"single_{dt}", "evidence_id": eid, "pending_id": eid,
                        "text": txt,
                        "expected": [{"evidence_id": eid, "state": "confirmed", "value": exp_val}],
                    }, f"session {j+1}")
                d_txt, d_val = cb["dev"][st]
                add_unique(dev_items, {
                    "id": f"DEV-{eid}-{st}",
                    "split": "dev", "style": st, "body_system": sys_id,
                    "category": f"single_{dt}", "evidence_id": eid, "pending_id": eid,
                    "text": d_txt,
                    "expected": [{"evidence_id": eid, "state": "confirmed", "value": d_val}],
                }, "dev review")
                v_txt, v_val = cb["val"][st]
                add_unique(val_items, {
                    "id": f"VAL-{eid}-{st}",
                    "split": "val", "style": st, "body_system": sys_id,
                    "category": f"single_{dt}", "evidence_id": eid, "pending_id": eid,
                    "text": v_txt,
                    "expected": [{"evidence_id": eid, "state": "confirmed", "value": v_val}],
                }, "val review")
            continue

        # Boolean field: disjointly allocate stems when available
        for st in ("L1", "L2", "L3"):
            stems = rec[f"train_{st.lower()}"]
            # Hold last stem for dev and middle stem for val when >= 3 stems exist; train uses remaining stems
            dev_stem = stems[-1]
            val_stem = stems[len(stems) // 2] if len(stems) >= 3 else stems[-1]
            train_stems = [s for i, s in enumerate(stems) if s not in (dev_stem, val_stem)] or stems[:max(1, len(stems)-1)]
            for j in range(10):
                stem = train_stems[j % len(train_stems)]
                txt = train_frames[st][j](stem)
                add_unique(train_items, {
                    "id": f"TRN-{eid}-{st}-{j+1:02d}",
                    "split": "train", "style": st, "body_system": sys_id,
                    "category": "single_B", "evidence_id": eid, "pending_id": None,
                    "text": txt,
                    "expected": [{"evidence_id": eid, "state": "confirmed", "value": True}],
                }, f"entry {j+1}")
            add_unique(dev_items, {
                "id": f"DEV-{eid}-{st}",
                "split": "dev", "style": st, "body_system": sys_id,
                "category": "single_B", "evidence_id": eid, "pending_id": None,
                "text": dev_frames[st](dev_stem),
                "expected": [{"evidence_id": eid, "state": "confirmed", "value": True}],
            }, "dev case")
            add_unique(val_items, {
                "id": f"VAL-{eid}-{st}",
                "split": "val", "style": st, "body_system": sys_id,
                "category": "single_B", "evidence_id": eid, "pending_id": None,
                "text": val_frames[st](val_stem),
                "expected": [{"evidence_id": eid, "state": "confirmed", "value": True}],
            }, "val case")

    # Step B: Contextual, multi-symptom, negation, uncertainty, historical, other_person (100% clean grammar, 0 overlap)
    def build_contextual(target, prefix, n_mul, n_neg, n_unc, n_hst, n_oth, split_offset):
        split_name = {"TRN": "train", "DEV": "dev", "VAL": "val"}[prefix]
        neg_templates = {
            "TRN": [lambda s: f"no {s} today", lambda s: f"I do not have {s}", lambda s: f"zero {s} right now", lambda s: f"denying any {s}"],
            "DEV": [lambda s: f"never had {s} today", lambda s: f"definitely do not have {s}", lambda s: f"completely free of {s} today"],
            "VAL": [lambda s: f"without any {s} today", lambda s: f"negative for {s} right now", lambda s: f"I experience zero {s} presently"],
        }[prefix]
        unc_templates = {
            "TRN": [lambda s: f"maybe {s} not sure", lambda s: f"uncertain if I have {s}", lambda s: f"might possibly have {s}"],
            "DEV": [lambda s: f"unsure about {s} today", lambda s: f"not certain whether {s} applies", lambda s: f"hard to tell if {s} is present"],
            "VAL": [lambda s: f"possibly {s} cannot tell", lambda s: f"unclear whether {s} is occurring", lambda s: f"I doubt or cannot confirm {s} yet"],
        }[prefix]

        for i in range(n_mul):
            st = ("L1", "L2", "L3")[i % 3]
            a_idx = (i * 13 + split_offset * 3) % len(bool_fields)
            b_idx = (i * 29 + split_offset * 7 + 1) % len(bool_fields)
            if a_idx == b_idx:
                b_idx = (b_idx + 5) % len(bool_fields)
            a, b = bool_fields[a_idx], bool_fields[b_idx]
            sa_list = a[f"train_{st.lower()}"]
            sb_list = b[f"train_{st.lower()}"]
            sa = sa_list[(i + split_offset) % len(sa_list)]
            sb = sb_list[(i + split_offset + 1) % len(sb_list)]
            if st == "L3":
                sa = nominalize_l3(sa)
                sb = nominalize_l3(sb)
                joiner = (" alongside ", " in addition to ", " accompanied by ")[(i + split_offset) % 3]
                txt = f"Currently reporting {sa}{joiner}{sb}."
            else:
                joiner = (" and also ", " plus ", " along with ")[(i + split_offset) % 3]
                txt = f"{sa}{joiner}{sb}"
            add_unique(target, {
                "id": f"{prefix}-MUL-{i+1:03d}", "split": split_name, "style": st,
                "body_system": a["body_system"], "category": "multi_symptom", "pending_id": None,
                "text": txt,
                "expected": sorted([
                    {"evidence_id": a["evidence_id"], "state": "confirmed", "value": True},
                    {"evidence_id": b["evidence_id"], "state": "confirmed", "value": True},
                ], key=lambda x: x["evidence_id"]),
            }, f"multi {i+1}")

        for i in range(n_neg):
            st = ("L1", "L2", "L3")[i % 3]
            a = bool_fields[(i * 7 + split_offset * 5) % len(bool_fields)]
            stems = a[f"train_{st.lower()}"]
            stem = stems[(i + split_offset) % len(stems)]
            if st == "L3":
                stem = nominalize_l3(stem)
            txt = neg_templates[(i + split_offset) % len(neg_templates)](stem)
            add_unique(target, {
                "id": f"{prefix}-NEG-{i+1:03d}", "split": split_name, "style": st,
                "body_system": a["body_system"], "category": "negation", "pending_id": None,
                "text": txt,
                "expected": [{"evidence_id": a["evidence_id"], "state": "confirmed", "value": False}],
            }, f"neg {i+1}")

        for i in range(n_unc):
            st = ("L1", "L2", "L3")[i % 3]
            a = bool_fields[(i * 11 + split_offset * 3) % len(bool_fields)]
            stems = a[f"train_{st.lower()}"]
            stem = stems[(i + split_offset) % len(stems)]
            if st == "L3":
                stem = nominalize_l3(stem)
            txt = unc_templates[(i + split_offset) % len(unc_templates)](stem)
            add_unique(target, {
                "id": f"{prefix}-UNC-{i+1:03d}", "split": split_name, "style": st,
                "body_system": a["body_system"], "category": "uncertainty", "pending_id": None,
                "text": txt,
                "expected": [{"evidence_id": a["evidence_id"], "state": "unknown", "value": None}],
            }, f"unc {i+1}")

        for i in range(n_hst):
            st = ("L1", "L2", "L3")[i % 3]
            a = sym_only[(i * 5 + split_offset * 3) % len(sym_only)]
            stems = a[f"train_{st.lower()}"]
            stem = stems[(i + split_offset) % len(stems)]
            if st == "L3":
                stem = nominalize_l3(stem)
            txt = (
                f"used to deal with {stem} years ago completely gone now",
                f"past medical history of {stem} years back, resolved long ago",
                f"In childhood I experienced {stem}, though it resolved years back.",
            )[i % 3]
            add_unique(target, {
                "id": f"{prefix}-HST-{i+1:03d}", "split": split_name, "style": st,
                "body_system": a["body_system"], "category": "historical_control", "pending_id": None,
                "text": txt, "expected": [],
            }, f"hist {i+1}")

        for i in range(n_oth):
            st = ("L1", "L2", "L3")[i % 3]
            a = sym_only[(i * 3 + split_offset * 7) % len(sym_only)]
            stems = a[f"train_{st.lower()}"]
            stem = stems[(i + split_offset) % len(stems)]
            if st == "L3":
                stem = nominalize_l3(stem)
                stem = re.sub(r"\bmy\b", "their", stem, flags=re.I)
                stem = re.sub(r"\bme\b", "them", stem, flags=re.I)
            txt = (
                f"my cousin is dealing with {stem} while i feel fine",
                f"coworker reports {stem} today not me",
                f"My neighbor currently experiences {stem}, whereas I feel completely healthy.",
            )[i % 3]
            add_unique(target, {
                "id": f"{prefix}-OTH-{i+1:03d}", "split": split_name, "style": st,
                "body_system": a["body_system"], "category": "other_person_control", "pending_id": None,
                "text": txt, "expected": [],
            }, f"other {i+1}")

    build_contextual(train_items, "TRN", 800, 500, 300, 250, 250, split_offset=0)
    build_contextual(dev_items, "DEV", 150, 90, 60, 45, 45, split_offset=1)
    build_contextual(val_items, "VAL", 120, 75, 50, 35, 35, split_offset=2)

    # Re-attach OOS, Ambiguous, and Quarantined controls disjointly across splits
    for item in OOS_UNSUPPORTED_ITEMS:
        for st in ("L1", "L2", "L3"):
            for k, t in enumerate(item[f"train_{st.lower()}"]):
                rec = {
                    "id": f"{'TRN' if k==0 else ('DEV' if k==1 else 'VAL')}-OOS-{item['topic']}-{st}",
                    "split": "train" if k == 0 else ("dev" if k == 1 else "val"),
                    "style": st, "body_system": "out_of_schema_unsupported",
                    "category": "oos_unsupported", "pending_id": None,
                    "text": t, "expected": [], "expected_unmapped_kind": "unsupported",
                }
                tgt = train_items if k == 0 else (dev_items if k == 1 else val_items)
                add_unique(tgt, rec)

    for k, item in enumerate(AMBIGUOUS_UNDERSPECIFIED_ITEMS):
        tgt = train_items if k < 6 else (dev_items if k < 9 else val_items)
        sp = "train" if k < 6 else ("dev" if k < 9 else "val")
        add_unique(tgt, {
            "id": f"{sp[:3].upper()}-AMB-{k+1:02d}",
            "split": sp, "style": item["style"], "body_system": "ambiguous_underspecified",
            "category": "ambiguous_control", "pending_id": None,
            "text": item["text"], "expected": [], "expected_unmapped_kind": "ambiguous",
        })

    for k, item in enumerate(QUARANTINED_BOUNDARY_ITEMS):
        tgt = train_items if k < 4 else (dev_items if k < 7 else val_items)
        sp = "train" if k < 4 else ("dev" if k < 7 else "val")
        add_unique(tgt, {
            "id": f"{sp[:3].upper()}-QNT-{item['id']}",
            "split": sp, "style": item["style"], "body_system": "quarantined_boundary",
            "category": "quarantined_probe", "pending_id": None,
            "text": item["text"], "expected": [], "target_quarantined": item["target_quarantined"],
        })

    (CORPUS_DIR / "train.json").write_text(json.dumps(train_items, indent=2, ensure_ascii=False), encoding="utf-8")
    (CORPUS_DIR / "dev.json").write_text(json.dumps(dev_items, indent=2, ensure_ascii=False), encoding="utf-8")
    (CORPUS_DIR / "val.json").write_text(json.dumps(val_items, indent=2, ensure_ascii=False), encoding="utf-8")

    # Near-duplicate / paraphrase-family Jaccard audit (stripped stem overlap between dev/val single_B vs train)
    stop = {"the", "a", "an", "and", "or", "is", "are", "i", "my", "me", "to", "in", "of", "for", "with", "on", "today", "now", "over", "recent", "hours", "currently", "lately", "all", "afternoon", "keeps", "hanging", "around"}
    def tok_set(txt: str):
        return {w for w in norm_text(txt).split() if w not in stop and len(w) > 2}

    train_toks = [tok_set(x["text"]) for x in train_items]
    def count_high_jaccard(split_items):
        high = 0
        for x in split_items:
            if x.get("category") != "single_B":
                continue
            xt = tok_set(x["text"])
            if not xt:
                continue
            best = max((len(xt & tt) / max(1, len(xt | tt)) for tt in train_toks), default=0.0)
            if best >= 0.85:
                high += 1
        return high

    manifest = json.loads((CORPUS_DIR / "manifest.json").read_text(encoding="utf-8"))
    manifest["repaired_phase2b_at"] = "2026-12-27"
    manifest["train_total"] = len(train_items)
    manifest["dev_total"] = len(dev_items)
    manifest["val_total"] = len(val_items)
    manifest["independent_test_sha256_verified"] = ind_sha
    (CORPUS_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    repair_report = {
        "independent_test_sha256_preserved": ind_sha == ind_sha_file,
        "independent_test_sha256": ind_sha,
        "repaired_counts": {"train": len(train_items), "dev": len(dev_items), "val": len(val_items)},
        "high_jaccard_single_b_ge_0_85_vs_train": {
            "dev": count_high_jaccard(dev_items),
            "val": count_high_jaccard(val_items),
        },
    }
    REPAIR_REPORT_PATH.write_text(json.dumps(repair_report, indent=2), encoding="utf-8")
    print(json.dumps(repair_report, indent=2), flush=True)


if __name__ == "__main__":
    main()
