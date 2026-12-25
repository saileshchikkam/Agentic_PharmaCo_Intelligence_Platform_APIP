# scripts/generate_concepts.py
"""Comprehensive 218-field vocabulary concepts generator for MedAssist.
Preserves all 30 existing anchors, aliases, and wording verbatim.
Maps all 110 symptoms and 108 active antecedents.
Preserves 5 quarantined fields as excluded.
"""
import json
import re
from pathlib import Path

# Load metadata
metadata = json.loads(Path("models/medassist_ai/docs/symptom-schema-metadata.json").read_text(encoding="utf-8"))
items = {i["evidence_id"]: i for i in metadata["items"]}
quarantined_ids = {"E_69", "E_37", "E_118", "E_123", "E_87"}

# The 30 existing base anchors verbatim:
existing_base_anchors = {
    "E_53": ("pain", r"\bpain\b|\bhead\s*ache\b|\bstomach\s*ache\b|\b(?:head|stomach)\b[^.!?;]{0,24}\bhurt(?:ing|s)?\b"),
    "E_201": ("cough", r"\bcough(?:ing)?\b|^\s*cgh(?:\s+(?:since|for|today)\b|[.!]?\s*$)|\b(?:have|having|no|maybe|perhaps) cgh\b"),
    "E_91": ("fever", r"\bfever(?:ish)?\b"),
    "E_97": ("sore throat", r"\bsore throat\b|\bthroat (?:is |feels? )?sore\b"),
    "E_51": ("diarrhea", r"\bdiarrh(?:ea|oea)\b"),
    "E_148": ("nausea", r"\bnause(?:a|ous|ated)\b|\bfeel(?:ing)? sick to (?:my|the) stomach\b|\bfeel(?:ing)? like (?:vomiting|throwing up)\b"),
    "E_211": ("repeated vomiting", r"\b(?:repeated(?:ly)?|keep|kept) (?:vomit(?:ing)?|throwing up)\b|\bvomit(?:ing)? repeatedly\b"),
    "E_129": ("rash or skin lesions", r"\brash\b|\bskin lesions?\b"),
    "E_151": ("swelling", r"\bswell(?:ing|ed)?\b|\bswollen\b"),
    "E_30": ("abdominal bloating", r"\b(?:abdom(?:inal|en)|stomach|belly) (?:is |feels? )?bloat(?:ed|ing)\b|\bbloat(?:ed|ing) (?:stomach|belly)\b"),
    "E_94": ("chills", r"\bchills\b"),
    "E_50": ("sweating", r"\bsweat(?:ing)?\b"),
    "E_144": ("diffuse muscle pain", r"\b(?:muscle aches? all over|diffuse muscle pain|all.over muscle aches?|body (?:is )?aching all over|body aching all over)\b"),
    "E_175": ("new fatigue or body aches", r"\b(?:new fatigue|body aches|malaise)\b"),
    "E_89": ("constant fatigue or unrefreshing sleep", r"\b(?:(?:constant|persistent|chronic)\s+fatigue|always tired|unrefreshing sleep|fatigue\s+(?:keeps?\s+)?drain(?:s|ing)\s+me)\b"),
    "E_181": ("nasal congestion or clear runny nose", r"\b(?:nasal congestion|stuffy nose|clear runny nose)\b"),
    "E_182": ("green or yellow nasal discharge", r"\b(?:green|yellow) (?:nasal discharge|mucus from (?:my|the) nose)\b"),
    "E_103": ("loss of smell", r"\b(?:loss of smell|lost (?:my )?sense of smell|cannot smell)\b"),
    "E_212": ("hoarse voice", r"\bhoarse(?: voice)?\b"),
    "E_203": ("intense coughing fits", r"\b(?:intense|severe) cough(?:ing)? fits\b"),
    "E_166": ("vomiting after coughing", r"\b(?:vomit(?:ing)?|throw(?:ing)? up) after cough(?:ing)?\b"),
    "E_219": ("symptoms worse at night", r"\b(?:worse|mostly|especially) at night\b"),
    "E_32": ("decreased appetite", r"\b(?:decreased|less|reduced) appetite\b"),
    "E_74": ("red eyes", r"\bred eyes?\b"),
    "E_127": ("excessive tears", r"\b(?:excessive tears|eyes? water(?:ing)? a lot)\b"),
    "E_170": ("severe eye itching", r"\b(?:severe(?:ly)? itchy eyes?|eyes? itch(?:ing)? severely)\b"),
    "E_93": ("numb feet", r"\b(?:numb feet|feet (?:are |feel )?numb)\b"),
    "E_177": ("numbness or tingling", r"\b(?:numbness|tingling)\b"),
    "E_76": ("slight dizziness or lightheadedness", r"\b(?:slight(?:ly)? dizzy|lightheaded(?:ness)?)\b"),
    "E_66": ("significant shortness of breath or difficulty breathing", r"\b(?:significant (?:shortness of breath|difficulty breathing)|can breathe normally|breathing normally)\b"),
}

# The existing aliases verbatim for the 30 anchors:
existing_aliases = {
    "E_201": [
        "cough", "coughing", "coughed", "been coughing", "persistent cough", "couhg", "coughng",
        "cogh", "coffing", "couffing", "coffin", "daggu", "daggina", "daggu vastondi",
        "daggu undi", "dagguthunna", "dry daggu", "severe daggu", "దగ్గు", "దగ్గుగా ఉంది", "దగ్గు వస్తుంది"
    ],
    "E_53": [
        "stomach pain", "abdominal pain", "belly ache", "belly pain", "headache", "head ache",
        "head hurts", "head hurting", "head has been hurting", "head paining", "head is paining",
        "hed is paining", "hed paining", "head has been aching", "aching head", "aching hed",
        "hed hurts", "hed hurting", "hedache", "hed ache", "tummy hurting", "belly ache bad",
        "stomach pain coming going", "pain coming and going", "pain coming going", "bad stomach ache",
        "bad headache", "back pain", "throat is paining", "throat paining", "body is aching",
        "stomach has hurt", "stomach hurts", "lower back pain", "lower back has been aching",
        "back aches", "stomache ache", "headach", "talanoppi", "thala noppi", "tala noppi",
        "kadupu noppi", "kadupunoppi", "kadupulo noppi", "noppi", "తలనొప్పి", "తల నొప్పి",
        "కడుపు నొప్పి", "కడుపునొప్పి", "నొప్పి"
    ],
    "E_148": [
        "nausea", "nauseous", "nauseated", "nausous", "nausia", "feel a bit pukey",
        "feeling sick to my stomach", "feel like puking", "feeling like puking",
        "feel sick to my stomach", "feel like vomiting", "feel like throwing up",
        "pukey feeling", "pukey feeling in stomach", "feeling pukey", "feel like pukin",
        "vanthulu", "vaanthulu", "vanthi sensation", "vanti vastunnatlu", "vanthi", "వాంతులు", "వాంతి"
    ],
    "E_51": [
        "diarrhea", "diarrhoea", "diarhea", "loose motion", "loose motions", "motions are loose",
        "motions loose", "motions loose from morning", "tummy upset with loose motions",
        "the runs", "diarhoea", "diarrea", "virechanalu", "virechanaalu", "motions avtunnayi",
        "motions aithunnai", "విరేచనాలు"
    ],
    "E_91": [
        "fever", "feverish", "fevr", "body burning hot", "burning hot body", "burning body",
        "jwaram", "jvaram", "jvaramu", "jwaramga undi", "jwaram vastondi", "high jwaram",
        "జ్వరం", "జ్వరము", "జ్వరంగా ఉంది"
    ],
    "E_97": [
        "sore throat", "throat feels sore", "throat has been sore", "throat feels soor",
        "sore thrt", "sore throaat", "soar throat", "throat scratching while swallowing",
        "scratchy throat", "gontu noppi", "gonthu noppi", "gontulo manta", "gonthu manta",
        "గొంతు నొప్పి", "గొంతు మంట"
    ],
    "E_181": [
        "nasal congestion", "nose is blocked", "nose is stuffy", "nose is stufy",
        "nose feels congested", "nose fully blocked", "nose blocked", "blocked nose",
        "nose water coming", "watery runny nose", "stuffy nose", "clear runny nose",
        "mukku karuthondi", "mukku kaaradam", "ముక్కు కారుతోంది"
    ],
    "E_182": ["green nasal discharge", "yellow nasal discharge"],
    "E_94": ["chills", "chillls", "feel shivery", "shivering", "shivers", "chali", "చలి"],
    "E_129": ["rash", "skin lesion", "skin lesions", "itchy red spots", "blotchy skin", "hives"],
    "E_50": ["sweating", "sweat", "soaked in sweat"],
    "E_211": ["repeated vomiting", "repeatedly vomiting", "keep vomiting", "vomiting repeatedly", "vomting repeatedly", "keep throwing up", "throwing up everything"],
    "E_219": ["worse at night", "mostly at night", "especially at night", "worse after bedtime"],
    "E_89": ["constant fatigue", "always tired", "always tierd", "tierd", "unrefreshing sleep", "constantly exhausted", "fatigue keeps draining me"],
    "E_144": [
        "diffuse muscle pain", "muscle aches all over", "diffuse muscle aches",
        "body is aching all over", "body aching all over", "aching all over",
        "muscle pain all over", "all over muscle aches", "every muscle aches", "every muscle in my body aches"
    ],
    "E_74": ["red eyes", "red eye", "eyes are red", "eyes red", "eye red", "eyes feel red", "eyes look bloodshot", "bloodshot eyes"],
    "E_175": ["new fatigue", "body aches", "malaise", "mild fatigue", "general malaise"],
    "E_66": ["significant shortness of breath", "significant difficulty breathing", "can breathe normally", "breathing normally"],
    "E_76": ["feel light headed", "feeling light headed", "little dizzy", "feel dizzzy", "dizzzy", "dizzy", "head spinning", "head is spinning", "slight dizziness", "lightheaded", "lightheadedness"]
}

# The existing wording overrides verbatim + generalized Step 3 expansions:
existing_wording = {
    "E_201": r"\b(?:cof{2,}|coff+|couugh+|cough+n?g)\b",
    "E_91": r"\b(?:fe+v+e*r|fevar|fevers|temp(?:erature)?\s+(?:is\s+)?high)\b|\b(?:temperature|temp|thermometer)\b[^.!?;]{0,20}\b(?:(?:10[0-9]|99)(?:\.[0-9]+)?\s*°?\s*[fF]?|(?:3[89]|4[0-2])(?:\.[0-9]+)?\s*°?\s*[cC])\b",
    "E_97": r"\b(?:soar\s+throt\w*|soar\s+thro+a+t|sore\s+throt\w*|sore\s+throte)\b|\b(?:throat|throte|throt)(?:['’]s|\s+(?:(?:is|feels?|are|not|a|little|very|really|painfully|[a-z]+)\s+){0,4})\s*(?:sore|raw(?:\s+and\s+sore)?|scratchy|hurts?|aching|painful)\b|\bthroat\s+(?:is\s+)?scratching\s+while\s+swallowing\b|\bswallowing\s+(?:hurts|pains)\b[^.!?;]{0,18}\bthroat\b",
    "E_148": r"\b(?:nausia|nausious|queasy)\b|\b(?:feel(?:ing)? (?:ready|about) to puke|vomiting sensation)\b",
    "E_51": r"\bdiarrh(?:e+a+|o+e+a*)\b|\bno runs\b|\b(?:watery|loose)\s+stools?\b",
    "E_94": r"\b(?:chils|shiver(?:ing|s)?)\b",
    "E_76": r"\b(?:liteheaded|light-headed|light headed i am)\b|(?<!\bsevere\s+)\bdizziness\b",
    "E_74": r"\b(?:eyes?\s+(?:are\s+)?(?:not\s+)?red|not\s+red\s+eyes?|eyes?\b[^.!?,;]{0,20}\b(?:red|bloodshot)|(?:red|bloodshot)\b[^.!?,;]{0,20}\beyes?|not\s+red)\b",
    "E_53": r"\b(?:head|hed|temples?|tummy|abdomen|belly|back|forehead|ribs?|joints?|neck|ankle|ankles?|knee|knees?|shoulder|shoulders?)\s+(?:(?:is|are|does|not|has|have|been|still|always|just|constantly)\s+){0,4}(?:hurt(?:s|ing)?|pain(?:ing)?|ach(?:e|es|ing)|throb(?:s|bing)?|pound(?:s|ing)?)\b|\b(?:persistent\s+aching|aching\b[^.!?;]{0,30}\b(?:ribs?|lower\s+back|back|stomach|belly|chest|head|neck|jaw|throat|joints?|shoulders?)|(?:throbbing|pounding)\s+(?:at\s+|in\s+|both\s+)?temples?|heada+che[s]?|hedache[s]?|hed\s*ache[s]?|aching\s+hed|head aches|aching back|persistent pain)\b|\bpainful (?:head|back|knee|shoulder|arm|leg|foot|stomach|belly|tummy)\b|\bonly my (?:knee|shoulder|arm|leg|foot|forehead|back|stomach) (?:hurts|aches?|throbs?)\b",
    "E_181": r"\b(?:nose|nostrils?)\s+(?:(?:is|are|not|getting|feels?|keeps?|won['’]t|will|stop)\s+){0,4}(?:blocked|plugged(?:\s+tight(?:ly)?)?|stufffed|stuffed\s+up|congested|stuffy|leaking\s+water|dripping\s+(?:clear\s+)?water(?:y\s+mucus)?|running)\b|\b(?:clear|watery)\s+(?:runny\s+nose|mucus\s+from\s+(?:my|the)\s+nose)\b",
    "E_182": r"\b(?:green|yellow|greenish|yellowish)\s+(?:nasal\s+(?:discharge|mucus)|mucus\s+from\s+(?:my|the|both)\s+(?:nose|nostrils?)|discharge\s+from\s+(?:my|the|both)\s+nostrils?)\b|\b(?:(?:nose|nostrils?)\s+(?:is\s+|are\s+)?|blowing\s+(?:out\s+)?)?(?:thick\s+)?(?:green|yellow|greenish|yellowish)\s+(?:nasal\s+)?(?:discharge|mucus|phlegm)\s+from\s+(?:my|the|both)\s+nostrils?\b",
    "E_151": r"\bswolen\b|\bbal+ooned\s+up\b|\bpuffiness\b",
    "E_30": r"\b(?:belly|stomach|abdom(?:en|inal))\s+(?:feels?|is)\s+(?:(?:distinctly|noticeably|very)\s+)?(?:tight,\s*puffy,?\s*and\s+bloated|pumped\s+up\s+with\s+gas|distended(?:\s+and\s+bloated)?|bloated(?:\s+and\s+distended)?)\b",
    "E_212": r"\braspy(?:\s+(?:voice|whisper))?\b|\bhoarse\s+whisper\b",
    "E_32": r"\b(?:zero|no|little|poor|lost)\s+(?:hunger|appetite)\b|\bloss\s+of\s+appetite\b|\bnothing\s+looks\s+appealing\s+to\s+eat\b",
    "E_127": r"\b(?:eyes?\s+(?:that\s+)?(?:keep|are)\s+(?:filling\s+with\s+(?:excessive\s+)?tears|watering(?:\s+(?:excessively|constantly|nonstop))?)|excessive\s+tears|watery\s+eyes|watery\s+tears|tears\s+(?:keep\s+)?(?:rolling|streaming|pouring|running|run)(?:\s+excessively)?\s+(?:from|down)\s+(?:my|both\s+)?(?:eyes?|cheeks?))\b",
    "E_170": r"\beyes?\s+(?:are\s+)?(?:itch(?:ing)?\s+(?:intensely|furiously|severely|badly)|intensely\s+itchy)\b|\beyes?\b[^.!?;]{0,55}\b(?:severe|intense|unbearable)\s+itch(?:ing|y)\b|\b(?:severe|intense|unbearable)\b[^.!?;]{0,18}\bitch(?:ing|y)\b[^.!?;]{0,25}\beyes?\b|\beyes?\b[^.!?;]{0,30}\bthey\b[^.!?;]{0,25}\b(?:(?:itch(?:ing|es)?\s+(?:intensely|furiously|severely|badly))|(?:(?:severe|intense|unbearable)\s+itch(?:ing|y)))\b",
    "E_103": r"\b(?:cannot|can['’]?t)\s+(?:taste\s+or\s+)?smell\b|\blost\s+(?:my\s+)?sense\s+of\s+smell\b",
    "E_203": r"\b(?:prolonged|constant|uncontrollable|violent|intense|severe)\s+cough(?:ing)?\s+(?:spasms?|fits?)|coughing\s+(?:fits?|spells?|paroxysms?)\b",
    "E_166": r"\b(?:(?:cough(?:ing)?|bouts?\s+of\s+coughing)(?:\s+hard|\s+fits?)?\s+(?:triggers?|always\s+makes?\s+me|makes?\s+me|(?:always\s+)?ends?\s+with)\s+(?:vomit(?:ing)?|throw\s+up|throwing\s+up)|after\s+(?:every\s+)?(?:hard\s+)?cough(?:ing)?\s+(?:fit|spell)?\s+(?:i\s+)?(?:end\s+up\s+)?(?:vomit(?:ing)?|throw(?:ing)?\s+up)|cough(?:ing)?\s+fits?\b[^.!?;]{0,20}\b(?:make|makes)\s+me\s+(?:throw\s+up|vomit))\b",
    "E_177": r"\b(?:pins[\s-]and[\s-]needles|prickling\s+needles|zero\s+sensation)\b",
    "E_93": r"\bfeet\b[^.!?;]{0,32}\b(?:pins[\s-]and[\s-]needles|numb(?:ness)?|tingl(?:ing|y))\b|\b(?:pins[\s-]and[\s-]needles|tingling|numbness)\b[^.!?;]{0,32}\bfeet\b",
    "E_14": r"\bchest\s+(?:pain|ache|pressure)\b[^.!?;]{0,42}\b(?:at\s+rest|lying\s+motionless|while\s+resting)\b",
    "E_42": r"\ballerg(?:ic|y)\s+to\b",
    "E_194": r"\bhigh[\s-]pitched\s+(?:squeaking\s+)?(?:inhalation\s+|inspiratory\s+)?(?:sound|noise)(?:\b[^.!?;]{0,20}\bbreath(?:ing|e)\s+in)?\b",
    "E_214": r"\bwheez(?:e|ing)\b[^.!?;]{0,25}\b(?:breathe?\s+out|exhal(?:e|ing))\b",
    "E_144": r"\b(?:widespread|diffuse)\s+muscle\s+(?:pain|ache|aches|soreness)\b|\bmuscles?\s+ache\s+all\s+over\b",
    "E_66": r"\b(?:severe|significant)\s+(?:shortness\s+of\s+breath|difficulty\s+breathing)\b",
    "E_211": r"\bretched\s+repeatedly\b|\bvomit(?:ed|ing)\s+(?:several|multiple|three|four|five|[3-9]|\d{2})\s+times\b",
}

print("Base existing anchors loaded:", len(existing_base_anchors))

# Additional 188 active items dictionary: (label, pattern, aliases)
new_anchors = {
    # Child symptoms
    "E_54": ("pain characteristics", r"\b(?:knife\s*stroke|stabbing|sharp|burning|cramp|throbbing|pulse|heavy|tearing|sickening|aching)\s*pain\b|\bcharacterize\s*pain\b", ["knife stroke", "sharp pain", "burning pain", "throbbing pain", "cramping pain", "stabbing pain"]),
    "E_55": ("pain location", r"\bpain\s+(?:in|at|on)\s+(?:the\s+)?[a-z\s()]+|\bfeel\s+pain\s+somewhere\b", ["pain location", "pain in back", "pain in chest", "pain in abdomen", "pain in knee", "pain in shoulder", "pain in neck"]),
    "E_56": ("pain intensity", r"\bpain\s+(?:is\s+)?(?:intensity\s+)?[0-9]{1,2}(?:\s*out\s*of\s*10)?\b|\bhow\s+intense\s+is\s+the\s+pain\b", ["pain intensity", "intense pain", "pain scale"]),
    "E_57": ("radiating pain", r"\bradiat(?:ing|es?)\s+(?:to|down|into)\b|\bpain\s+spread(?:ing|s)?\s+(?:to|into)\b", ["radiating pain", "radiates to", "pain radiates", "pain spreads to"]),
    "E_58": ("precision of pain location", r"\bprecise(?:ly)?\s+located\b|\bprecision\s+of\s+pain\b", ["precision of pain", "precisely located", "well localized pain", "diffuse pain"]),
    "E_59": ("speed of pain onset", r"\b(?:fast|sudden|gradual)\s+(?:pain\s+)?onset\b|\bhow\s+fast\s+did\s+the\s+pain\s+appear\b", ["speed of pain onset", "sudden onset", "gradual onset"]),
    "E_130": ("rash color", r"\b(?:red|pink|dark|yellow|pale)\s+rash\b|\bwhat\s+color\s+is\s+the\s+rash\b", ["rash color", "red rash", "pink rash", "dark rash", "pale rash", "yellow rash"]),
    "E_131": ("peeling lesions", r"\blesions?\s+peel(?:ing)?\s+off\b|\bpeeling\s+(?:skin|lesions?|rash)\b", ["peeling lesions", "lesions peel off", "skin peeling", "peeling rash"]),
    "E_132": ("swollen rash", r"\b(?:swollen|raised)\s+rash\b|\brash\s+is\s+swollen\b", ["swollen rash", "rash is swollen", "raised rash"]),
    "E_133": ("rash location", r"\brash\s+(?:on|across)\s+(?:the\s+)?[a-z\s()]+\b", ["rash location", "rash on face", "rash on chest", "rash on arms", "rash on legs", "rash on back"]),
    "E_134": ("rash pain intensity", r"\brash\s+(?:is\s+)?painful\b|\bpain\s+caused\s+by\s+(?:the\s+)?rash\b", ["rash pain", "painful rash", "pain from rash"]),
    "E_135": ("lesions larger than 1cm", r"\blesions?\s+(?:larger|bigger)\s+than\s+1\s*cm\b|\blarge\s+(?:lesions?|spots?)\b", ["lesions larger than 1cm", "large lesions", "lesions > 1cm", "spots bigger than 1cm"]),
    "E_136": ("rash itch intensity", r"\bitch(?:ing|y)?\s+rash\b|\bhow\s+severe\s+is\s+the\s+itching\b", ["rash itch intensity", "itchy rash", "severe itching", "itching rash"]),
    "E_152": ("swelling location", r"\bswelling\s+(?:in|on|around)\s+(?:the\s+)?[a-z\s()]+\b", ["swelling location", "swelling in ankles", "swelling in legs", "swelling in feet", "swelling in face", "swollen ankles"]),

    # Root symptoms
    "E_159": ("lost consciousness", r"\b(?:los[ts]\s+consciousness|faint(?:ed|ing)?|pass(?:ed)?\s+out|black(?:ed)?\s+out|syncope|spruha\s+tapp(?:adam|indi))\b", ["lost consciousness", "fainted", "passed out", "blacked out", "syncope", "spruha tappadam", "స్పృహ తప్పడం"]),
    "E_154": ("pale skin", r"\b(?:pale\s+skin|(?:my\s+)?skin\b[^.!?;]{0,25}\b(?:looks?|is|seems?|appears?)?\s*(?:noticeably\s+|very\s+|unusually\s+)?paler?|pale\s+(?:my|the)\s+skin|pallor)\b", ["pale skin", "skin pale", "pallor", "paler than usual", "paler than normal", "tellaga ayyindi"]),
    "E_155": ("palpitations or racing heart", r"\b(?:palpitation[s]?|palpitatons|heart\s+(?:is\s+|keeps?\s+)?(?:racing|pounding(?:\s+fast)?|beating\s+fast|fluttering|skipping\s+(?:a\s+)?beats?)|racing(?:\s*,?\s*pounding|\s+and\s+pounding|\s+or\s+pounding)?\s+heart)\b", ["palpitations", "racing heart", "heart racing", "heart pounding", "irregular heartbeat", "gunde dadata", "gunde dada", "gunde dadaga", "గుండె దడ", "గుండె దడగా ఉంది", "గుండె దడగా", "గుండెదడ"]),
    "E_210": ("vomiting blood or coffee ground emesis", r"\b(?:vomit(?:ed|ing)?\s+(?:[a-z]+\s+){0,2}(?:blood|coffee[\s-]ground)|threw\s+up\s+[^.!?;]{0,30}\b(?:blood|coffee[\s-]grounds?)|coffee[\s-]ground\s+(?:vomit|emesis|material)|hematemesis)\b", ["vomiting blood", "threw up blood", "coffee ground vomit", "blood in vomit", "hematemesis", "coffee grounds"]),
    "E_140": ("black stools", r"\b(?:black\s+(?:(?:like\s+tar|tarry)\s+)?stool[s]?|stools?\b[^.!?;]{0,25}\bblack|bowel\s+movements?\b[^.!?;]{0,25}\bblack|coal[\s-]like\s+stool[s]?|melena|dark\s+black\s+(?:poop|bowel\s+movement))\b", ["black stools", "black stool", "black tarry stool", "coal like stools", "melena", "dark black stool", "pitch black stools"]),
    "E_179": ("blood in stool", r"\b(?:blood\b[^.!?;]{0,20}\b(?:in|into|with)\s+(?:the\s+|my\s+)?(?:toilet\s+)?stool|bloody\s+stool[s]?|rectal\s+bleeding|blood\s+clots?\s+in\s+stool|hematochezia)\b", ["blood in stool", "bloody stools", "rectal bleeding", "blood in poop", "hematochezia", "raktha virechanalu"]),
    "E_75": ("choking or suffocating", r"\b(?:chok(?:ing|ed)|suffocat(?:ing|ed)|cannot\s+catch\s+my\s+breath|air\s+hunger)\b", ["choking", "suffocating", "choking sensation", "feel like suffocating"]),
    "E_114": ("mood instability or irritability", r"\b(?:irritable|irritability|mood\s+(?:swings|unstable|instability|has\s+been\s+unusually\s+irritable)|very\s+irritable)\b", ["irritable", "irritability", "mood swings", "mood unstable"]),
    "E_82": ("severe dizziness or about to faint", r"\b(?:about\s+to\s+faint|verge\s+of\s+(?:passing\s+out|fainting)|everything\s+spins|feel(?:ing)?\s+like\s+fainting|feel(?:ing)?\s+like\s+passing\s+out|presyncope)\b", ["about to faint", "feel like fainting", "feel like passing out", "presyncope", "severe dizziness", "verge of passing out"]),
    "E_220": ("pain increased when breathing in deeply", r"\b(?:(?:pain|soreness|ache)\s+(?:is\s+|gets?\s+|feels?\s+)?(?:much\s+)?(?:worse|increased|sharper)\s+(?:when|while)\s+breath(?:ing|e)\s+in|(?:take|taking)\s+a\s+deep\s+breath\b[^.!?;]{0,55}\b(?:pain|soreness|ache)|hurts\s+to\s+breathe\s+in|pleur[ie]?tic\s+pain(?:\s+spikes?\b[^.!?;]{0,35}\bbreath(?:ing|e)\s+in(?:\s+deeply)?)?)\b", ["pain increased breathing in", "hurts to breathe deeply", "pain breathing in", "pleuritic pain"]),
    "E_161": ("loss of appetite or feeling full sooner", r"\b(?:(?:get|feel(?:ing|s)?|got)\s+full\b[^.!?;]{0,25}\b(?:sooner|faster|earlier|after\s+(?:just\s+|only\s+)?(?:two|three|a\s+few|little|tiny|\d+)\s+(?:bites?|spoons?|spoonfuls?|mouthfuls?))|get\s+full\s+(?:fast|more\s+quickly|faster|sooner)|early\s+satiety)\b", ["feeling full sooner", "early satiety", "get full quickly", "full after few bites"]),
    "E_162": ("involuntary weight loss in last 3 months", r"\b(?:(?:lost|dropped)\s+(?:(?:[0-9]+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:kg|kilos?|kilograms?|lbs?|pounds?)\s+|weight\s+)(?:(?:over|in)\s+(?:the\s+)?(?:past|last)\s+(?:three|3)\s+months\s+)?(?:without\s+(?:trying|dieting)|involuntarily)|(?:over|in)\s+(?:the\s+)?(?:past|last)\s+(?:two|three|four|six|eight|twelve|a\s+few|several|\d+)\s+(?:weeks?|months?)\b[^.!?;]{0,30}\bunintentional\s+weight\s+loss|unexplained\s+weight\s+loss|involuntary\s+weight\s+loss)\b", ["involuntary weight loss", "lost weight last 3 months", "unexplained weight loss"]),
    "E_174": ("unintentional weight loss or loss of appetite", r"\b(?:unintentionally\s+los(?:t|ing)\s+weight|unintentional\s+weight\s+loss|dropped\s+clothing\s+sizes\s+unintentionally)\b", ["unintentionally losing weight", "unintentional weight loss", "losing weight without trying"]),
    "E_96": ("weight gain", r"\b(?:gained\s+weight|weight\s+gain|putting\s+on\s+weight)\b", ["gained weight", "weight gain", "putting on weight", "baruvu peragadam"]),
    "E_173": ("heartburn with bitter taste", r"\b(?:heartburn|acid\s+reflux|(?:acid|fiery)\s+burn(?:s|ing)?\b[^.!?;]{0,35}\bthroat|burning\s+in\s+(?:stomach|chest)\s+(?:and|to)\s+throat|bitter\s+taste(?:\s+in\s+mouth)?|waterbrash)\b", ["heartburn", "acid reflux", "burning in throat", "bitter taste in mouth", "chest burn"]),
    "E_33": ("pain relieved by leaning forward", r"\b(?:(?:pain|soreness|discomfort|ache)\s+(?:improves?|relieves?|eases?|feels?\s+better)\s+(?:whenever|when|by)\s+lean(?:ing)?\s+forward|lean(?:ing)?\s+forward\s+(?:relieves?|eases?|improves?)\b[^.!?;]{0,35}\b(?:pain|soreness|discomfort|ache)|better\s+(?:whenever|when)\s+lean(?:ing)?\s+forward)\b", ["pain improves leaning forward", "better leaning forward", "relieved leaning forward"]),
    "E_218": ("symptoms worse with exertion relieved by rest", r"\b(?:(?:worse|increased|worsens?)\s+(?:with|on)\s+(?:exercise|exertion|walking|effort)|(?:walking|climbing(?:\s+stairs)?|exertion|effort)(?:\s+[a-z]+)?\s+(?:brings?\s+(?:my\s+)?symptoms\s+on|triggers?\s+(?:my\s+)?symptoms|worsens?\s+(?:my\s+)?symptoms)|alleviated\s+with\s+rest|(?:sitting\s+down|rest(?:ing)?)\s+(?:eases?|relieves?|calms?)\s+them|better\s+(?:with|when)\s+rest(?:ing)?)\b", ["worse with exertion", "alleviated with rest", "better resting", "exertional symptoms"]),
    "E_216": ("pain increased with movement", r"\b(?:pain\b[^.!?;]{0,30}\b(?:worse|worsens?|increased|spikes?(?:\s+sharply)?)\b[^.!?;]{0,25}\b(?:with|upon|whenever\s+i)\s+(?:movement|moving|move)|movement\s+(?:increases?|worsens?)\b[^.!?;]{0,30}\b(?:pain|soreness|ache)|movement\b[^.!?;]{0,35}\b(?:pain|soreness|ache)\b[^.!?;]{0,25}\b(?:spikes?|increases?|worsens?|worse)|hurts\s+(?:to\s+move|whenever\s+i\s+move))\b", ["pain increased with movement", "hurts to move", "worse with movement"]),
    "E_217": ("symptoms worse lying down relieved sitting up", r"\b(?:worsen?\s+(?:when\s+)?lying\s+(?:down|flat)|worse\s+(?:when\s+)?lying\s+(?:down|flat)|better\s+(?:when\s+)?(?:sitting|propping)\s+up(?:right)?|ease\s+up\s+sitting\s+upright|orthopnea)\b", ["worse lying down", "better sitting up", "orthopnea", "cannot lie flat"]),
    "E_215": ("symptoms worse after eating", r"\b(?:(?:worse|worsens?|flare[sd]?\s+up(?:\s+noticeably)?|increased|creeps?\s+up|symptoms?)\b[^.!?;]{0,40}\bafter\s+(?:eating|finish(?:ing)?\s+(?:a\s+)?meals?|meals?|dinner|lunch|food)|(?:after|finish(?:ing)?)\s+(?:a\s+)?(?:eating|meals?|dinner|lunch|food)\b[^.!?;]{0,40}\b(?:pain|symptoms?|reflux|heartburn)\b[^.!?;]{0,25}\b(?:worse|worsens?|flare[sd]?|increases?|spikes?))\b", ["worse after eating", "worse after meals", "symptoms worse after food"]),
    "E_64": ("out of breath with minimal effort", r"\b(?:(?:out\s+of\s+breath|short\s+of\s+breath|winded|breathless)\b[^.!?;]{0,35}\b(?:minimal\s+(?:effort|exertion|walking)|climbing\s+(?:a\s+few|five)\s+stairs|walk(?:ing)?\s+(?:just\s+)?across\s+(?:the\s+)?(?:bedroom|living\s+room|one\s+hallway|a\s+room|hallway|room))|breathless\s+walking\s+a\s+few\s+steps)\b", ["out of breath with minimal effort", "breathless walking short distance", "minimal exertion breathlessness"]),
    "E_163": ("vaginal discharge", r"\b(?:vaginal\s+discharge|leukorrhea|unusual\s+discharge\s+from\s+vagina)\b", ["vaginal discharge", "leukorrhea", "abnormal vaginal discharge"]),
    "E_145": ("heavy or long menstrual periods", r"\b(?:heavy\s+period[s]?|heavy\s+menstruation|menstrual\s+periods?\b[^.!?;]{0,30}\b(?:very\s+)?(?:heavy|abundant|excessive|long)|menstrual\s+bleeding\s+(?:has\s+been\s+)?(?:unusually\s+)?heavy|menorrhagia|very\s+long\s+periods)\b", ["heavy periods", "heavy menstruation", "menorrhagia", "long menstrual periods"]),
    "E_43": ("loss of consciousness with convulsions", r"\b(?:seizure[s]?|convulsion[s]?|sustained\s+muscle\s+contractions|absence\s+episode|epileptic\s+fit)\b", ["seizure", "convulsions", "epileptic fit", "absence episode", "muscle contractions seizure"]),
    "E_156": ("facial weakness or unilateral paralysis", r"\b(?:facial\s+droop(?:ing)?|(?:half\s+of\s+|one\s+side\s+of\s+)(?:my\s+)?face\b[^.!?;]{0,25}\b(?:weak|paralyzed|drooping)|weakness\s+on\s+one\s+side\s+of\s+(?:the\s+)?face|paralysis\s+on\s+one\s+side\s+of\s+face|bell['’]?s\s+palsy)\b", ["facial droop", "facial paralysis", "weakness one side face", "bell's palsy"]),
    "E_83": ("facial muscle and eye weakness", r"\b(?:weakness\s+in\s+(?:my\s+)?facial\s+muscles|muscles?\s+(?:in\s+(?:my\s+)?face|around\s+(?:my\s+)?eyes)\b[^.!?;]{0,25}\bweak|weakness\s+around\s+eyes|facial\s+muscle\s+weakness)\b", ["weakness in facial muscles", "facial muscle weakness", "weakness around eyes"]),
    "E_176": ("limb or facial weakness", r"\b(?:weakness|paralysis)\b[^.!?;]{0,25}\b(?:in|of|affects?|affecting|involves?|involving)\s+(?:my\s+|one\s+|the\s+)?(?:(?:left|right)\s+)?(?:arm[s]?|leg[s]?|face|limbs?)\b", ["limb weakness", "weakness in arm", "weakness in leg", "paralysis in limb", "facial weakness"]),
    "E_84": ("weakness in both arms or legs", r"\b(?:(?:both\s+(?:my\s+)?arms\s+and\s+(?:both\s+(?:my\s+)?)?legs\s+feel\s+[^.!?;]{0,20}\bweak|weakness\b[^.!?;]{0,30}\bboth\s+(?:arms|legs))|bilateral\s+weakness)\b", ["weakness in both arms", "weakness in both legs", "bilateral limb weakness"]),
    "E_90": ("weakness worsened by fatigue or stress", r"\b(?:weakness\b[^.!?;]{0,30}\b(?:gets?|is|becomes?|grows?)\s+(?:much\s+|noticeably\s+)?worse\s+with\s+(?:fatigue|tiredness|stress)|after\s+working\b[^.!?;]{0,25}\bweakness\s+gets?\s+worse|muscle\s+weakness\s+increases\s+at\s+end\s+of\s+day)\b", ["weakness worsens with fatigue", "weakness worse with stress", "fatigable muscle weakness"]),
    "E_88": ("severe fatigue bedridden", r"\b(?:too\s+tired\s+to\s+do\s+(?:my\s+)?usual\s+activities|stuck\s+in\s+(?:my\s+)?bed(?:\s+all\s+day)?|unable\s+to\s+do\s+(?:normal|usual)\s+(?:activities|chores)|bedridden\s+from\s+exhaustion)\b", ["too tired to do usual activities", "stuck in bed all day", "severe fatigue bedridden"]),
    "E_9": ("swollen lymph nodes", r"\b(?:(?:swollen|tender)\s+(?:[a-z]+\s+){0,2}(?:lymph\s+nodes?|glands?)|lymph\s+nodes?\b[^.!?;]{0,35}\b(?:swollen|tender)|lymphadenopathy|painful\s+lymph\s+nodes?)\b", ["swollen lymph nodes", "swollen glands", "lymphadenopathy", "painful lymph nodes"]),
    "E_65": ("difficulty swallowing", r"\b(?:difficult(?:y)?\s+swallowing|trouble\s+swallowing|dysphagia|food\s+(?:gets?\s+)?stuck\b[^.!?;]{0,25}\b(?:swallow(?:ing)?|throat))\b", ["difficulty swallowing", "trouble swallowing", "dysphagia", "food gets stuck swallowing"]),
    "E_205": ("jaw trismus or pain opening mouth", r"\b(?:difficulty\s+opening\s+(?:my\s+)?mouth|(?:unable\s+to|cannot|stops?\s+(?:me\s+)?from)\s+open(?:ing)?\s+(?:my\s+)?mouth|jaw\s+locked(?:\s+tight)?|trismus|lock(?:ed\s+)?jaw|jaw\s+pain\s+when\s+opening)\b", ["difficulty opening mouth", "trismus", "locked jaw", "jaw pain opening mouth"]),
    "E_63": ("difficulty articulating words or speaking", r"\b(?:slurred\s+speech|difficulty\s+(?:articulating|speaking|talking)|struggling\s+to\s+articulate|trouble\s+speaking|dysarthria)\b", ["slurred speech", "difficulty speaking", "trouble articulating", "dysarthria"]),
    "E_128": ("sudden suffocating episode", r"\b(?:suffocat(?:ing|ed)\s+for\s+a\s+(?:very\s+)?short\s+time|(?:brief|short|momentary)\s+(?:suffocating|choking)\s+episode|(?:felt|feeling)\s+suffocating\b[^.!?;]{0,45}\b(?:could\s+not|unable\s+to)\s+breathe\s+or\s+speak|choking\s+off\s+air\s+and\s+speech|unable\s+to\s+breathe\s+or\s+speak\s+briefly|airway\s+cut\s+off\b[^.!?;]{0,25}\bcouldn['’]?t\s+speak\s+or\s+breathe)\b", ["suffocating briefly", "short suffocation episode", "unable to breathe or speak briefly"]),
    "E_190": ("excessive salivation", r"\b(?:excess(?:ive)?\s+(?:watery\s+)?saliva|(?:produc(?:ing|es)|far)\s+(?:[a-z]+\s+){0,2}(?:more|excess)\s+(?:watery\s+)?saliva|drooling|hypersalivation|too\s+much\s+spit)\b", ["excessive saliva", "producing more saliva", "drooling", "hypersalivation"]),
    "E_39": ("confusion or disorientation", r"\b(?:confused|confusion|disorient(?:ed|ation)|brain\s+fog|delirium)\b", ["confused", "confusion", "disoriented", "brain fog", "delirium"]),
    "E_206": ("painful mouth ulcers", r"\b(?:mouth\s+(?:ulcers?|sores?)|(?:white\s+)?ulcers?\s+inside\s+(?:my\s+)?(?:mouth|(?:lower|upper|inner)\s+cheek)|canker\s+(?:sores?|ulcers?)|aphthous\s+ulcers?|sores?\s+in\s+mouth)\b", ["mouth ulcers", "canker sores", "canker ulcers", "mouth sores", "aphthous ulcers", "notilo purlu"]),
    "E_52": ("double vision", r"\b(?:double\s+vision|diplopia|seeing\s+two\s+(?:images|of\s+everything))\b", ["double vision", "diplopia", "seeing double"]),
    "E_38": ("jaw pain or weakness", r"\b(?:jaw\s+pain|(?:pain|weakness)\s+(?:sits?\s+(?:right\s+)?(?:across|in)|across|in)\s+(?:my\s+(?:lower\s+|upper\s+)?)?jaw|jaw\s+(?:hurts?|feels?\s+(?:sore|weak))\s+(?:when\s+)?chewing)\b", ["jaw pain", "pain in jaw", "weakness in jaw", "jaw ache"]),
    "E_172": ("difficulty raising eyelid", r"\b(?:droop(?:y|ing)\s+(?:(?:right|left)\s+)?(?:upper\s+|lower\s+)?eyelids?|eyelids?\b[^.!?;]{0,30}\b(?:(?:look\s+)?droop(?:y|ing|s)?|hard\s+to\s+(?:raise|lift|open)|difficult\s+to\s+(?:raise|lift|open))|hard\s+time\s+opening\s+(?:one\s+or\s+both\s+)?eyelids?|(?:effort|hard)\s+(?:just\s+)?to\s+lift\s+(?:my\s+)?(?:right|left)?\s*(?:upper\s+)?eyelid|ptosis)\b", ["drooping eyelid", "hard time opening eyelid", "ptosis"]),
    "E_180": ("unable to control eye direction", r"\b(?:unable\s+to\s+control\s+(?:the\s+)?direction\s+of\s+(?:my\s+)?eyes|cannot\s+(?:keep\s+(?:my\s+)?eyes\s+pointed\s+in\s+a\s+steady\s+direction|steer\s+(?:my\s+)?gaze)|eyes\s+moving\s+involuntarily|eye\s+movement\s+abnormal)\b", ["unable to control eye direction", "eyes moving involuntarily", "eye movement problem"]),
    "E_168": ("trouble keeping tongue in mouth", r"\b(?:(?:trouble|hard(?:\s+to)?)\s+keep(?:ing)?\s+(?:my\s+)?tongue\s+(?:comfortably\s+)?(?:in|inside)\s+(?:my\s+)?mouth|tongue\s+(?:protrud(?:ing|es)|keeps?\s+poking\s+out)|tongue\s+sticking\s+out)\b", ["trouble keeping tongue in mouth", "tongue sticking out", "tongue protrusion"]),
    "E_192": ("neck muscle spasms", r"\b(?:neck\s+spasms?|(?:(?:my\s+)?stiff\s+(?:aching\s+)?neck|neck\s+stiffness|(?:my\s+)?neck\s+(?:is\s+|feels?\s+)?(?:so\s+)?stiff)\b[^.!?;]{0,35}\b(?:(?:preventing|stops?|stopping|cannot|can['’]?t|unable\s+to)\s+(?:me\s+from\s+)?turn(?:ing)?(?:\s+(?:my\s+)?head)?|when\s+turning|turning)\b|torticollis|cannot\s+turn\s+head)\b", ["neck spasms", "stiff neck", "torticollis", "cannot turn head"]),
    "E_193": ("facial or body muscle spasms", r"\b(?:muscle\s+spasms?\s+in\s+(?:face|neck|body)|(?:twitching|involuntary)\s+spasms?|dystonia|twitching)\b", ["muscle spasms", "facial spasms", "body spasms", "dystonia", "muscle twitching"]),
    "E_178": ("unusual bleeding or bruising", r"\b(?:unusual\s+(?:bleeding|bruising|nosebleeds?)|easy\s+bruis(?:ing|es)|spontaneous\s+bruis(?:es|ing)|petechiae)\b", ["unusual bleeding", "unusual bruising", "easy bruising", "petechiae"]),
    "E_188": ("pale stools and dark urine", r"\b(?:(?:pale|chalky|clay(?:[\s-]colored)?)\b[^.!?;]{0,20}\bstool[s]?\b[^.!?;]{0,35}\b(?:dark|tea)\b[^.!?;]{0,20}\burine|stool[s]?\b[^.!?;]{0,25}\b(?:pale|chalky|clay)\b[^.!?;]{0,35}\burine\b[^.!?;]{0,25}\b(?:dark|tea)|clay[\s-]colored\s+stool|tea[\s-]colored\s+urine|urine\s+looks\s+dark\s+like\s+tea)\b", ["pale stools and dark urine", "clay colored stool", "dark tea colored urine"]),
    "E_92": ("sudden cheek redness", r"\b(?:cheeks?\b[^.!?;]{0,25}\b(?:turned\s+)?(?:flushed\s+)?(?:bright\s+)?red|redness\s+flushed\s+across\s+(?:both\s+)?cheeks|flushed\s+cheeks|facial\s+erythema|malar\s+flush)\b", ["cheeks suddenly turn red", "flushed cheeks", "malar flush", "facial redness"]),
    "E_169": ("itchy nose or throat", r"\b(?:(?:nose|nostrils?|back\s+of\s+(?:my\s+|the\s+)?throat)\b[^.!?;]{0,35}\bitch(?:es|ing|y)?|(?<!\b(?:outside|skin)\b[^.!?;]{0,25})\bthroat\b(?![^.!?;]{0,35}\boutside\b)[^.!?;]{0,35}\bitch(?:es|ing|y)?(?![^.!?;]{0,15}\boutside\b)|itch(?:y|ing|iness)\s+(?:(?:deep\s+)?inside\s+(?:(?:the\s+)?back\s+of\s+)?(?:my\s+)?)?(?:nose|nostrils?|throat)|itchiness\s+in\s+throat\s+or\s+nose)\b", ["itchy nose", "itchy throat", "itchiness in nose or throat"]),
    "E_14": ("chest pain at rest", r"\b(?:chest\s+(?:pain|ache)\b[^.!?;]{0,42}\bat\s+rest|resting\s+chest\s+pain)\b", ["chest pain at rest", "resting chest pain", "chest pain sitting quietly"]),
    "E_13": ("symptoms worsening over 2 weeks on less effort", r"\b(?:(?:symptoms|breathlessness|shortness\s+of\s+breath)\b[^.!?;]{0,35}\b(?:worsened|escalated)\s+over\s+(?:the\s+last\s+)?2\s+weeks|(?:less\s+and\s+less|progressively\s+less)\s+(?:effort|walking)\b[^.!?;]{0,25}\b(?:symptoms|causes?|effort)?)\b", ["symptoms worsening over 2 weeks", "progressively less effort causes symptoms"]),
    "E_42": ("contact with known allergen", r"\b(?:allergic\s+reaction|ate\s+something\s+(?:i\s+am\s+)?allergic\s+to|exposed\s+to\s+allergen|allergy\s+to)\b", ["allergic reaction", "ate allergen", "contact with allergen", "allergy trigger"]),
    "E_45": ("coughing up blood", r"\b(?:cough(?:ing|ed)?\s+(?:up|brought\s+up)\s+(?:(?:(?:small|tiny|bright|fresh|dark|red)\s+)*streaks\s+of\s+)?(?:(?:bright|fresh|dark|red)\s+){0,2}blood(?:\s+streaks?)?|cough(?:ing|s)?\b[^.!?;]{0,25}\b(?:brings?\s+up|brought\s+up|produc(?:e|es|ed|ing))\s+(?:(?:(?:small|tiny|bright|fresh|dark|red)\s+)*streaks\s+of\s+)?(?:(?:bright|fresh|dark|red)\s+){0,2}blood(?:\s+streaks?)?|bloody\s+sputum|hemoptysis|blood\s+in\s+cough)\b", ["coughing up blood", "bloody sputum", "hemoptysis", "cough with blood", "daggu lo raktham"]),
    "E_194": ("inspiratory stridor", r"\b(?:high[\s-]pitched\s+(?:squeaking\s+)?(?:sound|noise)\b[^.!?;]{0,35}\bbreath(?:ing|e)\s+in|breath(?:ing|e)\s+in\b[^.!?;]{0,35}\bhigh[\s-]pitched\b[^.!?;]{0,20}\b(?:sound|noise|stridor)|inspiratory\s+stridor|\bstridor\b(?!\s+after\s+coughing)|noisy\s+inhalation)\b", ["high pitched sound breathing in", "inspiratory stridor", "stridor breathing in"]),
    "E_214": ("expiratory wheeze", r"\b(?:wheez(?:ing|e)\b[^.!?;]{0,35}\b(?:exhal(?:e|ing|ation)|breathe?\s+out)|(?:exhal(?:e|ing|ation)|breathe?\s+out)\b[^.!?;]{0,35}\bwheez(?:ing|e)|musical\s+wheeze|wheezing\s+on\s+exhalation)\b", ["wheezing exhaling", "wheeze when exhale", "expiratory wheeze"]),
    "E_150": ("inability to pass stool or gas", r"\b(?:(?:unable|not\s+(?:been\s+)?able)\s+to\s+pass\s+(?:stools?|gas|wind)(?:\s+or\s+(?:stools?|gas))?|cannot\s+pass\s+gas|no\s+bowel\s+movement\s+or\s+gas)\b", ["unable to pass stool or gas", "cannot pass gas", "no bowel movement or gas", "obstipation"]),
    "E_221": ("pain increased with coughing or straining", r"\b(?:(?:pain|soreness|ache)\s+(?:is\s+|flares?\s+up\s+|spikes?(?:\s+sharply)?\s+)?(?:worse|increased|whenever\b[^.!?;]{0,15})\s*(?:with|whenever\s+i|lifting|straining|coughing)?\b[^.!?;]{0,30}\b(?:cough(?:ing)?|straining|lifting|bowel\s+movement)|(?:cough(?:ing)?|straining|lifting(?:\s+[a-z]+){0,3}|bowel\s+movement)\b[^.!?;]{0,45}\b(?:(?:pain|soreness|ache)\b[^.!?;]{0,20}\b(?:spike[sd]?|worse|worsens?|flare[sd]?|increases?|increased|hurt[s]?)|makes?\s+(?:the\s+|my\s+)?(?:pain|soreness|ache)\s+worse))\b", ["pain increased with coughing", "pain worse straining", "pain worse lifting"]),
    "E_202": ("whooping cough", r"\b(?:whooping\s+cough|pertussis|whoop\s+sound\s+when\s+coughing)\b", ["whooping cough", "pertussis", "whoop sound coughing"]),
    "E_77": ("colored or abundant sputum", r"\b(?:(?:cough(?:ing)?|hacking\s+up)\b[^.!?;]{0,25}\b(?:thick\s+)?(?:colored|yellow|yellowish|green|greenish|abundant)\s+(?:sputum|phlegm|mucus)|productive\s+cough)\b", ["colored sputum", "cough producing phlegm", "productive cough", "cough with green mucus"]),
    "E_67": ("nocturnal choking or shortness of breath", r"\b(?:(?:wak(?:e|es|ing)|woke)\s+up\b[^.!?;]{0,35}\b(?:choking|gasping(?:\s+for\s+(?:air|breath))?|out\s+of\s+breath)\b[^.!?;]{0,35}\b(?:at\s+night|at\s+midnight|middle\s+of\s+the\s+night|nocturnal)|(?:at\s+night|at\s+midnight|middle\s+of\s+the\s+night)\b[^.!?;]{0,20}\b(?:wak(?:e|es|ing)|woke)\s+up\b[^.!?;]{0,25}\b(?:choking|gasping|out\s+of\s+breath)|paroxysmal\s+nocturnal\s+dyspnea)\b", ["waking up choking", "waking up out of breath", "paroxysmal nocturnal dyspnea"]),
    "E_171": ("detached from body or surroundings", r"\b(?:detached\s+from\s+(?:my\s+)?(?:(?:own\s+)?body|surroundings)|outside\s+my\s+body|out\s+of\s+body\s+feeling|derealization|depersonalization)\b", ["detached from body", "derealization", "depersonalization", "feeling detached"]),
    "E_111": ("feeling like dying", r"\b(?:(?:feel(?:ing|t)?\s+like|panicked\s+sensation\s+that)\s+(?:(?:i\s+am|i\s+was)\s+)?(?:about\s+to\s+die|dying)|(?:afraid|fear)\s+(?:that\s+)?i\s+(?:was\s+about\s+to|might)\s+die|impending\s+doom)\b", ["feeling like dying", "afraid about to die", "impending doom"]),
    "E_23": ("stop breathing while asleep", r"\b(?:(?:temporarily\s+)?stop\s+breathing\b[^.!?;]{0,25}\b(?:during\s+sleep|while\s+(?:you['’]?re\s+)?asleep)|\bsleep\s+apnea\s+episodes?\b)", ["stop breathing while asleep", "temporarily stop breathing during sleep", "sleep apnea"]),
    "E_157": ("numbness in limbs and mouth", r"\b(?:(?:numbness|tingling|prickling)\b[^.!?;]{0,45}\b(?:(?:lips|around\s+(?:my\s+)?mouth)\b[^.!?;]{0,35}\b(?:arms|legs)|(?:arms|legs)\b[^.!?;]{0,35}\b(?:lips|around\s+(?:my\s+)?mouth))|(?:numbness|tingling)\s+in\s+both\s+arms\s+and\s+legs\s+and\s+around\s+mouth)\b", ["numbness in limbs and mouth", "tingling around mouth and limbs"]),
    "E_112": ("inhaled wheeze or noisy breathing after cough", r"\b(?:(?:wheeze|inspiratory\s+wheezing(?:\s+noise)?)\b[^.!?;]{0,35}\b(?:while\s+inhaling|(?:right\s+)?after\s+(?:strong\s+)?coughing)|noisy\s+(?:wheeze|breathing)\s+(?:right\s+)?after\s+coughing|stridor\s+after\s+coughing)\b", ["wheeze while inhaling", "noisy breathing after coughing", "inhaled wheeze"]),
    "E_164": ("irregular disorganized heartbeat", r"\b(?:heart\s+(?:is\s+)?beating\s+(?:very\s+)?irregularly|(?:pulse|heart\s+rhythm)\s+feels?\b[^.!?;]{0,25}\b(?:disorganized|chaotic)\b[^.!?;]{0,30}\b(?:irregular\s+heartbeat|heartbeat|rhythm)?|(?:disorganized|chaotic)\s+(?:heartbeat|rhythm)|arrhythmia\s+sensation)\b", ["irregular disorganized heartbeat", "heart beating very irregularly", "disorganized heartbeat"]),

    # Antecedents
    "E_16": ("anxious", r"\b(?:anxious|feeling\s+anxious|anxiety|nervous)\b", ["anxious", "feeling anxious", "anxiety", "nervous", "aatram"]),
    "E_102": ("high blood pressure consultation", r"\b(?:(?:consulting|visiting|came\s+in|here)\b[^.!?;]{0,35}\b(?:(?:mostly|mainly)\s+)?(?:for|due\s+to|about|because(?:\s+my)?)\b[^.!?;]{0,25}\b(?:high\s+blood\s+pressure|hypertension)|blood\s+pressure\s+(?:checkup|readings\s+have\s+been\s+high))\b", ["consulting for high blood pressure", "high bp consultation"]),
    "E_196": ("surgery within last month", r"\b(?:(?:surgery|surgical\s+procedure|appendectomy|operation)\b[^.!?;]{0,30}\bwithin\s+(?:the\s+last\s+)?month|(?:had|underwent)\s+(?:an?\s+)?(?:[a-z]+\s+){0,3}(?:operation|surgery)\b[^.!?;]{0,30}\b(?:recently|days?\s+ago|weeks?\s+ago)|recent\s+surgical\s+procedure)\b", ["surgery within last month", "recent surgery", "recent operation"]),
    "E_78": ("excessive alcohol or addiction", r"\b(?:excessive\s+alcohol|drink(?:ing)?\s+(?:heavy\s+(?:daily\s+)?|excessive\s+)alcohol|heavy\s+(?:daily\s+)?alcohol|alcohol\s+addiction|heavy\s+drinker|alcoholism)\b", ["excessive alcohol", "heavy drinker", "alcohol addiction", "alcoholism"]),
    "E_146": ("new oral anticoagulants / NOACs", r"\b(?:noac[s]?|doac[s]?|oral\s+anticoagulant[s]?|blood\s+thinners?|apixaban|rivaroxaban|dabigatran)\b", ["noacs", "oral anticoagulants", "blood thinners", "apixaban", "rivaroxaban"]),
    "E_105": ("heart attack or angina", r"\b(?:heart\s+attack|myocardial\s+infarction|angina|coronary\s+artery\s+disease)\b", ["heart attack", "myocardial infarction", "angina", "coronary disease"]),
    "E_108": ("poor circulation", r"\b(?:poor\s+(?:blood\s+)?circulation|peripheral\s+artery\s+disease|pad|poor\s+blood\s+flow)\b", ["poor circulation", "peripheral artery disease", "poor blood flow"]),
    "E_104": ("high blood pressure or meds", r"\b(?:high\s+blood\s+pressure|hypertension|bp\s+meds|blood\s+pressure\s+(?:medication|pills?)|lisinopril|losartan|hypertensive)\b", ["high blood pressure", "hypertension", "bp medication", "taking bp meds"]),
    "E_79": ("smoke cigarettes", r"\b(?:smok(?:e|ed|ing)\b[^.!?;]{0,35}\bcigarettes?|smoker|smoking\s+daily|pack\s+a\s+day)\b", ["smoke cigarettes", "smoker", "smoking cigarettes", "cigarette smoker"]),
    "E_71": ("high cholesterol or meds", r"\b(?:(?:high|elevated)\s+cholesterol|hyperlipidemia|cholesterol\s+medication|statins?|atorvastatin|rosuvastatin)\b", ["high cholesterol", "elevated cholesterol", "hyperlipidemia", "cholesterol medication", "taking statins"]),
    "E_41": ("contact with person with similar symptoms", r"\b(?:contact\s+with\s+(?:someone|person)\s+with\s+similar\s+symptoms|(?:colleague|coworker|friend|someone)\b[^.!?;]{0,50}\b(?:same\s+illness|similar\s+symptoms)|exposed\s+to\s+someone\s+sick)\b", ["contact with similar symptoms", "exposed to sick person", "family member has same symptoms"]),
    "E_100": ("take hormones", r"\b(?:take|taking)\s+(?:[a-z]+\s+){0,2}hormones?|hormone\s+replacement|birth\s+control\s+pills?|estrogen|progesterone\b", ["take hormones", "hormone replacement", "birth control pills", "taking hormones"]),
    "E_167": ("pregnant", r"\b(?:pregnant|expecting\s+a\s+baby|garbhavathi|గర్భవతి)\b", ["pregnant", "currently pregnant", "think i am pregnant", "expecting a baby", "garbhavathi", "గర్భవతి"]),
    "E_115": ("unprotected sex multiple partners", r"\b(?:unprotected\s+(?:sex|sexual\s+encounters?|intercourse)\s+with\s+(?:more\s+than\s+one|multiple|two|three|four|several|[2-9]|\d+)\s+(?:new\s+)?partners?|(?:multiple|more\s+than\s+one)\s+unprotected\s+(?:sexual\s+|sex\s+)?partners?)\b", ["unprotected sex multiple partners", "unprotected sex with multiple partners"]),
    "E_70": ("significantly overweight", r"\b(?:significantly\s+(?:overweight|obese)|obese|obesity|high\s+bmi)\b", ["significantly overweight", "obese", "obesity", "very overweight"]),
    "E_10": ("taking NSAIDs", r"\b(?:nsaids?|anti[\s-]inflammatory\s+drugs?|ibuprofen|advil|naproxen)\b", ["taking nsaids", "anti-inflammatory drugs", "ibuprofen", "advil", "naproxen"]),
    "E_165": ("family pneumothorax", r"\b(?:(?:family\s+member|brother|sister|sibling|parent|father|mother)\b[^.!?;]{0,45}\b(?:pneumothorax|collapsed\s+lung)|family\s+collapsed\s+lung)\b", ["family pneumothorax", "family member had pneumothorax", "family collapsed lung"]),
    "E_8": ("dialysis", r"\b(?:dialysis|hemodialysis|peritoneal\s+dialysis|undergo(?:ing)?\s+dialysis)\b", ["dialysis", "hemodialysis", "undergoing dialysis", "on dialysis"]),
    "E_25": ("family cluster headaches", r"\b(?:cluster\s+headaches?\b[^.!?;]{0,25}\b(?:in|runs?\s+in)\b[^.!?;]{0,25}\bfamily|(?:family\s+member|uncle|aunt|parent|sibling|father|mother)\b[^.!?;]{0,35}\bcluster\s+headaches?)\b", ["family cluster headaches", "cluster headaches in family"]),
    "E_184": ("vasodilator medication", r"\b(?:vasodilator[s]?|nitroglycerin|nitrates?|hydralazine)\b", ["vasodilator medication", "taking vasodilators", "nitroglycerin", "nitrates"]),
    "E_185": ("head trauma", r"\b(?:head\s+trauma|(?:traumatic\s+)?head\s+injury|concussion|hit\s+(?:my\s+)?head)\b", ["head trauma", "head injury", "concussion", "hit head"]),
    "E_99": ("migraine or family migraine", r"\b(?:migraine[s]?|history\s+of\s+migraines?|family\s+has\s+migraines?)\b", ["migraine", "migraines", "family has migraines", "history of migraines"]),
    "E_107": ("stroke", r"\b(?:(?:ischemic\s+|hemorrhagic\s+)?stroke|transient\s+ischemic\s+attack|tia|cva)\b", ["stroke", "had a stroke", "transient ischemic attack", "tia"]),
    "E_226": ("atopy or common allergies", r"\b(?:(?:prone\s+to|easily)\s+(?:develop(?:ing)?\s+|breaking\s+out\s+in\s+)?(?:common\s+|seasonal\s+)?allergies|atopic|atopy|more\s+likely\s+to\s+develop\s+allergies)\b", ["atopy", "common allergies", "prone to allergies", "atopic"]),
    "E_62": ("stimulant drugs", r"\b(?:stimulant\s+(?:drugs?|medication)|amphetamines?|cocaine|stimulants)\b", ["stimulant drugs", "taking stimulants", "amphetamines", "cocaine"]),
    "E_49": ("daycare worker or attendee", r"\b(?:(?:work|teach|teacher|employed|volunteering)\b[^.!?;]{0,55}\bdaycare(?:\s+center)?|attend\s+(?:a\s+)?daycare|childcare\s+worker)\b", ["daycare worker", "attend daycare", "childcare worker"]),
    "E_95": ("Parkinson's disease", r"\b(?:parkinson(?:['’]?s)?(?:\s+disease)?)\b", ["parkinson's", "parkinson's disease", "parkinsons", "parkinson disease"]),
    "E_204": ("travel out of country", r"\b(?:traveled\s+out\s+of\s+the\s+country|international\s+travel|traveled\s+abroad)\b", ["travel out of country", "traveled abroad", "international travel"]),
    "E_153": ("osteoporosis treatment", r"\b(?:(?:treat(?:s|ed|ing|ment)?|therapy)\b[^.!?;]{0,25}\bosteoporosis|osteoporosis\s+(?:treatment|therapy)|osteoporotic)\b", ["osteoporosis treatment", "treated for osteoporosis"]),
    "E_124": ("asthma or bronchodilator", r"\b(?:asthma|asthmatic|use(?:d)?\s+(?:an\s+)?inhaler|bronchodilator|albuterol|salbutamol)\b", ["asthma", "asthmatic", "use inhaler", "bronchodilator"]),
    "E_98": ("hiatal hernia", r"\b(?:hiatal\s+hernia|hiatus\s+hernia)\b", ["hiatal hernia", "hiatus hernia"]),
    "E_116": ("cold in last 2 weeks", r"\b(?:(?:had|caught)\s+a\s+(?:[a-z]+\s+){0,2}cold\b[^.!?;]{0,30}\b(?:2\s+weeks|(?:[0-9]+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen)\s+days|recently)|recent\s+cold)\b", ["cold in last 2 weeks", "had a cold recently", "recent cold"]),
    "E_48": ("live with 4+ people", r"\b(?:live\s+with\s+(?:4|four|five|six|seven|eight|[4-9]|\d{2})\s+or\s+more\s+people|(?:four|five|six|seven|eight|nine|ten|[4-9]|\d{2})\s+(?:people|relatives|family\s+members|roommates)\s+(?:share|live(?:\s+together)?\s+in)[^.!?;]{0,25}\b(?:household|house|home|apartment)|(?:home|house|household|apartment)\s+with\s+(?:four|five|six|seven|eight|nine|ten|[4-9]|\d{2})\s+(?:people|relatives|family\s+members|roommates)|household\s+of\s+4\s+or\s+more|crowded\s+house)\b", ["live with 4 or more people", "household of 4 or more"]),
    "E_2": ("HIV infection", r"\b(?:hiv\s+(?:positive|infection)|human\s+immunodeficiency\s+virus)\b", ["hiv", "hiv positive", "hiv infection", "human immunodeficiency virus"]),
    "E_227": ("immunosuppressed", r"\b(?:immunosuppressed|immunocompromised|immune\s+system\s+is\s+suppressed|weakened\s+immune\s+system)\b", ["immunosuppressed", "immunocompromised", "weakened immune system"]),
    "E_61": ("IV drug use", r"\b(?:intravenous\s+drugs?|iv\s+drug\s+use|inject(?:ing|ed)\s+(?:[a-z]+\s+)?drugs?)\b", ["iv drug use", "intravenous drugs", "injecting drugs"]),
    "E_47": ("Crohn's disease or ulcerative colitis", r"\b(?:crohn(?:['’]?s)?(?:\s+disease)?|ulcerative\s+colitis|inflammatory\s+bowel\s+disease|ibd)\b", ["crohn's", "crohn disease", "ulcerative colitis", "ibd", "inflammatory bowel disease"]),
    "E_27": ("sexually transmitted infection", r"\b(?:sexually\s+transmitted\s+infection|sti|std)\b", ["sexually transmitted infection", "sti", "std"]),
    "E_143": ("regular exercise 4+ times a week", r"\b(?:exercise\s+regularly|workout\s+(?:4|five|5|6|six)\s+(?:times|days)\s+(?:a|every)\s+week|(?:jog|swim|run|exercise)\b[^.!?;]{0,30}\b(?:4|four|five|5|6|six|seven|7)\s+(?:days|times)\s+(?:a|every\s+week|weekly)|regular\s+physical\s+exercise)\b", ["regular exercise", "exercise regularly", "workout 4 times a week"]),
    "E_191": ("former smoker", r"\b(?:former\s+smoker|used\s+to\s+smoke|quit\s+(?:smoking|cigarettes))\b", ["former smoker", "used to smoke", "quit smoking"]),
    "E_208": ("underweight / BMI < 18.5", r"\b(?:underweight|bmi\s+(?:of\s+1[0-7](?:\.\d+)?|less\s+than\s+18\.5)|very\s+thin)\b", ["underweight", "bmi less than 18.5", "very thin"]),
    "E_126": ("liver cirrhosis", r"\b(?:cirrhosis|liver\s+cirrhosis|end[\s-]stage\s+liver\s+disease)\b", ["cirrhosis", "liver cirrhosis", "liver disease"]),
    "E_189": ("sex with HIV-positive partner", r"\b(?:(?:sex|sexual\s+contact|intercourse)\b[^.!?;]{0,35}\bwith\s+an\s+hiv[\s-]positive\s+partner|partner\s+has\s+hiv)\b", ["sex with hiv positive partner", "partner has hiv"]),
    "E_7": ("poor diet", r"\b(?:poor\s+diet|junk\s+food\s+diet|malnourished|eating\s+poorly|diet\b[^.!?;]{0,25}\blacks\s+vegetables)\b", ["poor diet", "eating poorly", "malnourished"]),
    "E_24": ("anemia diagnosis", r"\b(?:diagnosed\s+with\s+anemia|anemic|iron[\s-]deficiency\s+anemia)\b", ["anemia", "anemic", "iron deficiency anemia"]),
    "E_26": ("family anemia", r"\b(?:(?:family(?:\s+members?)?|siblings?|relatives?|brothers?|sisters?|parents?|mothers?|fathers?)\b[^.!?;]{0,38}\banemia|anemia\b[^.!?;]{0,25}\b(?:runs?|present|common)\b[^.!?;]{0,35}\bfamily)\b", ["family anemia", "anemia in family"]),
    "E_113": ("chronic kidney failure", r"\b(?:chronic\s+kidney\s+(?:failure|disease)|ckd|renal\s+failure)\b", ["chronic kidney failure", "ckd", "renal failure", "kidney disease"]),
    "E_160": ("premature birth", r"\b(?:born\s+(?:[a-z0-9]+\s+weeks?\s+)?(?:premature(?:ly)?|early)|preterm\s+(?:birth|baby|infant)|premature\s+baby)\b", ["premature birth", "born prematurely", "preterm baby"]),
    "E_28": ("family myasthenia gravis", r"\b(?:(?:family|cousins?|siblings?|parents?|brothers?|sisters?|aunts?|uncles?)\b[^.!?;]{0,28}\bmyasthenia\s+gravis|myasthenia\s+gravis\b[^.!?;]{0,30}\b(?:in|runs?\s+in)\b[^.!?;]{0,25}\bfamily)\b", ["family myasthenia gravis", "myasthenia gravis in family"]),
    "E_20": ("rheumatoid arthritis", r"\b(?:rheumatoid\s+arthritis|ra)\b", ["rheumatoid arthritis", "ra"]),
    "E_80": ("depression diagnosis", r"\b(?:diagnosed\s+with\s+(?:major\s+|clinical\s+)?depression|clinical\s+depression|depressed)\b", ["depression", "diagnosed with depression", "clinical depression"]),
    "E_40": ("pertussis contact", r"\b(?:(?:contact\s+with|around|near|close\s+to|met\s+someone)\b[^.!?;]{0,45}\b(?:pertussis|whooping\s+cough))\b", ["pertussis contact", "contact with whooping cough"]),
    "E_0": ("recent viral infection", r"\b(?:recent\s+viral\s+(?:infection|illness)|(?:upper\s+respiratory\s+)?viral\s+infection\b[^.!?;]{0,25}\b(?:days?\s+ago|week\s+ago|recently)|had\s+a\s+virus\s+recently|viral\s+illness)\b", ["recent viral infection", "had a virus recently", "viral illness"]),
    "E_1": ("antibiotic for ear infection", r"\b(?:(?:antibiotic[s]?|amoxicillin)\b[^.!?;]{0,25}\b(?:an\s+)?ear\s+infection|taking\s+antibiotic[s]?\s+for\s+ear)\b", ["antibiotic for ear infection", "ear infection antibiotic"]),
    "E_34": ("active cancer", r"\b(?:active\s+(?:[a-z]+\s+)?cancer|chemotherapy|cancer\s+(?:treatment|therapy)|radiation\b[^.!?;]{0,25}\bcancer|malignancy)\b", ["active cancer", "chemotherapy", "cancer treatment"]),
    "E_209": ("vaccinations up to date", r"\b(?:(?:vaccinations?|immunizations?)\s+(?:are\s+)?(?:completely\s+)?(?:up\s+to\s+date|current)|fully\s+vaccinated)\b", ["vaccinations up to date", "fully vaccinated", "up to date vaccines"]),
    "E_139": ("heart defect", r"\b(?:(?:congenital\s+)?heart\s+defect|congenital\s+heart\s+disease|hole\s+in\s+(?:the\s+)?heart)\b", ["heart defect", "congenital heart disease", "hole in heart"]),
    "E_19": ("hyperthyroidism", r"\b(?:hyperthyroid(?:ism)?|overactive\s+thyroid|graves['’]?\s+disease)\b", ["hyperthyroidism", "overactive thyroid", "graves disease"]),
    "E_31": ("severe COPD", r"\b(?:severe\s+copd|chronic\s+obstructive\s+pulmonary\s+disease|emphysema)\b", ["severe copd", "emphysema", "chronic bronchitis"]),
    "E_22": ("heart valve issue", r"\b(?:heart\s+valve\s+(?:problem|disease|issue)|(?:leaky\s+)?(?:mitral|aortic)\s+(?:heart\s+)?valve)\b", ["heart valve issue", "heart valve disease", "valve problem"]),
    "E_60": ("energy drinks", r"\b(?:energy\s+drinks?|red\s+bull|monster\s+energy)\b", ["energy drinks", "regular energy drinks", "red bull"]),
    "E_35": ("coffee or tea", r"\b(?:(?:regularly\s+drink|every\s+morning|daily|mugs?\s+of|cups?\s+of)\b[^.!?;]{0,25}\b(?:coffee|tea)|drink\s+(?:strong\s+|black\s+|green\s+|hot\s+)?(?:coffee|tea)(?:\s+or\s+(?:strong\s+|black\s+|green\s+|hot\s+)?(?:coffee|tea))?\s+(?:every\s+morning|daily|regularly)|(?:coffee|tea)\s+daily|coffee\s+or\s+tea)\b", ["coffee or tea", "regular coffee drinker", "drink tea regularly"]),
    "E_213": ("decongestants or stimulants", r"\b(?:taken\s+decongestants?|pseudoephedrine|decongestant\s+tablets?|nasal\s+decongestant\s+meds)\b", ["decongestants", "taking decongestants", "pseudoephedrine"]),
    "E_12": ("severe food allergy", r"\b(?:severe\s+(?:food|peanut|shellfish)\s+allergy|anaphylaxis\s+to\s+food|peanut\s+allergy|shellfish\s+allergy)\b", ["severe food allergy", "food anaphylaxis", "peanut allergy"]),
    "E_44": ("corticosteroids", r"\b(?:corticosteroids?|prednisone|steroid\s+(?:medication|tablet)|dexamethasone)\b", ["corticosteroids", "prednisone", "steroid medication"]),
    "E_4": ("croup history or family", r"\b(?:croup|laryngotracheobronchitis)\b", ["croup", "croup history", "family croup"]),
    "E_81": ("chronic anxiety", r"\b(?:chronic\s+anxiety|generalized\s+anxiety\s+disorder|gad)\b", ["chronic anxiety", "generalized anxiety disorder", "gad"]),
    "E_109": ("deep vein thrombosis / DVT", r"\b(?:deep\s+vein\s+thrombosis|dvt|blood\s+clot\s+in\s+leg)\b", ["deep vein thrombosis", "dvt", "blood clot in leg"]),
    "E_110": ("bedridden / immobile > 3 days", r"\b(?:unable\s+to\s+move\s+or\s+get\s+up\s+for\s+more\s+than\s+3\s+days|(?:bedridden|immobilized\s+in\s+bed)\b[^.!?;]{0,30}\b(?:days|last\s+month)|immobile\s+in\s+bed)\b", ["bedridden for more than 3 days", "immobile in bed", "unable to get up for 3 days"]),
    "E_17": ("Asian descent", r"\b(?:(?:south\s+|east\s+)?asian\s+(?:descent|heritage|origin)|of\s+asian\s+origin)\b", ["asian descent", "asian origin", "asian heritage"]),
    "E_18": ("cystic fibrosis", r"\b(?:cystic\s+fibrosis|cf)\b", ["cystic fibrosis", "cf"]),
    "E_207": ("live in big city", r"\b(?:(?:live|living|apartment|flat|home|house)\b[^.!?;]{0,45}\b(?:big|metro(?:politan)?)\s+city|urban\s+resident)\b", ["live in big city", "urban resident", "big city resident"]),
    "E_86": ("family allergies / eczema / hay fever", r"\b(?:(?:family|relatives?|brothers?|sisters?|parents?|mothers?|fathers?)\b[^.!?;]{0,35}\b(?:allergies|eczema|hay\s+fever))\b", ["family allergies", "family eczema", "family hay fever"]),
    "E_141": ("menarche < 12", r"\b(?:first\s+(?:menstrual\s+)?period\b[^.!?;]{0,25}\b(?:before\s+(?:age\s+)?12|eleven|11|10|ten)|early\s+menarche)\b", ["menarche before 12", "first period before 12", "early menarche"]),
    "E_11": ("breastfed child > 9 months", r"\b(?:breastfed\b[^.!?;]{0,30}\b(?:(?:more\s+than|over)\s+(?:9|nine|1[0-9]|2[0-9]|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)|\b(?:ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|1[0-9]|2[0-9]))\s+months|nursed\s+baby\s+over\s+9\s+months)\b", ["breastfed more than 9 months", "nursed baby over 9 months"]),
    "E_186": ("obstructive sleep apnea", r"\b(?:diagnosed\s+with\s+(?:osa|obstructive\s+sleep\s+apnea)|obstructive\s+sleep\s+apnea|cpap\s+machine)\b", ["obstructive sleep apnea", "osa", "cpap machine"]),
    "E_106": ("heart failure", r"\b(?:heart\s+failure|congestive\s+heart\s+failure|chf)\b", ["heart failure", "congestive heart failure", "chf"]),
    "E_158": ("endocrine disease or hormone dysfunction", r"\b(?:endocrine\s+(?:disease|hormone\s+disorder)|hormone\s+(?:dysfunction|disorder)|hormonal\s+disorder)\b", ["endocrine disease", "hormone dysfunction", "hormonal disorder"]),
    "E_187": ("ate tuna / dark fish / Swiss cheese before reaction", r"\b(?:ate\s+(?:[a-z-]+\s+){0,2}(?:tuna|dark[\s-]fleshed\s+fish|swiss\s+cheese)\b|scombroid)\b", ["ate tuna before reaction", "ate swiss cheese before reaction", "scombroid"]),
    "E_6": ("chronic pancreatitis", r"\b(?:chronic\s+pancreatitis|pancreas\s+inflammation)\b", ["chronic pancreatitis", "pancreatitis"]),
    "E_125": ("gastroesophageal reflux / GERD", r"\b(?:gerd|gastroesophageal\s+(?:acid\s+)?reflux(?:\s+disease)?|acid\s+reflux\s+disease)\b", ["gerd", "gastroesophageal reflux", "gastroesophageal acid reflux", "acid reflux disease"]),
    "E_21": ("spontaneous pneumothorax", r"\b(?:spontaneous\s+(?:pneumothorax|collapsed\s+lung)|collapsed\s+lung\s+(?:pneumothorax|in\s+past)|\bpneumothorax\b)\b", ["spontaneous pneumothorax", "collapsed lung in past", "pneumothorax"]),
    "E_222": ("daily secondhand smoke", r"\b(?:secondhand\s+smoke|smokes?\s+indoors\s+around\s+me|exposed\s+to\s+smoke\s+daily|passive\s+smoking)\b", ["secondhand smoke", "daily secondhand smoke", "passive smoking"]),
    "E_15": ("antipsychotic medication in last 7 days", r"\b(?:antipsychotic\s+(?:medication|tablets?)|haloperidol|risperidone|quetiapine|olanzapine)\b", ["antipsychotic medication", "taking antipsychotics", "haloperidol", "risperidone"]),
    "E_147": ("hospital/ER treatment with IV/IM meds", r"\b(?:(?:treated\s+in\s+hospital|iv\s+medication\s+in\s+(?:er|hospital))\b[^.!?;]{0,45}\b(?:agitation|nausea|vomiting|intoxication|aggressive|iv|intramuscular)|(?:iv|intravenous|intramuscular|im)\s+(?:meds?|medication|treatment|injection)\b[^.!?;]{0,45}\b(?:emergency\s+(?:ward|department|room)|er|hospital)\b[^.!?;]{0,45}\b(?:agitation|nausea|vomiting|intoxication|aggressive)|(?:emergency\s+(?:ward|department|room)|er|hospital)\b[^.!?;]{0,45}\b(?:(?:iv|intravenous|intramuscular|im)\s+(?:meds?|medication|treatment|injection)\b[^.!?;]{0,45}\b(?:agitation|nausea|vomiting|intoxication|aggressive)|(?:agitation|nausea|vomiting|intoxication|aggressive)\b[^.!?;]{0,45}\b(?:iv|intravenous|intramuscular|im)\s+(?:meds?|medication|treatment|injection)))\b", ["treated in hospital with iv meds", "hospital treatment iv im meds"]),
    "E_137": ("lymph node removal surgery", r"\b(?:removed\s+lymph\s+nodes|surgery\s+to\s+remove\s+(?:[a-z]+\s+)?lymph\s+nodes|lymphadenectomy|lymph\s+node\s+dissection)\b", ["surgery to remove lymph nodes", "lymphadenectomy"]),
    "E_149": ("calcium channel blockers", r"\b(?:calcium\s+channel\s+blockers?|amlodipine|diltiazem|verapamil|nifedipine)\b", ["calcium channel blockers", "amlodipine", "diltiazem", "verapamil"]),
    "E_197": ("kidney protein loss / nephrotic", r"\b(?:nephrotic\s+syndrome|protein[\s-]losing\s+kidney|protein\s+in\s+urine|inability\s+to\s+retain\s+proteins)\b", ["nephrotic syndrome", "protein in urine", "kidney protein loss"]),
    "E_3": ("pericarditis", r"\b(?:pericarditis|inflammation\s+around\s+the\s+heart)\b", ["pericarditis", "heart inflammation"]),
    "E_29": ("family psychiatric illness", r"\b(?:(?:psychiatric|mental)\s+illness\b[^.!?;]{0,45}\b(?:in|across|runs?\s+in)\b[^.!?;]{0,35}\b(?:immediate\s+)?family|(?:father|mother|parents?|siblings?|brothers?|sisters?|family)\b[^.!?;]{0,35}\b(?:psychiatric|mental)\s+illness)\b", ["family psychiatric illness", "mental illness in family"]),
    "E_225": ("family early cardiovascular disease < 50", r"\b(?:family\s+history\s+of\s+heart\s+disease\s+before\s+50|(?:father|mother|brothers?|sisters?|parents?|uncles?|aunts?)\b[^.!?;]{0,28}\bheart\s+(?:disease|problem)\s+before\b|early\s+cardiovascular\s+disease\s+in\s+family)\b", ["family heart disease before 50", "early cardiovascular disease in family"]),
    "E_73": ("Ebola virus contact", r"\b(?:ebola\s+(?:virus|contact)|contact\s+with\s+(?:anyone|someone|person)\s+infected\s+with\s+ebola)\b", ["ebola contact", "ebola virus contact"]),
    "E_138": ("fibromyalgia", r"\b(?:fibromyalgia)\b", ["fibromyalgia"]),
    "E_101": ("asthma hospitalization past year", r"\b(?:(?:hospitalized|hospital\s+admission|admitted(?:\s+to\s+(?:the\s+)?hospital)?)\b[^.!?;]{0,35}\bfor\s+(?:an?\s+)?(?:severe\s+)?asthma(?:\s+(?:attack|attacks|flare|exacerbation|exacerbations))?)\b", ["hospitalized for asthma past year", "admitted for asthma"]),
    "E_46": ("2+ asthma attacks past year", r"\b(?:(?:2\s+or\s+more|two|three|four|five|several|multiple|\d+)\s+(?:[a-z]+\s+)?asthma\s+attacks)\b", ["2 or more asthma attacks", "multiple asthma attacks past year"]),
    "E_119": ("chronic sinusitis", r"\b(?:chronic\s+sinusitis|chronic\s+sinus\s+infection)\b", ["chronic sinusitis", "chronic sinus infection"]),
    "E_72": ("COPD flare-ups in past year", r"\b(?:copd\s+(?:flare[\s-]ups?|flared\s+up|exacerbations?))\b", ["copd flare-ups in past year", "copd exacerbations"]),
    "E_198": ("agriculture worker", r"\b(?:(?:work|labor|employed|planting|harvesting)\b[^.!?;]{0,40}\bagriculture|\bin\s+agriculture\b|farmer|farm\s+worker|agricultural\s+work(?:er)?)\b", ["agriculture worker", "farmer", "farm worker"]),
    "E_200": ("mining worker", r"\b(?:(?:work(?:ed|ing)?\b[^.!?;]{0,25})?\bin\s+(?:[a-z]+\s+)?mining(?:\s+(?:sector|industry))?|miner|quarry\s+worker)\b", ["mining worker", "work in mining", "miner"]),
    "E_199": ("construction worker", r"\b(?:work(?:s|days)?\b[^.!?;]{0,25}\bconstruction|(?:carpenter|electrician|laborer)\s+in\s+(?:[a-z]+\s+)?construction|construction\s+(?:worker|sites?)|building\s+site\s+worker)\b", ["construction worker", "work in construction", "builder"]),
    "E_121": ("deviated nasal septum", r"\b(?:deviated\s+(?:nasal\s+)?septum|septum\s+is\s+deviated)\b", ["deviated nasal septum", "deviated septum"]),
    "E_120": ("nasal polyps", r"\b(?:nasal\s+polyps?|polyps?\s+(?:in|inside)\s+(?:my\s+|the\s+)?nose)\b", ["nasal polyps", "polyps in nose"]),
    "E_142": ("mother has asthma", r"\b(?:(?:mother|mom)\b[^.!?;]{0,35}\basthma|maternal\s+asthma)\b", ["mother has asthma", "mom has asthma", "maternal asthma"]),
    "E_195": ("live in suburbs", r"\b(?:(?:live[s]?|moved(?:\s+into)?)\b[^.!?;]{0,40}\b(?:[a-z]+\s+)?suburb(?:s|an)?|suburban\s+(?:area|neighborhood))\b", ["live in suburbs", "suburban resident"]),
    "E_183": ("live in rural area", r"\b(?:(?:live|living|reside)\b[^.!?;]{0,45}\brural\s+(?:area|farm|village)|countryside|village\s+resident)\b", ["live in rural area", "rural resident", "countryside"]),
    "E_224": ("family lung cancer", r"\b(?:(?:family\s+(?:member\s+with\s+)?|parents?|mothers?|fathers?|grandmothers?|grandfathers?|siblings?|uncles?|aunts?)\b[^.!?;]{0,35}\blung\s+cancer|lung\s+cancer\s+in\s+(?:the\s+)?family)\b", ["family lung cancer", "lung cancer in family"]),
    "E_223": ("family pancreatic cancer", r"\b(?:(?:family\s+member|parents?|mothers?|fathers?|grandmothers?|grandfathers?|siblings?|aunts?|uncles?)\b[^.!?;]{0,35}\bpancreatic\s+cancer|pancreatic\s+cancer\b[^.!?;]{0,45}\b(?:family|grandmothers?|grandfathers?|parents?|mothers?|fathers?|siblings?|aunts?|uncles?))\b", ["family pancreatic cancer", "pancreatic cancer in family"]),
    "E_5": ("fluid in lungs", r"\b(?:fluid\s+(?:buildup\s+)?(?:in|around)\s+(?:my\s+)?lungs?|pulmonary\s+edema|pleural\s+effusion)\b", ["fluid in lungs", "pulmonary edema", "pleural effusion"]),
}

# Combine and verify all 218 active items
all_anchors = {}
all_aliases = dict(existing_aliases)

for eid, (label, pattern) in existing_base_anchors.items():
    all_anchors[eid] = (label, pattern)

for eid, (label, pattern, aliases) in new_anchors.items():
    if eid in quarantined_ids:
        continue
    all_anchors[eid] = (label, pattern)
    if eid not in all_aliases:
        all_aliases[eid] = aliases
    else:
        all_aliases[eid] = list(dict.fromkeys(all_aliases[eid] + aliases))

compositional_wording = {
    # Morphosyntactic & word-order-flexible symptom rules (Step 7)
    "E_181": r"\b(?:nose|nostrils?)\s+(?:(?:is|are|not|getting|feels?|keeps?|won['’]?t|will|stop|completely|totally|really)\s+){0,4}(?:blocked|plugged(?:\s+tight(?:ly)?)?|stufffed|stuffed(?:\s+up)?|congested|stuffy|leaking\s+water|dripping\s+(?:clear\s+)?water(?:y\s+mucus)?|running)\b|\b(?:completely|totally|really)?\s*(?:stuffed|congested|blocked)\s+nose\b",
    "E_182": r"\b(?:green|yellow|greenish|yellowish)\s+(?:thick\s+)?(?:nasal\s+(?:discharge|mucus)|(?:discharge|mucus|phlegm)\s+(?:draining\s+|blowing\s+|coming\s+)?(?:out\s+)?(?:of|from)\s+(?:my|the|both)\s+(?:blocked\s+)?(?:nose|nostrils?))\b|\b(?:(?:nose|nostrils?)\s+(?:is\s+|are\s+)?|blowing\s+(?:out\s+)?)?(?:thick\s+)?(?:green|yellow|greenish|yellowish)\s+(?:nasal\s+)?(?:discharge|mucus|phlegm)\b[^.!?;]{0,30}\b(?:nose|nostrils?)\b",
    "E_129": r"\b(?:blotchy|reddish|itchy)\s+(?:red\s+)?(?:itchy\s+)?(?:skin\s+)?spots?\b|\b(?:mildly|noticeably|slightly|very)?\s*red\s+skin\b",
    "E_32": r"\bappetite\b[^.!?;]{0,20}\b(?:dropped|fell|poor|low|decreased)\b",
    "E_170": r"\beyes?\s+(?:are\s+)?(?:itch(?:ing|es)?\s+(?:intensely|furiously|fiercely|severely|badly)|intensely\s+itchy)\b|\beyes?\b[^.!?;]{0,55}\b(?:severe|intense|unbearable|fierce(?:ly)?)\s*itch(?:ing|y)?\b|\b(?:severe|intense|unbearable|fierce)\b[^.!?;]{0,18}\bitch(?:ing|y)\b[^.!?;]{0,25}\beyes?\b|\beyes?\b[^.!?;]{0,30}\bthey\b[^.!?;]{0,25}\b(?:(?:itch(?:ing|es)?\s+(?:intensely|furiously|fiercely|severely|badly))|(?:(?:severe|intense|unbearable|fierce)\s+itch(?:ing|y)))\b",
    "E_144": r"\bmuscles?\s+ache\s+(?:diffusely\s+)?all\s+over\b|\bdiffusely?\s+aching\s+muscles?\b",
    "E_154": r"\b(?:skin|complexion|face)\b[^.!?;]{0,25}\b(?:looks?|is|seems?|appears?)?\s*(?:noticeably\s+|very\s+|unusually\s+)?paler?\b",
    "E_179": r"\b(?:blood(?:\s+streaks?)?\b[^.!?;]{0,25}\b(?:in|inside|into|with)\s+(?:the\s+|my\s+)?(?:toilet\s+)?stool[s]?)\b",
    "E_220": r"\b(?:(?:pain|soreness|ache|discomfort)\b[^.!?;]{0,30}\b(?:worse|increased|sharper|spikes?|sharpens?)\b[^.!?;]{0,25}\bbreath(?:ing|e)\s+in)\b",
    "E_162": r"\b(?:(?:lost|dropped)\s+(?:(?:[0-9]+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:kg|kilos?|kilograms?|lbs?|pounds?)\s+|weight\s+)(?:(?:over|in)\s+(?:the\s+(?:past|last)\s+)?(?:one|1|two|2|three|3)\s+months?\s+)?(?:without\s+(?:trying(?:\s+to\s+diet)?|dieting)|involuntarily)|(?:lost|dropped)\s+weight\b[^.!?;]{0,30}\b(?:without\s+(?:trying(?:\s+to\s+diet)?|dieting)|involuntarily))\b",
    "E_96": r"\b(?:gained|gaining|putting\s+on)\b[^.!?;]{0,25}\bweight\b|\bweight\b[^.!?;]{0,20}\b(?:gained|gaining|gain|went\s+up|increased)\b",
    "E_218": r"\b(?:(?:worse|worsens?|increased|flare)\b[^.!?;]{0,25}\b(?:with|on)\s+(?:exercise|exertion|walking|stairs?|stair\s+exertion|effort)|(?:calm|ease|eases|ease\s+up|better|relieved)\b[^.!?;]{0,20}\bwhen\s+rest(?:ing)?|(?:better|calms?|eases?)\s+with\s+rest(?:ing)?|rest(?:ing)?\s+(?:quietly|seated))\b",
    "E_216": r"\bmovement\s+(?:increases?|worsens?|sharpens?|intensifies)\b[^.!?;]{0,30}\b(?:pain|soreness|ache|discomfort)\b",
    "E_215": r"\b(?:(?:worse|worsens?|gets?\s+worse|flare[sd]?)\b[^.!?;]{0,30}\bafter\s+(?:eating|finish(?:ing)?\s+(?:a\s+|my\s+)?(?:meals?|dinner|lunch|breakfast|food)|meals?|dinner|lunch|breakfast|food))\b",
    "E_64": r"\b(?:out\s+of\s+breath|short\s+of\s+breath|winded|breathless)\b[^.!?;]{0,40}\bwalk(?:ing)?\b[^.!?;]{0,25}\b(?:across\s+(?:the\s+|a\s+|one\s+)?(?:bedroom|living\s+room|one\s+hallway|a\s+room|single\s+room|hallway|room)|few\s+steps)\b",
    "E_156": r"\b(?:half\s+of\s+|one\s+side\s+of\s+)(?:my\s+)?face\b[^.!?;]{0,30}\b(?:weak|paralyzed|drooping|droopy)\b",
    "E_83": r"\bfacial\s+muscles?\b[^.!?;]{0,35}\bweak\b|\bmuscles?\s+around\s+(?:my\s+|both\s+)?eyes?\b[^.!?;]{0,25}\bweak\b",
    "E_90": r"\b(?:weakness\b[^.!?;]{0,30}\b(?:worse|worsens?|grows\s+worse|increases?)\b[^.!?;]{0,25}\b(?:fatigue|tiredness|exhaustion|stress))\b",
    "E_88": r"\btoo\s+(?:tired|exhausted)\s+to\s+(?:do\s+(?:my\s+)?usual\s+activities|leave\s+bed|climb\s+out\s+of\s+bed)\b",
    "E_65": r"\b(?:solid\s+)?food\b[^.!?;]{0,20}\b(?:gets?\s+)?(?:stuck|blocked|lodged)\b[^.!?;]{0,30}\b(?:swallow(?:ing)?|throat)\b",
    "E_63": r"\b(?:words?|speech)\b[^.!?;]{0,25}\bslurred\b",
    "E_52": r"\b(?:seeing|perceiving)\s+(?:two|double|overlapping)\s+(?:(?:two|double|overlapping)\s+)?images?\b",
    "E_38": r"\b(?:pain|soreness|aching(?:\s+discomfort)?|discomfort|weakness)\b[^.!?;]{0,30}\b(?:my\s+(?:lower\s+|upper\s+)?)?jaw\b",
    "E_172": r"\beyelids?\b[^.!?;]{0,35}\b(?:(?:heavy\s+and\s+)?droop(?:y|ing|s)?)\b",
    "E_103": r"\bloss\s+of\s+(?:the\s+|my\s+)?sense\s+of\s+smell\b",
    "E_180": r"\b(?:unable|cannot)\s+to\s+steer\b[^.!?;]{0,20}\b(?:eyes?|gaze|direction)\b",
    "E_178": r"\b(?:(?:spontaneous|easy)\s+(?:dark\s+)?bruis(?:es|ing)|unusual\s+(?:[a-z]+\s+){0,2}(?:bleeding|bruis(?:es|ing)|nosebleeds?))\b",
    "E_92": r"\b(?:flushed\s+)?red\s+cheeks?\b|\bflushed\s+red\s+cheeks?\b|\bcheeks?\b[^.!?;]{0,25}\b(?:red|flushed)\b",
    "E_221": r"\b(?:pain|soreness|ache)\b[^.!?;]{0,35}\b(?:worse|worsens?|spikes?|flares?)\b[^.!?;]{0,35}\b(?:lifting|straining|coughing)\b",
    "E_67": r"\b(?:wak(?:e|es|ing)|woke)\s+up\b[^.!?;]{0,40}\b(?:choking|gasping(?:\s+(?:desperately\s+)?for\s+(?:air|breath))?)\b[^.!?;]{0,40}\b(?:at\s+night|at\s+midnight|middle\s+of\s+the\s+night|around\s+\d+\s*am|nocturnal)\b",
    "E_111": r"\b(?:felt|feel(?:ing)?)\s+like\s+(?:i\s+(?:was|am)\s+)?(?:about\s+to\s+)?(?:die|dying)\b",
    "E_23": r"\bsleep\s+apnea(?:\s+(?:episodes?|pauses?))?\b",
    "E_112": r"\b(?:whistling\s+)?wheez(?:e|ing)\b[^.!?;]{0,35}\b(?:right\s+)?after\s+(?:hard\s+|strong\s+)?cough(?:ing)?(?:\s+(?:spells?|fits?))?\b",
    "E_164": r"\bheartbeat\b[^.!?;]{0,35}\b(?:disorganized|chaotic|erratic|irregular)\b",
    "E_14": r"\b(?:chest|resting\s+chest)\s+(?:pain|ache|pressure|discomfort)\b[^.!?;]{0,42}\b(?:at\s+rest|lying\s+(?:completely\s+)?(?:still|motionless)|while\s+resting)\b",
    "E_194": r"\bhigh[\s-]pitched\s+(?:squeaking\s+)?(?:inhalation\s+|inspiratory\s+|whistling\s+)?(?:sound|noise)\b[^.!?;]{0,25}\bbreath(?:ing|e)\s+in\b",
    "E_8": r"\bdialysis\b",
    # Antecedents compositional extensions
    "E_41": r"\b(?:housemates?|roommates?|coworkers?|colleagues?|relatives?|someone)\b[^.!?;]{0,55}\b(?:(?:similar|identical)\s+(?:symptoms|illness)|same\s+(?:symptoms|illness))\b",
    "E_167": r"\bexpecting\s+(?:my\s+|a\s+|our\s+)?(?:(?:first|second|third|\d+\w*)\s+)?(?:baby|child)\b|\bgestation\s+week\b",
    "E_115": r"\bunprotected\s+(?:sex|sexual\s+encounters?|intercourse)\s+(?:with|across)\s+(?:more\s+than\s+one|multiple|two|three|four|several|[2-9]|\d+)\s+(?:new\s+)?partners?\b",
    "E_25": r"\b(?:family(?:\s+members?)?|relatives?)\b[^.!?;]{0,35}\bcluster\s+headaches?\b",
    "E_226": r"\b(?:more\s+)?prone(?:\s+than\s+peers)?\b[^.!?;]{0,30}\b(?:seasonal\s+|common\s+)?allergies\b",
    "E_62": r"\bstimulant\s+(?:drugs?|medications?)\b",
    "E_116": r"\b(?:had|caught)\s+a\s+(?:[a-z]+\s+){0,2}cold\b[^.!?;]{0,30}\b(?:[0-9]+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen)\s+(?:days?|nights?)\b",
    "E_48": r"\bshar(?:e|ing)\s+(?:one|a)\s+(?:house|home|apartment)\b[^.!?;]{0,30}\b(?:four|five|six|seven|eight|nine|ten|[4-9]|\d{2})\s+(?:people|relatives|family\s+members|roommates)\b",
    "E_227": r"\bimmune\s+system\b[^.!?;]{0,20}\bsuppressed\b",
    "E_61": r"\bintravenous\s+(?:[a-z]+\s+)?drugs?\b",
    "E_143": r"\b(?:jog|swim|run|exercise|workout)\b[^.!?;]{0,35}\b(?:4|four|five|5|6|six|seven|7)\s+(?:days|times|mornings?)\s+(?:(?:a|every)\s+week|weekly)\b",
    "E_160": r"\b(?:born|arrived)\s+(?:[a-z0-9]+\s+weeks?\s+)?(?:premature(?:ly)?|early)\b|\bpremature\s+(?:\d+|two|three|four|five|six|several)\s+weeks\s+before\b",
    "E_28": r"\bmyasthenia\s+gravis\b[^.!?;]{0,35}\b(?:family|mother|father|relatives?)\b",
    "E_40": r"\b(?:beside|with|near|around|close\s+to)\s+(?:an?\s+)?(?:acquaintance|friend|relative|coworker|someone)\b[^.!?;]{0,40}\b(?:pertussis|whooping\s+cough)\b",
    "E_209": r"\b(?:vaccinations?|immunizations?|vaccines?)\b[^.!?;]{0,25}\b(?:up\s+to\s+date|current)\b",
    "E_35": r"\bdrink(?:ing)?\s+(?:[a-z]+\s+){0,3}(?:coffee|tea)(?:\s+or\s+(?:[a-z]+\s+){0,2}(?:coffee|tea))?\s+(?:every\s+morning|daily|regularly)\b",
    "E_17": r"\b(?:asian|south\s+asian|east\s+asian)\s+(?:descent|heritage|origin|ancestry)\b",
    "E_11": r"\b(?:breastfed|nursed)\b[^.!?;]{0,35}\b(?:more\s+than|over|past)\s+(?:9|nine|1[0-9]|2[0-9]|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\s+months\b",
    "E_158": r"\bhormon(?:al|e)\s+(?:dysfunction|disorder)(?:\s+disorder)?\b",
    "E_222": r"\bsecondhand\s+(?:cigarette\s+)?smoke\b",
    "E_137": r"\blymph\s+node\s+(?:removal(?:\s+dissection)?|dissection)\b",
    "E_29": r"\b(?:family|relatives?|parents?|siblings?)\b[^.!?;]{0,35}\bpsychiatric\s+(?:illness(?:es)?|disorders?)\b|\b(?:psychiatric|mental)\s+(?:illness(?:es)?|disorders?)\b[^.!?;]{0,35}\b(?:family|relatives?|parents?|siblings?)\b",
    "E_73": r"\bcontact\b[^.!?;]{0,35}\b(?:anyone|someone|person)\s+infected\s+with\s+ebola\b",
    "E_101": r"\b(?:hospitalized|hospital\s+admission|admitted(?:\s+to\s+(?:the\s+)?hospital(?:\s+ward)?)?)\b[^.!?;]{0,45}\bfor\s+(?:an?\s+)?(?:acute\s+|severe\s+)?asthma(?:\s+(?:attack|attacks|flare|flares|exacerbation|exacerbations))?\b",
    "E_119": r"\bchronic\s+(?:recurring\s+)?sinusitis\b",
    "E_120": r"\bpolyps?\s+(?:in|inside)\s+(?:my\s+|the\s+|both\s+)?(?:nose|nostrils?)\b",
    "E_5": r"\bfluid\s+(?:accumulation|buildup)?\s*(?:in|around)\s+(?:my\s+|the\s+)?lungs?\b",
    "E_224": r"\blung\s+cancer\b[^.!?;]{0,35}\b(?:family|parents?|mothers?|fathers?|grandmothers?|grandfathers?|siblings?|uncles?|aunts?)\b",
}

merged_wording = dict(existing_wording)
for eid, wpat in compositional_wording.items():
    if eid in merged_wording:
        merged_wording[eid] = merged_wording[eid] + "|" + wpat
    else:
        merged_wording[eid] = wpat

# Verify coverage
missing_active = [eid for eid in items if eid not in quarantined_ids and eid not in all_anchors]
print(f"Total mapped anchors: {len(all_anchors)}")
print(f"Missing active items: {len(missing_active)}: {missing_active}")

# Generate TypeScript code
ts_lines = [
    "/** Explicit English equivalences for fictional ingress; no disease or clinical rules.",
    " * Complete coverage for all 218 active DDXPlus evidence definitions.",
    " * Quarantined fields (E_69, E_37, E_118, E_123, E_87) are preserved as excluded.",
    " */",
    "const baseAnchors: Record<string, { label: string; pattern: RegExp }> = {",
]

baseline_order = list(existing_base_anchors.keys())
ordered_eids = [eid for eid in baseline_order if eid in all_anchors] + sorted(
    [eid for eid in all_anchors if eid not in existing_base_anchors],
    key=lambda eid: int(eid[2:])
)

for eid in ordered_eids:
    label, pattern = all_anchors[eid]
    ts_lines.append(f"  {eid}: {{ label: {json.dumps(label)}, pattern: /{pattern}/i }},")

ts_lines.append("};")
ts_lines.append("")
ts_lines.append("const aliases: Record<string, string[]> = {")

for eid, syns in sorted(all_aliases.items(), key=lambda x: int(x[0][2:])):
    ts_lines.append(f"  {json.dumps(eid)}: {json.dumps(syns, ensure_ascii=False)},")

ts_lines.append("};")
ts_lines.append("")
ts_lines.append("export const tokenize = (text:string) => [...text.matchAll(/[\\p{L}\\p{M}]+(?:['’][\\p{L}\\p{M}]+)?|[0-9]+(?:\\.[0-9]+)?/gu)].map(m=>({text:m[0].toLowerCase().replaceAll('’',\"'\"),start:m.index!,end:m.index!+m[0].length}));")
ts_lines.append("export function labelIsSupported(quote:string,label:string) {")
ts_lines.append("  const normalize=(s:string)=>tokenize(s).map(t=>t.text).join(' ');")
ts_lines.append("  const n=' '+normalize(quote)+' ', side=label.match(/^(.*)\\(([RL])\\)$/);")
ts_lines.append("  return [label,...(side?[`${side[2]==='R'?'right':'left'} ${side[1].trim()}`]:[])].some(s=>n.includes(' '+normalize(s)+' '));")
ts_lines.append("}")
ts_lines.append("const escape = (text:string) => text.replace(/[.*+?^${}()|[\\]\\\\]/g,'\\\\$&');")
ts_lines.append("// Bounded lexical/grammar variants. Match original source directly: normalization")
ts_lines.append("// must never replace user text, move offsets or discard polarity/context words.")
ts_lines.append("const wording: Record<string,RegExp> = {")

for eid, wpat in sorted(merged_wording.items()):
    ts_lines.append(f"  {eid}: /{wpat}/i,")

ts_lines.append("};")
ts_lines.append("")
ts_lines.append("export const languageConcepts = Object.entries(baseAnchors).map(([evidence_id, definition]) => {")
ts_lines.append("  const synonyms = [definition.label, ...(aliases[evidence_id] ?? [])];")
ts_lines.append("  const bound = (s: string) => /[^\\x00-\\x7F]/.test(s)")
ts_lines.append("    ? '(?<=^|[^\\\\p{L}\\\\p{N}])' + escape(s).replaceAll(' ', '\\\\s+') + '(?=$|[^\\\\p{L}\\\\p{N}])'")
ts_lines.append("    : '\\\\b' + escape(s).replaceAll(' ', '\\\\s+') + '\\\\b';")
ts_lines.append("  const pattern = new RegExp('(?:'+definition.pattern.source+'|'+synonyms.map(bound).join('|')+(wording[evidence_id]?'|'+wording[evidence_id].source:'')+')','iu');")
ts_lines.append("  return {concept_id:'concept.'+evidence_id,evidence_id,canonical:definition.label,synonyms,pattern,")
ts_lines.append("    qualifier_policy:'Match complete supported meaning; ambiguous qualifiers remain context.',confirmation_required:true as const};")
ts_lines.append("});")
ts_lines.append("export const anchors = Object.fromEntries(languageConcepts.map(c=>[c.evidence_id,{label:c.canonical,pattern:c.pattern}]));")
ts_lines.append("export const ambiguousConcepts = [")
ts_lines.append("  {concept:'nasal_discharge_unspecified',expressions:['runny nose','nasal discharge'],candidate_fields:['E_181','E_182'],reason:'Color/congestion qualifier unspecified.'},")
ts_lines.append("  {concept:'feeling_sick_unspecified',expressions:['feeling sick','feel sick'],candidate_fields:['E_148'],reason:'General illness versus nausea is ambiguous.'},")
ts_lines.append("  {concept:'breathing_difficulty_unspecified',expressions:['shortness of breath','difficulty breathing'],candidate_fields:['E_66'],reason:'Significant qualifier unspecified; safety remains independent.'},")
ts_lines.append("  {concept:'reported_lump',expressions:['lump','tumor','cancer'],candidate_fields:[],reason:'No matching symptom field or confirmed diagnosis is inferred.'}")
ts_lines.append("];")
ts_lines.append("")

out_file = Path("src/features/medassist-conversation/concepts.ts")
out_file.write_text("\n".join(ts_lines), encoding="utf-8")
print(f"Generated {out_file} with {len(all_anchors)} base anchors.")
