# -*- coding: utf-8 -*-
"""Body-system taxonomy & 3-style human-language phrasing banks for DDXPlus active antecedents (Part 2: E_110..E_227)."""

ANTECEDENTS_PART_2 = {
    "E_110": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "immobile / bedbound > 3 days within last 4 weeks",
        "train_l1": ["stuck flat in bed couldn't walk 5 days last month", "barely got out of bed over 4 days last few weeks", "cast kept me off feet immobilized over 3 days recently", "couldn't get up moving for 4 straight days past 3 weeks", "stuck immobile in bed > 3 days last month"],
        "train_l2": ["immobilized over 3 consecutive days within last 4 weeks", "prolonged bedrest > 3 days past month", "unable to ambulate for 5 days recently", "recent 4-week history of immobility > 3 days", "bedbound > 72 hours within past month"],
        "train_l3": ["I was unable to get out of bed for five consecutive days two weeks ago.", "Within the past four weeks, injury kept me immobilized for longer than three straight days.", "Prolonged bed confinement exceeding three consecutive days occurred this past month."],
        "test_l1": "spent a whole week immobilized on sofa unable to get up inside past 3 weeks",
        "test_l2": "immobility exceeding three consecutive days during the preceding 4 weeks",
        "test_l3": "Within the last four weeks I was unable to get up or move for more than three days."
    },
    "E_113": {
        "system": "genitourinary_reproductive", "kind": "antecedent", "data_type": "B",
        "canonical": "chronic kidney failure",
        "train_l1": ["got chronic failing kidneys ckd", "doctors say kidneys failing chronically", "living with chronic kidney failure", "kidneys only work poorly stage 4 failure", "longstanding kidney failure diagnosis"],
        "train_l2": ["diagnosed chronic kidney failure (CKD)", "chronic renal insufficiency / failure", "known stage 4 chronic renal disease", "longstanding kidney failure under nephrology", "documented chronic renal failure"],
        "train_l3": ["I have a confirmed diagnosis of chronic kidney failure managed by nephrology.", "Progressive chronic renal failure has impaired my kidney filtration for years.", "My medical history includes chronic kidney failure."],
        "test_l1": "nephrologist watches my damaged kidneys for chronic kidney failure",
        "test_l2": "established chronic renal failure diagnosis",
        "test_l3": "I suffer from chronic kidney failure."
    },
    "E_115": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "unprotected sex with 2+ partners in last 6 months",
        "train_l1": ["had unprotected sex with couple partners past 6 months", "didn't use condoms with multiple partners recently", "had barrier-free sex with two people last few months", "unprotected intercourse with 3 partners past 6 months", "no protection with multiple partners recently"],
        "train_l2": ["unprotected sex with more than one partner past 6 months", "condomless sexual contact multiple partners last 6 months", "multiple unprotected sexual partners past half year", "recent 6-month history of unprotected multi-partner sex", "barrier-free intercourse with >1 partner recently"],
        "train_l3": ["Within the past six months, I have had unprotected sexual intercourse with multiple partners.", "I engaged in sexual activity without barrier protection with more than one partner recently.", "Over the last six months I have had unprotected encounters with two partners."],
        "test_l1": "slept with two different partners without condoms over the last four months",
        "test_l2": "recent six-month history of unprotected intercourse with >1 partner",
        "test_l3": "I engaged in unprotected sex with more than one partner during the last six months."
    },
    "E_116": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "had a cold in last 2 weeks",
        "train_l1": ["just had a common head cold last week", "caught a mild cold 10 days ago", "getting over a regular cold past 2 weeks", "sniffly head cold hit me last week", "had a simple cold inside past fortnight"],
        "train_l2": ["had an acute common cold in past 2 weeks", "recovering from viral upper respiratory cold last week", "recent head cold within last 14 days", "mild cold symptoms two weeks back", "antecedent cold over the past 2 weeks"],
        "train_l3": ["I came down with a common cold roughly ten days ago within the past two weeks.", "A typical head cold resolved shortly before today's symptoms emerged.", "Within the past fourteen days I experienced a mild viral cold."],
        "test_l1": "caught a sniffly common cold about nine days ago",
        "test_l2": "recent common cold documented within past two weeks",
        "test_l3": "I experienced a common cold within the last two weeks."
    },
    "E_119": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "diagnosed chronic sinusitis",
        "train_l1": ["always battling chronic sinus infections sinusitis", "ent diagnosed chronic sinusitis years ago", "got ongoing chronic sinusitis congestion", "diagnosed with chronic sinus trouble", "longstanding chronic sinusitis"],
        "train_l2": ["previously diagnosed chronic sinusitis", "history of chronic rhinosinusitis", "ent-confirmed chronic sinusitis", "managed for chronic sinus inflammation", "known chronic sinusitis diagnosis"],
        "train_l3": ["An ENT specialist previously diagnosed me with chronic sinusitis.", "Recurrent facial pressure stems from my longstanding chronic sinusitis.", "My medical history includes confirmed chronic sinusitis."],
        "test_l1": "sinus doctor confirmed long-term chronic sinusitis on my ct scan",
        "test_l2": "established otolaryngology diagnosis of chronic sinusitis",
        "test_l3": "I carry a confirmed clinical diagnosis of chronic sinusitis."
    },
    "E_120": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "polyps in nose",
        "train_l1": ["doctor saw little fleshy nasal polyps up my nose", "got polyps growing inside my nostrils", "have nasal polyps blocking nose", "ent told me i have nose polyps", "diagnosed with benign polyps in nose"],
        "train_l2": ["known nasal polyps inside nasal cavities", "diagnosed benign polyps in nose", "history of obstructing nasal polyposis", "ENT-confirmed polyps in nasal passages", "recurrent nasal polyps noted"],
        "train_l3": ["An ENT examination previously revealed benign polyps inside my nasal passages.", "Nasal polyposis has partially obstructed airflow through my nose for months.", "I have documented polyps within my nose."],
        "test_l1": "scope up my nostril showed soft nasal polyps blocking airflow",
        "test_l2": "documented nasal polyposis inside nasal airways",
        "test_l3": "Clinical examination confirmed the presence of polyps in my nose."
    },
    "E_121": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "deviated nasal septum",
        "train_l1": ["nose bridge inside bent crooked deviated septum", "ent said my nasal septum is crooked deviated", "born with bent deviated nasal septum", "crooked cartilage inside nose blocks one side", "have a deviated septum"],
        "train_l2": ["diagnosed deviated nasal septum", "known anatomical septal deviation in nose", "ENT-confirmed deviated nasal septum", "obstructive deviated septum history", "documented nasal septal deviation"],
        "train_l3": ["I have a medically identified deviated nasal septum narrowing one nostril.", "An ENT physician confirmed structural deviation of my nasal septum.", "My nasal anatomy includes a crooked, deviated septum."],
        "test_l1": "wall separating my nostrils bends sharply blocking one side",
        "test_l2": "confirmed structural deviated nasal septum",
        "test_l3": "I have been diagnosed with a deviated nasal septum."
    },
    "E_124": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "asthma or prior bronchodilator inhaler use",
        "train_l1": ["got asthma and carry blue albuterol puffer", "used asthma inhaler puffer in the past", "have mild asthma use bronchodilator sometimes", "had to puff rescue inhaler before", "asthmatic needing inhaler occasionally"],
        "train_l2": ["diagnosed with bronchial asthma or prior bronchodilator use", "history of asthma using albuterol inhaler", "known reactive airways needing bronchodilators", "prescribed rescue bronchodilator in past", "documented asthma history"],
        "train_l3": ["I have mild asthma and have previously relied on an inhaled bronchodilator.", "Physicians prescribed an albuterol rescue inhaler for my asthma.", "My medical history includes bronchial asthma treated with bronchodilators."],
        "test_l1": "needed to hit a blue rescue asthma inhaler off and on in years past",
        "test_l2": "history positive for asthma or previous bronchodilator inhaler therapy",
        "test_l3": "I either have asthma or have previously used an inhaled bronchodilator."
    },
    "E_125": {
        "system": "gastrointestinal_hepatic", "kind": "antecedent", "data_type": "B",
        "canonical": "diagnosed gastroesophageal reflux (GERD)",
        "train_l1": ["doctor diagnosed acid reflux gerd years ago", "take omeprazole for chronic gerd heartburn", "got diagnosed gastroesophageal reflux", "suffering from known acid reflux gerd", "told i have chronic reflux disease gerd"],
        "train_l2": ["diagnosed with gastroesophageal reflux disease (GERD)", "known history of chronic acid reflux GERD", "on proton-pump inhibitor for GERD", "documented GERD diagnosis", "prior medical diagnosis of gastroesophageal reflux"],
        "train_l3": ["I have a previously confirmed diagnosis of gastroesophageal reflux disease.", "Daily acid-suppressing medication helps manage my diagnosed GERD.", "Physicians formally diagnosed gastroesophageal reflux years ago."],
        "test_l1": "gi clinic diagnosed chronic acid reflux gerd and put me on antacids",
        "test_l2": "established medical diagnosis of gastroesophageal reflux disease",
        "test_l3": "I have previously received a formal diagnosis of gastroesophageal reflux."
    },
    "E_126": {
        "system": "gastrointestinal_hepatic", "kind": "antecedent", "data_type": "B",
        "canonical": "liver cirrhosis",
        "train_l1": ["got scarring on my liver cirrhosis", "doctors diagnosed liver cirrhosis", "living with chronic liver cirrhosis", "scarred liver cirrhosis condition", "have advanced cirrhosis of liver"],
        "train_l2": ["diagnosed with hepatic liver cirrhosis", "known chronic liver cirrhosis history", "compensated cirrhosis of the liver", "documented cirrhosis under hepatology", "established cirrhosis diagnosis"],
        "train_l3": ["I carry an established medical diagnosis of liver cirrhosis.", "My hepatologist regularly monitors my chronic hepatic cirrhosis.", "Imaging and biopsy confirmed cirrhosis of the liver."],
        "test_l1": "liver specialist treats chronic scarring of my liver called cirrhosis",
        "test_l2": "confirmed hepatic cirrhosis in medical history",
        "test_l3": "I have been formally diagnosed with liver cirrhosis."
    },
    "E_137": {
        "system": "constitutional_systemic", "kind": "antecedent", "data_type": "B",
        "canonical": "prior surgery to remove lymph nodes",
        "train_l1": ["surgeons removed lymph nodes from armpit years back", "had operation to take out lymph glands", "missing lymph nodes after cancer surgery", "had lymph node dissection surgery before", "lymph glands surgically cut out previously"],
        "train_l2": ["prior surgical lymph node removal (lymphadenectomy)", "previous surgery removing axillary or neck lymph nodes", "history of surgical lymph node excision", "underwent lymph gland dissection previously", "past lymph node removal operation"],
        "train_l3": ["I previously underwent surgery to remove lymph nodes from my underarm.", "My surgical history includes an earlier lymph node dissection operation.", "Lymph glands were surgically excised during a past procedure."],
        "test_l1": "operation five years ago took out all the lymph glands under my left arm",
        "test_l2": "surgical history positive for prior lymphadenectomy",
        "test_l3": "I have previously undergone surgical removal of lymph nodes."
    },
    "E_138": {
        "system": "musculoskeletal", "kind": "antecedent", "data_type": "B",
        "canonical": "fibromyalgia",
        "train_l1": ["diagnosed with fibromyalgia chronic body pain", "live with fibromyalgia pain syndrome", "have chronic fibromyalgia tender spots", "doctor manages my fibromyalgia condition", "suffering from fibromyalgia"],
        "train_l2": ["diagnosed with chronic fibromyalgia", "known history of fibromyalgia syndrome", "managed for widespread fibromyalgia pain", "documented fibromyalgia diagnosis", "takes medication for fibromyalgia"],
        "train_l3": ["I suffer from medically diagnosed fibromyalgia causing widespread tender points.", "A rheumatologist has managed my chronic fibromyalgia for several years.", "My medical history includes established fibromyalgia."],
        "test_l1": "doctors say chronic nerve tenderness across my body is fibromyalgia",
        "test_l2": "established clinical diagnosis of fibromyalgia",
        "test_l3": "I suffer from chronic, medically diagnosed fibromyalgia."
    },
    "E_139": {
        "system": "cardiovascular", "kind": "antecedent", "data_type": "B",
        "canonical": "known heart defect",
        "train_l1": ["born with congenital hole heart defect", "got a known structural defect in heart", "had heart defect since birth repaired", "told i have congenital heart defect", "living with known heart defect"],
        "train_l2": ["known congenital structural heart defect", "documented septal or congenital heart defect", "repaired childhood heart defect history", "cardiac anomaly / defect on echocardiogram", "known structural defect in heart"],
        "train_l3": ["I have a known congenital structural defect involving my heart.", "Cardiology follow-up continues for a repaired atrial septal heart defect.", "I was born with an identified structural heart defect."],
        "test_l1": "echocardiogram monitors a structural heart defect I was born with",
        "test_l2": "documented known congenital cardiac defect",
        "test_l3": "I have an established structural heart defect."
    },
    "E_141": {
        "system": "genitourinary_reproductive", "kind": "antecedent", "data_type": "B",
        "canonical": "first menstrual period before age 12",
        "train_l1": ["got my very first period at age ten", "started periods early at 11 years old", "first menstruation happened before turning 12", "period started young around age 9 or 10", "early first period before 12"],
        "train_l2": ["early menarche before age 12", "first menstrual period occurred before age 12", "started menstruating at age 10 or 11", "menarche prior to turning twelve", "history of early menarche (<12 yrs)"],
        "train_l3": ["I experienced my first menstrual period at age eleven, prior to turning twelve.", "Early menarche began when I was ten years old.", "My menstrual history notes onset before the age of twelve."],
        "test_l1": "started getting monthly periods young right when I turned ten",
        "test_l2": "reproductive history positive for early menarche before age 12",
        "test_l3": "My first menstrual cycle occurred before the age of twelve."
    },
    "E_142": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "mother suffers from asthma",
        "train_l1": ["my mom has bad asthma", "mother uses inhalers cuz she suffers asthma", "my mother suffers from asthma", "mom has had asthma all her life", "moms an asthmatic"],
        "train_l2": ["maternal history of bronchial asthma", "mother diagnosed with chronic asthma", "patient's mother suffers from asthma", "maternal asthma confirmed", "mother treated for asthma"],
        "train_l3": ["My biological mother suffers from chronic bronchial asthma.", "My mother regularly uses maintenance inhalers for diagnosed asthma.", "Maternal family history is notable for active asthma."],
        "test_l1": "my mum keeps an inhaler handy everywhere for her lifelong asthma",
        "test_l2": "maternal history positive for diagnosed asthma",
        "test_l3": "My mother currently suffers from diagnosed asthma."
    },
    "E_143": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "exercise regularly 4+ times/week",
        "train_l1": ["work out hard at gym five days a week", "run and lift weights 4+ times weekly", "exercise regularly almost daily 5 days week", "hit cardio workouts 6 days a week", "stay super active exercising four times weekly"],
        "train_l2": ["exercise regularly 4 or more times weekly", "consistent vigorous workouts 5 days/week", "regular athletic training >=4 times weekly", "active exercise regimen four days per week", "high baseline fitness training weekly"],
        "train_l3": ["I exercise vigorously at least five times per week on a regular schedule.", "Structured aerobic and resistance training takes place four or more times weekly.", "I maintain a consistent exercise regimen exceeding four sessions every week."],
        "test_l1": "run five miles and swim nearly five mornings every single week",
        "test_l2": "regular physical exercise frequency >=4 sessions per week",
        "test_l3": "I engage in scheduled physical exercise four times or more each week."
    },
    "E_146": {
        "system": "cardiovascular", "kind": "antecedent", "data_type": "B",
        "canonical": "taking novel oral anticoagulants (NOACs)",
        "train_l1": ["taking eliquis blood thinner pills", "on xarelto or apixaban blood thinners", "popping modern oral blood thinner tablets daily", "prescribed new oral anticoagulant pills", "using rivaroxaban or dabigatran"],
        "train_l2": ["taking new oral anticoagulants (NOAC/DOAC)", "on apixaban/rivaroxaban anticoagulation", "prescribed direct oral anticoagulant therapy", "using modern NOAC blood thinner medication", "active factor Xa inhibitor medication"],
        "train_l3": ["I am currently taking apixaban, a newer direct oral anticoagulant.", "My physician prescribed an oral NOAC blood thinner for stroke prevention.", "Daily therapy includes a modern novel oral anticoagulant."],
        "test_l1": "swallow daily xarelto tablets to keep my blood thinned",
        "test_l2": "ongoing direct oral anticoagulant (NOAC) pharmacotherapy",
        "test_l3": "I take a newer oral anticoagulant medication regularly."
    },
    "E_147": {
        "system": "neurological_psychiatric", "kind": "antecedent", "data_type": "B",
        "canonical": "recent IV/IM hospital treatment for nausea, agitation or intoxication",
        "train_l1": ["got iv shot at hospital recently for puking or agitation", "er gave injected meds through iv for intoxication nausea lately", "treated at hospital iv drip for severe nausea/agitation recently", "got im shot at er for intense vomiting agitation past days", "hospital treated intoxication or nausea via injection recently"],
        "train_l2": ["recent IV or IM hospital medication for nausea or agitation", "treated in emergency hospital for intoxication/nausea intravenously", "received parenteral IV/IM treatment at hospital for acute nausea", "recent ER parenteral sedation or antiemetic injection", "hospitalized briefly receiving IV/IM therapy for intoxication"],
        "train_l3": ["I was recently treated in a hospital with intravenous or intramuscular medication for severe nausea and agitation.", "Emergency clinicians administered injected medication for acute intoxication and nausea recently.", "I received parenteral IV/IM medication in hospital for agitation or severe vomiting."],
        "test_l1": "emergency room put an iv in my arm to settle violent vomiting and restlessness this week",
        "test_l2": "recent hospital IV/IM pharmacotherapy for acute nausea agitation or intoxication",
        "test_l3": "I recently received intravenous or intramuscular hospital treatment for severe nausea or agitation."
    },
    "E_149": {
        "system": "cardiovascular", "kind": "antecedent", "data_type": "B",
        "canonical": "taking calcium channel blocker",
        "train_l1": ["take amlodipine pills for blood pressure", "on diltiazem or nifedipine tablets daily", "taking calcium channel blocker pills", "prescribed verapamil daily medicine", "take calcium blocker heart pills"],
        "train_l2": ["currently taking calcium channel blocker medication", "on daily amlodipine or diltiazem therapy", "prescribed dihydropyridine calcium channel blocker", "taking nifedipine/verapamil regularly", "uses calcium channel blocker drug"],
        "train_l3": ["I currently take amlodipine, a prescribed calcium channel blocker, each morning.", "Daily antihypertensive therapy consists of a calcium channel blocker medication.", "My medication list includes oral diltiazem."],
        "test_l1": "doctor has me taking daily nifedipine blood pressure capsules",
        "test_l2": "ongoing oral calcium channel blocker therapy",
        "test_l3": "I take a prescribed calcium channel blocker medication regularly."
    },
    "E_153": {
        "system": "musculoskeletal", "kind": "antecedent", "data_type": "B",
        "canonical": "treated for osteoporosis",
        "train_l1": ["taking bone pills for thin bones osteoporosis", "on treatment for brittle bones osteoporosis", "doctor treating my osteoporosis right now", "get yearly bone shots for osteoporosis", "take alendronate for weak osteoporosis bones"],
        "train_l2": ["currently treated for osteoporosis", "receiving bisphosphonate therapy for low bone density", "managed with medication for osteoporosis", "active osteoporosis bone-strengthening treatment", "on prescribed osteoporosis therapy"],
        "train_l3": ["I am currently receiving prescription medication to treat diagnosed osteoporosis.", "Weekly bisphosphonate tablets manage my low bone mineral density.", "Endocrinology oversees my active osteoporosis treatment."],
        "test_l1": "getting twice-yearly bone injections to treat weak brittle osteoporosis",
        "test_l2": "currently undergoing pharmacologic therapy for osteoporosis",
        "test_l3": "I am presently being treated medically for osteoporosis."
    },
    "E_158": {
        "system": "constitutional_systemic", "kind": "antecedent", "data_type": "B",
        "canonical": "diagnosed endocrine disease or hormone dysfunction",
        "train_l1": ["got hormone gland disorder diagnosed by doctor", "have endocrine system hormone imbalance disease", "treated for pituitary or adrenal hormone disease", "diagnosed hormone gland problem", "doctor found endocrine disease years ago"],
        "train_l2": ["diagnosed with endocrine disease or hormone dysfunction", "known hormonal gland disorder history", "history of adrenal/pituitary/thyroid endocrine dysfunction", "documented endocrine gland diagnosis", "managed by endocrinologist for hormone disorder"],
        "train_l3": ["I have previously been diagnosed with an underlying endocrine or hormonal dysfunction.", "An endocrinologist follows my chronic hormone gland disorder.", "Lab work previously established a formal endocrine disease diagnosis."],
        "test_l1": "hormone specialist diagnosed a pituitary gland endocrine disorder years back",
        "test_l2": "documented history of endocrine or hormonal gland dysfunction",
        "test_l3": "A clinician previously diagnosed me with an endocrine disease or hormone dysfunction."
    },
    "E_160": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "born prematurely or birth complications",
        "train_l1": ["was born way early premature preemie baby", "had rough complications right at birth nicu", "born 7 weeks premature needed nicu care", "mom said i had tough birth complications", "preemie birth with delivery problems"],
        "train_l2": ["born prematurely or experienced perinatal birth complications", "history of preterm birth and NICU stay", "perinatal respiratory or birth complication history", "delivered weeks early as premature infant", "documented neonatal birth complications"],
        "train_l3": ["I was born prematurely at thirty-two weeks and required neonatal care.", "My early medical history documents significant complications during birth delivery.", "Preterm delivery led to a prolonged stay in the neonatal intensive care unit."],
        "test_l1": "arrived two months before due date spending weeks in the preemie incubator",
        "test_l2": "neonatal history notable for preterm delivery or birth complications",
        "test_l3": "I was delivered prematurely or experienced significant complications at birth."
    },
    "E_165": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "family history of pneumothorax",
        "train_l1": ["brother had collapsed lung pneumothorax before", "collapsed lungs run in our family", "sister treated for spontaneous pneumothorax", "family members had pneumothorax lung collapse", "uncle had pneumothorax years ago"],
        "train_l2": ["family history of spontaneous pneumothorax", "relatives suffered collapsed lung (pneumothorax)", "close relative had documented pneumothorax", "familial predisposition to pneumothorax", "sibling diagnosed with pneumothorax"],
        "train_l3": ["Close members of my family have previously experienced a collapsed lung.", "Both my brother and uncle had spontaneous pneumothorax episodes.", "Family history is positive for documented pneumothorax."],
        "test_l1": "my tall younger brother had a lung collapse on its own twice",
        "test_l2": "positive familial history of spontaneous pneumothorax",
        "test_l3": "Members of my family have previously experienced a pneumothorax."
    },
    "E_167": {
        "system": "genitourinary_reproductive", "kind": "antecedent", "data_type": "B",
        "canonical": "currently pregnant or thinks pregnant",
        "train_l1": ["pregnant right now expecting a baby", "think im pregnant missed period positive strip", "in second trimester of pregnancy now", "expecting my baby 18 weeks pregnant", "currently pregnant carrying child"],
        "train_l2": ["currently pregnant (confirmed gestation)", "suspects pregnancy after missed period", "active pregnancy first/second trimester", "currently pregnant at 24 weeks gestation", "positive home pregnancy test currently"],
        "train_l3": ["I am currently in my second trimester of pregnancy at twenty weeks gestation.", "Home urine testing indicates I may be pregnant currently.", "I am pregnant and expecting later this year."],
        "test_l1": "twenty-two weeks pregnant right now waiting for our baby",
        "test_l2": "currently pregnant or suspecting active pregnancy",
        "test_l3": "I am currently pregnant."
    },
    "E_183": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "live in a rural area",
        "train_l1": ["live way out in country farm village", "live in small quiet rural countryside", "home is out in rural village away from cities", "grow up and live in rural farmland", "residing in rural countryside area"],
        "train_l2": ["currently live in a rural area", "resident of remote countryside / village", "domiciled in a rural farming district", "rural residential setting", "lives outside urban towns in rural region"],
        "train_l3": ["I reside permanently in a sparsely populated rural farming district.", "My home is located in a quiet rural village far from urban centers.", "I live year-round within a rural area."],
        "test_l1": "our house sits out on quiet dirt roads deep in the countryside village",
        "test_l2": "residential address located in a rural area",
        "test_l3": "I reside primarily within a rural environment."
    },
    "E_184": {
        "system": "cardiovascular", "kind": "antecedent", "data_type": "B",
        "canonical": "vasodilator medication",
        "train_l1": ["taking blood vessel widening vasodilator pills", "use nitroglycerin pills that open blood vessels", "on hydralazine or nitrates to widen arteries", "take vessel dilating heart medicine", "using vasodilator tablets regularly"],
        "train_l2": ["taking vasodilator medication (nitrates/hydralazine)", "on prescribed arterial vasodilators", "regularly uses vasodilating blood vessel medicine", "using oral nitroglycerin/isosorbide vasodilator", "medicated with vascular dilator"],
        "train_l3": ["I take prescribed medication such as isosorbide or nitroglycerin that dilates blood vessels.", "My cardiologist maintains me on an oral vasodilator regimen.", "Active prescriptions include a blood-vessel dilating drug."],
        "test_l1": "prescribed nitro pills under tongue and daily capsules to open up blood vessels",
        "test_l2": "ongoing pharmacotherapy with arterial vasodilator agents",
        "test_l3": "I regularly take medication designed to dilate blood vessels."
    },
    "E_185": {
        "system": "neurological_psychiatric", "kind": "antecedent", "data_type": "B",
        "canonical": "ever had head trauma",
        "train_l1": ["smacked my head hard concussion years back", "had serious head trauma fall before", "knocked my skull in bike accident once", "suffered prior concussion head injury", "history of nasty head trauma"],
        "train_l2": ["previous history of head trauma or concussion", "prior traumatic brain injury / head blow", "documented earlier skull or head injury", "history positive for head trauma", "suffered concussion after fall years ago"],
        "train_l3": ["I suffered moderate head trauma during a cycling accident several years ago.", "My medical history includes a documented concussion following a fall.", "Years ago I was evaluated at an emergency department for head trauma."],
        "test_l1": "cracked my skull falling off a ladder getting a concussion three years back",
        "test_l2": "prior medical history of traumatic head injury or concussion",
        "test_l3": "I have previously sustained significant head trauma."
    },
    "E_186": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "diagnosed obstructive sleep apnea (OSA)",
        "train_l1": ["sleep study confirmed sleep apnea use cpap mask", "diagnosed with obstructive sleep apnea osa", "wear cpap machine at night for sleep apnea", "doctor told me i have sleep apnea", "got diagnosed osa snoring pauses"],
        "train_l2": ["diagnosed obstructive sleep apnea (OSA)", "confirmed OSA managed with nightly CPAP", "sleep lab documented obstructive sleep apnea", "known medical diagnosis of sleep apnea", "uses CPAP for diagnosed OSA"],
        "train_l3": ["A formal overnight sleep study diagnosed me with obstructive sleep apnea.", "I regularly use a nightly CPAP mask for confirmed obstructive sleep apnea.", "My medical records document established OSA."],
        "test_l1": "overnight sleep test confirmed osa so I sleep with a cpap hose now",
        "test_l2": "sleep-study proven obstructive sleep apnea diagnosis",
        "test_l3": "I have previously been diagnosed with obstructive sleep apnea."
    },
    "E_187": {
        "system": "dermatological_allergic", "kind": "antecedent", "data_type": "B",
        "canonical": "ate dark-fleshed fish (tuna) or Swiss cheese before reaction",
        "train_l1": ["ate tuna sandwich right before hives started", "had swiss cheese slice right before reaction", "finished dark meat fish like tuna or mackerel earlier", "ate aged swiss cheese or tuna before reaction hit", "reaction began right after eating tuna fish"],
        "train_l2": ["ingested dark-fleshed tuna or Swiss cheese before reaction", "ate tuna/mackerel or Swiss cheese prior to symptoms", "symptom onset followed consuming tuna or aged Swiss cheese", "consumed histamine-rich tuna or Swiss cheese prior", "ate dark fish or Swiss cheese before reaction"],
        "train_l3": ["I consumed a meal containing fresh tuna just before this allergic reaction developed.", "Eating aged Swiss cheese preceded the sudden flushing and hives.", "Shortly prior to reaction onset, I ingested dark-fleshed fish."],
        "test_l1": "downed a grilled tuna steak and melted swiss cheese melt right before flaring",
        "test_l2": "preceding ingestion of scombroid dark-fleshed fish or Swiss cheese",
        "test_l3": "Before symptoms began I ate dark-fleshed fish or Swiss cheese."
    },
    "E_189": {
        "system": "constitutional_systemic", "kind": "antecedent", "data_type": "B",
        "canonical": "sexual intercourse with HIV+ partner past 12 months",
        "train_l1": ["slept with partner whos hiv positive past year", "had sex with hiv positive person inside 12 months", "been intimate with hiv+ partner last year", "sexual contact with hiv positive partner recently", "intercourse with hiv+ partner past 12 months"],
        "train_l2": ["sexual intercourse with HIV-positive partner past 12 months", "recent year sexual exposure to HIV+ partner", "reported intercourse with HIV positive person past year", "intimate contact with HIV-infected partner last 12 months", "HIV+ sexual partner exposure within year"],
        "train_l3": ["Over the past twelve months, I have had sexual intercourse with a partner living with HIV.", "Sexual exposure within the preceding year involved an HIV-positive partner.", "My partner during intercourse in the last twelve months is HIV positive."],
        "test_l1": "had sexual intimacy with a partner carrying hiv over the past ten months",
        "test_l2": "documented sexual exposure to an HIV-positive partner in last 12 months",
        "test_l3": "Within the past year I had sexual intercourse with an HIV-positive partner."
    },
    "E_191": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "former smoker",
        "train_l1": ["used to smoke cigarettes but quit years ago", "ex-smoker gave up cigarettes five years back", "was a former smoker before quitting completely", "quit smoking tobacco long time ago", "stopped smoking cigarettes permanently years ago"],
        "train_l2": ["former cigarette smoker (quit tobacco)", "ex-smoker history prior to cessation", "past 10-pack-year smoking history now quit", "documented former smoker status", "ceased smoking tobacco years back"],
        "train_l3": ["I am a former smoker who quit cigarettes completely six years ago.", "I smoked heavily during my twenties before permanently stopping tobacco.", "My history notes former smoking status without current tobacco use."],
        "test_l1": "gave up smoking packs years ago and haven't touched a puff since",
        "test_l2": "historical tobacco consumption as an abstinent former smoker",
        "test_l3": "I am a former tobacco smoker who quit years ago."
    },
    "E_195": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "live in the suburbs",
        "train_l1": ["live out in quiet suburban neighborhood", "home is in the suburbs outside downtown", "stay in a suburban residential area", "suburbs outside big city is where i live", "living in suburban community"],
        "train_l2": ["reside in suburban residential area", "currently live in the suburbs", "domiciled in metropolitan suburbs", "suburban neighborhood resident", "living outside city core in suburbs"],
        "train_l3": ["I live in a quiet residential neighborhood situated within the suburbs.", "My primary residence is located in the outer suburbs of the metro area.", "I commute daily from my suburban home."],
        "test_l1": "live on a cul-de-sac street in the outer suburbs outside downtown",
        "test_l2": "suburban residential domicile reported",
        "test_l3": "My current place of residence is in the suburbs."
    },
    "E_196": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "had surgery within the last month",
        "train_l1": ["just had an operation two weeks ago", "came out of knee surgery last month", "underwent abdominal surgery inside past 4 weeks", "still healing from surgery 18 days back", "got operated on within past month"],
        "train_l2": ["underwent surgical procedure within last month", "post-operative recovery from surgery past 30 days", "recent surgery within last 4 weeks", "operated on two weeks ago", "recent inpatient surgery past month"],
        "train_l3": ["I underwent a surgical operation approximately two weeks ago.", "I am currently recovering within a month of a recent inpatient surgery.", "Surgical intervention occurred inside the preceding thirty days."],
        "test_l1": "surgeons stitched up my gallbladder operation just seventeen days back",
        "test_l2": "post-operative status following surgery within the past 30 days",
        "test_l3": "I underwent surgery within the last month."
    },
    "E_197": {
        "system": "genitourinary_reproductive", "kind": "antecedent", "data_type": "B",
        "canonical": "kidney problem losing proteins (nephrotic)",
        "train_l1": ["kidneys leak protein into my urine nephrotic problem", "doctor said kidneys cant hold onto protein", "got protein leaking kidney disease", "diagnosed kidney trouble losing protein in pee", "known protein spilling kidney issue"],
        "train_l2": ["known kidney disease causing protein leakage (proteinuria)", "nephrotic syndrome failing to retain protein", "chronic renal protein-wasting disorder", "kidneys unable to retain protein documented", "diagnosed nephrotic kidney condition"],
        "train_l3": ["I have a known kidney disorder resulting in excessive protein loss into urine.", "Nephrology diagnosed nephrotic syndrome preventing my kidneys from retaining protein.", "Urinalysis confirmed persistent protein-losing kidney disease."],
        "test_l1": "urine lab tests keep showing protein spilling out cuz of kidney trouble",
        "test_l2": "documented nephrotic renal disorder with protein loss",
        "test_l3": "I suffer from a known kidney condition causing failure to retain proteins."
    },
    "E_198": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "work in agriculture",
        "train_l1": ["work outdoors on a crop farm agriculture", "farmer working fields and livestock daily", "my job is agricultural farm work", "work harvesting crops on agricultural land", "employed as farm agricultural laborer"],
        "train_l2": ["employed in agriculture / farming sector", "occupational agricultural crop and field worker", "works daily in farm agriculture", "agricultural industry occupation", "farmworker exposed to grain and soil"],
        "train_l3": ["I work full-time in agriculture tending crops and soil on a local farm.", "My primary occupation involves outdoor agricultural farm work.", "Daily work duties take place in the agricultural sector."],
        "test_l1": "driving tractors and spraying fields for a living on our farm",
        "test_l2": "occupational employment within the agricultural sector",
        "test_l3": "My daily occupation is situated within agriculture."
    },
    "E_199": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "work in construction",
        "train_l1": ["work on construction building sites daily", "im a carpenter mason doing construction work", "job is heavy construction pouring concrete", "working around dust at construction job", "construction worker building houses"],
        "train_l2": ["employed in construction industry", "works on active construction sites daily", "occupational exposure in building construction", "construction tradesperson working on site", "employed doing commercial construction"],
        "train_l3": ["I am employed in the construction industry working on residential building sites.", "Daily occupational dust and lifting stem from my construction job.", "My regular work takes place across commercial construction projects."],
        "test_l1": "framing timber and pouring concrete all day on high-rise building sites",
        "test_l2": "occupational employment within the construction trades",
        "test_l3": "I work professionally in the construction sector."
    },
    "E_200": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "work in mining sector",
        "train_l1": ["work underground inside coal mines", "my job is working in quarry mine sector", "mining worker drilling rock tunnels", "employed in mineral mining industry", "work down in mines daily"],
        "train_l2": ["employed in the mining sector", "works underground or surface rock mining", "occupational exposure in coal/mineral mining", "mining industry worker", "active miner in extraction sector"],
        "train_l3": ["I am employed in the mining sector extracting rock and mineral ore.", "My daily job duties take place inside commercial mining operations.", "Longstanding occupational exposure derives from working in the mining sector."],
        "test_l1": "running rock drills underground on shifts down in an iron mine",
        "test_l2": "current occupation within mineral extraction / mining sector",
        "test_l3": "My occupation is directly within the mining sector."
    },
    "E_204": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "C",
        "canonical": "international travel in last 4 weeks",
        "train_l1": ["no stayed home locally no travel", "just flew back from Europe last week", "traveled across North America recently", "got back from Asia trip two weeks ago", "visited West Africa last month"],
        "train_l2": ["no international travel outside country (N)", "returned from South East Asia within 4 weeks", "recent travel to North Africa past month", "visited South America last 3 weeks", "traveled to Europe within 4 weeks"],
        "train_l3": ["No, I have remained within the country and have not traveled abroad recently.", "I returned ten days ago from travel across Asia within the last four weeks.", "Two weeks ago I flew back from Western Europe."],
        "test_l1": "flew back home from Europe ten days ago",
        "test_l2": "no foreign travel outside country",
        "test_l3": "I returned within four weeks from international travel in North America."
    },
    "E_207": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "live in a big city",
        "train_l1": ["live right downtown in a huge crowded city", "live in giant metro big city", "stay right inside bustling big city", "city apartment in crowded metropolis", "resident of big metropolitan city"],
        "train_l2": ["currently live in a big metropolitan city", "urban big-city dweller", "resides inside dense urban big city", "downtown big city residential location", "lives in a major metropolis"],
        "train_l3": ["I live permanently in an urban apartment in the center of a major big city.", "My daily residence is within a densely populated metropolitan city.", "I reside inside a large urban city."],
        "test_l1": "rent an apartment twenty floors up right in crowded downtown metro",
        "test_l2": "urban residential setting within a major big city",
        "test_l3": "I presently reside inside a large city."
    },
    "E_208": {
        "system": "constitutional_systemic", "kind": "antecedent", "data_type": "B",
        "canonical": "BMI < 18.5 or underweight",
        "train_l1": ["doctor says im way underweight bmi under 18", "naturally super skinny underweight frame", "bmi sits below 18.5 underweight", "too thin underweight for my height", "underweight body mass index"],
        "train_l2": ["BMI documented under 18.5 (underweight)", "clinically underweight relative to stature", "low BMI below 18.5 threshold", "underweight nutritional body status", "measured underweight BMI < 18.5"],
        "train_l3": ["My body mass index currently sits below 18.5, classifying me as underweight.", "Physicians note that I remain significantly underweight for my stature.", "Routine vitals documented a low BMI below 18.5."],
        "test_l1": "scale and height chart show bmi sitting at 17 well below underweight line",
        "test_l2": "documented low BMI (< 18.5) consistent with underweight status",
        "test_l3": "My calculated BMI falls below 18.5, placing me in the underweight range."
    },
    "E_209": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "vaccinations up to date",
        "train_l1": ["all my shots vaccines are totally up to date", "got every routine vaccination on time", "immunizations all current up to date", "kept current with all scheduled vaccines", "never missed any vaccines up to date"],
        "train_l2": ["vaccinations are completely up to date", "routine immunizations current per schedule", "documented up-to-date vaccine status", "all recommended vaccines received", "immunization record fully current"],
        "train_l3": ["All of my routine vaccinations and boosters are completely up to date.", "My immunization record reflects full adherence to recommended vaccine schedules.", "Every age-appropriate vaccination is current."],
        "test_l1": "never skipped any childhood shots or flu boosters everything is current",
        "test_l2": "immunization history verified completely up to date",
        "test_l3": "All recommended vaccinations remain fully up to date."
    },
    "E_213": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "recent decongestants or stimulant medicines",
        "train_l1": ["took cold decongestant nose spray or pills recently", "used sudafed pseudoephedrine decongestant lately", "took stimulant cold decongestants today", "sprayed strong decongestant drops recently", "popped sinus decongestant stimulants"],
        "train_l2": ["recently took decongestants or stimulant meds", "used oral pseudoephedrine decongestant recently", "recent sympathomimetic nasal decongestant use", "took OTC cold decongestant drugs", "recent stimulant decongestant exposure"],
        "train_l3": ["I recently took over-the-counter nasal decongestants containing pseudoephedrine.", "Sinus congestion prompted using a stimulating decongestant tablet earlier today.", "Recent medications include sympathomimetic cold decongestants."],
        "test_l1": "swallowed sudafed sinus decongestant pills earlier to clear stuffiness",
        "test_l2": "recent consumption of oral or topical decongestants",
        "test_l3": "I recently used decongestants or medications carrying stimulant properties."
    },
    "E_222": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "exposed to secondhand cigarette smoke daily",
        "train_l1": ["family smokes inside house making me breathe smoke daily", "surrounded by secondhand cigarette smoke every day", "roommate blows cigarette smoke near me daily", "breathe passive tobacco smoke daily at work", "constantly around daily cigarette smoke"],
        "train_l2": ["exposed daily to secondhand cigarette smoke", "daily passive tobacco smoke exposure at home", "chronic secondhand smoke inhalation daily", "passive smoker exposed every day", "daily exposure to environmental tobacco smoke"],
        "train_l3": ["I am exposed daily to secondhand cigarette smoke from family members indoors.", "Passive tobacco smoke inhalation occurs routinely every day inside my home.", "Co-residents smoke cigarettes near me on a daily basis."],
        "test_l1": "partner lights up packs in our living room leaving me breathing smoke all day",
        "test_l2": "daily ongoing exposure to secondhand tobacco smoke",
        "test_l3": "I experience daily exposure to environmental secondhand cigarette smoke."
    },
    "E_223": {
        "system": "gastrointestinal_hepatic", "kind": "antecedent", "data_type": "B",
        "canonical": "family history of pancreatic cancer",
        "train_l1": ["grandpa and uncle had pancreatic cancer", "pancreatic cancer runs in my family", "mother diagnosed with pancreas cancer", "family members had cancer of pancreas", "dad passed from pancreatic cancer"],
        "train_l2": ["family history of pancreatic cancer", "relatives diagnosed with pancreas malignancy", "parent or aunt had pancreatic cancer", "documented familial pancreatic cancer", "close relative diagnosed with pancreatic cancer"],
        "train_l3": ["Members of my close family have been diagnosed with pancreatic cancer.", "My grandfather and aunt both developed malignancy of the pancreas.", "Family medical history includes pancreatic cancer."],
        "test_l1": "two blood relatives on dad's side had diagnosed pancreatic cancer",
        "test_l2": "positive family history of pancreatic carcinoma",
        "test_l3": "There are documented cases of pancreatic cancer in my family."
    },
    "E_224": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "family history of lung cancer",
        "train_l1": ["dad and uncle had lung cancer", "lung cancer diagnosed in my family members", "mother had lung cancer years back", "lung cancer runs in family relatives", "close relatives got lung cancer"],
        "train_l2": ["family history positive for lung cancer", "relatives diagnosed with lung malignancy", "father or uncle suffered lung cancer", "documented familial lung cancer history", "family members had primary lung cancer"],
        "train_l3": ["Close family members in my pedigree have had diagnosed lung cancer.", "My father was previously treated for primary lung cancer.", "Family history includes relatives diagnosed with carcinoma of the lung."],
        "test_l1": "both my grandpa and aunt had confirmed lung cancer",
        "test_l2": "positive family history for bronchial or lung cancer",
        "test_l3": "Members of my family have been diagnosed with lung cancer."
    },
    "E_225": {
        "system": "cardiovascular", "kind": "antecedent", "data_type": "B",
        "canonical": "close family had cardiovascular disease before age 50",
        "train_l1": ["dad had heart attack at 44 very young", "heart disease hit close family under age 50", "brother got heart bypass surgery before turning 50", "early heart disease runs before 50 in family", "mom had stroke at age 47"],
        "train_l2": ["family history of premature cardiovascular disease (<50 yrs)", "close relative had heart attack before age 50", "early-onset cardiovascular problems in family under 50", "parent had cardiac event at age 45", "premature familial coronary disease before 50"],
        "train_l3": ["Close family members developed cardiovascular disease prior to fifty years of age.", "My father suffered a myocardial infarction at age forty-six.", "There is a documented family history of premature heart disease under age 50."],
        "test_l1": "my brother had stents put in at 43 and dad had heart trouble at 48",
        "test_l2": "premature cardiovascular disease (<50) documented in first-degree relatives",
        "test_l3": "Close family members experienced serious cardiovascular events before reaching age fifty."
    },
    "E_226": {
        "system": "dermatological_allergic", "kind": "antecedent", "data_type": "B",
        "canonical": "more prone to common allergies than general population",
        "train_l1": ["catch allergies to everything way easier than most folks", "super allergy prone compared to everyone else", "my body reacts to pollen dust way more than normal people", "extra sensitive getting common allergies easily", "always getting more allergies than average people"],
        "train_l2": ["more prone to common allergies than average population", "heightened atopic predisposition to common allergens", "develops common environmental allergies readily", "higher susceptibility to pollen/dust allergies", "atopic background reacting easily"],
        "train_l3": ["I develop common environmental allergies noticeably more easily than most people.", "Heightened allergic sensitivity causes reactions to ordinary dust and pollen.", "I am substantially more prone to everyday allergies than the general population."],
        "test_l1": "every pollen and dust grain sets off allergies in me unlike anyone else around",
        "test_l2": "atopic predisposition causing heightened susceptibility to common allergies",
        "test_l3": "I am markedly more susceptible to developing common allergies than most individuals."
    },
    "E_227": {
        "system": "constitutional_systemic", "kind": "antecedent", "data_type": "B",
        "canonical": "immunosuppressed",
        "train_l1": ["immune system super weak suppressed on transplant meds", "im immunosuppressed doctors say avoid germs", "taking strong immune suppressing medicines", "weakened suppressed immune defenses", "live in an immunosuppressed state"],
        "train_l2": ["medically immunosuppressed status", "weakened immune system on immunosuppressive drugs", "chronic immunosuppression following transplant", "compromised immune defense (immunosuppressed)", "actively immunosuppressed currently"],
        "train_l3": ["I am clinically immunosuppressed due to prescribed anti-rejection medication.", "My immune system remains suppressed, increasing susceptibility to infections.", "Ongoing medical therapy keeps me in an immunosuppressed state."],
        "test_l1": "taking transplant anti-rejection pills that keep my immune system shut low",
        "test_l2": "documented clinical state of immunosuppression",
        "test_l3": "I am currently medically immunosuppressed."
    },
}
