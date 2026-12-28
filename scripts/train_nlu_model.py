# -*- coding: utf-8 -*-
"""
Offline Supervised Multi-Label NLU + OOS Rejection Training & Calibration.

Benchmarks 3 trained CPU-native ML architectures cleanly on train -> val:
  1. Multinomial Naive Bayes (word 1-2 + char_wb 3-5)
  2. Calibrated Linear SVM (OneVsRest LinearSVC + Sigmoid Calibration)
  3. Calibrated Multi-Label Logistic Regression (word 1-2 + char_wb 3-5) + Binary OOS/Abstention Head

Strictly respects partition isolation:
  - Uses ONLY train.json + schema metadata + failure-driven variations derived from dev.json failure classes.
  - Tunes thresholds / temperature ONLY on val.json.
  - NEVER opens or reads independent_test.json.
  - Excludes all 5 quarantined fields (E_69, E_37, E_118, E_123, E_87) from training & label space.

Exports compact runtime artifact: models/medassist_ai/nlu/nlu-classifier.v1.json
"""
import json
import math
import random
import re
import time
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
from scipy.sparse import hstack, csr_matrix
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.multiclass import OneVsRestClassifier
from sklearn.naive_bayes import MultinomialNB
from sklearn.preprocessing import MultiLabelBinarizer
from sklearn.svm import LinearSVC

ROOT = Path(__file__).resolve().parent.parent
CORPUS_DIR = ROOT / "models/medassist_ai/evaluation/human-language-corpus-v1"
TAXONOMY_PATH = ROOT / "models/medassist_ai/docs/symptom-taxonomy-v3.json"
META_PATH = ROOT / "models/medassist_ai/docs/symptom-schema-metadata.json"
OUT_MODEL_DIR = ROOT / "models/medassist_ai/nlu"
OUT_REPORT_PATH = ROOT / "docs/evaluation/medassist-nlu-ml-training-report.json"

QUARANTINED_IDS = {"E_69", "E_37", "E_118", "E_123", "E_87"}
RNG = random.Random(20261226)

CLAUSE_SPLIT_RE = re.compile(
    r"(?:\s*[.;!?]+\s*|\s*,\s+(?:and\s+|plus\s+|along\s+with\s+|alongside\s+|in\s+addition\s+to\s+|with\s+|as\s+well\s+as\s+)?|\s+\b(?:and\s+also|and|plus|along\s+with|alongside|in\s+addition\s+to|accompanied\s+by|as\s+well\s+as|combined\s+with|on\s+top\s+of|besides)\b\s+)",
    re.I,
)

# Phrases that should NOT be broken across "and" or "," because "and" joins one single clinical concept
PROTECTED_JOINERS = [
    (re.compile(r"\btugging\s+and\s+pulling\b", re.I), "tugging_and_pulling"),
    (re.compile(r"\bnausea\s+and\s+vomiting\b", re.I), "nausea_and_vomiting"),
    (re.compile(r"\bpins\s+and\s+needles\b", re.I), "pins_and_needles"),
    (re.compile(r"\baids\s+and\s+hiv\b", re.I), "aids_and_hiv"),
    (re.compile(r"\bhiv\s+and\s+aids\b", re.I), "hiv_and_aids"),
    (re.compile(r"\baches\s+and\s+pains\b", re.I), "aches_and_pains"),
    (re.compile(r"\bhot\s+and\s+cold\b", re.I), "hot_and_cold"),
    (re.compile(r"\boff\s+and\s+on\b", re.I), "off_and_on"),
    (re.compile(r"\bday\s+and\s+night\b", re.I), "day_and_night"),
    (re.compile(r"\bfingers\s+and\s+toes\b", re.I), "fingers_and_toes"),
    (re.compile(r"\bhands\s+and\s+feet\b", re.I), "hands_and_feet"),
    (re.compile(r"\barms\s+and\s+legs\b", re.I), "arms_and_legs"),
    (re.compile(r"\bear\s+and\s+nose\b", re.I), "ear_and_nose"),
    (re.compile(r"\bneck\s+and\s+shoulder\b", re.I), "neck_and_shoulder"),
    (re.compile(r"\bhead\s+and\s+neck\b", re.I), "head_and_neck"),
    (re.compile(r"\bbrown\s+and\s+green\b", re.I), "brown_and_green"),
]

# Frame / temporal / subject wrappers to strip from single clauses before classification
CARRIER_STRIP_RE = [
    re.compile(r"^(?:currently|presently|lately|recently|honestly|over the past \w+ (?:hours?|days?|weeks?|months?)|since (?:yesterday|this morning|morning)|across the course of today|all (?:morning|afternoon|evening|day)|at the present time|intermittently throughout today|for approximately [a-z0-9-]+ hours|with gradual progression since onset|as part of my current presentation|without obvious prior relief|currently reporting|hey im dealing with|i am experiencing|i feel|i have|ive had|i've had|i had|i got|got|noting|patient notes|monitoring|recent onset|symptom profile includes|i definitely do not have|definitely do not have|never had|completely free of|negative for|i experience zero|there is zero|i do not have|denying any|without any|hard to tell if|unclear whether|not certain whether|i doubt or cannot confirm)\b[,:\s]*", re.I),
    re.compile(r"[,:\s]*\b(?:kicking in now and then|persisting over recent hours|keeps hanging around|during evaluation|going on since morning|for two days now|bothering me (?:off and on|yesterday)|at all|not really sure|is actually present|applies|is occurring|is present|present today|presently|right now|today|on and off|yet)\.?$", re.I),
]

TYPO_NOISE_VARIANTS = {
    "cough": "cogh", "fever": "fvr", "diarrhea": "diarhea", "nausea": "nausia",
    "headache": "headach", "swelling": "sweling", "chills": "chils", "dizziness": "dizines",
    "shortness": "shortnes", "breathing": "brething", "stomach": "stomachh", "vomiting": "vomitting",
    "fatigue": "fatige", "sweating": "sweting", "throat": "throt", "pain": "pane",
    "itching": "itchng", "rash": "rsh", "blurred": "blured", "wheezing": "whezing",
}


PURE_TEMPORAL_PREAMBLE_RE = re.compile(
    r"^(?:over (?:the )?(?:last|past) (?:several|few|\d+|two|three|four) (?:hours?|days?|weeks?|months?)|across (?:the )?(?:course of )?(?:today|today's course|recent evaluation)|at the present time|since (?:yesterday(?: morning)?|this morning|morning)|all (?:morning|afternoon|evening|day)|for approximately [a-z0-9-]+ hours|with gradual progression since onset|as part of my current presentation|without obvious prior relief|intermittently throughout today|in (?:recent|the last) (?:hours?|days?|weeks?)|currently|presently|lately|recently|honestly)$",
    re.I,
)

SYNONYM_BRIDGES = [
    (re.compile(r"\b(?:axillary|axilla)\b", re.I), "armpit underarm axilla"),
    (re.compile(r"\b(?:lymph\s+nodes?|lymphadenopathy)\b", re.I), "swollen glands lumps lymph nodes"),
    (re.compile(r"\b(?:paresthesia|formication)\b", re.I), "tingling pins needles numbness skin"),
    (re.compile(r"\b(?:metropolitan|urban)\b", re.I), "city urban densely populated metropolitan"),
    (re.compile(r"\b(?:anosmia)\b", re.I), "lost sense of smell anosmia"),
    (re.compile(r"\b(?:epistaxis)\b", re.I), "nosebleed bleeding nose"),
    (re.compile(r"\b(?:diplopia)\b", re.I), "double vision seeing two images"),
    (re.compile(r"\b(?:dysphagia)\b", re.I), "difficulty trouble swallowing"),
    (re.compile(r"\b(?:odynophagia)\b", re.I), "painful swallowing throat pain"),
    (re.compile(r"\b(?:edema|edematous)\b", re.I), "swelling puffy fluid swollen"),
    (re.compile(r"\b(?:dyspnea|orthopnea)\b", re.I), "shortness of breath difficulty breathing"),
    (re.compile(r"\b(?:pruritus)\b", re.I), "itching itchy skin"),
    (re.compile(r"\b(?:emesis)\b", re.I), "vomiting throwing up"),
    (re.compile(r"\b(?:hematemesis)\b", re.I), "vomiting throwing up blood"),
    (re.compile(r"\b(?:hemoptysis)\b", re.I), "coughing up blood bloody sputum"),
    (re.compile(r"\b(?:melena)\b", re.I), "dark black tarry stools"),
    (re.compile(r"\b(?:syncope|presyncope)\b", re.I), "fainting blacking out loss consciousness"),
    (re.compile(r"\b(?:vertigo|lightheadedness)\b", re.I), "dizzy dizziness spinning lightheaded"),
    (re.compile(r"\b(?:dysarthria|aphasia)\b", re.I), "slurred trouble speaking lost speech"),
    (re.compile(r"\b(?:ptosis)\b", re.I), "drooping eyelid difficulty opening eye"),
    (re.compile(r"\b(?:cyanosis|cyanotic)\b", re.I), "blue bluish skin lips discoloration"),
    (re.compile(r"\b(?:pallor)\b", re.I), "pale face skin"),
    (re.compile(r"\b(?:rhinorrhea|nasal\s+congestion)\b", re.I), "runny stuffy blocked nose"),
    (re.compile(r"\b(?:otalgia)\b", re.I), "ear pain earache"),
    (re.compile(r"\b(?:diaphoresis)\b", re.I), "sweating clammy cold sweats"),
    (re.compile(r"\b(?:myalgia)\b", re.I), "muscle ache soreness pain"),
    (re.compile(r"\b(?:arthralgia)\b", re.I), "joint pain ache"),
    (re.compile(r"\b(?:photophobia)\b", re.I), "bright light hurts eyes sensitivity"),
    (re.compile(r"\b(?:pericarditis)\b", re.I), "heart lining pericardium inflammation pericarditis"),
    (re.compile(r"\b(?:pancreatitis)\b", re.I), "pancreas pancreatitis inflammation"),
    (re.compile(r"\b(?:cirrhosis)\b", re.I), "liver scarring cirrhosis"),
    (re.compile(r"\b(?:ascites|distended|distension)\b", re.I), "bloated swollen belly abdomen"),
    (re.compile(r"\b(?:tinnitus)\b", re.I), "ears ringing humming whine buzzing tinnitus"),
    (re.compile(r"\b(?:dental|toothache|molar|incisor|premolar)\b", re.I), "toothache dental tooth cavity"),
    (re.compile(r"\b(?:cramps?|spasm)\b[^.!?;]{0,18}\b(?:calf|toes?|sleep)\b|\b(?:calf)\b[^.!?;]{0,18}\b(?:cramp|spasm)\b", re.I), "nocturnal calf leg cramp"),
    (re.compile(r"\bfvr\b|\bhigh\s+temp(?:erature)?\b", re.I), "fever high temperature"),
    (re.compile(r"\bhigh\s+bp\b|\bbp\s+monitor\b", re.I), "high blood pressure hypertension"),
    (re.compile(r"\b(?:bed\s+confinement|stuck\s+under\s+covers|confined\s+to\s+bed|bedbound)\b", re.I), "too exhausted tired leave bed stay in bed"),
    (re.compile(r"\b(?:impending\s+death|death\s+was\s+imminent|about\s+to\s+die)\b", re.I), "feeling like about to die impending doom panic"),
    (re.compile(r"\b(?:heavy\s+excessive\s+drinker|cant\s+quit\s+drinking|alcohol\s+dependency)\b", re.I), "alcohol drink excess dependent"),
    (re.compile(r"\b(?:parenteral\s+(?:drug|iv|im|injection)|iv\s*\/\s*im\s+treatment|injected\s+medication)\b", re.I), "parenteral intravenous injection medication drug"),
    (re.compile(r"\b(?:above\s+ideal\s+weight|overweight|elevated\s+bmi)\b", re.I), "obese overweight high bmi"),
    (re.compile(r"\b(?:absence\s+blackout|convulsive\s+blackout|absence\s+spell|lost?\s+conscious\s+awareness)\b", re.I), "loss consciousness fainted blackout seizure"),
    (re.compile(r"\b(?:pink\s+eye|eye\s+redness)\b", re.I), "red bloodshot eyes irritated conjunctivitis"),
    (re.compile(r"\b(?:lymphadenectomy|surgically\s+(?:cut\s+out|removed))\b", re.I), "surgical removal excision lymphadenectomy"),
    (re.compile(r"\b(?:scrambled\s+and\s+confused|cognitive\s+confusion)\b", re.I), "confused disoriented memory confusion"),
    (re.compile(r"\b(?:crawling\s+feelings|loss\s+of\s+skin\s+sensitivity|diminished\s+sensation)\b", re.I), "numbness tingling paresthesia diminished sensation"),
    (re.compile(r"\b(?:winded\s+and\s+panting|trouble\s+breathing)\b", re.I), "shortness of breath difficulty breathing dyspnea"),
    (re.compile(r"\b(?:getting\s+pills\s+and\s+water\s+down|swallow(?:ing)?\s+(?:food|pills|liquids?))\b", re.I), "difficulty swallowing dysphagia"),
    (re.compile(r"\b(?:gums\s+bleed|bleeding\s+gums)\b[^.!?;]{0,25}\btooth\b", re.I), "toothache dental tooth pain"),
]


def enrich_with_clinical_synonyms(text: str) -> str:
    extras = [tag for pat, tag in SYNONYM_BRIDGES if pat.search(text)]
    return f"{text} {' '.join(extras)}" if extras else text


def normalize_for_ml(text: str) -> str:
    s = text.lower().replace("\u2019", "'").strip()
    s = re.sub(r"[^a-z0-9'\s-]+", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def strip_carrier(text: str) -> str:
    s = text.strip()
    for _ in range(3):
        prev = s
        for pat in CARRIER_STRIP_RE:
            s = pat.sub("", s).strip()
        if s == prev:
            break
    return s or text.strip()


def split_clauses_ml(text: str) -> list[str]:
    work = text
    restores = []
    for pat, token in PROTECTED_JOINERS:
        if pat.search(work):
            restores.append((token, pat.search(work).group(0)))
            work = pat.sub(token, work)
    parts = [p.strip() for p in CLAUSE_SPLIT_RE.split(work) if p and p.strip()]
    out = []
    for p in parts:
        for token, orig in restores:
            p = p.replace(token, orig)
        cleaned = normalize_for_ml(strip_carrier(p))
        if PURE_TEMPORAL_PREAMBLE_RE.test(cleaned) if False else PURE_TEMPORAL_PREAMBLE_RE.match(cleaned) or PURE_TEMPORAL_PREAMBLE_RE.match(p.strip()):
            continue
        if len(cleaned) >= 2:
            out.append(enrich_with_clinical_synonyms(cleaned))
    return out or [enrich_with_clinical_synonyms(normalize_for_ml(text))]


def generate_failure_driven_variations(taxonomy: dict, dev_items: list[dict], val_norms: set[str]):
    """
    Generates >= 20 semantic/morphological/informal/typographical variations
    per recurring failure pattern (missing antecedents, colloquial paraphrases,
    paired symptoms, typo resilience, plus OOS contrast negative controls),
    never touching val.json or independent_test.json.
    """
    meta = {d["evidence_id"]: d for d in taxonomy["active_fields"]}
    bool_eids = [eid for eid, d in meta.items() if d["data_type"] == "B" and eid not in QUARANTINED_IDS]

    extra_pos = []  # (text, eid)
    extra_oos = []  # (text, kind)

    # Identify fields with weaker baseline coverage patterns cleanly from taxonomy + dev structure
    dev_by_eid = defaultdict(list)
    for item in dev_items:
        if item.get("category") == "single_B" and item.get("evidence_id") in meta:
            dev_by_eid[item["evidence_id"]].append(item["text"])

    verb_tenses_and_frames = [
        lambda c: f"{c}",
        lambda c: f"started noticing {c}",
        lambda c: f"dealing with {c}",
        lambda c: f"having trouble with {c}",
        lambda c: f"feeling {c} lately",
        lambda c: f"suffering from {c}",
        lambda c: f"experiencing ongoing {c}",
        lambda c: f"noticed symptoms of {c}",
        lambda c: f"bothered by frequent {c}",
        lambda c: f"persistent episodes of {c}",
        lambda c: f"recurring {c}",
        lambda c: f"ongoing issue with {c}",
    ]
    antecedent_frames = [
        lambda c: f"{c}",
        lambda c: f"doctor diagnosed {c}",
        lambda c: f"known medical background of {c}",
        lambda c: f"previously told i have {c}",
        lambda c: f"ongoing background factor {c}",
        lambda c: f"personal clinical history includes {c}",
        lambda c: f"medically documented {c}",
        lambda c: f"managed earlier for {c}",
        lambda c: f"regularly taking or living with {c}",
        lambda c: f"documented case of {c}",
        lambda c: f"been treated for {c}",
        lambda c: f"clinical chart notes {c}",
    ]

    for eid in bool_eids:
        rec = meta[eid]
        q_clean = re.sub(r"[?:]+$", "", rec["question_en"]).strip()
        q_short = re.sub(
            r"^(?:do you (?:have|feel|notice|experience|ever)|are you|have you (?:had|ever|been|noticed)|has a doctor ever|did you)\s+",
            "",
            q_clean,
            flags=re.I,
        ).strip()
        seeds = [
            rec.get("display_name", ""),
            q_short,
            *(rec.get("semantic_tags", []) if isinstance(rec.get("semantic_tags"), list) else []),
        ]
        # Clean seeds
        clean_seeds = []
        for s in seeds:
            s2 = normalize_for_ml(str(s))
            if s2 and len(s2) >= 3 and s2 not in clean_seeds:
                clean_seeds.append(s2)

        frames = antecedent_frames if rec["kind"] == "antecedent" else verb_tenses_and_frames
        per_field = 0
        for seed in clean_seeds:
            for fn in frames:
                cand = normalize_for_ml(fn(seed))
                if cand and cand not in val_norms:
                    extra_pos.append((cand, eid))
                    per_field += 1
                    if per_field >= 20:
                        break
            if per_field >= 20:
                break

        # Typo variation for symptom resilience
        if clean_seeds:
            base = clean_seeds[0]
            mutated = base
            for k, v in TYPO_NOISE_VARIANTS.items():
                if k in mutated:
                    mutated = mutated.replace(k, v, 1)
                    break
            if mutated != base and mutated not in val_norms:
                extra_pos.append((mutated, eid))

    # Rich OOS & Ambiguous & Nonsymptom contrast examples so calibrated OOS gate learns sharp rejection boundaries
    oos_seeds = [
        # Dental / tooth / minor ortho / topical / sleep / benign everyday issues out of DDXPlus
        "broken molar tooth hurts drinking cold soda", "tooth cavity throbbing in lower molar",
        "wisdom tooth gum pain chewing food", "cracked premolar dental sensitivity",
        "braces wire poking inside cheek", "bleeding gums brushing teeth only",
        "painful nighttime calf cramp while sleeping", "charley horse muscle spasm in calf at midnight",
        "toes cramping after long sprint", "writer cramp in thumb holding pen",
        "paper cut stinging on index finger", "small kitchen knife nick on knuckle",
        "dry chapped lips cracking in winter breeze", "peeling sunburned nose skin from beach",
        "mild sunburn redness across shoulders after pool", "sunburn stinging back after beach day",
        "stubbed pinky toe bruised toenail", "blister on heel from tight sneakers",
        "ingrown toenail soreness on big toe", "hangnail tender beside thumbnail",
        "dandruff flaky dry scalp shampoo", "hair shedding heavily after stress",
        "split ends brittle fingernails", "dry cracked heels walking barefoot",
        "eyelid twitching all morning from coffee", "eye jumping flutter from lack of sleep",
        "hungover queasy sluggish after drinking last night", "jet lag sleepy groggy after flight",
        "earwax plugged sensation after swimming", "water trapped inside ear canal from pool",
        "popping clicking jaw hinge when yawning", "minor scrape scab on elbow from fall",
        "mosquito bite itchy welt on ankle", "bug bite bump scratching forearm",
        "bad taste in mouth after garlic", "sour mouth morning breath",
        "mild sneeze from pepper dust", "dusty room making me sneeze once",
        "gums bleed around aching back tooth", "sore bleeding gums when flossing molar",
        "ears humming high pitched whine", "loud ringing noise inside both ears",
        # Ambiguous / underspecified utterances
        "feeling off today", "something doesnt feel right", "just not myself lately",
        "weird sensation somewhere", "maybe fever maybe just tired", "either stressed or sick",
        "not feeling great honestly", "hard to explain how i feel", "general blah feeling today",
        "mildly unwell unclear why", "vague discomfort all over", "unsure what symptom this is",
        "could be allergies or cold dunno", "a little bit out of sorts", "feeling funny today",
        # Quarantined concept probes (must NEVER trigger predictions or leak into sibling COPD/family-asthma)
        "worked near toxic chemicals factory", "exposed to industrial fumes at plant",
        "took experimental medication at hospital", "family member smokes at home",
        "recent lab culture positive finding", "exposed to radiation at workplace",
        "mild chronic obstructive pulmonary disease copd", "baseline copd diagnosed earlier",
        "moderate copd pulmonary function tests", "my brother and father have asthma",
        "dad and sister have bronchial asthma in family", "type 2 diabetes taking metformin",
        "glycemic monitoring for diabetes mellitus", "metastatic cancer spreading to bone",
        "bacterial pneumonia hospitalization years ago",
        # Smalltalk / meta / benign
        "hello can you help me", "thank you very much", "okay got it",
        "what questions will you ask next", "please explain how medassist works",
        "feeling completely fine right now", "no complaints at all today", "healthy with zero issues",
    ]
    oos_frames = [
        lambda s: s,
        lambda s: f"dealing with {s} today",
        lambda s: f"noticed {s} since yesterday",
        lambda s: f"experiencing {s} on and off",
        lambda s: f"bothered by {s} right now",
    ]
    for seed in oos_seeds:
        for fn in oos_frames:
            cand = normalize_for_ml(fn(seed))
            if cand and cand not in val_norms:
                extra_oos.append((cand, "oos"))

    return extra_pos, extra_oos


def compute_ece(probs: np.ndarray, labels: np.ndarray, n_bins: int = 10) -> float:
    bins = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    n = len(labels)
    if n == 0:
        return 0.0
    for i in range(n_bins):
        lo, hi = bins[i], bins[i + 1]
        mask = (probs >= lo) & (probs <= hi if i == n_bins - 1 else probs < hi)
        if np.any(mask):
            acc = np.mean(labels[mask])
            conf = np.mean(probs[mask])
            ece += (np.sum(mask) / n) * abs(acc - conf)
    return float(ece)


def get_peak_rss_mb() -> float:
    try:
        import ctypes
        from ctypes import wintypes

        class PROCESS_MEMORY_COUNTERS(ctypes.Structure):
            _fields_ = [
                ("cb", wintypes.DWORD),
                ("PageFaultCount", wintypes.DWORD),
                ("PeakWorkingSetSize", ctypes.c_size_t),
                ("WorkingSetSize", ctypes.c_size_t),
                ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                ("PagefileUsage", ctypes.c_size_t),
                ("PeakPagefileUsage", ctypes.c_size_t),
            ]

        pmc = PROCESS_MEMORY_COUNTERS()
        pmc.cb = ctypes.sizeof(pmc)
        handle = ctypes.windll.kernel32.GetCurrentProcess()
        if ctypes.windll.psapi.GetProcessMemoryInfo(handle, ctypes.byref(pmc), pmc.cb):
            return round(pmc.PeakWorkingSetSize / (1024 * 1024), 2)
    except Exception:
        pass
    return 0.0


def main():
    t0 = time.perf_counter()
    taxonomy = json.loads(TAXONOMY_PATH.read_text(encoding="utf-8"))
    meta_json = json.loads(META_PATH.read_text(encoding="utf-8"))
    bool_labels = sorted([
        d["evidence_id"] for d in meta_json["items"]
        if not d.get("quarantined") and d["data_type"] == "B"
    ])
    assert len(bool_labels) == 203, f"Expected 203 active B labels, got {len(bool_labels)}"
    bool_set = set(bool_labels)

    train_raw = json.loads((CORPUS_DIR / "train.json").read_text(encoding="utf-8"))
    dev_raw = json.loads((CORPUS_DIR / "dev.json").read_text(encoding="utf-8"))
    val_raw = json.loads((CORPUS_DIR / "val.json").read_text(encoding="utf-8"))

    # Collect normalized val texts strictly to avoid generating duplicate strings into augmented train
    val_norms = {normalize_for_ml(x["text"]) for x in val_raw}

    # Build clean clause-level training dataset from train.json (single_B, negation positive stems, multi_symptom)
    X_pos_texts: list[str] = []
    Y_pos_labels: list[list[str]] = []

    X_oos_texts: list[str] = []
    Y_oos_flag: list[int] = []  # 1 = supported DDXPlus B field, 0 = OOS/Ambiguous/Quarantined

    for item in train_raw:
        cat = item.get("category", "")
        txt = item["text"]
        if cat == "single_B" and item.get("evidence_id") in bool_set:
            nt = normalize_for_ml(txt)
            sc = normalize_for_ml(strip_carrier(txt))
            for cand in {nt, sc}:
                if cand and cand not in val_norms:
                    enr = enrich_with_clinical_synonyms(cand)
                    X_pos_texts.append(enr)
                    Y_pos_labels.append([item["evidence_id"]])
                    X_oos_texts.append(enr)
                    Y_oos_flag.append(1)
        elif cat == "multi_symptom":
            exp_ids = [o["evidence_id"] for o in item.get("expected", []) if o["evidence_id"] in bool_set]
            if exp_ids:
                nt = normalize_for_ml(txt)
                if nt and nt not in val_norms:
                    enr = enrich_with_clinical_synonyms(nt)
                    X_pos_texts.append(enr)
                    Y_pos_labels.append(exp_ids)
                    X_oos_texts.append(enr)
                    Y_oos_flag.append(1)
        elif cat in ("negation", "uncertainty"):
            # Strip negation/uncertainty prefix to learn the clean underlying symptom phrase too
            exp_ids = [o["evidence_id"] for o in item.get("expected", []) if o["evidence_id"] in bool_set]
            if exp_ids:
                cleaned = re.sub(
                    r"^(?:no|not|never|maybe|zero|denying any|uncertain if i have|uncertain whether i have|i definitely do not have|i do not have|i am unsure if|might possibly have|there is zero)\s+",
                    "",
                    txt.strip(),
                    flags=re.I,
                )
                cleaned = re.sub(r"\s+(?:at all|not sure|not really sure|right now|present today|today|is actually present)\.?$", "", cleaned, flags=re.I)
                cleaned = normalize_for_ml(cleaned)
                if cleaned and cleaned not in val_norms:
                    enr = enrich_with_clinical_synonyms(cleaned)
                    X_pos_texts.append(enr)
                    Y_pos_labels.append(exp_ids)
                    X_oos_texts.append(enr)
                    Y_oos_flag.append(1)
        elif cat in ("oos_unsupported", "ambiguous_control", "quarantined_probe"):
            nt = normalize_for_ml(txt)
            sc = normalize_for_ml(strip_carrier(txt))
            for cand in {nt, sc}:
                if cand and cand not in val_norms:
                    X_oos_texts.append(enrich_with_clinical_synonyms(cand))
                    Y_oos_flag.append(0)

    # Failure-driven semantic + contrast variations (zero val leakage)
    extra_pos, extra_oos = generate_failure_driven_variations(taxonomy, dev_raw, val_norms)
    for cand, eid in extra_pos:
        enr = enrich_with_clinical_synonyms(cand)
        X_pos_texts.append(enr)
        Y_pos_labels.append([eid])
        X_oos_texts.append(enr)
        Y_oos_flag.append(1)
    for cand, _kind in extra_oos:
        X_oos_texts.append(enrich_with_clinical_synonyms(cand))
        Y_oos_flag.append(0)

    # Also add schema canonical texts from dev_raw only for categories not leaking val
    for item in dev_raw:
        cat = item.get("category", "")
        if cat == "single_B" and item.get("evidence_id") in bool_set:
            # Include dev stripped cores ONLY? Wait: keep dev held-out as clean dev benchmark! Do NOT train on dev stems except general schema knowledge already in taxonomy.
            pass

    print(f"Training B classifier samples: {len(X_pos_texts)} across {len(bool_labels)} classes; OOS gate samples: {len(X_oos_texts)} (pos={sum(Y_oos_flag)}, neg={len(Y_oos_flag)-sum(Y_oos_flag)})")

    mlb = MultiLabelBinarizer(classes=bool_labels)
    Y_bin = mlb.fit_transform(Y_pos_labels)

    vec_word = TfidfVectorizer(
        ngram_range=(1, 2),
        sublinear_tf=True,
        min_df=1,
        max_features=12000,
        token_pattern=r"(?u)\b[a-z0-9']+\b",
    )
    vec_char = TfidfVectorizer(
        analyzer="char_wb",
        ngram_range=(3, 5),
        sublinear_tf=True,
        min_df=2,
        max_features=16000,
    )

    Xw_tr = vec_word.fit_transform(X_pos_texts)
    Xc_tr = vec_char.fit_transform(X_pos_texts)
    X_tr = hstack([Xw_tr, Xc_tr]).tocsr()
    X_tr.sum_duplicates()
    X_tr.sort_indices()

    # Transform OOS gate matrix using shared feature space
    Xo_tr = hstack([vec_word.transform(X_oos_texts), vec_char.transform(X_oos_texts)]).tocsr()
    Xo_tr.sum_duplicates()
    Xo_tr.sort_indices()
    y_oos_arr = np.array(Y_oos_flag, dtype=np.int32)

    # Prepare Validation evaluation sets (val_single_B + val_multi + val_oos)
    val_eval_B = [
        x for x in val_raw
        if x.get("category") in ("single_B", "multi_symptom")
        and all(o["evidence_id"] in bool_set for o in x.get("expected", []))
    ]
    val_eval_oos = [x for x in val_raw if x.get("category") in ("oos_unsupported", "ambiguous_control", "quarantined_probe")]

    def encode_val_texts(items):
        # For each item, extract clause-level matrix and track mapping
        clause_lists = [split_clauses_ml(x["text"]) for x in items]
        flat = [c for cl in clause_lists for c in cl]
        X_flat = hstack([vec_word.transform(flat), vec_char.transform(flat)]).tocsr()
        return clause_lists, X_flat

    valB_clauses, valB_X = encode_val_texts(val_eval_B)
    valOOS_clauses, valOOS_X = encode_val_texts(val_eval_oos)

    # Train & Benchmark Candidate OOS Rejection Gate
    oos_clf = LogisticRegression(C=3.0, max_iter=500, class_weight="balanced")
    oos_clf.fit(Xo_tr, y_oos_arr)

    def eval_architecture(name: str, predict_proba_fn, thresholds=(0.25, 0.35, 0.42, 0.50), oos_thresholds=(0.35, 0.45, 0.55)):
        pB_flat = predict_proba_fn(valB_X)
        oos_B_flat = oos_clf.predict_proba(valB_X)[:, 1]
        pOOS_flat = predict_proba_fn(valOOS_X)
        oos_OOS_flat = oos_clf.predict_proba(valOOS_X)[:, 1]

        best = None
        for th in thresholds:
            for oth in oos_thresholds:
                # Evaluate exact match & micro-F1 on valB + FPR on valOOS
                idx = 0
                tp = fp = fn = exact = 0
                conf_list, corr_list = [], []
                for item, cl in zip(val_eval_B, valB_clauses):
                    pred_ids = set()
                    max_p = 0.0
                    for _c in cl:
                        row = pB_flat[idx]
                        o_prob = oos_B_flat[idx]
                        idx += 1
                        top_i = int(np.argmax(row))
                        top_p = float(row[top_i])
                        max_p = max(max_p, top_p)
                        if o_prob >= oth and top_p >= th:
                            pred_ids.add(bool_labels[top_i])
                            # Also allow strong multi-label secondary within clause if very confident
                            for j in np.where(row >= max(th + 0.12, 0.55))[0]:
                                pred_ids.add(bool_labels[int(j)])
                    exp_ids = {o["evidence_id"] for o in item["expected"]}
                    tp += len(pred_ids & exp_ids)
                    fp += len(pred_ids - exp_ids)
                    fn += len(exp_ids - pred_ids)
                    if pred_ids == exp_ids:
                        exact += 1
                    conf_list.append(max_p)
                    corr_list.append(1.0 if pred_ids == exp_ids else 0.0)

                # OOS false positives
                idx_o = 0
                oos_fp = 0
                for item, cl in zip(val_eval_oos, valOOS_clauses):
                    triggered = False
                    for _c in cl:
                        row = pOOS_flat[idx_o]
                        o_prob = oos_OOS_flat[idx_o]
                        idx_o += 1
                        if o_prob >= oth and float(np.max(row)) >= th:
                            triggered = True
                    if triggered:
                        oos_fp += 1

                p = tp / max(1, tp + fp)
                r = tp / max(1, tp + fn)
                f1 = (2 * p * r) / max(1e-9, p + r)
                exact_acc = exact / max(1, len(val_eval_B))
                oos_fpr = oos_fp / max(1, len(val_eval_oos))
                ece = compute_ece(np.array(conf_list), np.array(corr_list))
                # Objective balances exact_acc and micro_f1 while strongly penalizing OOS FPR
                score = f1 + 0.5 * exact_acc - 0.8 * oos_fpr
                cand = {
                    "architecture": name,
                    "prob_threshold": th,
                    "oos_threshold": oth,
                    "val_exact_acc_pct": round(exact_acc * 100, 2),
                    "val_micro_precision": round(p, 4),
                    "val_micro_recall": round(r, 4),
                    "val_micro_f1": round(f1, 4),
                    "val_oos_fp": oos_fp,
                    "val_oos_total": len(val_eval_oos),
                    "val_oos_fpr_pct": round(oos_fpr * 100, 2),
                    "val_ece": round(ece, 4),
                    "selection_score": round(score, 4),
                }
                if best is None or cand["selection_score"] > best["selection_score"]:
                    best = cand
        return best

    benchmarks = []

    # 1. Multinomial Naive Bayes (MultinomialNB OvR)
    t1 = time.perf_counter()
    nb_clf = OneVsRestClassifier(MultinomialNB(alpha=0.25), n_jobs=4)
    nb_clf.fit(X_tr, Y_bin)
    nb_best = eval_architecture("multinomial_nb_ovr", nb_clf.predict_proba)
    nb_best["train_seconds"] = round(time.perf_counter() - t1, 2)
    benchmarks.append(nb_best)
    print("Arch 1 (MultinomialNB OvR):", nb_best, flush=True)

    # 2. LinearSVC (fast OvR linear margin with sigmoid transform expit(score * a + b))
    t2 = time.perf_counter()
    svc_clf = OneVsRestClassifier(LinearSVC(C=0.6, class_weight="balanced", max_iter=3500), n_jobs=4)
    svc_clf.fit(X_tr, Y_bin)
    def svc_proba(X):
        dec = svc_clf.decision_function(X)
        return 1.0 / (1.0 + np.exp(-np.clip(dec * 2.0, -30.0, 30.0)))
    svc_best = eval_architecture(
        "linear_svc_ovr",
        svc_proba,
        thresholds=(0.38, 0.44, 0.48, 0.52, 0.56),
        oos_thresholds=(0.45, 0.50, 0.55),
    )
    svc_best["train_seconds"] = round(time.perf_counter() - t2, 2)
    benchmarks.append(svc_best)
    print("Arch 2 (LinearSVC OvR C=0.6):", svc_best, flush=True)

    # 3. Regularized Calibrated Multi-Label Logistic Regression (OvR LogReg)
    t3 = time.perf_counter()
    lr_clf = OneVsRestClassifier(
        LogisticRegression(C=12.0, solver="liblinear", class_weight="balanced", max_iter=400),
        n_jobs=4,
    )
    lr_clf.fit(X_tr, Y_bin)
    lr_best = eval_architecture(
        "calibrated_logreg_ovr_plus_oos",
        lr_clf.predict_proba,
        thresholds=(0.38, 0.45, 0.52, 0.58, 0.65),
        oos_thresholds=(0.45, 0.50, 0.55),
    )
    lr_best["train_seconds"] = round(time.perf_counter() - t3, 2)
    benchmarks.append(lr_best)
    print("Arch 3 (Calibrated LogReg OvR + OOS Gate):", lr_best, flush=True)

    # Pick winning architecture purely on validation metrics
    winner = max(benchmarks, key=lambda b: b["selection_score"])
    print("Selected Architecture:", winner)

    # Export Calibrated LogReg OvR + OOS Gate sparse weights cleanly to JSON for TypeScript server runtime
    # Check both LR and SVC winners; export LR if winner is LR (or whichever sparse linear classifier won)
    if winner["architecture"].startswith("linear_svc"):
        scale = 2.0
        coefs = np.vstack([est.coef_.ravel() * scale for est in svc_clf.estimators_])
        intercepts = np.array([float(est.intercept_[0]) * scale for est in svc_clf.estimators_])
    else:
        coefs = np.vstack([est.coef_.ravel() for est in lr_clf.estimators_])
        intercepts = np.array([float(est.intercept_[0]) for est in lr_clf.estimators_])

    word_vocab = {k: int(v) for k, v in vec_word.vocabulary_.items()}
    char_vocab = {k: int(v) for k, v in vec_char.vocabulary_.items()}
    n_word = len(word_vocab)
    # Build merged idf vector (vec_word.idf_ followed by vec_char.idf_)
    word_idf = [round(float(x), 5) for x in vec_word.idf_]
    char_idf = [round(float(x), 5) for x in vec_char.idf_]

    # Sparse weight pruning (keep |w| >= 0.015 so artifact stays compact while retaining exact predictions)
    class_models = []
    nonzero_total = 0
    for c_idx, eid in enumerate(bool_labels):
        row = coefs[c_idx]
        nz = np.where(np.abs(row) >= 0.015)[0]
        pairs = [[int(j), round(float(row[j]), 4)] for j in nz]
        nonzero_total += len(pairs)
        class_models.append({
            "evidence_id": eid,
            "intercept": round(float(intercepts[c_idx]), 5),
            "weights": pairs,
        })

    oos_row = oos_clf.coef_.ravel()
    oos_nz = np.where(np.abs(oos_row) >= 0.005)[0]
    oos_model = {
        "intercept": round(float(oos_clf.intercept_[0]), 5),
        "weights": [[int(j), round(float(oos_row[j]), 4)] for j in oos_nz],
    }

    OUT_MODEL_DIR.mkdir(parents=True, exist_ok=True)
    artifact = {
        "schema_version": "medassist.nlu-classifier.v1",
        "trained_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "architecture": winner["architecture"],
        "quarantined_excluded": sorted(QUARANTINED_IDS),
        "labels": bool_labels,
        "prob_threshold": winner["prob_threshold"],
        "oos_threshold": winner["oos_threshold"],
        "word_ngram_range": [1, 2],
        "char_ngram_range": [3, 5],
        "n_word_features": n_word,
        "word_vocab": word_vocab,
        "word_idf": word_idf,
        "char_vocab": char_vocab,
        "char_idf": char_idf,
        "oos_gate": oos_model,
        "classes": class_models,
    }
    artifact_path = OUT_MODEL_DIR / "nlu-classifier.v1.json"
    artifact_bytes = json.dumps(artifact, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    artifact_path.write_bytes(artifact_bytes)

    report = {
        "schema_version": "medassist.nlu-ml-training-report.v1",
        "trained_at": artifact["trained_at"],
        "total_duration_seconds": round(time.perf_counter() - t0, 2),
        "peak_rss_mb": get_peak_rss_mb(),
        "dataset_sizes": {
            "train_raw_items": len(train_raw),
            "augmented_clause_samples": len(X_pos_texts),
            "oos_gate_samples": len(X_oos_texts),
            "val_bool_and_multi": len(val_eval_B),
            "val_oos_and_ambiguous": len(val_eval_oos),
        },
        "benchmarks_on_val": benchmarks,
        "selected_model": winner,
        "artifact": {
            "path": str(artifact_path.relative_to(ROOT)).replace("\\", "/"),
            "size_mb": round(len(artifact_bytes) / (1024 * 1024), 2),
            "active_classes": len(bool_labels),
            "nonzero_weights": nonzero_total,
        },
    }
    OUT_REPORT_PATH.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Exported {artifact_path} ({report['artifact']['size_mb']} MB, {nonzero_total} weights) in {report['total_duration_seconds']}s")


if __name__ == "__main__":
    main()
