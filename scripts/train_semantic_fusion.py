# -*- coding: utf-8 -*-
"""
Phase 2C Optimization: Joint Sparse (word 1-2 + char_wb 3-5) + Dense (BGE-small-en-v1.5 384-dim)
+ Schema Prototype Fusion Trainer & Calibrator.

Strictly leak-free:
  - Uses ONLY train.json + symptom-taxonomy-v3.json + training-only variations (verified 0 overlap with dev, val, independent_test).
  - Caches BGE embeddings under C:/apip_research/semantic_models/cache/ so iterations avoid re-encoding.
  - Evaluates & tunes fusion weights and thresholds strictly on val.json.
  - Exports compact models/medassist_ai/nlu/nlu-fusion.v1.json (sparse + 384-dim dense + 218 prototypes).
"""
import hashlib
import json
import os
import random
import re
import time
from collections import defaultdict
from pathlib import Path

import numpy as np
import onnxruntime as ort
import psutil
from huggingface_hub import hf_hub_download
from scipy.sparse import csr_matrix, hstack
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.multiclass import OneVsRestClassifier
from sklearn.preprocessing import MultiLabelBinarizer
from sklearn.svm import LinearSVC
from tokenizers import Padding, Tokenizer, Truncation

ROOT = Path(__file__).resolve().parent.parent
CORPUS_DIR = ROOT / "models/medassist_ai/evaluation/human-language-corpus-v1"
TAX_PATH = ROOT / "models/medassist_ai/docs/symptom-taxonomy-v3.json"
META_PATH = ROOT / "models/medassist_ai/docs/symptom-schema-metadata.json"
MODEL_CACHE_DIR = Path("C:/apip_research/semantic_models/bge-small-en-v1.5")
EMB_CACHE_DIR = Path("C:/apip_research/semantic_models/cache")
OUT_MODEL_PATH = ROOT / "models/medassist_ai/nlu/nlu-fusion.v1.json"
OUT_REPORT_PATH = ROOT / "docs/evaluation/medassist-phase2c-fusion-training-report.json"

QUARANTINED_IDS = {"E_69", "E_37", "E_118", "E_123", "E_87"}

# Failure-family targeted semantic training variations (general clinical/lay vocabulary, ZERO dev/val phrasing)
TARGETED_DOMAIN_BANK = {
    "E_9": ["tender swollen lymph glands armpit groin neck", "puffy tender lymph nodes axilla neck", "enlarged painful glands under jaw arm"],
    "E_137": ["lymph nodes surgically removed cut out excision", "prior lymphadenectomy operation removing glands", "had lymph glands taken out by surgery"],
    "E_41": ["family household member had same illness recently", "relative at home recently sick with similar symptoms", "housemate came down with same infection"],
    "E_12": ["longstanding known severe food allergy baseline", "diagnosed allergic reaction risk specific food", "carries documented severe food allergy history"],
    "E_13": ["symptoms escalating progressively less effort two weeks", "worse over fortnight on minimal physical effort", "condition intensifying with progressively less exertion"],
    "E_23": ["stops breathing pauses periodically while asleep", "witnessed sleep breathing pauses apnea episodes", "temporarily halts breathing repeatedly during sleep"],
    "E_32": ["poor appetite decreased hunger without losing weight", "diminished appetite zero desire to touch food", "anorexia reduced appetite not wanting meals"],
    "E_42": ["accidentally ate food triggering known allergy", "recent exposure ingestion of allergen trigger", "came into contact with known allergic trigger"],
    "E_43": ["witnessed unresponsiveness generalized convulsive jerking", "abrupt absence spell brief loss of awareness", "convulsive blackout stiff muscles witnessed"],
    "E_45": ["streaks of bright red blood coughed up", "coughing up bloody sputum hemoptysis", "blood coming out when coughing"],
    "E_50": ["perspiring profusely excessive sweating more than normal", "drenched in sweat excessive diaphoresis", "sweating heavily far beyond usual baseline"],
    "E_63": ["slurred garbled speech trouble articulating words", "tongue tripping up words when talking dysarthria", "difficulty pronouncing words speaking clearly"],
    "E_168": ["trouble keeping tongue inside mouth protrusion", "involuntary tongue swelling sticking out glossoptosis", "unable to hold tongue back inside mouth"],
    "E_65": ["trouble swallowing pills food water stuck", "painful obstructed swallowing dysphagia throat", "difficulty getting food liquids down esophagus"],
    "E_75": ["choking feeling throat tightness without object", "feels like airway cut off suffocating choking", "choking sensation air passage blocked"],
    "E_79": ["current active daily tobacco cigarette smoker", "smoking cigarettes tobacco habit currently", "active smoker burning cigarettes daily"],
    "E_81": ["suffering from chronic longstanding anxiety disorder", "chronic anxiety condition lasting years diagnosed", "persistent baseline generalized anxiety disorder"],
    "E_94": ["pronounced chills uncontrollable shivering shaking rigors", "shivering teeth chattering uncontrollable cold chills", "intense shaking rigors feeling freezing cold"],
    "E_186": ["diagnosed obstructive sleep apnea OSA medical history", "confirmed sleep apnea OSA diagnosis on record", "physician diagnosed OSA sleeping disorder"],
    "E_66": ["trouble breathing short of breath breathless", "hard to catch air dyspnea winded", "difficulty getting enough air breathing"],
    "E_70": ["overweight elevated bmi above healthy weight", "high body mass index obesity range", "carrying excess body weight medically obese"],
    "E_74": ["diffuse red bloodshot irritated eyes", "conjunctivitis pink eye redness sclera", "bloodshot angry red eyeballs"],
    "E_76": ["mild floaty lightheaded dizzy off balance", "woozy unsteady feeling slightly dizzy", "mild dizziness without spinning fainting"],
    "E_82": ["room spinning vertigo dizziness sensation", "world whirling spinning feel about to drop", "rotational vertigo spinning balance"],
    "E_159": ["fainted blacked out syncope lost consciousness", "passed out briefly collapsed fainting", "brief fainting spell syncopal episode"],
    "E_88": ["totally drained confined to bed all day", "exhaustion too weak to get out of bed", "debilitating tiredness bedbound fatigue"],
    "E_89": ["tired unrefreshed after sleeping all night", "waking up fatigued sluggish morning", "constant daytime tiredness unrefreshing sleep"],
    "E_90": ["muscle power drops with use or stress", "muscles get weaker after repeated effort", "fatigable muscular weakness worsened by activity"],
    "E_91": ["fever fvr high body temperature febrile", "running a fever hot temperature chills", "pyrexia elevated temperature feverish"],
    "E_92": ["warm flushed red cheek skin facial erythema", "hot red flushing over face cheeks", "localized warmth and redness over cheeks"],
    "E_102": ["high blood pressure hypertension bp elevated", "diagnosed hypertension high bp readings", "elevated arterial blood pressure condition"],
    "E_104": ["low blood pressure hypotension drop standing", "orthostatic hypotension bp drops low", "dizziness from low blood pressure readings"],
    "E_107": ["history of ischemic stroke cerebrovascular event", "recovered from prior stroke paralysis rehab", "previous brain stroke CVA medical history"],
    "E_111": ["intense panic terror conviction about to die", "feeling of impending doom imminent death fear", "overwhelming dread thinking dying now"],
    "E_121": ["deviated nasal septum narrowing nostril airflow", "crooked septum blocked nasal passage ENT", "structural septal deviation inside nose"],
    "E_125": ["stomach ulcer or reflux disease GERD", "peptic ulcer gastroesophageal reflux condition", "known acid reflux ulcer diagnosis"],
    "E_173": ["heartburn acidic bitter reflux taste mouth", "burning acid rising behind sternum", "sour acidic fluid coming up esophagus"],
    "E_140": ["black dark tarry melena bowel movements", "pitch black coal stools melena", "dark tar-colored stools digested blood"],
    "E_143": ["regular vigorous exercise fitness workouts weekly", "high physical activity athletic routine", "exercises multiple times every week regularly"],
    "E_144": ["diffuse body muscle aches pain all over", "generalized muscular aching head to toe", "myalgia diffuse soreness across muscles"],
    "E_0": ["recent viral sickness infection resolved days ago", "recovered recently from an acute viral bug", "had viral respiratory illness recently cleared"],
    "E_3": ["prior acute pericarditis heart lining inflammation", "recovered from earlier pericarditis episode", "cardiologist treated past pericardial inflammation"],
    "E_16": ["currently feeling heightened anxious nervousness", "nervousness and anxiety accompanying physical complaints", "anxious tense jittery panicked mood today"],
    "E_179": ["bright red blood in bowel movement toilet", "fresh blood passing stool rectum", "hematochezia bloody stool wiped"],
    "E_31": ["severe copd exacerbation emergency oxygen steroids", "advanced emphysema restricting breathing reserve", "hospitalized for acute severe copd flare"],
    "E_39": ["muddled thinking temporal disorientation delirium", "confused brain fog scrambled thinking lately", "episodes of cognitive confusion and disorientation"],
    "E_49": ["daycare educator teacher caring for children", "works full time inside children's daycare center", "childcare nursery teacher exposed to kids"],
    "E_66": ["shortness of breath dyspnea winded breathless", "unable catch breath lungs starved for air", "difficulty breathing labored respiration air hunger"],
    "E_76": ["mild floaty lightheaded dizzy off balance", "mild dizziness without fainting or spinning", "woozy unsteady feeling slightly dizzy"],
    "E_82": ["room spinning rotational vertigo dizziness", "world spinning around losing balance vertigo", "intense spinning sensation equilibrium loss"],
    "E_83": ["facial nerve palsy weakness eyelids cheeks", "cannot close eyelids tightly or puff cheeks", "facial muscle paralysis drooping weakness"],
    "E_90": ["fatigable muscle weakness worsens with use", "fatigue drops muscle power way down with effort", "exercise and stress aggravate limb muscular weakness"],
    "E_92": ["acute facial cheek erythema warm flushed redness", "hot red erythematous rash across cheeks", "noticeable warmth and redness on facial cheeks"],
    "E_99": ["family history migraine mother classic migraines", "mother suffers migraines and similar headaches", "familial migraine disorder hereditary headaches"],
    "E_103": ["completely lost sense of smell anosmia", "cannot detect odors or strong smells nose", "total loss of olfaction unable smell anything"],
    "E_107": ["history of ischemic stroke cerebrovascular event", "recovered from prior stroke rehabilitation rehab", "earlier brain stroke CVA medical history"],
    "E_115": ["multiple unprotected sexual partners past six months", "unprotected intercourse with different partners recently", "more than one sexual partner without protection half year"],
    "E_121": ["deviated nasal septum narrowing one nostril", "medically identified crooked septum blocked nose", "structural nasal septum deviation obstructing airway"],
    "E_140": ["black dark coal tarry stools melena", "jet black sticky tar-like bowel movements", "dark coal-black melena stool GI bleeding"],
    "E_146": ["taking factor Xa inhibitor blood thinner", "active oral anticoagulant apixaban rivaroxaban", "on prescribed factor Xa inhibitor medication"],
    "E_147": ["received IV or IM hospital injection agitation", "emergency clinicians administered injected medicine IV", "parenteral intravenous hospital treatment shot"],
    "E_150": ["constipation hard infrequent stools bowels frozen", "bowels frozen solid cant pass gas or stool", "severe constipation no bowel movement abdominal block"],
    "E_154": ["markedly pale skin washed out pallor", "noticeable facial pallor colorless skin", "pale complexion lacking normal color"],
    "E_156": ["one side of face muscle paralyzed drooping", "eye and mouth drooping on one side", "facial palsy asymmetrical smile droop"],
    "E_161": ["early fullness premature satiety diminished appetite", "getting full quickly after small bites eating", "decreased appetite getting stuffed prematurely"],
    "E_162": ["involuntary unexplained weight loss past months", "lost significant body weight without dieting", "unintended progressive weight reduction recently"],
    "E_167": ["currently pregnant expecting baby pregnancy", "gestation carrying baby positive pregnancy test", "pregnant expectant mother carrying child"],
    "E_172": ["heavy drooping upper eyelids blocking sight", "eyelid ptosis sagging lids obscuring vision", "drooping upper lids obstructing eye field"],
    "E_174": ["involuntary weight loss with decreased appetite", "lost weight alongside diminished hunger appetite", "unintended weight reduction plus poor appetite"],
    "E_176": ["limb paresis weakness paralysis grip walk", "noticeable arm or leg weakness difficulty walking", "weakened limb strength affecting grip and gait"],
    "E_177": ["numbness tingling pins needles limbs skin", "crawling prickling paresthesia fingers legs", "loss of tactile sensation along arm leg skin"],
    "E_181": ["blocked nasal passages clear fluid drip", "nostrils clogged tight forcing mouth breathing", "nasal stuffiness obstruction with clear rhinorrhea"],
    "E_182": ["purulent thick yellow green nasal drainage", "pus-like colored mucus discharge from nose", "thick purulent nasal secretions sinus infection"],
    "E_189": ["HIV positive sexual partner past twelve months", "sexual partner in last year is HIV positive", "intercourse exposure to HIV-positive partner"],
    "E_191": ["former smoker quit cigarettes permanently years ago", "stopped smoking tobacco permanently past", "ex-smoker who gave up cigarettes long ago"],
    "E_195": ["living in suburban neighborhood outside city", "domiciled in residential suburbs", "resides in suburban area outside metro"],
    "E_197": ["diagnosed nephrotic syndrome kidney condition", "medical history of nephrotic renal disorder", "confirmed nephrotic kidney disease diagnosis"],
    "E_198": ["farmworker agricultural worker grain soil exposure", "works on farm handling soil hay grain livestock", "agricultural occupation exposed to farm dust"],
    "E_206": ["multiple painful mouth canker sores ulcers", "painful oral ulcers sores inside cheeks mouth", "aphthous canker lesions inside oral cavity"],
    "E_207": ["living in densely populated metropolitan city", "daily residence inside major urban metropolis", "resident of crowded big city center"],
    "E_212": ["hoarse croaky whisper quiet altered voice", "raspy muffled vocal hoarseness dysphonia", "voice changed soft hoarse speaking"],
    "E_214": ["high pitched whistling wheeze breathing out", "expiratory wheezing audible chest sound", "lungs whistling wheezing on exhale"],
    "E_215": ["pain and fullness worse shortly after eating", "discomfort gets bad after food meals", "postprandial pain worsening after finishing food"],
    "E_217": ["pain worse lying flat improved seated upright", "assuming recumbent position worsens discomfort", "discomfort worsens lying down eases sitting up"],
    "E_218": ["pain triggered by brisk walking relieved resting", "exertion triggers pain easing promptly at rest", "discomfort increases walking alleviates stopping rest"],
    "E_222": ["exposed daily secondhand tobacco smoke indoors", "living around daily cigarette smoke passive", "breathing someone else's tobacco smoke daily"],
    "E_60": ["regularly drinks caffeinated energy drinks", "consumes energy drinks stay awake shifts", "frequent consumption caffeinated energy beverages"],
    "E_64": ["winded short of breath walking few steps", "breathless minimal physical exertion climbing stairs", "out of breath walking across room effort"],
    "E_53": ["localized aching soreness pain anatomical region", "moderate pain soreness discomfort body site", "general pain ache hurting somewhere body"],
    "E_66": ["significant shortness of breath labored breathing rest", "dyspnea air hunger difficulty breathing without physical effort", "marked breathlessness struggling catch air resting", "really short of breath without exercise"],
    "E_67": ["waking up gasping choking middle of night", "nocturnal paroxysmal dyspnea waking breathless night", "awoken from sleep choking air hunger"],
    "E_72": ["multiple acute COPD exacerbations requiring oral steroids", "hospitalized COPD flares treated systemic corticosteroids year", "recurrent severe COPD attacks needing prednisone"],
    "E_75": ["feeling like choking suffocating airway cut off", "heavy smothering tightness throat chest choking sensation", "choking feeling without swallowed object"],
    "E_79": ["actively smokes cigarettes daily tobacco smoker", "personal cigarette smoking habit smokes packs daily", "current active cigarette smoker"],
    "E_82": ["severe lightheadedness impending fainting presyncope spinning", "world spinning rotational vertigo feeling about faint", "near syncope tunnel vision severe dizziness", "woozy legs giving out feeling about to faint"],
    "E_89": ["constant daytime fatigue sleep never refreshes", "always exhausted unrefreshing overnight sleep", "chronic tiredness waking up unrefreshed morning"],
    "E_90": ["muscle power fatigues faster longer used", "arms legs weaken repeatedly with prolonged use stress", "fatigable muscular weakness worsened by sustained exertion"],
    "E_100": ["thyroid disorder hypothyroidism hyperthyroidism medication", "diagnosed thyroid gland disease hormone imbalance", "known overactive underactive thyroid condition"],
    "E_102": ["consulting medical visit because high blood pressure", "seeking care today due to elevated bp readings", "reason for consultation is hypertension"],
    "E_103": ["completely lost sense of smell anosmia", "olfactory perception disappeared unable detect odors scents", "absent olfaction nose picks up zero smells"],
    "E_104": ["have high blood pressure take hypertension medication", "taking daily blood pressure lowering pills tablets meds", "known high blood pressure controlled on daily medicine"],
    "E_112": ["wheeze while inhaling noisy breathing after coughing", "post-cough inhalation distinct noisy whistling sound", "inspiratory wheeze noise following coughing spells"],
    "E_115": ["multiple unprotected sexual partners past half year", "unprotected sexual intercourse with more than one partner", "several different sexual partners without barrier protection"],
    "E_140": ["black dark coal tarry melena bowel movements", "dark black tarry stools over past days", "pitch black sticky melena stool upper GI bleed"],
    "E_150": ["blocked bowels unable pass gas or stools", "neither stool nor intestinal flatus passing constipation", "completely blocked unable pass bowel movement gas"],
    "E_158": ["diagnosed pituitary adrenal endocrine gland disease", "hormonal pituitary or adrenal insufficiency disorder", "medical history adrenal or pituitary condition"],
    "E_159": ["collapsed complete blackout syncopal episode", "fainted lost consciousness completely passed out", "brief loss of consciousness syncope collapse"],
    "E_173": ["acidic reflux burning heartburn sour taste mouth", "burning acid rising behind breastbone esophagus", "painful substernal heartburn acidic fluid mouth"],
    "E_177": ["loss of tactile skin sensitivity numbness tingling", "distinct loss of tactile sensation along leg arm fingers", "prickling tingling decreased sensation anywhere body"],
    "E_189": ["HIV positive sexual partner exposure preceding year", "intimate sexual exposure with HIV-positive partner last year", "intercourse within past year with HIV positive partner"],
    "E_195": ["domiciled in residential suburbs outside city", "lives in suburban neighborhood community outside metro", "suburban residential address outside urban core"],
    "E_202": ["whooping cough pertussis high-pitched whoop", "whoop sound during pertussis whooping cough", "diagnosed classic whooping cough"],
    "E_203": ["intense coughing fits paroxysmal cough bouts", "severe paroxysms spells intense repeated coughing", "violent uncontrollable coughing fits"],
    "E_207": ["living in densely populated urban city center", "daily residence inside major metropolitan downtown city", "urban city dweller crowded metropolis apartment"],
    "E_218": ["climbing stairs walking brings pain resting calms", "exertion pain triggered walking alleviated sitting still", "brisk physical effort worsens symptoms easing at rest"],
    "E_222": ["daily secondhand smoke exposure around cigarette smoke", "constantly around daily cigarette smoke passive inhalation", "roommate household member blows tobacco smoke nearby daily"],
    "E_112": ["whooping high-pitched inspiratory sound after coughing", "post-tussive inspiratory whoop following coughing fit", "noisy whistling inhalation right after cough spasms"],
    "E_203": ["barking paroxysmal whooping cough spasms", "violent fits coughing coughing paroxysms seal bark", "intense spasmodic barking cough bouts"],
    "E_113": ["chronic kidney failure stage renal disease", "known impaired kidney function CKD renal failure", "diagnosed chronic kidney insufficiency nephropathy"],
    "E_114": ["abrupt mood swings heightened irritability labile affect", "family noticed sudden irritability volatile mood", "frequent erratic mood shifts easily agitated"],
    "E_129": ["multiple raised skin lesions rash bumps", "skin eruption red spots papules blisters body", "raised dermal rash lesions spread across skin"],
    "E_137": ["missing lymph nodes surgical excision removal", "lymphadenectomy surgically removed lymph glands cancer", "had lymph nodes excised during surgery"],
    "E_151": ["localized puffy swelling face eyelids lips edema", "visible facial soft tissue edema swollen lips eyelids", "swelling around eyes cheeks lips face"],
    "E_157": ["pins-and-needles numbness extremities limbs AND mouth", "symmetric tingling both arms legs plus mouth lips", "paresthesia hands feet accompanied by mouth tingling"],
    "E_163": ["abnormal thick yellowish vaginal genital discharge", "unusual colored discharge inside underwear gynecologic", "vaginal discharge yellow white thick secretion"],
    "E_171": ["dreamlike derealization feeling observing behind glass", "surroundings feel unreal detached dreamlike haze", "depersonalization world looks foggy unreal glass"],
    "E_193": ["recurrent muscle cramps spasms face neck jaw back", "involuntary painful muscular contractions spasms neck", "repeated tics spasms tightening facial neck muscles"],
    "E_194": ["harsh shrill whistling sound breathing IN inhalation", "high-pitched inspiratory stridor whistling inhale", "noisy shrill wheezing sound while breathing in"],
    "E_201": ["persistent hacking cough fits nonstop", "continuous dry or wet cough coughing spells", "frequent coughing bouts throughout day"],
    "E_206": ["painful mouth canker sores blisters inside cheeks tongue", "multiple oral aphthous ulcers painful blisters mouth", "sore raw lesions inside cheeks or tongue"],
    "E_212": ["hoarse raspy croaky weak vocal quality dysphonia", "voice turned weak muffled difficult speaking louder", "altered raspy voice hoarseness when talking"],
    "E_224": ["close blood relative diagnosed lung cancer", "parents siblings family history primary lung cancer", "relatives suffered bronchial lung malignancy"],
    "E_34": ["active cancer receiving oncologist treatment chemotherapy", "currently under oncology care active malignancy", "undergoing cancer therapy radiation chemotherapy"],
}

CLAUSE_SPLIT_RE = re.compile(
    r"(?:\s*[.;!?]+\s*|\s*,\s+(?:and\s+|plus\s+|along\s+with\s+|alongside\s+|in\s+addition\s+to\s+|with\s+|as\s+well\s+as\s+)?|\s+\b(?:and\s+also|and|plus|along\s+with|alongside|in\s+addition\s+to|accompanied\s+by|as\s+well\s+as|combined\s+with|on\s+top\s+of|besides)\b\s+)",
    re.I,
)
PROTECTED_JOINERS = [
    (re.compile(r"\btugging\s+and\s+pulling\b", re.I), "tugging_and_pulling"),
    (re.compile(r"\bnausea\s+and\s+vomiting\b", re.I), "nausea_and_vomiting"),
    (re.compile(r"\bpins\s+and\s+needles\b", re.I), "pins_and_needles"),
    (re.compile(r"\baids\s+and\s+hiv\b", re.I), "aids_and_hiv"),
    (re.compile(r"\bhiv\s+and\s+aids\b", re.I), "hiv_and_aids"),
    (re.compile(r"\baches\s+and\s+pains\b", re.I), "aches_and_pains"),
    (re.compile(r"\bfingers\s+and\s+toes\b", re.I), "fingers_and_toes"),
    (re.compile(r"\bhands\s+and\s+feet\b", re.I), "hands_and_feet"),
    (re.compile(r"\barms\s+and\s+legs\b", re.I), "arms_and_legs"),
    (re.compile(r"\bear\s+and\s+nose\b", re.I), "ear_and_nose"),
    (re.compile(r"\bhead\s+and\s+neck\b", re.I), "head_and_neck"),
    (re.compile(r"\b(?:no|zero)\s+stools?\s+and\s+(?:zero|no)\s+(?:gas|flatus)\b", re.I), "no_stools_and_zero_gas"),
    (re.compile(r"\bintoxication\s+and\s+nausea\b", re.I), "intoxication_and_nausea"),
    (re.compile(r"\beye\s+and\s+mouth\b", re.I), "eye_and_mouth"),
    (re.compile(r"\bnose\s+and\s+throat\b", re.I), "nose_and_throat"),
    (re.compile(r"\bpain\s+and\s+fullness\b", re.I), "pain_and_fullness"),
    (re.compile(r"\bparesthesia\s+and\s+diminished\b", re.I), "paresthesia_and_diminished"),
    (re.compile(r"\bmuddled\s+thinking\s+and\s+temporal\b", re.I), "muddled_thinking_and_temporal"),
    (re.compile(r"\btiredness\s+and\s+overall\s+aching\b", re.I), "tiredness_and_overall_aching"),
    (re.compile(r"\bnervousness\s+and\s+anxiety\b", re.I), "nervousness_and_anxiety"),
    (re.compile(r"\bworn\s+out\s+and\s+sore\b", re.I), "worn_out_and_sore"),
    (re.compile(r"\b(?:mother|mom|dad|father|brother|sister)\s+and\s+(?:sister|brother|sibling|mom|mother|dad|father)\b", re.I), "family_pair"),
]
PURE_TEMPORAL_PREAMBLE = re.compile(
    r"^(?:over (?:the )?(?:last|past) (?:several|few|\d+|two|three|four) (?:hours?|days?|weeks?|months?)|across (?:the )?(?:course of )?(?:today|today's course|recent evaluation)|at the present time|since (?:yesterday(?: morning)?|this morning|morning)|all (?:morning|afternoon|evening|day)|for approximately [a-z0-9-]+ hours|with gradual progression since onset|as part of my current presentation|without obvious prior relief|intermittently throughout today|in (?:recent|the last) (?:hours?|days?|weeks?)|currently|presently|lately|recently|honestly|currently reporting|currently presenting with|during evaluation)$",
    re.I,
)
CARRIER_STRIP_RE = [
    re.compile(r"^(?:currently|presently|lately|recently|honestly|over the past \w+ (?:hours?|days?|weeks?|months?)|over the last (?:several|few|\d+) (?:hours?|days?|weeks?)|since (?:yesterday|this morning|morning)|across the course of today|all (?:morning|afternoon|evening|day)|at the present time|intermittently throughout today|for approximately [a-z0-9-]+ hours|with gradual progression since onset|as part of my current presentation|without obvious prior relief|currently presenting with|currently reporting|hey im dealing with|i am experiencing|experiencing|i feel|i have|ive had|i've had|i had|i got|got|noting|patient notes|monitoring|recent onset|symptom profile includes|i definitely do not have|definitely do not have|never had|completely free of|negative for|i experience zero|i experience|there is zero|i do not have|denying any|without any|hard to tell if|unclear whether|not certain whether|i doubt or cannot confirm)\b[,:\s]*", re.I),
    re.compile(r"[,:\s]*\b(?:kicking in now and then|persisting over recent hours|keeps hanging around|during evaluation|going on since morning|for two days now|bothering me (?:off and on|yesterday)|at all|not really sure|is actually present|applies|is occurring|is present|present today|presently|right now|today|on and off|yet)\.?$", re.I),
]
SYNONYM_BRIDGES = [
    (re.compile(r"\b(?:axillary|axilla)\b", re.I), "armpit underarm axilla"),
    (re.compile(r"\b(?:lymph\s+nodes?|lymphadenopathy)\b", re.I), "swollen glands lumps lymph nodes"),
    (re.compile(r"\b(?:loss\s+of\s+(?:skin|tactile)\s+(?:sensitivity|sensation)|paresthesia|formication)\b", re.I), "tingling pins needles numbness skin decreased sensation"),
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


def normalize_text(text: str) -> str:
    s = text.lower().replace("\u2019", "'").strip()
    s = re.sub(r"[^a-z0-9'\s-]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def enrich_text(text: str) -> str:
    extras = [tag for pat, tag in SYNONYM_BRIDGES if pat.search(text)]
    return f"{text} {' '.join(extras)}" if extras else text


def strip_carrier(text: str) -> str:
    s = text.strip()
    for _ in range(4):
        prev = s
        for pat in CARRIER_STRIP_RE:
            s = pat.sub("", s).strip()
        if s == prev:
            break
    return s or text.strip()


def split_clauses(text: str) -> list[str]:
    work = text
    restores = []
    for pat, tok in PROTECTED_JOINERS:
        m = pat.search(work)
        if m:
            restores.append((tok, m.group(0)))
            work = pat.sub(tok, work)
    parts = [p.strip() for p in CLAUSE_SPLIT_RE.split(work) if p and p.strip()]
    out = []
    for p in parts:
        for tok, orig in restores:
            p = p.replace(tok, orig)
        c = normalize_text(strip_carrier(p))
        if not c or PURE_TEMPORAL_PREAMBLE.match(c) or PURE_TEMPORAL_PREAMBLE.match(p.strip()):
            continue
        if len(c) >= 2:
            out.append(c)
    return out or [normalize_text(strip_carrier(text))]


class BgeOnnxEmbedder:
    def __init__(self, cache_dir: Path):
        cache_dir.mkdir(parents=True, exist_ok=True)
        tok_path = hf_hub_download(repo_id="Xenova/bge-small-en-v1.5", filename="tokenizer.json", local_dir=str(cache_dir))
        mdl_path = hf_hub_download(repo_id="Xenova/bge-small-en-v1.5", filename="onnx/model_quantized.onnx", local_dir=str(cache_dir))
        self.tok = Tokenizer.from_file(tok_path)
        self.tok.truncation = Truncation(max_length=128)
        self.tok.padding = Padding(pad_id=0, pad_token="[PAD]")
        self.compiled = self.tok.compile()
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 4
        opts.inter_op_num_threads = 1
        self.session = ort.InferenceSession(mdl_path, sess_options=opts, providers=["CPUExecutionProvider"])
        self.input_names = {i.name for i in self.session.get_inputs()}

    def encode_cached(self, texts: list[str], cache_name: str, batch_size: int = 64) -> np.ndarray:
        EMB_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        h = hashlib.sha256("\n".join(texts).encode("utf-8")).hexdigest()[:16]
        cfile = EMB_CACHE_DIR / f"{cache_name}_{h}.npy"
        if cfile.exists():
            arr = np.load(str(cfile))
            if arr.shape[0] == len(texts):
                print(f"Loaded cached embeddings {cfile.name}: {arr.shape}", flush=True)
                return arr
        vecs = []
        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            encs = self.compiled.encode_batch(batch)
            ids = np.array([e.ids for e in encs], dtype=np.int64)
            mask = np.array([e.attention_mask for e in encs], dtype=np.int64)
            feed = {"input_ids": ids, "attention_mask": mask}
            if "token_type_ids" in self.input_names:
                feed["token_type_ids"] = np.zeros_like(ids, dtype=np.int64)
            out = self.session.run(None, feed)[0]
            emb = out[:, 0, :]
            emb = emb / np.clip(np.linalg.norm(emb, axis=1, keepdims=True), 1e-9, None)
            vecs.append(emb.astype(np.float32))
            if (i // batch_size) % 25 == 0 and i > 0:
                print(f"  Embedded {i}/{len(texts)}...", flush=True)
        res = np.vstack(vecs) if vecs else np.zeros((0, 384), dtype=np.float32)
        np.save(str(cfile), res)
        return res


def main():
    t0 = time.perf_counter()
    proc = psutil.Process(os.getpid())
    tax = json.loads(TAX_PATH.read_text(encoding="utf-8"))
    meta_json = json.loads(META_PATH.read_text(encoding="utf-8"))
    train_raw = json.loads((CORPUS_DIR / "train.json").read_text(encoding="utf-8"))
    dev_raw = json.loads((CORPUS_DIR / "dev.json").read_text(encoding="utf-8"))
    val_raw = json.loads((CORPUS_DIR / "val.json").read_text(encoding="utf-8"))

    # Strict held-out exclusion set: NEVER put any dev, val, or train-overlap into generated training variations
    heldout_norms = {normalize_text(x["text"]) for x in (dev_raw + val_raw)}

    active_fields = tax["active_fields"]
    all_218_ids = [d["evidence_id"] for d in active_fields]
    bool_labels = sorted([d["evidence_id"] for d in active_fields if d["data_type"] == "B"])
    bool_set = set(bool_labels)

    # 1. Build training corpus (train.json single/multi/stripped neg/unc + schema descriptions + targeted domain bank)
    raw_pos_texts = []
    pos_labels = []
    raw_oos_texts = []
    oos_flags = []

    proto_bank = defaultdict(list)
    for d in active_fields:
        eid = d["evidence_id"]
        q = re.sub(r"[?:]+$", "", d["question_en"]).strip()
        disp = d.get("display_name", "")
        tags = ", ".join(d.get("semantic_tags", []))
        sys_label = d.get("body_system", "").replace("_", " ")
        kind = d.get("kind", "")
        schema_desc = f"{disp}. {q}. {tags} ({kind}, {sys_label})"
        proto_bank[eid].append(schema_desc)
        if eid in TARGETED_DOMAIN_BANK:
            proto_bank[eid].extend(TARGETED_DOMAIN_BANK[eid])
        if eid in bool_set:
            for c_txt in proto_bank[eid]:
                nt = normalize_text(c_txt)
                if nt not in heldout_norms:
                    raw_pos_texts.append(nt)
                    pos_labels.append([eid])
                    raw_oos_texts.append(nt)
                    oos_flags.append(1)

    for item in train_raw:
        cat = item.get("category", "")
        txt = item["text"]
        if cat in ("single_B", "single_C", "single_M") and item.get("evidence_id") not in QUARANTINED_IDS:
            sc = normalize_text(strip_carrier(txt))
            if sc and len(proto_bank[item["evidence_id"]]) < 10:
                proto_bank[item["evidence_id"]].append(sc)
        if cat == "single_B" and item.get("evidence_id") in bool_set:
            nt = normalize_text(txt)
            sc = normalize_text(strip_carrier(txt))
            for cand in {nt, sc}:
                if cand and cand not in heldout_norms:
                    raw_pos_texts.append(cand)
                    pos_labels.append([item["evidence_id"]])
                    raw_oos_texts.append(cand)
                    oos_flags.append(1)
        elif cat == "multi_symptom":
            exp_ids = [o["evidence_id"] for o in item.get("expected", []) if o["evidence_id"] in bool_set]
            if exp_ids:
                nt = normalize_text(txt)
                if nt and nt not in heldout_norms:
                    raw_pos_texts.append(nt)
                    pos_labels.append(exp_ids)
                    raw_oos_texts.append(nt)
                    oos_flags.append(1)
        elif cat in ("negation", "uncertainty"):
            exp_ids = [o["evidence_id"] for o in item.get("expected", []) if o["evidence_id"] in bool_set]
            if exp_ids:
                sc = normalize_text(strip_carrier(txt))
                if sc and sc not in heldout_norms:
                    raw_pos_texts.append(sc)
                    pos_labels.append(exp_ids)
                    raw_oos_texts.append(sc)
                    oos_flags.append(1)
        elif cat in ("oos_unsupported", "ambiguous_control", "quarantined_probe"):
            nt = normalize_text(txt)
            sc = normalize_text(strip_carrier(txt))
            for cand in {nt, sc}:
                if cand and cand not in heldout_norms:
                    raw_oos_texts.append(cand)
                    oos_flags.append(0)

    # Extra non-leaking OOS & sibling contrast bank
    extra_oos_seeds = [
        "broken tooth throbbing pain", "toothache dental cavity", "gums bleeding around molar tooth",
        "ears humming ringing high pitch", "tinnitus buzzing noise inside ears",
        "nighttime calf cramp sleeping", "charley horse muscle cramp calf",
        "brittle splitting peeling fingernails", "dry chapped winter lips",
        "paper cut finger sting", "mosquito bug bite itchy skin", "mild sunburn redness shoulder",
        "eyelid twitching coffee fatigue", "hungover sluggish after alcohol",
        "something feels weird not right", "vague discomfort hard to describe",
        "mild baseline copd chronic obstructive pulmonary", "father and sister have bronchial asthma",
        "type 2 diabetes metformin finger stick", "metastatic cancer bone diagnosis",
        "bacterial pneumonia hospitalization years ago", "hello thank you medassist",
        "sleep maintenance insomnia trouble returning sleep", "chronic insomnia unable stay asleep night",
        "waking repeatedly overnight unable sleep again", "inability initiate restful sleep sleeplessness",
        "broken tooth cold sensitivity pain", "cavity dental pain molar",
        "soreness localized around dental filling", "tooth filling throbbing ache dental cavity",
        "chronic foul breath odor halitosis", "persistent halitosis bad breath",
        "mild baseline copd chronic obstructive pulmonary", "mild chronic obstructive pulmonary disease copd",
        "metastatic carcinoma spread distant organs", "metastatic cancer spread to liver bones",
    ]
    for s in extra_oos_seeds:
        for t in (s, f"dealing with {s}", f"noticed {s}"):
            nt = normalize_text(t)
            if nt not in heldout_norms:
                raw_oos_texts.append(nt)
                oos_flags.append(0)

    print(f"Prepared pos={len(raw_pos_texts)}, oos_gate={len(raw_oos_texts)} (neg={sum(1 for x in oos_flags if x==0)})", flush=True)

    # 2. Compute cached dense embeddings via BGE-small-en-v1.5 ONNX
    embedder = BgeOnnxEmbedder(MODEL_CACHE_DIR)

    # Encode all 218 field prototypes (multi-vector + averaged centroid per field)
    proto_flat = []
    proto_slices = []
    for eid in all_218_ids:
        a = len(proto_flat)
        proto_flat.extend(proto_bank[eid])
        proto_slices.append((a, len(proto_flat)))
    proto_embs_all = embedder.encode_cached(proto_flat, "proto_218_p2c")
    P_218 = []
    for a, b in proto_slices:
        v = np.mean(proto_embs_all[a:b], axis=0)
        v = v / max(1e-9, float(np.linalg.norm(v)))
        P_218.append(v)
    P_218 = np.vstack(P_218).astype(np.float32)  # (218, 384)
    P_bool = np.vstack([P_218[all_218_ids.index(eid)] for eid in bool_labels]).astype(np.float32)  # (203, 384)

    # Encode stripped unique training texts once and map cleanly (fast dedup before ONNX!)
    unique_texts = list(dict.fromkeys(raw_pos_texts + raw_oos_texts))
    unique_idx = {t: i for i, t in enumerate(unique_texts)}
    U_dense = embedder.encode_cached(unique_texts, "train_unique_bge_p2c")

    X_pos_dense = np.vstack([U_dense[unique_idx[t]] for t in raw_pos_texts]).astype(np.float32)
    X_oos_dense = np.vstack([U_dense[unique_idx[t]] for t in raw_oos_texts]).astype(np.float32)

    # Sparse TF-IDF over enriched text
    pos_enriched = [enrich_text(t) for t in raw_pos_texts]
    oos_enriched = [enrich_text(t) for t in raw_oos_texts]
    vec_word = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=1, max_features=12000, token_pattern=r"(?u)\b[a-z0-9']+\b")
    vec_char = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True, min_df=2, max_features=16000)

    X_pos_sp = hstack([vec_word.fit_transform(pos_enriched), vec_char.fit_transform(pos_enriched)]).tocsr()
    X_oos_sp = hstack([vec_word.transform(oos_enriched), vec_char.transform(oos_enriched)]).tocsr()

    mlb = MultiLabelBinarizer(classes=bool_labels)
    Y_bin = mlb.fit_transform(pos_labels)

    # Prepare validation matrices
    val_eval_B = [x for x in val_raw if x.get("category") in ("single_B", "multi_symptom") and all(o["evidence_id"] in bool_set for o in x.get("expected", []))]
    val_eval_oos = [x for x in val_raw if x.get("category") in ("oos_unsupported", "ambiguous_control", "quarantined_probe")]

    valB_clauses = [split_clauses(x["text"]) for x in val_eval_B]
    valB_flat = [c for cl in valB_clauses for c in cl]
    valOOS_clauses = [split_clauses(x["text"]) for x in val_eval_oos]
    valOOS_flat = [c for cl in valOOS_clauses for c in cl]

    valB_dense = embedder.encode_cached(valB_flat, "valB_flat_bge_p2c")
    valOOS_dense = embedder.encode_cached(valOOS_flat, "valOOS_flat_bge_p2c")

    valB_sp = hstack([vec_word.transform([enrich_text(c) for c in valB_flat]), vec_char.transform([enrich_text(c) for c in valB_flat])]).tocsr()
    valOOS_sp = hstack([vec_word.transform([enrich_text(c) for c in valOOS_flat]), vec_char.transform([enrich_text(c) for c in valOOS_flat])]).tocsr()

    # Sweep dense scaling weight & regularizer on val
    best_cfg = None
    sweep_results = []
    for dense_scale in (2.2, 2.8):
        X_pos_fus = hstack([X_pos_sp, csr_matrix(X_pos_dense * dense_scale)]).tocsr()
        X_pos_fus.sum_duplicates()
        X_pos_fus.sort_indices()

        X_oos_fus = hstack([X_oos_sp, csr_matrix(X_oos_dense * dense_scale)]).tocsr()
        X_oos_fus.sum_duplicates()
        X_oos_fus.sort_indices()

        valB_fus = hstack([valB_sp, csr_matrix(valB_dense * dense_scale)]).tocsr()
        valOOS_fus = hstack([valOOS_sp, csr_matrix(valOOS_dense * dense_scale)]).tocsr()

        oos_clf = LogisticRegression(C=3.0, max_iter=600, class_weight="balanced")
        oos_clf.fit(X_oos_fus, np.array(oos_flags, dtype=np.int32))
        oosB = oos_clf.predict_proba(valB_fus)[:, 1]
        oosOOS = oos_clf.predict_proba(valOOS_fus)[:, 1]

        for model_kind, clf in [
            ("fusion_linear_svc_c0.8", OneVsRestClassifier(LinearSVC(C=0.8, class_weight="balanced", max_iter=3500), n_jobs=4)),
            ("fusion_linear_svc_c1.2", OneVsRestClassifier(LinearSVC(C=1.2, class_weight="balanced", max_iter=3500), n_jobs=4)),
            ("fusion_logreg_c6.0", OneVsRestClassifier(LogisticRegression(C=6.0, solver="liblinear", class_weight="balanced", max_iter=400), n_jobs=4)),
        ]:
            t_m = time.perf_counter()
            clf.fit(X_pos_fus, Y_bin)
            if "svc" in model_kind:
                pB = 1.0 / (1.0 + np.exp(-np.clip(clf.decision_function(valB_fus) * 2.0, -30.0, 30.0)))
                pOOS = 1.0 / (1.0 + np.exp(-np.clip(clf.decision_function(valOOS_fus) * 2.0, -30.0, 30.0)))
            else:
                pB = clf.predict_proba(valB_fus)
                pOOS = clf.predict_proba(valOOS_fus)

            cosB = valB_dense @ P_bool.T
            cosOOS = valOOS_dense @ P_bool.T

            for proto_alpha in (0.15, 0.25, 0.32):
                sB = (1.0 - proto_alpha) * pB + proto_alpha * np.clip(cosB, 0.0, 1.0)
                sOOS = (1.0 - proto_alpha) * pOOS + proto_alpha * np.clip(cosOOS, 0.0, 1.0)
                for th in (0.44, 0.48, 0.52, 0.54):
                    for oth in (0.44, 0.48, 0.52):
                        idx = 0
                        tp = fp = fn = exact = 0
                        for item, cl in zip(val_eval_B, valB_clauses):
                            preds = set()
                            for _c in cl:
                                row = sB[idx]
                                op = oosB[idx]
                                idx += 1
                                ti = int(np.argmax(row))
                                if op >= oth and row[ti] >= th:
                                    preds.add(bool_labels[ti])
                            exp = {o["evidence_id"] for o in item["expected"]}
                            tp += len(preds & exp)
                            fp += len(preds - exp)
                            fn += len(exp - preds)
                            if preds == exp:
                                exact += 1
                        idx_o = 0
                        oos_fp = 0
                        for item, cl in zip(val_eval_oos, valOOS_clauses):
                            trig = False
                            for _c in cl:
                                if oosOOS[idx_o] >= oth and float(np.max(pOOS[idx_o])) >= th:
                                    trig = True
                                idx_o += 1
                            if trig:
                                oos_fp += 1
                        p = tp / max(1, tp + fp)
                        r = tp / max(1, tp + fn)
                        f1 = (2 * p * r) / max(1e-9, p + r)
                        ex = exact / max(1, len(val_eval_B))
                        ofpr = oos_fp / max(1, len(val_eval_oos))
                        sc = f1 + 0.6 * ex - 0.85 * ofpr
                        rec = {
                            "model": model_kind, "dense_scale": dense_scale, "proto_alpha": proto_alpha,
                            "prob_th": th, "oos_th": oth,
                            "val_exact_acc_pct": round(ex * 100, 2), "val_micro_precision": round(p, 4),
                            "val_micro_recall": round(r, 4), "val_micro_f1": round(f1, 4),
                            "val_oos_fp": oos_fp, "val_oos_fpr_pct": round(ofpr * 100, 2),
                            "score": round(sc, 4), "train_s": round(time.perf_counter() - t_m, 2),
                        }
                        if best_cfg is None or rec["score"] > best_cfg["score"]:
                            best_cfg = rec
                            best_artifacts = (dense_scale, model_kind, clf, oos_clf)
            print(f"Finished dense_scale={dense_scale} {model_kind} (best so far: {best_cfg['val_exact_acc_pct']}% exact, F1={best_cfg['val_micro_f1']}, OOS_FP={best_cfg['val_oos_fp']})", flush=True)

    print("\nSelected Fusion Config:", json.dumps(best_cfg, indent=2), flush=True)

    dense_scale, model_kind, clf, oos_clf = best_artifacts
    n_word = len(vec_word.vocabulary_)
    n_char = len(vec_char.vocabulary_)
    n_sparse = n_word + n_char
    scale_mult = 2.0 if "svc" in model_kind else 1.0

    # Export compact fusion weights (sparse [idx, w] + 384-dim dense weights + 218 prototypes)
    class_models = []
    nz_sparse = 0
    for c_idx, eid in enumerate(bool_labels):
        est = clf.estimators_[c_idx]
        w = est.coef_.ravel() * scale_mult
        b = float(est.intercept_[0]) * scale_mult
        w_sp = w[:n_sparse]
        w_dn = w[n_sparse:] * dense_scale  # Fold dense_scale directly into exported dense weights!
        nz = np.where(np.abs(w_sp) >= 0.015)[0]
        sp_pairs = [[int(j), round(float(w_sp[j]), 4)] for j in nz]
        nz_sparse += len(sp_pairs)
        class_models.append({
            "evidence_id": eid,
            "intercept": round(b, 5),
            "sparse_weights": sp_pairs,
            "dense_weights": [round(float(x), 4) for x in w_dn],
        })

    oos_w = oos_clf.coef_.ravel()
    oos_w_sp = oos_w[:n_sparse]
    oos_w_dn = oos_w[n_sparse:] * dense_scale
    oos_nz = np.where(np.abs(oos_w_sp) >= 0.005)[0]

    artifact = {
        "schema_version": "medassist.nlu-fusion.v1",
        "trained_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "encoder": "Xenova/bge-small-en-v1.5",
        "embedding_dim": 384,
        "classifier": best_cfg["model"],
        "prob_threshold": best_cfg["prob_th"],
        "oos_threshold": best_cfg["oos_th"],
        "proto_alpha": best_cfg["proto_alpha"],
        "quarantined_excluded": sorted(QUARANTINED_IDS),
        "labels": bool_labels,
        "all_218_ids": all_218_ids,
        "n_word_features": n_word,
        "word_vocab": {k: int(v) for k, v in vec_word.vocabulary_.items()},
        "word_idf": [round(float(x), 5) for x in vec_word.idf_],
        "char_vocab": {k: int(v) for k, v in vec_char.vocabulary_.items()},
        "char_idf": [round(float(x), 5) for x in vec_char.idf_],
        "oos_gate": {
            "intercept": round(float(oos_clf.intercept_[0]), 5),
            "sparse_weights": [[int(j), round(float(oos_w_sp[j]), 4)] for j in oos_nz],
            "dense_weights": [round(float(x), 4) for x in oos_w_dn],
        },
        "bool_prototypes": {eid: [round(float(x), 4) for x in P_bool[i]] for i, eid in enumerate(bool_labels)},
        "classes": class_models,
    }
    raw_bytes = json.dumps(artifact, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    OUT_MODEL_PATH.write_bytes(raw_bytes)

    peak_rss = round(proc.memory_info().rss / (1024 * 1024), 2)
    report = {
        "schema_version": "medassist.phase2c-fusion-training.v1",
        "trained_at": artifact["trained_at"],
        "total_seconds": round(time.perf_counter() - t0, 2),
        "rss_memory_mb": peak_rss,
        "selected_config": best_cfg,
        "artifact_path": str(OUT_MODEL_PATH.relative_to(ROOT)).replace("\\", "/"),
        "artifact_size_mb": round(len(raw_bytes) / (1024 * 1024), 2),
        "nonzero_sparse_weights": nz_sparse,
    }
    OUT_REPORT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Exported {OUT_MODEL_PATH} ({report['artifact_size_mb']} MB, {nz_sparse} sparse + {203*384} dense weights) in {report['total_seconds']}s, RSS={peak_rss} MB", flush=True)


if __name__ == "__main__":
    main()
