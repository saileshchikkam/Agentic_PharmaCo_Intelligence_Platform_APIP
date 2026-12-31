# -*- coding: utf-8 -*-
"""
Author-fresh Phase 4 prospective field-coverage data across L1/L2/L3 for all
218 active DDXPlus evidence fields (203 Boolean + 15 C/M). Zero overlap with
train, dev, val, independent_test, phase3-independent-v1, or training banks.
"""

FRESH4_BOOL_3_STYLES: dict[str, tuple[str, str, str]] = {
    "E_0": (
        "Just shook off a pesky chest cold virus last weekend.",
        "I finished recovering from a minor viral bug a couple days ago.",
        "An uncomplicated viral illness subsided within the preceding week.",
    ),
    "E_1": (
        "Swallowing amoxicillin pills right now for an infected ear.",
        "Currently taking prescribed oral antibiotics for a bacterial infection.",
        "I am presently completing a course of prescribed oral antimicrobial therapy.",
    ),
    "E_2": (
        "Managing HIV positive health status with daily meds.",
        "Known positive HIV infection followed regularly.",
        "My medical chart carries an established diagnosis of human immunodeficiency virus.",
    ),
    "E_3": (
        "Years back doctors treated fluid inflammation around my heart sac.",
        "History of pericarditis heart-lining inflammation previously.",
        "I previously underwent treatment for a documented episode of pericarditis.",
    ),
    "E_4": (
        "My older brother and I caught seal-bark croup when we were five.",
        "Childhood history of croup shared across family siblings.",
        "Several relatives in my childhood home experienced acute viral croup.",
    ),
    "E_5": (
        "Hospital tapped fluid sitting outside my lung years back.",
        "Past pleural effusion buildup drained around lung.",
        "My history includes prior therapeutic drainage for a pleural effusion.",
    ),
    "E_6": (
        "Chronic pancreas flare-ups keep bothering my upper gut.",
        "Longstanding diagnosis of chronic pancreatitis monitored clinically.",
        "Gastroenterology follows me for recurrent exacerbations of chronic pancreatitis.",
    ),
    "E_7": (
        "Barely ever eat green vegetables and mostly grab greasy snacks.",
        "Chronic unbalanced diet lacking adequate produce and nutrition.",
        "My regular nutritional intake lacks sufficient vegetables, fruits, and micronutrients.",
    ),
    "E_8": (
        "Hooked up to the kidney dialysis machine three days every week.",
        "Receiving ongoing scheduled hemodialysis for kidney failure.",
        "I attend thrice-weekly outpatient dialysis sessions for renal replacement.",
    ),
    "E_9": (
        "Sore marble-sized lumps puffed up tender under my jaw.",
        "Palpable tender swollen lymph nodes detected along neck and armpit.",
        "Painful, enlarged lymph glands have become noticeable in cervical regions.",
    ),
    "E_10": (
        "Been taking Advil ibuprofen pills every four hours since Tuesday.",
        "Currently taking daily over-the-counter NSAID anti-inflammatory tablets.",
        "Recent medication intake includes frequent non-steroidal anti-inflammatory agents.",
    ),
    "E_11": (
        "Breastfed my toddler daughter past eleven full months.",
        "History of breastfeeding an infant for over nine months duration.",
        "I engaged in maternal lactation exceeding nine consecutive months.",
    ),
    "E_12": (
        "Tree nuts can send me into a dangerous severe allergic shock.",
        "Documented severe food allergy requiring strict allergen avoidance.",
        "I carry a known severe hypersensitivity allergy toward specific food proteins.",
    ),
    "E_13": (
        "Lately I lose my breath doing half the chores I handled ten days ago.",
        "Baseline stamina worsened considerably over the past fortnight on lighter effort.",
        "During the last two weeks, symptoms have progressively worsened during minimal exertion.",
    ),
    "E_14": (
        "Dull tight ache sits right in middle of chest while watching TV.",
        "Constant dull chest pain persists even during complete rest.",
        "Localized chest discomfort continues uninterrupted while resting quietly.",
    ),
    "E_15": (
        "Doctor started me on a fresh antipsychotic pill four days ago.",
        "Initiated a new antipsychotic psychiatric drug within the last week.",
        "Within the preceding seven days, I began taking newly prescribed antipsychotic therapy.",
    ),
    "E_16": (
        "Nerves feel wound tight and jittery anxious inside right now.",
        "Feeling noticeably anxious, keyed up, and uneasy today.",
        "Heightened situational nervousness and acute anxiety accompany today's visit.",
    ),
    "E_17": (
        "Folks on both sides of my family come from Korean ancestry.",
        "Ethnically of Asian descent and family origin.",
        "My family heritage originates from Asian ethnic ancestry.",
    ),
    "E_18": (
        "Living with inherited cystic fibrosis thick mucus lungs since babyhood.",
        "Confirmed congenital diagnosis of cystic fibrosis.",
        "Pulmonology manages my established genetic diagnosis of cystic fibrosis.",
    ),
    "E_19": (
        "Endocrine clinic treats my fast thyroid running hyperactive.",
        "Known diagnosis of hyperthyroidism overactive thyroid gland.",
        "My endocrine medical background records diagnosed hyperthyroidism.",
    ),
    "E_20": (
        "Finger knuckles stay puffy stiff from rheumatoid arthritis.",
        "Diagnosed autoimmune rheumatoid arthritis affecting hand joints.",
        "Rheumatology actively manages my chronic rheumatoid arthritis.",
    ),
    "E_21": (
        "Once before one lung popped collapsed on its own out of nowhere.",
        "Prior episode of spontaneous collapsed lung pneumothorax.",
        "Medical records document an earlier spontaneous pneumothorax event.",
    ),
    "E_22": (
        "Heart ultrasound found a leaking valve condition they watch yearly.",
        "Diagnosed heart valve disorder monitored routinely by cardiology.",
        "Echocardiographic monitoring tracks a known structural cardiac valve lesion.",
    ),
    "E_23": (
        "Wife wakes up scared hearing me stop breathing silently while asleep.",
        "Bedpartner witnesses repeated apnea breathing pauses overnight.",
        "My spouse observes intermittent cessations of respiration during sleep.",
    ),
    "E_24": (
        "Blood check showed low iron anemia needing iron supplements previously.",
        "Prior medical history of iron-deficiency anemia.",
        "Hematology previously identified low hemoglobin consistent with anemia.",
    ),
    "E_25": (
        "Mom's younger brother suffers terrible recurring cluster headaches.",
        "Close blood relative diagnosed with cluster headache syndrome.",
        "Documented familial history includes cluster headaches in an immediate relative.",
    ),
    "E_26": (
        "Both my mother and sister had blood anemia diagnosed earlier.",
        "Anemia runs directly across immediate family blood relatives.",
        "Multiple primary relatives in my family share a diagnosis of anemia.",
    ),
    "E_27": (
        "Had a cured sexually transmitted infection back in my twenties.",
        "Past medical history of a treated sexually transmitted infection.",
        "Earlier clinical records reflect successful treatment of a sexually transmitted infection.",
    ),
    "E_28": (
        "First cousin and aunt carry that myasthenia gravis nerve muscle illness.",
        "Family medical history positive for myasthenia gravis.",
        "A blood relative has received a formal diagnosis of myasthenia gravis.",
    ),
    "E_29": (
        "Older sibling lives with a diagnosed severe psychiatric condition.",
        "Mental health psychiatric illness runs in immediate relatives.",
        "Psychiatric morbidity is documented within my immediate family tree.",
    ),
    "E_30": (
        "Belly feels blown out rounded hard like an inflated beach ball.",
        "Visible abdominal bloating and tense stomach distension today.",
        "Abdominal examination shows pronounced fullness and noticeable gaseous distension.",
    ),
    "E_31": (
        "Severe emphysema COPD leaves me hooked to home oxygen tanks.",
        "Advanced severe COPD lung disease with chronic breathlessness.",
        "Pulmonology manages advanced, severe chronic obstructive pulmonary disease.",
    ),
    "E_32": (
        "Zero hunger today and looking at warm meals turns me off.",
        "Markedly reduced appetite without wanting regular food meals.",
        "A clear decline in appetite has left me disinterested in eating.",
    ),
    "E_33": (
        "Hunching forward over knees eases the sharp chest pain noticeably.",
        "Thoracic pain eases when sitting upright and bending forward.",
        "Leaning my upper torso forward meaningfully relieves chest discomfort.",
    ),
    "E_34": (
        "Oncologist gives me active chemotherapy infusions for colon tumor.",
        "Actively undergoing treatment for a current cancer diagnosis.",
        "I am currently receiving oncology care for an active malignant tumor.",
    ),
    "E_35": (
        "Drink two strong cups of dark roast coffee every single morning.",
        "Daily habit includes regular caffeinated tea or coffee intake.",
        "Habitual dietary intake includes multiple daily servings of caffeinated coffee.",
    ),
    "E_38": (
        "Chewing chewy toast tires out my aching lower jaw fast.",
        "Experiencing jaw aching and chewing fatigue during meals.",
        "Mastication induces localized soreness and muscular fatigue along my jaw.",
    ),
    "E_39": (
        "Brain feels totally scrambled losing track of what day it is today.",
        "Noticeable mental confusion and episodes of disorientation.",
        "Acute cognitive confusion and temporal disorientation occurred today.",
    ),
    "E_40": (
        "Babysat a toddler recently diagnosed with pertussis whooping cough.",
        "Recent close exposure to a confirmed whooping cough case.",
        "Within recent weeks, I experienced direct contact with an active pertussis case.",
    ),
    "E_41": (
        "Desk mate next to me had these exact chills and cough five days ago.",
        "Close recent contact with someone suffering identical illness symptoms.",
        "I recently interacted closely with an individual displaying matching symptoms.",
    ),
    "E_42": (
        "Unknowingly ate almond oil in dessert despite severe nut allergy.",
        "Recent inadvertent exposure to a known allergenic trigger food.",
        "Shorty prior to onset, I accidentally ingested a known triggering allergen.",
    ),
    "E_43": (
        "Dropped out cold on the carpet while legs jerked stiff uncontrollably.",
        "Experienced loss of consciousness accompanied by witnessed convulsive shaking.",
        "An acute syncopal blackout occurred together with generalized convulsive movements.",
    ),
    "E_44": (
        "Taking oral prednisone steroid tablets prescribed this week.",
        "Active prescription for systemic oral corticosteroid pills.",
        "Current pharmacological treatment includes systemic corticosteroid administration.",
    ),
    "E_45": (
        "Coughed up nasty bright red blood streaks into the bathroom sink.",
        "Observing red bloody sputum mixed with cough phlegm today.",
        "Episodes of coughing have produced expectorated bright red blood hemoptysis.",
    ),
    "E_46": (
        "Needed emergency steroids twice over the last year for bad asthma attacks.",
        "Multiple acute asthma flare-ups documented within the past 12 months.",
        "Over the preceding year, two or more acute asthma exacerbations required treatment.",
    ),
    "E_47": (
        "Live with Crohn's gut inflammation tracked by my stomach specialist.",
        "Confirmed baseline history of Crohn's or ulcerative colitis.",
        "Gastroenterology follows my established inflammatory bowel disease.",
    ),
    "E_48": (
        "Seven relatives cram together inside one small apartment home.",
        "Overcrowded household living arrangement sharing home with five others.",
        "My residential living environment consists of an overcrowded household.",
    ),
    "E_49": (
        "Work weekdays watching tiny kids at a preschool daycare center.",
        "Employed working directly with children inside a daycare center.",
        "Occupational activity involves daily instruction within an early childcare center.",
    ),
    "E_50": (
        "Soaked through two t-shirts sweating heavily even inside cool shade.",
        "Profuse excessive diaphoretic sweating beyond normal baseline.",
        "Noticeable hyperhidrosis and profuse diaphoresis persist beyond normal levels.",
    ),
    "E_51": (
        "Running straight to the restroom constantly with loose watery diarrhea.",
        "Ongoing acute watery diarrhea with frequent loose stools.",
        "Persistent loose diarrheal bowel movements continue throughout today.",
    ),
    "E_52": (
        "Car headlights split into twin side-by-side double shapes right now.",
        "Experiencing horizontal double vision diplopia seeing duplicate objects.",
        "Binocular visual perception produces overlapping double images consistent with diplopia.",
    ),
    "E_53": (
        "Dealing with stubborn physical pain bothering me right now.",
        "Experiencing localized bodily soreness and pain prompting care.",
        "Persistent physical pain represents a primary symptom of my presentation.",
    ),
    "E_60": (
        "Downing two Red Bull caffeine energy cans every night shift.",
        "Habitual regular intake of caffeinated energy drinks weekly.",
        "Weekly habits include frequent consumption of high-caffeine energy beverages.",
    ),
    "E_61": (
        "Injected street drugs with dirty needles earlier this month.",
        "Active history of intravenous illicit substance injection.",
        "Recent behaviors include non-sterile intravenous drug administration.",
    ),
    "E_62": (
        "Using illicit speed and crystal meth stimulants frequently.",
        "Ongoing recreational stimulant drug abuse history.",
        "Current substance history involves regular non-medical stimulant consumption.",
    ),
    "E_63": (
        "Tongue tangles words coming out sloppy slurred like mumbling.",
        "Slurred garbled speech difficulty pronouncing words cleanly.",
        "Spoken articulation has deteriorated with pronounced dysarthria.",
    ),
    "E_64": (
        "Get totally breathless huffing just climbing ten apartment steps.",
        "Exertional dyspnea occurring on mild physical walking effort.",
        "Light physical activity reliably precipitates noticeable shortness of breath.",
    ),
    "E_65": (
        "Swallowing water or bread catches painfully stuck halfway down gullet.",
        "Painful difficulty swallowing solids and liquids dysphagia.",
        "Swallowing food produces persistent pharyngeal sticking consistent with dysphagia.",
    ),
    "E_66": (
        "Gasping hard struggling to suck in air even resting motionless.",
        "Marked shortness of breath and air hunger at complete rest.",
        "Substantial resting dyspnea impairs maintaining comfortable ventilation.",
    ),
    "E_67": (
        "Bolted awake at 3am choking helplessly fighting for air.",
        "Nocturnal paroxysmal gasping dyspnea waking up breathless overnight.",
        "Sudden nighttime air hunger repeatedly awakens me from sleep gasping.",
    ),
    "E_70": (
        "Doctor warns my body weight sits way up in the obese range.",
        "Clinically obese BMI substantially exceeding healthy baseline.",
        "Anthropometric evaluation demonstrates significant systemic obesity.",
    ),
    "E_71": (
        "Swallowing atorvastatin cholesterol pills nightly for high lipids.",
        "Diagnosed hyperlipidemia high cholesterol controlled on daily statins.",
        "Lipid-lowering statin therapy manages established hypercholesterolemia.",
    ),
    "E_72": (
        "Had three severe COPD lung flare-ups needing steroids this year.",
        "Recurrent severe COPD exacerbations treated over past twelve months.",
        "Multiple acute COPD exacerbations necessitated systemic steroids this past year.",
    ),
    "E_73": (
        "Cared for a sick cousin isolated during an Ebola outbreak last month.",
        "Exposed closely within past four weeks to an Ebola case.",
        "During the preceding month, I experienced direct contact with an Ebola patient.",
    ),
    "E_74": (
        "Whites of both eyes turned bright inflamed bloodshot red today.",
        "Bilateral eye redness with diffuse conjunctival injection.",
        "Noticeable scleral erythema gives both eyes a bloodshot appearance.",
    ),
    "E_75": (
        "Feels like an invisible hand squeezing air off choking my windpipe.",
        "Distressing throat choking sensation despite no food stuck inside.",
        "An intense subjective feeling of choking occurs without foreign-body obstruction.",
    ),
    "E_76": (
        "Head feels slightly woozy floaty standing up fast from desk.",
        "Experiencing mild transient lightheadedness dizziness today.",
        "Subtle postural lightheadedness accompanies routine standing movements.",
    ),
    "E_77": (
        "Hacking up thick green and brownish phlegm chunks all morning.",
        "Productive cough expectorating discolored yellow-green sputum.",
        "Frequent coughing produces thick purulent mucoid sputum.",
    ),
    "E_78": (
        "Drinking heavy vodka straight nearly every evening for years.",
        "Longstanding heavy alcohol abuse consuming excess liquor nightly.",
        "Medical history includes chronic excessive daily alcohol consumption.",
    ),
    "E_79": (
        "Smoke ten hand-rolled tobacco cigarettes every day currently.",
        "Active daily smoker continuing regular cigarette tobacco use.",
        "I currently maintain active daily combustion cigarette smoking.",
    ),
    "E_80": (
        "Psychiatrist treated me previously for clinical depression disorder.",
        "Established medical history of major depressive disorder.",
        "Previous clinical care addressed a formally diagnosed depressive disorder.",
    ),
    "E_81": (
        "Struggle with persistent chronic anxiety year in and year out.",
        "Longstanding generalized anxiety disorder managed long-term.",
        "Chronic generalized anxiety disorder represents a persistent baseline condition.",
    ),
    "E_82": (
        "Bedroom spins round like a carousel feeling seconds from blackout.",
        "Marked spinning vertigo making me feel about to pass out.",
        "Severe rotational vertigo induces pronounced presyncopal near-fainting.",
    ),
    "E_83": (
        "One eyebrow and cheek refuse to move tight when wrinkling forehead.",
        "Localized facial muscle weakness impairing smiling and eyelid closure.",
        "Visible paresis impairs facial expression and voluntary eyelid closure.",
    ),
    "E_84": (
        "Both shoulders and both thighs turned heavy limp without power.",
        "Symmetric bilateral muscular weakness across upper and lower limbs.",
        "Diffuse bilateral limb weakness impairs function across arms and legs.",
    ),
    "E_86": (
        "My little sister gets spring pollen allergies and itchy eczema patches.",
        "Immediate family positive for seasonal allergic rhinitis or eczema.",
        "Close family relatives live with allergic rhinitis, atopic allergies, or eczema.",
    ),
    "E_88": (
        "Too drained and spent to even sit up out of bed all afternoon.",
        "Overwhelming exhaustion keeping me confined to bed unable work.",
        "Severe incapacitating fatigue prevents performing any routine daily activities.",
    ),
    "E_89": (
        "Get a full night in bed yet wake feeling battered tired all day.",
        "Persistent daytime fatigue and unrefreshing sleep every morning.",
        "Overnight rest remains consistently non-restorative, causing chronic daytime tiredness.",
    ),
    "E_90": (
        "Muscles tire out progressively weaker the longer I carry groceries.",
        "Fatigable muscle weakness worsening with sustained exertion or stress.",
        "Muscular force deteriorates rapidly under repeated use or physiological stress.",
    ),
    "E_91": (
        "Skin radiates fever heat with thermometer sitting past 101.8.",
        "Elevated body temperature with documented febrile fever today.",
        "Thermometry confirms clinically significant pyrexia accompanied by warmth.",
    ),
    "E_92": (
        "Both cheeks flushed bright hot scarlet out of nowhere today.",
        "Sudden localized redness and warmth across both facial cheeks.",
        "Acute erythematous flushing and increased warmth cover the malar cheeks.",
    ),
    "E_93": (
        "Static buzzing pins-and-needles numb out bottoms of both feet.",
        "Persistent tingling paresthesia and numbness across both feet.",
        "Sensory loss accompanied by prickling paresthesia affects both feet.",
    ),
    "E_94": (
        "Chattering teeth shivering uncontrollably beneath thick winter quilts.",
        "Intense shaking chills and rigors persisting since morning.",
        "Pronounced rigors and involuntary cold shivering have developed today.",
    ),
    "E_95": (
        "Neurologist prescribes carbidopa meds for my Parkinson's condition.",
        "Established baseline diagnosis of Parkinson's neurological disease.",
        "Chronic neurological management addresses confirmed Parkinson's disease.",
    ),
    "E_96": (
        "Jeans won't zip after piling on ten unplanned pounds lately.",
        "Unexplained rapid body weight gain over recent weeks.",
        "Recent measurements confirm unexpected weight gain without dietary excess.",
    ),
    "E_97": (
        "Throat burns scratchy painful every gulp of water going down.",
        "Acute sore throat pain discomfort worse with swallowing.",
        "Pharyngeal inflammation produces marked soreness along the throat.",
    ),
    "E_98": (
        "Upper scope confirmed part of stomach bulging through hiatal hernia.",
        "Known gastroenterologic diagnosis of hiatal hernia.",
        "Prior endoscopic imaging documented an existing hiatal hernia.",
    ),
    "E_99": (
        "Mom gets blinding throbbing migraines and mine follow the exact pattern.",
        "Personal history or maternal family history of migraine headaches.",
        "Migraine disorder is present personally or within close family lineage.",
    ),
    "E_100": (
        "Take prescribed estrogen hormone replacement capsules every morning.",
        "Active systemic hormone therapy regimen currently prescribed.",
        "Ongoing endocrine regimen utilizes prescribed systemic hormone supplementation.",
    ),
    "E_101": (
        "Admitted overnight to hospital ward last fall for severe asthma crisis.",
        "Inpatient hospitalization within 12 months for acute asthma flare.",
        "Severe bronchial asthma necessitated hospital admission during the last year.",
    ),
    "E_102": (
        "Booked today specifically because home cuff blood pressure spiked high.",
        "Consulting today primarily regarding elevated hypertension BP values.",
        "Today's medical consultation centers on persistently high blood pressure.",
    ),
    "E_103": (
        "Nose smells absolutely nothing even holding fresh garlic underneath.",
        "Complete anosmia loss of smell perception for all scents.",
        "Olfactory sensory perception is completely absent for strong odors.",
    ),
    "E_104": (
        "Pop blood pressure tablets each morning keeping hypertension steady.",
        "Chronic high blood pressure controlled on daily antihypertensive pills.",
        "Baseline therapy regulates chronically elevated systemic hypertension.",
    ),
    "E_105": (
        "Survived a prior heart attack and occasionally feel stable angina.",
        "Cardiovascular history of past myocardial infarction or angina.",
        "Documented cardiac history includes prior infarction or exertional angina.",
    ),
    "E_106": (
        "Heart specialist manages fluid pills for chronic congestive heart failure.",
        "Known medical diagnosis of weak pumping heart failure.",
        "Cardiology actively follows my established congestive heart failure.",
    ),
    "E_107": (
        "Recovered after suffering an ischemic brain stroke four years ago.",
        "Past neurological history of prior cerebrovascular stroke.",
        "Previous hospitalization treated an earlier cerebrovascular ischemic stroke.",
    ),
    "E_108": (
        "Toes turn icy pale blue from poor leg arterial circulation.",
        "Documented peripheral arterial poor blood circulation in extremities.",
        "Vascular studies identified impaired peripheral circulation to distal limbs.",
    ),
    "E_109": (
        "Developed a painful deep calf blood clot DVT two summers back.",
        "Previous history of deep vein thrombosis in leg.",
        "Medical records note a prior deep venous thrombosis event.",
    ),
    "E_110": (
        "Trapped flat immobile in traction bed for five straight days last week.",
        "Prolonged immobility unable to walk exceeding 3 days last month.",
        "During the preceding four weeks, illness enforced prolonged bed immobility.",
    ),
    "E_111": (
        "Sudden terror gripped me convinced I might drop dead right then.",
        "Intense panic feeling of impending doom about to die.",
        "A wave of acute dread left me convinced death was imminent.",
    ),
    "E_112": (
        "Pulling air back in after coughing bursts sounds like a tight whistle.",
        "High-pitched noisy wheeze inhaling right after coughing attacks.",
        "Forceful coughing episodes terminate in noisy inspiratory wheezing.",
    ),
    "E_113": (
        "Renal clinic tracks stage 3 chronic kidney insufficiency.",
        "Known diagnosed chronic kidney failure impaired renal filtration.",
        "Chronic renal failure remains under longitudinal nephrology surveillance.",
    ),
    "E_114": (
        "Temper flares spiky irritated flipping moods every ten minutes lately.",
        "Recent marked irritability accompanied by rapid labile mood shifts.",
        "Family observers noted uncharacteristic irritability and erratic mood swings.",
    ),
    "E_115": (
        "Had sex without condoms with several new partners over five months.",
        "Unprotected sexual intercourse involving multiple recent partners.",
        "Within the last half-year, sexual encounters with multiple partners lacked barrier protection.",
    ),
    "E_116": (
        "Just got over a mild sniffly head cold six days ago.",
        "Recent uncomplicated common cold infection within last two weeks.",
        "Over the preceding fortnight, an uncomplicated viral upper respiratory cold resolved.",
    ),
    "E_119": (
        "Sinus specialist treats me for recurring chronic sinusitis infections.",
        "Known chronic sinusitis causing recurrent facial congestion.",
        "Otolaryngology manages a longstanding diagnosis of chronic rhinosinusitis.",
    ),
    "E_120": (
        "ENT scope saw smooth nasal polyps blocking both sinus passages.",
        "Documented nasal polyps narrowing upper nasal airflow.",
        "Nasal endoscopy previously identified benign inflammatory nasal polyps.",
    ),
    "E_121": (
        "Bent nose bridge inside blocks air through crooked nasal septum.",
        "Diagnosed structural deviated septum narrowing nostril passage.",
        "Anatomical evaluation confirmed a deviated nasal septum obstructing airflow.",
    ),
    "E_124": (
        "Always carry an albuterol rescue inhaler for baseline bronchial asthma.",
        "Confirmed asthma requiring bronchodilator puffer therapy previously.",
        "History of bronchial asthma previously treated with bronchodilator inhalers.",
    ),
    "E_125": (
        "Stomach specialist diagnosed chronic acid reflux GERD and ulcer.",
        "Known diagnosis of gastroesophageal reflux disease or stomach ulcer.",
        "Prior gastroenterology evaluation confirmed chronic acid reflux disorder.",
    ),
    "E_126": (
        "Liver ultrasound confirmed scarred hepatic cirrhosis years back.",
        "Documented chronic liver cirrhosis followed by hepatology.",
        "Hepatology monitors established hepatic cirrhosis with parenchymal scarring.",
    ),
    "E_127": (
        "Tears overflow wet down both cheeks nonstop without crying.",
        "Excessive watery tearing epiphora spilling from both eyes.",
        "Excessive lacrimal secretion causes persistent overflow tearing bilaterally.",
    ),
    "E_128": (
        "For five terrifying seconds throat locked unable breathe or speak word.",
        "Transient choking spell unable draw air or produce vocal sounds.",
        "An abrupt transient episode prevented both vocalization and inspiration.",
    ),
    "E_129": (
        "Red bumpy spots popped out itchy all over arms and ribs.",
        "Active erythematous skin rash eruption spreading over skin.",
        "New cutaneous lesions and raised erythematous plaques emerged today.",
    ),
    "E_137": (
        "Surgeons excised lymph glands under arm during prior operation.",
        "Past surgical removal lymphadenectomy of regional lymph nodes.",
        "Surgical history includes operative resection of lymph nodes.",
    ),
    "E_138": (
        "Living with chronic widespread fibromyalgia aches diagnosed years back.",
        "Formal rheumatology diagnosis of fibromyalgia pain syndrome.",
        "Chronic widespread fibromyalgia remains an established medical diagnosis.",
    ),
    "E_139": (
        "Born with congenital heart valve defect repaired during infancy.",
        "Congenital structural cardiac malformation present from birth.",
        "Medical history notes a structural congenital cardiac anomaly since infancy.",
    ),
    "E_140": (
        "Passing pitch black sticky coal-tar poop stools since yesterday.",
        "Dark coal-black tarry melena bowel movements noticed.",
        "Recent stools exhibited a classic black, tarry appearance suggesting melena.",
    ),
    "E_141": (
        "Started getting monthly menstrual periods early at ten years old.",
        "First menstrual period menarche began prior to age twelve.",
        "Onset of menarche occurred earlier than twelve years of age.",
    ),
    "E_142": (
        "My mother relies on asthma inhalers every morning.",
        "Maternal history positive for diagnosed bronchial asthma.",
        "My biological mother has an established history of asthma.",
    ),
    "E_143": (
        "Work out lifting weights and jogging five days weekly.",
        "Maintains regular vigorous exercise 4+ sessions per week.",
        "Weekly lifestyle incorporates vigorous physical conditioning at least four days.",
    ),
    "E_144": (
        "Deep aching soreness hits arms shoulders thighs calves head to toe.",
        "Generalized diffuse muscle aches myalgia across body.",
        "Widespread skeletal myalgia affects multiple muscle groups simultaneously.",
    ),
    "E_145": (
        "Period bleeding stays heavy gushing past ten whole days monthly.",
        "Abnormally heavy prolonged menstrual bleeding cycles.",
        "Menstrual periods demonstrate markedly increased flow and prolonged duration.",
    ),
    "E_146": (
        "Taking Eliquis blood thinner pill twice every day currently.",
        "Active prescribed NOAC factor Xa oral anticoagulant medication.",
        "Current anticoagulation therapy utilizes a direct factor Xa inhibitor.",
    ),
    "E_147": (
        "Nurse gave me IV anti-nausea medication shot in clinic recently.",
        "Recently received hospital parenteral IV or IM injection for nausea.",
        "Recent acute care included intravenous medication for refractory nausea or agitation.",
    ),
    "E_148": (
        "Belly churning horribly nauseous like I'll throw up any second.",
        "Persistent queasy nausea feeling close to vomiting.",
        "Marked gastrointestinal nausea persists with an urge to vomit.",
    ),
    "E_149": (
        "Swallowing daily nifedipine calcium blocker pill for blood pressure.",
        "Currently taking prescribed calcium channel blocker therapy.",
        "Medication regimen includes a daily calcium channel blocker agent.",
    ),
    "E_150": (
        "Stomach feels blocked tight unable push poop or fart gas out.",
        "Constipated bowels blocked passing zero stool or intestinal gas.",
        "Complete inability to evacuate stool or pass flatus developed today.",
    ),
    "E_151": (
        "Ankles and rings on fingers swelled puffy tight holding fluid.",
        "Soft-tissue peripheral edema swelling affecting lower limbs.",
        "Localized soft-tissue edema produces visible swelling across dependent regions.",
    ),
    "E_153": (
        "Taking weekly bone density medication for thin bones osteoporosis.",
        "Receiving active medical treatment for diagnosed osteoporosis.",
        "Ongoing bone-protective pharmacotherapy manages established osteoporosis.",
    ),
    "E_154": (
        "Look washed out pale ghostly white compared to normal color.",
        "Noticeable pale skin pallor lacking normal facial color.",
        "Cutaneous pallor leaves my face noticeably paler than baseline.",
    ),
    "E_155": (
        "Chest thumps skipping rapid butterfly fluttering beats today.",
        "Noticing rapid irregular heart palpitations inside chest.",
        "Intermittent cardiac palpitations feel like racing or skipped beats.",
    ),
    "E_156": (
        "Left corner of lips went droopy limp unable puff cheek.",
        "Unilateral facial palsy weakness affecting one side of face.",
        "Asymmetrical unilateral facial muscular weakness limits smiling cleanly.",
    ),
    "E_157": (
        "Both hands feet plus lips round mouth feel pins-and-needles numb.",
        "Symmetric limb tingling numbness accompanied by perioral lip paresthesia.",
        "Concomitant numbness and tingling affect extremities alongside perioral regions.",
    ),
    "E_158": (
        "Follow endocrinology clinic for diagnosed adrenal hormone insufficiency.",
        "Known endocrine disorder involving pituitary or adrenal glands.",
        "Endocrinology tracks an established hormonal glandular disorder.",
    ),
    "E_159": (
        "Blacked out unconscious onto tiled floor waking half a minute later.",
        "Sudden brief syncopal collapse losing consciousness briefly.",
        "I experienced a transient episode of complete loss of consciousness.",
    ),
    "E_160": (
        "Arrived eight weeks prematurely requiring newborn ICU stay at birth.",
        "Personal history of preterm birth with neonatal complications.",
        "Perinatal history documents premature delivery with neonatal complications.",
    ),
    "E_161": (
        "Three small spoons of soup fill stomach totally full too soon.",
        "Marked early satiety feeling full prematurely after tiny bites.",
        "Premature postprandial fullness restricts intake after minimal mouthfuls.",
    ),
    "E_162": (
        "Lost fourteen pounds unexpectedly in ten weeks without trying to diet.",
        "Involuntary unexplained weight reduction over past few months.",
        "Unintentional weight loss occurred progressively without dietary restriction.",
    ),
    "E_163": (
        "Abnormal yellowish sticky fluid vaginal discharge spotting lately.",
        "Unusual discolored vaginal discharge outside normal menstruation.",
        "New abnormal vaginal secretions emerged inconsistent with regular menses.",
    ),
    "E_164": (
        "Neck pulse beats totally erratic skipping chaotically without rhythm.",
        "Persistently disorganized irregular pulse rhythm palpated.",
        "Cardiac rhythm feels grossly irregular and persistently uncoordinated.",
    ),
    "E_165": (
        "Older sibling needed chest tube twice for spontaneous collapsed lung.",
        "Family history positive for spontaneous pneumothorax in relative.",
        "A primary blood relative endured spontaneous pneumothorax episodes.",
    ),
    "E_166": (
        "Coughed violently until gagging threw up breakfast right afterward.",
        "Post-tussive vomiting occurring immediately after coughing spasms.",
        "Severe coughing paroxysms repeatedly triggered post-tussive emesis.",
    ),
    "E_167": (
        "Two positive pregnancy strip tests confirmed I am expecting a baby.",
        "Think I am currently pregnant with missed period and positive test.",
        "Clinical signs and positive testing indicate active pregnancy.",
    ),
    "E_168": (
        "Tongue pushes forward poking out struggling stay inside teeth.",
        "Difficulty holding tongue pulled retracted within oral cavity.",
        "Voluntary retraction of the tongue inside the oral cavity feels impaired.",
    ),
    "E_169": (
        "Back of nose and upper throat feel madly itchy scratchy inside.",
        "Persistent itching across nasal lining and posterior throat.",
        "Marked pruritus irritates both internal nasal passages and posterior pharynx.",
    ),
    "E_170": (
        "Eyeballs itch like crazy making me rub lids endlessly.",
        "Severe itching irritation inside eyes ocular pruritus.",
        "Intense ocular pruritus causes continuous urge to rub both eyes.",
    ),
    "E_171": (
        "World feels hazy dreamlike detached watching body from outside glass.",
        "Strange sense of derealization disconnected from surroundings.",
        "Persistent depersonalization leaves surroundings appearing unreal and distant.",
    ),
    "E_172": (
        "Left upper eyelid droops heavy struggling to lift open cleanly.",
        "Eyelid drooping ptosis making eye hard to keep open.",
        "Upper eyelid ptosis interferes with maintaining wide eye opening.",
    ),
    "E_173": (
        "Hot burning heartburn liquid bubbles sour into back of tongue.",
        "Acidic chest heartburn refluxing bitter fluid upward.",
        "Substernal acid reflux rises toward my pharynx with bitter taste.",
    ),
    "E_174": (
        "Shedding pounds unexpectedly while completely losing appetite for meals.",
        "Involuntary weight loss combined concurrently with poor appetite.",
        "Unintended weight reduction occurred alongside markedly decreased appetite.",
    ),
    "E_175": (
        "Dragging tired unwell body aches making whole day feel miserable.",
        "Generalized malaise, low-grade tiredness, and diffuse achiness today.",
        "Constitutional malaise with fatigue and mild achiness persists today.",
    ),
    "E_176": (
        "Weak right hand can barely turn doorknob without dropping keys.",
        "Focal muscle weakness affecting strength of limb grip or walking.",
        "Localized neuromuscular weakness reduces functional strength in my limb.",
    ),
    "E_177": (
        "Numb tingling prickly spot along outer forearm barely feels pinch.",
        "Reduced tactile skin sensation and tingling paresthesia noticed.",
        "Cutaneous paresthesia and diminished light-touch sensation involve skin.",
    ),
    "E_178": (
        "Huge purple bruises appear from light taps plus gums bleed brusing teeth.",
        "Easy abnormal bruising and spontaneous mucosal bleeding tendency.",
        "Minimal trauma leaves disproportionate ecchymoses alongside easy bleeding.",
    ),
    "E_179": (
        "Spotted fresh bright red blood swirling in toilet with bowel movement.",
        "Noticed bright red hematochezia blood coating stool today.",
        "Visible streaks of fresh bright red blood accompanied defecation.",
    ),
    "E_180": (
        "Eyes wander jerking sideways failing to focus locked where looking.",
        "Unable to coordinate steady voluntary eye gaze direction.",
        "Impaired extraocular control prevents maintaining stable gaze fixation.",
    ),
    "E_181": (
        "Stuffed blocked nose running watery clear mucus all morning.",
        "Nasal stuffiness with clear watery rhinorrhea drip today.",
        "Persistent nasal congestion pairs with clear watery rhinorrhea.",
    ),
    "E_182": (
        "Nose keeps draining thick green yellow gooey phlegm.",
        "Thick purulent yellow-green mucus discharging from nose.",
        "Purulent yellowish-green nasal discharge drains continuously.",
    ),
    "E_183": (
        "Home sits down an unpaved farm road miles outside nearest town.",
        "Reside permanently inside a remote rural countryside community.",
        "My primary residence lies in an outlying rural geographic area.",
    ),
    "E_184": (
        "Take prescribed vessel-widening nitrate pills twice daily.",
        "Currently on daily oral vasodilator medication.",
        "Prescribed cardiovascular therapy incorporates a daily vasodilator medication.",
    ),
    "E_185": (
        "Suffered a moderate concussion skull knock falling off ladder years ago.",
        "Prior documented medical history of traumatic head injury.",
        "Past neurological history includes clinically evaluated cranial trauma.",
    ),
    "E_186": (
        "Sleep lab study diagnosed obstructive sleep apnea needing CPAP mask.",
        "Confirmed baseline diagnosis of obstructive sleep apnea (OSA).",
        "Overnight polysomnography established obstructive sleep apnea.",
    ),
    "E_187": (
        "Hives flared right after eating dark mackerel fish and aged cheddar.",
        "Consumed aged Swiss cheese and dark tuna shortly before reaction.",
        "Symptom onset followed ingestion of tuna and fermented Swiss cheese.",
    ),
    "E_188": (
        "Pee looks black iced coffee dark while poop comes out pale chalky.",
        "Dark tea-colored urine paired with pale clay-colored stools.",
        "Markedly darkened urine developed alongside pale acholic stools.",
    ),
    "E_189": (
        "Intimate partner over the past ten months tested HIV positive.",
        "Sexual exposure within past year to an HIV-positive partner.",
        "Within twelve months, sexual contact occurred with an HIV-positive individual.",
    ),
    "E_190": (
        "Drool saliva keeps pooling fast forcing constant spitting today.",
        "Excessive drooling hypersalivation far above normal baseline.",
        "Abnormally elevated salivary secretion produces frequent drooling.",
    ),
    "E_191": (
        "Threw away last pack of cigarettes permanently nine years ago.",
        "Ex-smoker having permanently stopped tobacco years back.",
        "As a former smoker, I permanently abstained from cigarettes years ago.",
    ),
    "E_192": (
        "Neck cramps tight like steel cables freezing head unable look sideways.",
        "Painful cervical muscle spasm blocking lateral neck movement.",
        "Severe cervical muscular spasms prevent turning my head side to side.",
    ),
    "E_193": (
        "Sudden annoying twitches yank neck and cheek muscles repeatedly.",
        "Recurrent involuntary muscle spasms twitching face and neck.",
        "Repeated involuntary dystonic spasms involve facial and cervical muscles.",
    ),
    "E_194": (
        "Sucking breaths in creates a high piercing screech noise.",
        "High-pitched inspiratory stridor whistling while inhaling air.",
        "Inspiration produces a loud, high-pitched stridorous whistling sound.",
    ),
    "E_195": (
        "Live in a quiet cul-de-sac suburb outside city limits.",
        "Reside within a residential suburban community outside metro core.",
        "My home address lies within an outer suburban residential zone.",
    ),
    "E_196": (
        "Surgeons operated removing appendix at hospital eighteen days ago.",
        "Recent surgical procedure performed within last four weeks.",
        "Within the preceding month, I underwent an inpatient surgical procedure.",
    ),
    "E_197": (
        "Kidney specialist monitors nephrotic condition leaking heavy protein.",
        "Known baseline diagnosis of nephrotic kidney syndrome.",
        "Nephrology actively monitors diagnosed proteinuric nephrotic syndrome.",
    ),
    "E_198": (
        "Work outdoors hauling hay bales and feeding livestock on a ranch.",
        "Currently employed full-time in agricultural farm occupation.",
        "Daily occupational duties involve full-time agricultural farming work.",
    ),
    "E_199": (
        "Swing hammers framing roofs daily on commercial construction crews.",
        "Employed working in outdoor building construction industry.",
        "Active occupational duties center within commercial building construction.",
    ),
    "E_200": (
        "Operate rock drills deep inside underground ore mine tunnels.",
        "Works actively in mineral underground mining occupation.",
        "Occupational history involves active employment in the mining sector.",
    ),
    "E_201": (
        "Stubborn constant cough keeps barking nonstop since morning.",
        "Ongoing persistent cough present continuously throughout day.",
        "A continuous, persistent cough has remained active throughout the day.",
    ),
    "E_202": (
        "Sounds like textbook pertussis whooping cough with crowing gasps.",
        "Pertussis whooping cough suspected from high crowing breaths.",
        "Presentation matches classic whooping cough characteristic of pertussis.",
    ),
    "E_203": (
        "Brutal explosive coughing fits slam chest double me over nonstop.",
        "Frequent intense paroxysms of uncontrollable coughing spasms.",
        "Recurrent paroxysmal bursts of violent coughing occur repeatedly.",
    ),
    "E_205": (
        "Jaw locks tight aching unable to fit spoon inside mouth open.",
        "Acute jaw trismus pain restricting normal mouth opening.",
        "Painful jaw restriction prevents opening my mouth to normal width.",
    ),
    "E_206": (
        "Stinging white aphthous canker sores inside cheek hurt eating.",
        "Multiple painful oral aphthous ulcers inside cheeks and gums.",
        "Painful mucosal canker ulcerations developed within the oral cavity.",
    ),
    "E_207": (
        "Rent an apartment downtown inside a bustling crowded big city.",
        "Reside permanently in a densely populated metropolitan city.",
        "Primary residence is located inside a dense urban metropolis.",
    ),
    "E_208": (
        "Way underweight skinny with body BMI under 18 on clinic scale.",
        "Clinically underweight low BMI reading below 18.5.",
        "Body mass index measures clinically underweight below 18.5 kg/m2.",
    ),
    "E_209": (
        "Every childhood vaccine and yearly shot stays completely updated.",
        "Routine childhood and adult vaccinations remain up to date.",
        "Immunization records confirm full adherence to all recommended vaccines.",
    ),
    "E_210": (
        "Vomited dark maroon coffee-ground grainy fluid twice tonight.",
        "Recent vomiting containing dark coffee-ground hematemesis material.",
        "Recent emesis exhibited dark coffee-ground particulates indicating bleeding.",
    ),
    "E_211": (
        "Threw up violently four straight rounds unable keep water down.",
        "Multiple consecutive vomiting emesis episodes occurring today.",
        "Repeated forceful episodes of acute emesis occurred throughout today.",
    ),
    "E_212": (
        "Voice dropped raspy gravel whisper struggling to talk out loud.",
        "Hoarse raspy lower altered vocal quality persisting today.",
        "Phonation has become noticeably hoarse, lower-pitched, and subdued.",
    ),
    "E_213": (
        "Swallowed strong pseudoephedrine sinus decongestants two hours ago.",
        "Recently took oral stimulant nasal decongestant medication.",
        "Recent non-prescription intake includes adrenergic oral decongestant agents.",
    ),
    "E_214": (
        "Musical whistling wheeze squeaks from lungs every breath blown out.",
        "Audible expiratory wheezing detected when exhaling air.",
        "Forced expiration elicits an audible high-pitched bronchial wheeze.",
    ),
    "E_215": (
        "Stomach ache flares sharply right after eating warm lunch.",
        "Discomfort gets noticeably worse shortly following meals.",
        "Postprandial worsening reliably intensifies symptoms after food ingestion.",
    ),
    "E_216": (
        "Rolling over or twisting shoulders shoots sharp pain higher.",
        "Body movement rapidly intensifies localized aching pain.",
        "Physical positional changes consistently provoke sharp exacerbations.",
    ),
    "E_217": (
        "Laying back flat worsens hurt until propping upright brings relief.",
        "Symptoms aggravate lying flat supine and settle sitting upright.",
        "Supine recumbency aggravates symptoms, whereas upright posture brings relief.",
    ),
    "E_218": (
        "Walking fast flares discomfort until standing still rests it calm.",
        "Physical exertion precipitates symptoms relieved quickly at rest.",
        "Exertional effort evokes discomfort that resolves promptly with rest.",
    ),
    "E_219": (
        "Feels way rougher waking miserable deep during midnight hours.",
        "Symptoms worsen conspicuously overnight during nocturnal hours.",
        "Symptomatology exhibits marked nocturnal worsening after nightfall.",
    ),
    "E_220": (
        "Taking a full deep breath jabs sharp pain noticeably higher.",
        "Deep inspiratory breath significantly amplifies chest discomfort.",
        "Deep inhalation acutely intensifies localized thoracic pain.",
    ),
    "E_221": (
        "Coughing or lifting heavy boxes spikes pain dramatically worse.",
        "Discomfort flares sharply when coughing, lifting, or straining.",
        "Valsalva efforts including coughing or straining aggravate discomfort.",
    ),
    "E_222": (
        "Housemate chains smokes cigarettes beside me inside kitchen daily.",
        "Exposed regularly to passive secondhand tobacco smoke indoors.",
        "Indoor environment involves frequent exposure to secondhand cigarette smoke.",
    ),
    "E_223": (
        "My mother passed from pancreas cancer diagnosed years ago.",
        "Positive family medical history of pancreatic cancer in relative.",
        "A primary blood relative carried an established diagnosis of pancreatic malignancy.",
    ),
    "E_224": (
        "Both uncle and grandmother battled bronchial lung cancer previously.",
        "Blood relatives in family diagnosed with primary lung cancer.",
        "Familial medical background includes primary pulmonary malignancy.",
    ),
    "E_225": (
        "Older brother suffered heart attack coronary artery disease at forty-three.",
        "Close relative developed premature coronary heart disease before 50.",
        "An immediate family member developed cardiovascular disease before fifty years old.",
    ),
    "E_226": (
        "Always catch spring allergies and hives way easier than friends.",
        "Higher personal predisposition toward allergic reactions compared peers.",
        "I demonstrate increased baseline propensity for allergic hypersensitivity reactions.",
    ),
    "E_227": (
        "Anti-rejection transplant pills weaken my immune system protection.",
        "Documented chronic immunocompromised state on immunosuppression.",
        "Systemic immunosuppressive therapy renders my immune defense compromised.",
    ),
}

CM4_3_STYLES: dict[str, list[tuple[str, object]]] = {
    "E_54": [
        ("feels sharp like knife stabs and heavy pressure", ["V_192", "V_183"]),
        ("throbbing pulsing discomfort with burning heat sensation", ["V_184", "V_181"]),
        ("The localized pain exhibits heavy cramping waves.", ["V_183", "V_182"]),
    ],
    "E_55": [
        ("hurts right around lower back and right knee", ["V_40", "V_92"]),
        ("discomfort stays along epigastric upper abdomen", ["V_197"]),
        ("Aching localizes over the left shoulder blade and right thigh.", ["V_128", "V_51"]),
    ],
    "E_56": [
        ("hurt sits near 5 out of 10 right now", 5),
        ("pain intensity rated roughly 7/10 today", 7),
        ("I evaluate my discomfort at 3 on a 10-point pain scale.", 3),
    ],
    "E_57": [
        ("travels outward into left arm and neck", ["V_28", "V_26"]),
        ("discomfort stays strictly right put and does not radiate nowhere else", ["V_123"]),
        ("Pain spreads along the dorsal aspect of the right foot.", ["V_72"]),
    ],
    "E_58": [
        ("pinpointed cleanly at 9/10 right on one finger spot", 9),
        ("pain location clarity scores around 6 out of 10", 6),
        ("Localization precision rates roughly 4 on a 0 to 10 scale.", 4),
    ],
    "E_59": [
        ("hit fast all at once around 8 out of 10 sudden", 8),
        ("onset speed rated roughly 5/10 pace", 5),
        ("Discomfort emerged gradually around 2 on a 10-point scale.", 2),
    ],
    "E_130": [
        ("rash patches look bright crimson red", "V_157"),
        ("spots show a faint pale whitish tone", "V_138"),
        ("Skin eruption displays a light pink coloration.", "V_156"),
    ],
    "E_131": [
        ("yes dry flakes peeling off the rash", "V_12"),
        ("yes noticeable peeling desquamation present", "V_12"),
        ("No, the skin lesions show no peeling or flaking.", "V_10"),
    ],
    "E_132": [
        ("bumps puffed swollen around 6 out of 10", 6),
        ("rash swelling score near 8/10 today", 8),
        ("Cutaneous swelling measures approximately 3 on a ten-point scale.", 3),
    ],
    "E_133": [
        ("spots cover right flank and both ankles", ["V_84", "V_34", "V_35"]),
        ("rash sits strictly over top of left hand", ["V_77"]),
        ("Lesions are distributed along the upper chest and mid belly.", ["V_101", "V_187"]),
    ],
    "E_134": [
        ("skin rash stings sore near 4 out of 10", 4),
        ("lesion tenderness severity around 7/10", 7),
        ("Localized lesion pain rates roughly 2 on a 10 scale.", 2),
    ],
    "E_135": [
        ("yes wide blotches larger than 1 cm across", "V_12"),
        ("yes individual plaques exceed 1 centimeter", "V_12"),
        ("No, all skin spots measure smaller than 1 cm.", "V_10"),
    ],
    "E_136": [
        ("itch burns badly around 7 out of 10", 7),
        ("skin itch intensity rated 5/10 today", 5),
        ("Cutaneous pruritus severity scores 8 on a ten-point scale.", 8),
    ],
    "E_152": [
        ("puffy swelling around left ankle and lips", ["V_35", "V_116", "V_117"]),
        ("soft swelling along tops of both feet", ["V_72", "V_73"]),
        ("Visible edema affects only the right hand and right flank.", ["V_76", "V_84"]),
    ],
    "E_204": [
        ("flew back from South America two weeks ago", "V_5"),
        ("returned recently from travel in Northern Africa", "V_0"),
        ("No travel outside the country happened within the past 4 weeks.", "V_10"),
    ],
}
