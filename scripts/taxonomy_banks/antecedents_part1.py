# -*- coding: utf-8 -*-
"""Body-system taxonomy & 3-style human-language phrasing banks for DDXPlus active antecedents (Part 1: E_0..E_109)."""

ANTECEDENTS_PART_1 = {
    "E_0": {
        "system": "constitutional_systemic", "kind": "antecedent", "data_type": "B",
        "canonical": "recent viral infection",
        "train_l1": ["had a viral bug just last week", "got over a virus infection days ago", "caught a viral flu thing recently", "just recovered from viral illness recently", "had a bad virus last week"],
        "train_l2": ["recent viral infection within past weeks", "recovering from recent viral illness", "documented viral infection days ago", "preceding acute viral upper respiratory infection", "recent viral sickness resolved"],
        "train_l3": ["I recently experienced a viral infection prior to these current symptoms.", "A documented viral illness resolved just a few days before today's complaint.", "I recovered recently from an acute viral bug last week."],
        "test_l1": "just shook off a nasty viral bug about a week back",
        "test_l2": "antecedent recent viral infection preceding current presentation",
        "test_l3": "I experienced a recent viral infection shortly before this episode began."
    },
    "E_1": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "oral antibiotic for ear infection",
        "train_l1": ["taking antibiotic pills for ear infection", "on oral ear antibiotics right now", "just took amoxicillin pills for sore ear infection", "finished oral antibiotics for ear infection recently", "doctor gave antibiotics by mouth for ear infection"],
        "train_l2": ["taking oral antibiotics for an ear infection", "recently treated with oral antibiotics for otitis", "current course of antibiotic tablets for ear infection", "amoxicillin therapy for recent ear infection", "oral antibiotic treatment for ear infection"],
        "train_l3": ["I am currently taking oral antibiotics prescribed for a bacterial ear infection.", "I recently completed a course of oral antibiotics to treat an ear infection.", "An oral antibiotic regimen for acute ear infection was started recently."],
        "test_l1": "swallowing pink antibiotic capsules all week for an infected ear",
        "test_l2": "recent oral antibiotic therapy directed at an ear infection",
        "test_l3": "I have recently taken an oral antibiotic prescribed for an ear infection."
    },
    "E_2": {
        "system": "constitutional_systemic", "kind": "antecedent", "data_type": "B",
        "canonical": "HIV positive infection",
        "train_l1": ["im living with hiv positive", "tested positive for hiv years ago", "i have hiv infection", "living with hiv right now", "hiv positive on daily pills"],
        "train_l2": ["diagnosed HIV positive infection", "known human immunodeficiency virus positive status", "living with chronic HIV infection", "confirmed HIV positive medical history", "seropositive HIV status"],
        "train_l3": ["I am diagnosed with human immunodeficiency virus infection.", "I have a longstanding history of living with HIV infection.", "My medical history includes confirmed HIV-positive status."],
        "test_l1": "been living as HIV positive for several years now",
        "test_l2": "documented chronic HIV seropositive status",
        "test_l3": "I carry an established diagnosis of human immunodeficiency virus infection."
    },
    "E_3": {
        "system": "cardiovascular", "kind": "antecedent", "data_type": "B",
        "canonical": "history of pericarditis",
        "train_l1": ["had inflammation around my heart before", "had pericarditis in the past", "treated once for swelling sac around heart", "history of pericarditis years back", "had heart lining inflammation earlier"],
        "train_l2": ["prior history of acute pericarditis", "previously diagnosed with pericarditis", "past inflammation around heart pericardium", "documented history of pericarditis", "recovered from earlier pericarditis"],
        "train_l3": ["I have a past medical history of pericarditis.", "Years ago, a cardiologist treated me for acute inflammation of the heart sac.", "My records include an earlier episode of pericarditis."],
        "test_l1": "doctors treated swelling in the sac wrapping my heart a few years back",
        "test_l2": "medical history positive for prior pericarditis",
        "test_l3": "I was previously diagnosed with and treated for pericarditis."
    },
    "E_4": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "personal or family history of croup",
        "train_l1": ["had croup barking cough as a kid", "brother or i had croup before", "history of croup in my family", "used to get croup when little", "family member had croup previously"],
        "train_l2": ["personal or family history of croup", "childhood croup history present", "family history notable for croup episodes", "prior croup (laryngotracheobronchitis) history", "sibling diagnosed with croup previously"],
        "train_l3": ["Either I or a close family member previously had croup during childhood.", "There is a documented personal or familial history of croup.", "I experienced croup episodes as a young child."],
        "test_l1": "had barking seal-like croup attacks when growing up",
        "test_l2": "prior history of laryngotracheobronchitis or croup in family",
        "test_l3": "My family history includes prior episodes of croup."
    },
    "E_5": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "ever had fluid in lungs",
        "train_l1": ["had water built up in my lungs before", "doctors drained fluid from my lungs once", "history of fluid inside lungs years ago", "had fluid around lungs previously", "treated once for lung fluid buildup"],
        "train_l2": ["prior history of fluid in the lungs", "past pulmonary edema or pleural effusion", "previously had fluid accumulation in lungs", "documented past lung effusion", "history of excess fluid around lungs"],
        "train_l3": ["I previously had fluid accumulation in my lungs requiring medical treatment.", "My medical history includes an earlier episode of pulmonary edema.", "Doctors once diagnosed fluid buildup inside my lungs."],
        "test_l1": "hospital had to drain liquid out from around my lungs earlier in life",
        "test_l2": "antecedent history of pulmonary fluid overload or effusion",
        "test_l3": "I have previously experienced documented fluid accumulation within my lungs."
    },
    "E_6": {
        "system": "gastrointestinal_hepatic", "kind": "antecedent", "data_type": "B",
        "canonical": "chronic pancreatitis",
        "train_l1": ["got ongoing pancreas inflammation disease", "have chronic pancreatitis long time", "suffering from chronic pancreatitis", "longstanding inflamed pancreas condition", "live with chronic pancreatitis"],
        "train_l2": ["diagnosed with chronic pancreatitis", "longstanding chronic pancreatitis history", "ongoing pancreas inflammation disorder", "documented chronic pancreatitis condition", "managed for chronic pancreatitis"],
        "train_l3": ["I have a chronic diagnosis of ongoing pancreatitis.", "Chronic pancreatitis has required long-term enzyme and pain management.", "My baseline medical conditions include chronic pancreatitis."],
        "test_l1": "my pancreas stays chronically inflamed year after year",
        "test_l2": "established chronic pancreatitis diagnosis",
        "test_l3": "I suffer from long-standing chronic inflammation of the pancreas."
    },
    "E_7": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "poor diet",
        "train_l1": ["eat mostly junk fast food poor diet", "hardly ever eat healthy fruits or veggies", "my daily diet is pretty terrible malnourished", "live off chips soda snacks poor nutrition", "eating poorly skipping balanced meals"],
        "train_l2": ["have a consistently poor unbalanced diet", "inadequate nutrition with low produce intake", "poor dietary habits lacking balanced meals", "nutritionally deficient diet mostly processed food", "malnourished poor diet lately"],
        "train_l3": ["I maintain a noticeably poor diet composed mainly of processed snacks without adequate nutrition.", "My nutritional intake is consistently inadequate and lacks balanced food groups.", "Poor daily dietary habits have persisted for months."],
        "test_l1": "surviving strictly on greasy takeout fries and zero fresh veggies",
        "test_l2": "nutritionally poor diet deficient in balanced food groups",
        "test_l3": "My overall daily diet is poor and nutritionally unbalanced."
    },
    "E_8": {
        "system": "genitourinary_reproductive", "kind": "antecedent", "data_type": "B",
        "canonical": "currently undergo dialysis",
        "train_l1": ["going on kidney dialysis three times a week", "on dialysis machine right now", "currently getting regular dialysis treatments", "hooked up to hemodialysis every week", "on home peritoneal dialysis currently"],
        "train_l2": ["currently undergoing renal dialysis", "on regular maintenance hemodialysis", "active peritoneal dialysis patient", "receiving dialysis treatments weekly", "currently managed on kidney dialysis"],
        "train_l3": ["I currently undergo regular hemodialysis three days each week.", "Ongoing renal replacement therapy via dialysis is part of my current care.", "I remain an active dialysis patient currently."],
        "test_l1": "spending three mornings weekly plugged into the kidney dialysis unit",
        "test_l2": "currently receiving ongoing maintenance renal dialysis",
        "test_l3": "I undergo scheduled kidney dialysis treatments every week."
    },
    "E_10": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "currently/recently taking NSAIDs",
        "train_l1": ["been popping ibuprofen pills daily", "taking advil or naproxen recently", "on strong anti inflammatory painkillers", "took lots of nsaid tablets lately", "using ibuprofen regularly past few days"],
        "train_l2": ["currently taking NSAID anti-inflammatory medication", "recent use of ibuprofen or naproxen", "taking nonsteroidal anti-inflammatory drugs", "regular NSAID painkiller usage recently", "using oral anti-inflammatory tablets"],
        "train_l3": ["I have been taking over-the-counter NSAIDs such as ibuprofen regularly in recent days.", "Recent medication includes daily anti-inflammatory pain relievers like naproxen.", "I am currently using oral NSAID medication."],
        "test_l1": "taking handfuls of advil and aleve every few hours this week",
        "test_l2": "recent frequent consumption of oral NSAID medications",
        "test_l3": "I have recently taken nonsteroidal anti-inflammatory medications."
    },
    "E_11": {
        "system": "genitourinary_reproductive", "kind": "antecedent", "data_type": "B",
        "canonical": "breastfed a child for > 9 months",
        "train_l1": ["breastfed my baby for over a year", "nursed my kid past 9 months", "breastfed child more than ten months", "kept breastfeeding my infant 14 months", "nursed one child longer than 9 months"],
        "train_l2": ["breastfed a child for more than 9 months", "extended breastfeeding exceeding nine months", "nursed child past 12 months duration", "prior lactation > 9 months for child", "breastfed an infant beyond nine months"],
        "train_l3": ["I breastfed one of my children for over twelve months in total.", "My obstetric history includes nursing my child for more than nine months.", "I previously breastfed my youngest child beyond nine months."],
        "test_l1": "nursed my daughter steadily past her first birthday well over nine months",
        "test_l2": "history of prolonged breastfeeding exceeding nine months",
        "test_l3": "I breastfed a child continuously for longer than nine months."
    },
    "E_12": {
        "system": "dermatological_allergic", "kind": "antecedent", "data_type": "B",
        "canonical": "known severe food allergy",
        "train_l1": ["have severe allergy to peanuts carry epipen", "deadly bad food allergy to shellfish", "diagnosed severe allergic reaction to nuts", "known severe tree nut allergy", "bad food allergy causes throat swelling"],
        "train_l2": ["known severe food allergy (anaphylaxis risk)", "diagnosed severe allergy to peanuts/shellfish", "documented serious food allergy history", "severe allergic hypersensitivity to foods", "carries epinephrine for severe food allergy"],
        "train_l3": ["I have a medically documented severe allergy to peanuts and tree nuts.", "Exposure to shellfish triggers severe allergic reactions requiring emergency treatment.", "My medical history confirms a known severe food allergy."],
        "test_l1": "carry an epipen everywhere because shellfish gives me dangerous reactions",
        "test_l2": "documented history of severe food-induced anaphylactic allergy",
        "test_l3": "I possess a known severe allergic sensitivity to specific foods."
    },
    "E_15": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "antipsychotic medication in last 7 days",
        "train_l1": ["started new antipsychotic pills few days ago", "taking haloperidol or risperidone this week", "took antipsychotic medicine past 7 days", "got an antipsychotic dose last 5 days", "started quetiapine tablets within past week"],
        "train_l2": ["started antipsychotic medication in last 7 days", "took risperidone/olanzapine within past week", "recent exposure to antipsychotic drugs (7 days)", "initiated oral antipsychotic therapy days ago", "took antipsychotic medicine past week"],
        "train_l3": ["I started taking an antipsychotic medication within the past seven days.", "I received a newly prescribed antipsychotic drug five days ago.", "Recent medication changes include starting haloperidol during the last week."],
        "test_l1": "began taking newly prescribed olanzapine pills four days ago",
        "test_l2": "initiation of antipsychotic pharmacotherapy within past 7 days",
        "test_l3": "I have taken an antipsychotic medication within the preceding seven days."
    },
    "E_16": {
        "system": "neurological_psychiatric", "kind": "antecedent", "data_type": "B",
        "canonical": "feeling anxious",
        "train_l1": ["feeling super nervous and worried sick", "really anxious tense inside right now", "on edge jittery with anxiety today", "feeling wound up anxious all morning", "nervous panic anxiety feeling"],
        "train_l2": ["feeling noticeably anxious currently", "experiencing acute nervousness and anxiety", "heightened anxiety today accompanying symptoms", "feeling restless and very anxious", "ongoing anxious feeling"],
        "train_l3": ["I am feeling considerably anxious and on edge today.", "Heightened nervousness and anxiety accompany my physical complaints.", "I feel markedly anxious at the present moment."],
        "test_l1": "stomach tied in knots feeling jittery worried sick inside",
        "test_l2": "experiencing prominent situational anxiety",
        "test_l3": "I currently feel acutely anxious and tense."
    },
    "E_17": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "Asian descent",
        "train_l1": ["family background is South Asian Indian", "am of East Asian descent", "my heritage is Asian", "both parents are of Asian origin", "asian background heritage"],
        "train_l2": ["of Asian descent and heritage", "South Asian ancestral background", "patient of East Asian origin", "Asian family heritage noted", "ethnically of Asian descent"],
        "train_l3": ["I am of South Asian descent with heritage originating from India.", "My ethnic and familial background is of Asian origin.", "Both sides of my family are of Asian descent."],
        "test_l1": "born into a family of East Asian heritage",
        "test_l2": "ancestral ethnicity documented as Asian descent",
        "test_l3": "My family heritage is strictly of Asian descent."
    },
    "E_18": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "cystic fibrosis",
        "train_l1": ["born with cystic fibrosis lung condition", "have cf cystic fibrosis since baby", "living with cystic fibrosis disease", "my lifelong condition is cystic fibrosis", "diagnosed with cystic fibrosis"],
        "train_l2": ["diagnosed with cystic fibrosis (CF)", "known lifelong cystic fibrosis history", "managed in CF clinic for cystic fibrosis", "inherited cystic fibrosis disease", "documented cystic fibrosis patient"],
        "train_l3": ["I have a lifelong medical diagnosis of cystic fibrosis.", "I undergo ongoing airway clearance therapy for cystic fibrosis.", "My medical history includes congenital cystic fibrosis."],
        "test_l1": "lived with cf thick lung mucus since early childhood",
        "test_l2": "established congenital diagnosis of cystic fibrosis",
        "test_l3": "I carry a confirmed genetic diagnosis of cystic fibrosis."
    },
    "E_19": {
        "system": "constitutional_systemic", "kind": "antecedent", "data_type": "B",
        "canonical": "hyperthyroidism",
        "train_l1": ["got overactive thyroid gland diagnosis", "have hyperthyroidism speeding up body", "diagnosed Graves disease hyperthyroid", "thyroid gland runs too fast high hormone", "living with hyperthyroidism"],
        "train_l2": ["diagnosed with hyperthyroidism (overactive thyroid)", "history of Graves hyperthyroidism", "known overactive thyroid gland disorder", "documented hyperthyroid diagnosis", "treated for elevated thyroid hyperthyroidism"],
        "train_l3": ["I have been diagnosed with hyperthyroidism caused by an overactive thyroid gland.", "My endocrinologist manages my ongoing hyperthyroidism.", "Clinical testing previously confirmed hyperthyroidism."],
        "test_l1": "doctor said my thyroid gland churns out way too much hormone",
        "test_l2": "documented endocrine diagnosis of hyperthyroidism",
        "test_l3": "I carry an established medical diagnosis of hyperthyroidism."
    },
    "E_20": {
        "system": "musculoskeletal", "kind": "antecedent", "data_type": "B",
        "canonical": "rheumatoid arthritis",
        "train_l1": ["got rheumatoid arthritis in my joints", "have autoimmune ra arthritis", "living with rheumatoid arthritis swelling", "diagnosed with rheumatoid arthritis years back", "rheumatoid arthritis hurting hands"],
        "train_l2": ["diagnosed with rheumatoid arthritis (RA)", "known autoimmune rheumatoid arthritis history", "managed for chronic rheumatoid arthritis", "documented RA inflammatory arthritis", "takes meds for rheumatoid arthritis"],
        "train_l3": ["I have a longstanding diagnosis of autoimmune rheumatoid arthritis.", "A rheumatologist manages my chronic rheumatoid arthritis across multiple joints.", "My past history includes confirmed rheumatoid arthritis."],
        "test_l1": "immune system arthritis attacks both wrists called rheumatoid arthritis",
        "test_l2": "confirmed autoimmune rheumatoid arthritis diagnosis",
        "test_l3": "I suffer from chronic, medically diagnosed rheumatoid arthritis."
    },
    "E_21": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "prior spontaneous pneumothorax",
        "train_l1": ["lung collapsed all by itself once before", "had spontaneous pneumothorax lung collapse years ago", "had a sudden collapsed lung before", "treated once for spontaneous collapsed lung", "prior pneumothorax happened out of blue"],
        "train_l2": ["past history of spontaneous pneumothorax", "previous collapsed lung episode (pneumothorax)", "experienced primary spontaneous pneumothorax", "documented prior collapsed lung", "history of spontaneous lung collapse"],
        "train_l3": ["I previously experienced a spontaneous pneumothorax where my lung collapsed.", "Years ago, I required chest tube drainage for a spontaneous collapsed lung.", "My history is positive for an earlier spontaneous pneumothorax."],
        "test_l1": "one lung deflated by itself out of nowhere three winters back",
        "test_l2": "medical history notable for prior spontaneous pneumothorax",
        "test_l3": "I suffered a spontaneous pneumothorax earlier in life."
    },
    "E_22": {
        "system": "cardiovascular", "kind": "antecedent", "data_type": "B",
        "canonical": "known heart valve issue",
        "train_l1": ["doctor said my heart valve leaks a bit", "have known heart valve problem since years", "born with funky leaky mitral valve", "told i have aortic valve issue", "got a heart valve condition"],
        "train_l2": ["known heart valve disease / leaky valve", "diagnosed mitral or aortic valve disorder", "history of valvular heart disease", "known aortic stenosis or valve issue", "monitored for known heart valve issue"],
        "train_l3": ["I have a known structural problem involving one of my heart valves.", "A cardiologist monitors me annually for a leaky mitral heart valve.", "My medical background includes an identified aortic valve issue."],
        "test_l1": "cardiologist keeps watch on a leaky flap inside my heart",
        "test_l2": "documented cardiac valvular disorder on echocardiogram",
        "test_l3": "I have an established abnormality affecting one of my heart valves."
    },
    "E_24": {
        "system": "constitutional_systemic", "kind": "antecedent", "data_type": "B",
        "canonical": "personal diagnosis of anemia",
        "train_l1": ["doctor diagnosed me with anemia low blood iron", "was told im anemic low red cells", "have iron deficiency anemia diagnosis", "had a confirmed anemia diagnosis before", "always getting told i have anemia"],
        "train_l2": ["diagnosed with iron-deficiency anemia", "prior medical diagnosis of anemia", "history of low hemoglobin / anemia", "confirmed clinical anemia previously", "taking iron after anemia diagnosis"],
        "train_l3": ["I have previously received a formal medical diagnosis of anemia.", "Blood work confirmed iron-deficiency anemia requiring supplementation.", "My history includes diagnosed anemia with low hemoglobin."],
        "test_l1": "lab tests showed low iron blood count and doctor said I had anemia",
        "test_l2": "past confirmed diagnosis of clinical anemia",
        "test_l3": "A physician previously diagnosed me with anemia based on blood work."
    },
    "E_25": {
        "system": "neurological_psychiatric", "kind": "antecedent", "data_type": "B",
        "canonical": "family history of cluster headaches",
        "train_l1": ["uncle and brother suffer cluster headaches", "cluster headaches run in my family", "dad got diagnosed with cluster headaches", "family members have awful cluster headaches", "aunt has cluster headache condition"],
        "train_l2": ["family history of cluster headaches", "relatives diagnosed with cluster headaches", "close family member suffers cluster headaches", "cluster headaches run in immediate family", "familial cluster headache diagnosis"],
        "train_l3": ["Several members of my family have been diagnosed with cluster headaches.", "My father has a longstanding medical history of severe cluster headaches.", "Cluster headaches appear recurrently across my blood relatives."],
        "test_l1": "two of my blood aunts get doctor-confirmed cluster headaches regularly",
        "test_l2": "positive family history for diagnosed cluster headaches",
        "test_l3": "First-degree relatives carry documented diagnoses of cluster headaches."
    },
    "E_26": {
        "system": "constitutional_systemic", "kind": "antecedent", "data_type": "B",
        "canonical": "family history of anemia",
        "train_l1": ["mom and sister both have anemia", "anemia runs strongly in my family", "several relatives diagnosed with anemia", "brother has inherited family anemia", "family members suffer from low blood anemia"],
        "train_l2": ["positive family history of anemia", "relatives diagnosed with inherited anemia", "anemia present across close family members", "family members treated for chronic anemia", "familial tendency toward anemia"],
        "train_l3": ["Multiple members of my immediate family have been diagnosed with anemia.", "Both my mother and sister carry documented diagnoses of anemia.", "Anemia occurs frequently among my close blood relatives."],
        "test_l1": "low blood anemia shows up in my mom and both my sisters",
        "test_l2": "family history positive for diagnosed anemia in relatives",
        "test_l3": "Close family members have formally diagnosed anemia."
    },
    "E_27": {
        "system": "genitourinary_reproductive", "kind": "antecedent", "data_type": "B",
        "canonical": "history of sexually transmitted infection",
        "train_l1": ["had an sti treated years ago", "caught a sexually transmitted infection once before", "got treated for an std earlier in life", "past history of sexually transmitted bug", "had chlamydia sti treated back then"],
        "train_l2": ["prior history of sexually transmitted infection (STI)", "previously treated for a diagnosed STD/STI", "past medical history positive for STI", "documented earlier sexually transmitted disease", "had a sexually transmitted infection previously"],
        "train_l3": ["I was previously treated for a diagnosed sexually transmitted infection.", "My past medical history includes an earlier treated STI episode.", "Years ago, I tested positive for and cleared a sexually transmitted infection."],
        "test_l1": "clinic treated me with antibiotics years back for a caught std",
        "test_l2": "documented antecedent sexually transmitted infection",
        "test_l3": "I previously contracted and received treatment for a sexually transmitted infection."
    },
    "E_28": {
        "system": "neurological_psychiatric", "kind": "antecedent", "data_type": "B",
        "canonical": "family history of myasthenia gravis",
        "train_l1": ["cousin and mom have myasthenia gravis", "myasthenia gravis runs in our family", "sister diagnosed with myasthenia gravis", "family member lives with myasthenia gravis", "uncle had myasthenia gravis"],
        "train_l2": ["family member diagnosed with myasthenia gravis", "positive family history of myasthenia gravis", "relative treated for myasthenia gravis", "familial history of myasthenia gravis", "close relative has myasthenia gravis"],
        "train_l3": ["A close relative in my family has been diagnosed with myasthenia gravis.", "My older sister carries a confirmed neurological diagnosis of myasthenia gravis.", "Myasthenia gravis is documented within my extended family."],
        "test_l1": "my blood brother got diagnosed with myasthenia gravis recently",
        "test_l2": "familial precedent of diagnosed myasthenia gravis",
        "test_l3": "At least one family member carries a diagnosis of myasthenia gravis."
    },
    "E_29": {
        "system": "neurological_psychiatric", "kind": "antecedent", "data_type": "B",
        "canonical": "immediate family psychiatric illness",
        "train_l1": ["mental illness runs in my close family", "dad and sister dealt with psychiatric illness", "mother treated for severe psychiatric condition", "immediate family members have mental health illness", "family struggles with psychiatric disorders"],
        "train_l2": ["immediate family history of psychiatric illness", "parent or sibling has diagnosed mental illness", "close relatives treated for psychiatric disease", "positive immediate family psychiatric history", "mental illness among immediate family members"],
        "train_l3": ["Members of my immediate family live with diagnosed psychiatric illnesses.", "My mother and sibling have received ongoing care for psychiatric disorders.", "There is documented psychiatric illness within my immediate nuclear family."],
        "test_l1": "both parents and a sibling take meds for psychiatric conditions",
        "test_l2": "immediate family positive for chronic psychiatric illness",
        "test_l3": "Mental or psychiatric illness affects members of my immediate family."
    },
    "E_31": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "severe COPD",
        "train_l1": ["got really bad severe copd lungs", "have severe emphysema copd need oxygen", "living with severe copd breathing disease", "doctor calls my copd severe stage", "bad severe copd lung disease"],
        "train_l2": ["diagnosed with severe COPD (emphysema)", "advanced severe chronic obstructive pulmonary disease", "severe stage COPD requiring inhalers", "known severe COPD history", "home oxygen for severe COPD"],
        "train_l3": ["I carry a diagnosis of severe chronic obstructive pulmonary disease.", "Advanced COPD substantially restricts my daily respiratory reserve.", "I am under pulmonary care for severe, established COPD."],
        "test_l1": "pulmonologist told me my copd emphysema is at the severe stage",
        "test_l2": "established severe chronic obstructive pulmonary disease",
        "test_l3": "I have medically documented severe COPD."
    },
    "E_34": {
        "system": "constitutional_systemic", "kind": "antecedent", "data_type": "B",
        "canonical": "active cancer",
        "train_l1": ["currently fighting active cancer chemo", "got active cancer getting radiation now", "undergoing treatment for active cancer", "recently diagnosed active tumor cancer", "living with active untreated cancer"],
        "train_l2": ["currently have an active cancer diagnosis", "undergoing active chemotherapy for malignancy", "active cancer under oncology care", "confirmed active malignant tumor", "receiving radiation for active cancer"],
        "train_l3": ["I am currently undergoing active chemotherapy for a diagnosed malignancy.", "An oncologist is actively treating my current cancer.", "I have an active, ongoing cancer diagnosis."],
        "test_l1": "getting weekly chemo drips right now for an active cancer tumor",
        "test_l2": "currently managed for active malignancy under oncology",
        "test_l3": "I currently have an active diagnosis of cancer."
    },
    "E_35": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "regularly drink coffee or tea",
        "train_l1": ["drink mugs of coffee every single morning", "have hot tea several cups daily", "hooked on daily morning coffee or tea", "sip tea or coffee regularly every day", "never miss my daily coffee mugs"],
        "train_l2": ["regularly drink coffee or caffeinated tea", "consume coffee and tea daily", "habitual daily coffee or tea intake", "regular morning coffee consumer", "drinks tea/coffee multiple times weekly"],
        "train_l3": ["I regularly drink two to three cups of coffee or tea every day.", "Daily tea and coffee consumption is an established habit in my routine.", "I consume caffeinated coffee regularly each morning."],
        "test_l1": "always down two big mugs of strong black tea before noon daily",
        "test_l2": "regular habitual intake of coffee or tea",
        "test_l3": "I consume either coffee or tea on a regular daily basis."
    },
    "E_40": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "contact with someone with pertussis (whooping cough)",
        "train_l1": ["hung out near kid with whooping cough", "exposed to friend who had pertussis", "spent hours around someone coughing pertussis", "was around whooping cough patient recently", "close contact with pertussis whooping cough"],
        "train_l2": ["recent contact with person having pertussis", "exposed to confirmed whooping cough case", "close household contact of pertussis patient", "known exposure to whooping cough recently", "around someone diagnosed with pertussis"],
        "train_l3": ["I was recently in close contact with someone diagnosed with pertussis.", "A neighbor with confirmed whooping cough spent time in our room last week.", "Known exposure to a pertussis patient occurred recently."],
        "test_l1": "sat beside a classmate all week before hearing they had whooping cough",
        "test_l2": "recent close contact with a confirmed pertussis infection",
        "test_l3": "I recently came into contact with an individual infected with pertussis."
    },
    "E_41": {
        "system": "constitutional_systemic", "kind": "antecedent", "data_type": "B",
        "canonical": "contact in past 2 weeks with person having similar symptoms",
        "train_l1": ["coworker had same exact sickness last week", "hung around friend with identical symptoms past two weeks", "caught it after visiting sick roommate 5 days ago", "exposed to someone sick same bug past 2 weeks", "family member had same symptoms recently"],
        "train_l2": ["contact within 2 weeks with person showing similar symptoms", "exposed recently to colleague with similar illness", "close contact with sick person past 14 days", "household exposure to similar symptoms recently", "met someone having matching symptoms last week"],
        "train_l3": ["Within the past two weeks, I was in close contact with a coworker experiencing identical symptoms.", "A roommate came down with matching symptoms ten days ago while we shared meals.", "I recently interacted with an individual displaying similar complaints."],
        "test_l1": "desk neighbor was coughing with identical fever five days back",
        "test_l2": "recent contact over past fortnight with symptomatic person",
        "test_l3": "In the preceding two weeks I encountered someone exhibiting similar symptoms."
    },
    "E_44": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "taking corticosteroids",
        "train_l1": ["taking steroid pills prednisone right now", "on prescription corticosteroid tablets", "using steroid medicine daily for flare", "taking dexamethasone steroids currently", "prescribed oral corticosteroids"],
        "train_l2": ["currently taking systemic corticosteroids", "on oral prednisone steroid therapy", "regular corticosteroid medication use", "prescribed dexamethasone or prednisolone", "taking steroid tablets currently"],
        "train_l3": ["I am currently taking prescribed oral corticosteroid medication.", "My physician placed me on a daily course of prednisone steroids.", "Systemic corticosteroid therapy is part of my active treatment plan."],
        "test_l1": "taking daily prednisone steroid tabs prescribed for inflammation",
        "test_l2": "ongoing systemic corticosteroid pharmacotherapy",
        "test_l3": "I currently take prescription corticosteroids regularly."
    },
    "E_46": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "2+ asthma attacks in past year",
        "train_l1": ["had three bad asthma attacks past year", "already had two or more asthma flares this year", "ended up having four asthma attacks last 12 months", "multiple asthma attacks hit over the past year", "suffered several asthma attacks past year"],
        "train_l2": ["experienced 2 or more asthma attacks in past year", "multiple severe asthma exacerbations last year", "three separate asthma attacks over past 12 months", "recurrent asthma attacks past year (>=2)", "frequent asthma flares in recent year"],
        "train_l3": ["I have experienced at least three distinct asthma attacks over the past twelve months.", "Two or more acute asthma exacerbations required rescue treatment within the last year.", "Recurrent asthma attacks occurred multiple times this year."],
        "test_l1": "rushed to use rescue nebulizer four separate times for asthma attacks this past year",
        "test_l2": "two or more acute asthma exacerbations documented past year",
        "test_l3": "I suffered multiple distinct asthma attacks during the past year."
    },
    "E_47": {
        "system": "gastrointestinal_hepatic", "kind": "antecedent", "data_type": "B",
        "canonical": "Crohn's disease or ulcerative colitis",
        "train_l1": ["got crohns gut disease", "diagnosed with ulcerative colitis years back", "have inflammatory bowel disease ibd", "living with crohns colitis flareups", "suffer from ulcerative colitis"],
        "train_l2": ["diagnosed with Crohn's disease or ulcerative colitis", "known inflammatory bowel disease (IBD)", "managed for chronic ulcerative colitis", "history of Crohn disease", "ongoing IBD bowel condition"],
        "train_l3": ["I have a chronic medical diagnosis of Crohn's disease.", "My gastroenterologist manages my longstanding ulcerative colitis.", "I suffer from documented inflammatory bowel disease."],
        "test_l1": "gi specialist treats my lifelong crohns disease gut inflammation",
        "test_l2": "established inflammatory bowel disease (Crohn's or ulcerative colitis)",
        "test_l3": "I have been formally diagnosed with Crohn's disease or ulcerative colitis."
    },
    "E_48": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "live with 4 or more people",
        "train_l1": ["live in busy house with five other people", "six of us share one home together", "four roommates and me living in apartment", "crowded family household of six people", "live with 4 or more relatives"],
        "train_l2": ["live with 4 or more people in household", "share living quarters with five family members", "household size of six residents", "live in crowded home with 4+ individuals", "cohabiting with 5 people at home"],
        "train_l3": ["I live in a shared household alongside five other family members.", "Six of us reside together in the same home currently.", "My residential household comprises four or more occupants."],
        "test_l1": "sharing a flat right now with four college buddies plus my cousin",
        "test_l2": "household occupancy includes 4 or more co-residents",
        "test_l3": "I reside together with at least four other people in my home."
    },
    "E_49": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "attend or work in a daycare",
        "train_l1": ["work at a kids daycare center daily", "teach toddlers inside a daycare preschool", "attend daycare nursery every weekday", "spend days working in busy daycare", "childcare teacher at local daycare"],
        "train_l2": ["work in or attend a children's daycare", "daycare staff member exposed to toddlers", "employed at preschool daycare facility", "regularly attends daycare center", "childcare worker in daycare setting"],
        "train_l3": ["I work full-time as an educator inside a neighborhood children's daycare.", "The child attends a busy group daycare facility five days weekly.", "Daily employment inside a toddler daycare involves close group contact."],
        "test_l1": "watching twenty toddlers all week at my neighborhood daycare job",
        "test_l2": "occupational or attendance exposure to a group daycare",
        "test_l3": "I either attend or work regularly within a daycare facility."
    },
    "E_60": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "consume energy drinks regularly",
        "train_l1": ["drink red bull monster energy cans every day", "downing energy drinks regularly for shifts", "hooked on canned energy drinks daily", "drink two cans of energy drinks per day", "always chugging energy drinks"],
        "train_l2": ["consume energy drinks regularly", "daily intake of caffeinated energy beverages", "regular energy drink consumption habit", "drinks multiple energy cans weekly", "frequent energy drink user"],
        "train_l3": ["I consume caffeinated energy drinks on a regular basis throughout the week.", "Drinking one to two cans of commercial energy beverages daily is my routine.", "I regularly use energy drinks to stay awake during shifts."],
        "test_l1": "crack open two cans of monster or red bull almost every shift",
        "test_l2": "regular habitual intake of high-caffeine energy drinks",
        "test_l3": "I consume energy drinks regularly as part of my daily routine."
    },
    "E_61": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "currently using intravenous drugs",
        "train_l1": ["currently injecting street iv drugs", "shoot up intravenous drugs nowadays", "using dirty needles iv drugs right now", "still injecting drugs into veins currently", "active iv drug user currently"],
        "train_l2": ["currently using intravenous injection drugs", "active IV drug use history", "ongoing injection drug use today", "currently injecting illicit substances", "active parenteral drug use"],
        "train_l3": ["I am currently using intravenous drugs via needle injection.", "Active injection drug use remains ongoing in the present period.", "I currently inject recreational substances intravenously."],
        "test_l1": "still shooting heroin into arm veins several times this week",
        "test_l2": "current active intravenous drug use reported",
        "test_l3": "I am currently engaging in intravenous drug use."
    },
    "E_62": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "regularly take stimulant drugs",
        "train_l1": ["using meth or cocaine stimulants regularly", "take stimulant uppers amphetamines often", "regularly popping speed stimulant pills", "habitually using stimulant street drugs", "frequently taking stimulant drugs"],
        "train_l2": ["regularly take stimulant drugs (amphetamines/cocaine)", "chronic recreational stimulant drug use", "frequent intake of CNS stimulant substances", "regular non-medical stimulant consumption", "habitual stimulant user"],
        "train_l3": ["I regularly take stimulant substances such as amphetamines or cocaine.", "Habitual consumption of stimulant drugs occurs multiple times per week.", "I take stimulant drugs regularly outside medical advice."],
        "test_l1": "using speed or coke uppers most weekends and workdays lately",
        "test_l2": "regular consumption of central nervous system stimulants",
        "test_l3": "I take stimulant drugs on a regular recurring basis."
    },
    "E_70": {
        "system": "constitutional_systemic", "kind": "antecedent", "data_type": "B",
        "canonical": "significantly overweight / obesity",
        "train_l1": ["way overweight obese compared to my height", "struggling with severe excess obesity weight", "very heavy obese bmi way over normal", "carry lot of extra weight significantly obese", "significantly overweight doctor mentioned"],
        "train_l2": ["significantly overweight or clinically obese", "elevated BMI classified as obese", "marked excess weight relative to height", "documented obesity history", "significantly above ideal weight range"],
        "train_l3": ["I am significantly overweight relative to my height with an elevated BMI.", "My physician documented obesity compared against standard height-weight ranges.", "Substantial excess weight has persisted for years."],
        "test_l1": "weigh well over double healthy range for my height and doctor called it obesity",
        "test_l2": "significantly overweight with elevated obesity-range BMI",
        "test_l3": "My body weight is significantly higher than typical ranges for my height."
    },
    "E_71": {
        "system": "cardiovascular", "kind": "antecedent", "data_type": "B",
        "canonical": "high cholesterol or cholesterol medication",
        "train_l1": ["got high cholesterol taking statin pills", "told my cholesterol levels run too high", "take atorvastatin for high cholesterol", "high blood lipids cholesterol diagnosis", "on cholesterol lowering tablets daily"],
        "train_l2": ["diagnosed with high cholesterol (hyperlipidemia)", "taking statin medication for high cholesterol", "elevated blood cholesterol controlled with meds", "known hypercholesterolemia history", "prescribed cholesterol-lowering therapy"],
        "train_l3": ["I have high cholesterol and take a daily statin medication to manage it.", "Recent lipid panels revealed elevated cholesterol requiring prescription treatment.", "I have a longstanding history of hyperlipidemia."],
        "test_l1": "popping daily rosuvastatin tablet cuz blood test showed high cholesterol",
        "test_l2": "documented hypercholesterolemia treated with lipid-lowering drugs",
        "test_l3": "I have elevated cholesterol and take medication to treat it."
    },
    "E_72": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "COPD flare-ups in past year",
        "train_l1": ["copd flared up badly twice past year", "had a few bad copd flareups this year", "ended up needing steroids for copd exacerbation last 12 months", "multiple copd flares over past year", "bad copd breathing flare-up earlier this year"],
        "train_l2": ["experienced COPD exacerbations in past year", "one or more COPD flare-ups over 12 months", "repeated flare-ups of chronic bronchitis past year", "hospitalized or treated for COPD flare this year", "documented COPD flare-ups recently"],
        "train_l3": ["I have had multiple flare-ups of my chronic obstructive pulmonary disease over the past year.", "Several acute COPD exacerbations required oral steroids within the last twelve months.", "Recurring COPD flares have occurred over the past year."],
        "test_l1": "breathing tanked with bad copd flareups twice over the last winter",
        "test_l2": "documented COPD exacerbations during the preceding 12 months",
        "test_l3": "I experienced one or several acute flare-ups of COPD within the past year."
    },
    "E_73": {
        "system": "constitutional_systemic", "kind": "antecedent", "data_type": "B",
        "canonical": "contact in last month with Ebola virus patient",
        "train_l1": ["came near someone infected with ebola last month", "cared for ebola sick person past 3 weeks", "had contact with confirmed ebola case within month", "exposed to friend with ebola virus recently", "touched gear from ebola patient last month"],
        "train_l2": ["contact within last month with Ebola-infected person", "recent exposure to confirmed Ebola virus case", "close contact with Ebola patient past 30 days", "potential Ebola exposure in past 4 weeks", "cared for someone infected with Ebola recently"],
        "train_l3": ["Within the past thirty days, I was in close contact with someone infected with the Ebola virus.", "Outbreak exposure tracking places me in recent contact with an Ebola case last month.", "I cared for an Ebola-infected individual within the last four weeks."],
        "test_l1": "worked inside the same clinic room caring for an ebola patient 2 weeks ago",
        "test_l2": "reported contact with Ebola virus disease case within past month",
        "test_l3": "In the last month I had direct contact with a person infected with Ebola virus."
    },
    "E_78": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "excessive alcohol drinking or alcohol addiction",
        "train_l1": ["drink way too much booze every night heavily", "struggle with alcohol addiction drinking daily", "binge drinking heavy liquor constantly", "dependent on alcohol cant quit drinking", "heavy excessive drinker for years"],
        "train_l2": ["excessive alcohol consumption or dependency", "history of heavy alcohol use disorder", "chronic alcohol addiction and heavy drinking", "drinks alcohol excessively every day", "alcohol misuse and addiction history"],
        "train_l3": ["I drink alcohol excessively on a daily basis and struggle with dependency.", "My medical history includes ongoing alcohol use disorder and heavy intake.", "Excessive alcohol consumption has persisted heavily over several years."],
        "test_l1": "polishing off nearly a whole bottle of whiskey most evenings for years",
        "test_l2": "documented excessive alcohol intake and alcohol dependence",
        "test_l3": "I drink alcohol excessively or experience an alcohol addiction."
    },
    "E_79": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "smoke cigarettes",
        "train_l1": ["smoke pack of cigarettes daily", "puffing smokes cigarettes every day", "im a regular cigarette smoker", "smoking half pack cigs a day", "light up cigarettes multiple times a day"],
        "train_l2": ["currently smoke cigarettes daily", "active cigarette smoker (1 pack/day)", "current tobacco smoking habit", "regular daily cigarette smoker", "active nicotine cigarette user"],
        "train_l3": ["I am currently an active cigarette smoker averaging fifteen cigarettes daily.", "I continue to smoke tobacco cigarettes regularly every day.", "Active cigarette smoking has been my daily habit for years."],
        "test_l1": "going through fifteen rolled cigarettes almost every day right now",
        "test_l2": "current active tobacco cigarette smoker",
        "test_l3": "I currently smoke cigarettes on a regular basis."
    },
    "E_80": {
        "system": "neurological_psychiatric", "kind": "antecedent", "data_type": "B",
        "canonical": "history of depression diagnosis",
        "train_l1": ["doctor diagnosed me with depression years ago", "had major depression diagnosis before", "treated for clinical depression in the past", "diagnosed depression on records", "got depression diagnosis previously"],
        "train_l2": ["previous formal diagnosis of depression", "history of major depressive disorder", "prior clinical depression treatment", "diagnosed depression in medical history", "taking antidepressants after depression diagnosis"],
        "train_l3": ["I have previously been diagnosed with clinical depression by a physician.", "My mental health history includes major depressive disorder.", "Doctors diagnosed depression several years ago."],
        "test_l1": "psychiatrist told me I had clinical depression back in college",
        "test_l2": "documented prior medical diagnosis of depression",
        "test_l3": "A clinician previously diagnosed me with depression."
    },
    "E_81": {
        "system": "neurological_psychiatric", "kind": "antecedent", "data_type": "B",
        "canonical": "suffer from chronic anxiety",
        "train_l1": ["dealing with ongoing chronic anxiety for years", "have generalized anxiety disorder all the time", "suffer from constant long-term anxiety", "always battling chronic anxiety every week", "live with severe chronic anxiety"],
        "train_l2": ["suffer from chronic generalized anxiety", "longstanding chronic anxiety disorder", "persistent chronic anxiety requiring care", "ongoing generalized anxiety history", "managed for chronic anxiety"],
        "train_l3": ["I suffer from chronic, long-standing anxiety that persists across months.", "Generalized anxiety disorder has been an ongoing chronic condition for me.", "I have lived with persistent chronic anxiety for years."],
        "test_l1": "battling endless nonstop panic and chronic anxiety for six years straight",
        "test_l2": "established chronic anxiety disorder in medical history",
        "test_l3": "I continue to suffer from chronic long-term anxiety."
    },
    "E_86": {
        "system": "dermatological_allergic", "kind": "antecedent", "data_type": "B",
        "canonical": "close family members have allergies, hay fever or eczema",
        "train_l1": ["mom and brother suffer hay fever eczema", "allergies run deep in our immediate family", "sister has bad skin eczema and allergies", "parents both deal with seasonal hay fever", "close family members have allergies or eczema"],
        "train_l2": ["close family history of allergies hay fever or eczema", "familial atopy (eczema and hay fever)", "parents or siblings suffer from allergic rhinitis", "atopic dermatitis / eczema in close relatives", "positive family history for allergies"],
        "train_l3": ["Close family members suffer from hay fever, seasonal allergies, and eczema.", "Both my parents and my sibling have documented atopic allergies and eczema.", "There is a strong familial predisposition toward allergies and eczema."],
        "test_l1": "both parents sneeze from hay fever and my brother gets itchy eczema patches",
        "test_l2": "close family members positive for atopy (allergies, rhinitis, or eczema)",
        "test_l3": "Close relatives in my family suffer from allergies, hay fever, or eczema."
    },
    "E_95": {
        "system": "neurological_psychiatric", "kind": "antecedent", "data_type": "B",
        "canonical": "Parkinson's disease",
        "train_l1": ["got parkinsons disease shaking hands", "diagnosed with parkinsons taking carbidopa", "living with parkinsons disease", "have parkinsons slowing my walking", "neurologist treats my parkinsons"],
        "train_l2": ["diagnosed with Parkinson's disease", "known Parkinson disease history", "on levodopa for Parkinson's", "documented Parkinsonian diagnosis", "chronic Parkinson's neurological condition"],
        "train_l3": ["I have a confirmed neurological diagnosis of Parkinson's disease.", "My movement disorder specialist treats my ongoing Parkinson's disease.", "I take daily dopaminergic therapy for Parkinson's disease."],
        "test_l1": "taking levodopa pills every day for diagnosed parkinsons tremors",
        "test_l2": "established chronic diagnosis of Parkinson's disease",
        "test_l3": "I carry a formal medical diagnosis of Parkinson's disease."
    },
    "E_98": {
        "system": "gastrointestinal_hepatic", "kind": "antecedent", "data_type": "B",
        "canonical": "hiatal hernia",
        "train_l1": ["doctor found a hiatal hernia in stomach", "have sliding hiatal hernia causing reflux", "diagnosed with hiatal hernia before", "got a hiatal hernia near chest", "endoscopy showed hiatal hernia"],
        "train_l2": ["known diagnosis of hiatal hernia", "prior endoscopy showing hiatal hernia", "documented sliding hiatal hernia", "history of hiatal hernia", "managed for hiatal hernia"],
        "train_l3": ["Upper endoscopy previously confirmed that I have a hiatal hernia.", "My gastroenterology records document a longstanding hiatal hernia.", "I have an established hiatal hernia."],
        "test_l1": "scope test showed top of my stomach pushing up as a hiatal hernia",
        "test_l2": "documented gastrointestinal diagnosis of hiatal hernia",
        "test_l3": "I have been previously diagnosed with a hiatal hernia."
    },
    "E_99": {
        "system": "neurological_psychiatric", "kind": "antecedent", "data_type": "B",
        "canonical": "personal or family history of migraine",
        "train_l1": ["used to get bad migraines or runs in family", "mom gets classic blinding migraines", "have migraine history with aura myself", "migraines run strongly in my family", "brother and i both suffer migraines"],
        "train_l2": ["personal or family history of migraines", "prior migraine headaches diagnosed", "maternal family history of classic migraine", "known migraine predisposition in family", "history of recurring migraines"],
        "train_l3": ["Either I personally or members of my family have a history of migraines.", "My mother has classic migraines and I experienced similar headaches previously.", "There is a clear personal or familial history of migraine disorder."],
        "test_l1": "blinding flashing migraines run through my mom and me too",
        "test_l2": "personal or family history positive for migraine headaches",
        "test_l3": "Either I have experienced migraines myself or a relative is known to have them."
    },
    "E_100": {
        "system": "exposure_lifestyle_history", "kind": "antecedent", "data_type": "B",
        "canonical": "currently taking hormones",
        "train_l1": ["on birth control estrogen pills right now", "taking daily hormone replacement pills", "currently taking prescribed hormones", "using hormone patches or pills", "on thyroid or sex hormone pills currently"],
        "train_l2": ["currently taking hormonal therapy/contraceptives", "on oral hormone replacement medication", "active exogenous estrogen/progestin use", "currently prescribed hormonal pills", "ongoing hormone medication use"],
        "train_l3": ["I am currently taking prescribed hormone medication regularly.", "Oral contraceptive hormones are part of my active daily medication.", "I use ongoing hormone replacement therapy presently."],
        "test_l1": "taking daily estrogen hormone pills as prescribed right now",
        "test_l2": "current ongoing use of hormonal pharmacotherapy",
        "test_l3": "I am currently taking prescribed hormone preparations."
    },
    "E_101": {
        "system": "respiratory_ent", "kind": "antecedent", "data_type": "B",
        "canonical": "hospitalized for asthma attack in past year",
        "train_l1": ["landed in hospital overnight for asthma attack this year", "admitted to ward for bad asthma last 12 months", "hospitalized past year because of severe asthma", "spent days in hospital for asthma attack earlier this year", "had emergency asthma hospital stay this year"],
        "train_l2": ["hospitalized for an acute asthma attack past year", "inpatient hospital admission for asthma within 12 months", "admitted for severe asthma exacerbation past year", "required hospitalization for asthma attack last year", "recent year asthma hospital admission"],
        "train_l3": ["I was admitted to the hospital for an acute asthma attack within the past twelve months.", "A severe asthma exacerbation required inpatient hospitalization earlier this year.", "Within the past year I had a documented hospital stay due to asthma."],
        "test_l1": "spent three nights admitted in the hospital after a bad asthma flare last spring",
        "test_l2": "inpatient admission for asthma exacerbation within the preceding year",
        "test_l3": "I required hospitalization due to an asthma attack during the past year."
    },
    "E_102": {
        "system": "cardiovascular", "kind": "antecedent", "data_type": "B",
        "canonical": "consulting because of high blood pressure",
        "train_l1": ["came in today specifically cuz my blood pressure spiked high", "here because blood pressure cuff keeps reading high", "consulting about high blood pressure readings today", "main reason im checking in is high blood pressure", "visiting for high bp monitor readings"],
        "train_l2": ["consulting primarily due to high blood pressure", "presenting because of elevated BP readings", "visit prompted by persistently high hypertension", "seeking guidance for elevated blood pressure", "consulting today for hypertension"],
        "train_l3": ["I am consulting today specifically because my blood pressure readings have been elevated.", "High home blood pressure measurements prompted this consultation.", "Elevated blood pressure is the explicit reason I am seeking guidance today."],
        "test_l1": "checking in mostly because my home cuff keeps hitting high bp readings",
        "test_l2": "primary reason for consultation is elevated blood pressure",
        "test_l3": "I am initiating this consultation primarily because of high blood pressure."
    },
    "E_104": {
        "system": "cardiovascular", "kind": "antecedent", "data_type": "B",
        "canonical": "high blood pressure or BP medications",
        "train_l1": ["got high bp take amlodipine pills daily", "diagnosed with high blood pressure years back", "on daily blood pressure lowering meds", "have hypertension take lisinopril", "high blood pressure controlled on medicine"],
        "train_l2": ["diagnosed with hypertension / taking antihypertensives", "known high blood pressure on daily medication", "chronic hypertension history", "prescribed BP-lowering tablets", "has high blood pressure treated with medication"],
        "train_l3": ["I have chronic high blood pressure and take daily antihypertensive medication.", "I was diagnosed with systemic hypertension several years ago.", "Daily blood pressure tablets are part of my regular medical regimen."],
        "test_l1": "taking daily losartan tablets cuz I have longstanding high bp",
        "test_l2": "established systemic hypertension on antihypertensive treatment",
        "test_l3": "I have high blood pressure and take prescribed medications for it."
    },
    "E_105": {
        "system": "cardiovascular", "kind": "antecedent", "data_type": "B",
        "canonical": "prior heart attack or angina",
        "train_l1": ["had a heart attack five years back got stents", "diagnosed with angina heart chest pains before", "survived prior heart attack previously", "got known angina history", "had cardiac infarction years ago"],
        "train_l2": ["previous history of myocardial infarction or angina", "past heart attack treated with coronary stents", "known history of stable angina", "prior acute coronary event documented", "history of heart attack in past"],
        "train_l3": ["I previously suffered a heart attack several years ago requiring coronary stenting.", "My cardiac history includes an established diagnosis of exertional angina.", "Years ago I had a documented myocardial infarction."],
        "test_l1": "doctors placed a coronary stent after my heart attack four years ago",
        "test_l2": "past history positive for myocardial infarction or chronic angina",
        "test_l3": "I have a prior documented history of heart attack or angina."
    },
    "E_106": {
        "system": "cardiovascular", "kind": "antecedent", "data_type": "B",
        "canonical": "heart failure",
        "train_l1": ["diagnosed with weak pumping heart failure", "got congestive heart failure chf", "living with heart failure fluid meds", "doctor said i have chronic heart failure", "heart failure condition on water pills"],
        "train_l2": ["diagnosed with congestive heart failure (CHF)", "chronic systolic or diastolic heart failure", "documented cardiac failure under cardiology care", "known heart failure history", "managed for reduced ejection heart failure"],
        "train_l3": ["I have a chronic medical diagnosis of congestive heart failure.", "My cardiologist treats my ongoing heart failure with diuretics and beta blockers.", "Echocardiography confirmed chronic heart failure."],
        "test_l1": "heart pumps weakly so specialists diagnosed congestive heart failure",
        "test_l2": "established chronic heart failure diagnosis",
        "test_l3": "I have been formally diagnosed with chronic heart failure."
    },
    "E_107": {
        "system": "neurological_psychiatric", "kind": "antecedent", "data_type": "B",
        "canonical": "ever had a stroke",
        "train_l1": ["survived a stroke three years back", "had a mild ischemic stroke before", "suffered a brain stroke years ago", "past history of having a stroke", "recovered from a stroke in the past"],
        "train_l2": ["prior medical history of ischemic stroke", "past cerebrovascular accident (CVA/stroke)", "previously diagnosed with a brain stroke", "history of stroke years ago", "recovered from prior stroke"],
        "train_l3": ["I suffered a documented ischemic stroke several years ago.", "My medical background includes an earlier cerebrovascular stroke.", "Years ago I underwent rehabilitation following a minor stroke."],
        "test_l1": "recovered after suffering an ischemic brain stroke five years ago",
        "test_l2": "past neurological history notable for previous stroke",
        "test_l3": "I previously experienced a medically confirmed stroke."
    },
    "E_108": {
        "system": "cardiovascular", "kind": "antecedent", "data_type": "B",
        "canonical": "poor circulation",
        "train_l1": ["got lousy poor circulation in legs and feet", "blood circulation in extremities is super poor", "legs always icy cold from poor circulation", "doctor told me i have poor blood circulation", "bad peripheral circulation problem"],
        "train_l2": ["known peripheral arterial poor circulation", "chronic poor blood circulation in limbs", "diagnosed poor peripheral vascular circulation", "impaired blood flow to lower legs", "history of poor circulation"],
        "train_l3": ["I have a documented history of poor peripheral circulation in my lower extremities.", "Impaired blood circulation leaves my feet persistently cold and cramping when walking.", "Physicians previously diagnosed poor arterial circulation."],
        "test_l1": "blood hardly reaches my toes well cuz of chronic poor circulation",
        "test_l2": "documented peripheral vascular disease with poor circulation",
        "test_l3": "I suffer from an ongoing problem with poor blood circulation."
    },
    "E_109": {
        "system": "cardiovascular", "kind": "antecedent", "data_type": "B",
        "canonical": "prior deep vein thrombosis (DVT)",
        "train_l1": ["had deep blood clot dvt in leg vein before", "treated once for deep vein thrombosis clot", "had a dvt clot in my calf years ago", "survived deep leg blood clot previously", "history of dvt blood clot"],
        "train_l2": ["prior history of deep vein thrombosis (DVT)", "previous venous leg clot requiring blood thinners", "documented earlier calf DVT episode", "past deep venous blood clot", "history positive for DVT"],
        "train_l3": ["I was previously diagnosed with deep vein thrombosis in my leg.", "Several years ago, I received anticoagulants for a deep venous clot in my calf.", "My medical history records an earlier DVT."],
        "test_l1": "ultrasound caught a deep vein clot in my leg vein two years back",
        "test_l2": "antecedent history of lower-extremity deep vein thrombosis",
        "test_l3": "I have previously suffered a documented deep vein thrombosis."
    },
}
