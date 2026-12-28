# MedAssist Phase 2E — Complete 218-Field Independent Recognition Report

- **Benchmark:** `models/medassist_ai/evaluation/human-language-corpus-v1/independent_test.json` (`SHA-256 E9E58B7A43FB59DD6DA86E90E1161447AC02B0A591D4EFA31AA0A42A3C9D2B3B`)
- **Passed >=1 Style:** `215 / 218` (`98.62%`)
- **Passed All 3 Styles (`L1` & `L2` & `L3`):** `146 / 218` (`66.97%`)
- **Failed All 3 Styles (3):** `E_57, E_133, E_152`
- **Partial-Style Pass (69):** Failed in 1–2 styles.
- **Quarantined Fields (`5`: E_37, E_69, E_87, E_118, E_123):** Strictly excluded (`0` leaks).

| Evidence ID | Type | Body System | Description | L1 | L2 | L3 | Expected vs Recognized Summary | Failure Category |
| :--- | :---: | :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `E_0` | `antecedent/B` | `constitutional_systemic` | Have you recently had a viral infection? | PASS | PASS | PASS | Match (`E_0:confirmed=True`) | — |
| `E_1` | `antecedent/B` | `respiratory_ent` | Are you currently being treated or have you recently been treated with an oral antibiotic for an ear infection? | PASS | PASS | PASS | Match (`E_1:confirmed=True`) | — |
| `E_2` | `antecedent/B` | `constitutional_systemic` | Are you infected with the human immunodeficiency virus (HIV)? | PASS | PASS | PASS | Match (`E_2:confirmed=True`) | — |
| `E_3` | `antecedent/B` | `cardiovascular` | Have you ever had a pericarditis? | FAIL | PASS | PASS | L1: exp `E_3:confirmed=True` got `[]` | L1:missed_recognition |
| `E_4` | `antecedent/B` | `respiratory_ent` | Have you or any member of your family ever had croup? | PASS | PASS | PASS | Match (`E_4:confirmed=True`) | — |
| `E_5` | `antecedent/B` | `respiratory_ent` | Have you ever had fluid in your lungs? | PASS | PASS | PASS | Match (`E_5:confirmed=True`) | — |
| `E_6` | `antecedent/B` | `gastrointestinal_hepatic` | Do you have chronic pancreatitis? | PASS | PASS | PASS | Match (`E_6:confirmed=True`) | — |
| `E_7` | `antecedent/B` | `exposure_lifestyle_history` | Do you have a poor diet? | FAIL | PASS | PASS | L1: exp `E_7:confirmed=True` got `E_7:confirmed=False` | L1:mismatched_evidence_or_value |
| `E_8` | `antecedent/B` | `genitourinary_reproductive` | Do you currently undergo dialysis? | PASS | PASS | PASS | Match (`E_8:confirmed=True`) | — |
| `E_9` | `symptom/B` | `constitutional_systemic` | Do you have swollen or painful lymph nodes? | FAIL | PASS | PASS | L1: exp `E_9:confirmed=True` got `[]` | L1:missed_recognition |
| `E_10` | `antecedent/B` | `exposure_lifestyle_history` | Are you currently taking or have you recently taken anti-inflammatory drugs (NSAIDs)? | PASS | PASS | PASS | Match (`E_10:confirmed=True`) | — |
| `E_11` | `antecedent/B` | `genitourinary_reproductive` | Have you breastfed one of your children for more than 9 months? | PASS | PASS | PASS | Match (`E_11:confirmed=True`) | — |
| `E_12` | `antecedent/B` | `dermatological_allergic` | Do you have a known severe food allergy? | PASS | PASS | PASS | Match (`E_12:confirmed=True`) | — |
| `E_13` | `symptom/B` | `cardiovascular` | Do you find that your symptoms have worsened over the last 2 weeks and that progressively less effort is required to cause the symptoms? | PASS | PASS | PASS | Match (`E_13:confirmed=True`) | — |
| `E_14` | `symptom/B` | `cardiovascular` | Do you have chest pain even at rest? | PASS | PASS | PASS | Match (`E_14:confirmed=True`) | — |
| `E_15` | `antecedent/B` | `exposure_lifestyle_history` | Have you started or taken any antipsychotic medication within the last 7 days? | PASS | PASS | PASS | Match (`E_15:confirmed=True`) | — |
| `E_16` | `antecedent/B` | `neurological_psychiatric` | Do you feel anxious? | PASS | FAIL | PASS | L2: exp `E_16:confirmed=True` got `E_81:confirmed=True` | L2:mismatched_evidence_or_value |
| `E_17` | `antecedent/B` | `exposure_lifestyle_history` | Are you of Asian descent? | PASS | PASS | PASS | Match (`E_17:confirmed=True`) | — |
| `E_18` | `antecedent/B` | `respiratory_ent` | Do you have cystic fibrosis? | PASS | PASS | PASS | Match (`E_18:confirmed=True`) | — |
| `E_19` | `antecedent/B` | `constitutional_systemic` | Have you been diagnosed with hyperthyroidism? | PASS | PASS | PASS | Match (`E_19:confirmed=True`) | — |
| `E_20` | `antecedent/B` | `musculoskeletal` | Do you have Rheumatoid Arthritis? | PASS | PASS | FAIL | L3: exp `E_20:confirmed=True` got `E_20:confirmed=True; E_81:confirmed=True` | L3:spurious_extra_match |
| `E_21` | `antecedent/B` | `respiratory_ent` | Have you ever had a spontaneous pneumothorax? | PASS | PASS | PASS | Match (`E_21:confirmed=True`) | — |
| `E_22` | `antecedent/B` | `cardiovascular` | Do you have a known issue with one of your heart valves? | FAIL | PASS | PASS | L1: exp `E_22:confirmed=True` got `[]` | L1:missed_recognition |
| `E_23` | `symptom/B` | `respiratory_ent` | Do you ever temporarily stop breathing while you’re asleep? | PASS | PASS | FAIL | L3: exp `E_23:confirmed=True` got `[]` | L3:missed_recognition |
| `E_24` | `antecedent/B` | `constitutional_systemic` | Have you ever had a diagnosis of anemia? | PASS | PASS | PASS | Match (`E_24:confirmed=True`) | — |
| `E_25` | `antecedent/B` | `neurological_psychiatric` | Have any of your family members been diagnosed with cluster headaches? | PASS | PASS | PASS | Match (`E_25:confirmed=True`) | — |
| `E_26` | `antecedent/B` | `constitutional_systemic` | Do you have any family members who have been diagnosed with anemia? | PASS | PASS | PASS | Match (`E_26:confirmed=True`) | — |
| `E_27` | `antecedent/B` | `genitourinary_reproductive` | Have you ever had a sexually transmitted infection? | PASS | PASS | PASS | Match (`E_27:confirmed=True`) | — |
| `E_28` | `antecedent/B` | `neurological_psychiatric` | Are there any members of your family who have been diagnosed myasthenia gravis? | PASS | PASS | PASS | Match (`E_28:confirmed=True`) | — |
| `E_29` | `antecedent/B` | `neurological_psychiatric` | Do any members of your immediate family have a psychiatric illness? | PASS | PASS | PASS | Match (`E_29:confirmed=True`) | — |
| `E_30` | `symptom/B` | `gastrointestinal_hepatic` | Do you feel your abdomen is bloated or distended (swollen due to pressure from inside)? | FAIL | PASS | PASS | L1: exp `E_30:confirmed=True` got `[]` | L1:missed_recognition |
| `E_31` | `antecedent/B` | `respiratory_ent` | Do you have severe Chronic Obstructive Pulmonary Disease (COPD)? | PASS | PASS | PASS | Match (`E_31:confirmed=True`) | — |
| `E_32` | `symptom/B` | `gastrointestinal_hepatic` | Do you have a decrease in appetite? | FAIL | PASS | PASS | L1: exp `E_32:confirmed=True` got `[]` | L1:missed_recognition |
| `E_33` | `symptom/B` | `cardiovascular` | Do you have pain that improves when you lean forward? | PASS | PASS | PASS | Match (`E_33:confirmed=True`) | — |
| `E_34` | `antecedent/B` | `constitutional_systemic` | Do you have an active cancer? | PASS | PASS | FAIL | L3: exp `E_34:confirmed=True` got `[]` | L3:missed_recognition |
| `E_35` | `antecedent/B` | `exposure_lifestyle_history` | Do you regularly drink coffee or tea? | PASS | PASS | PASS | Match (`E_35:confirmed=True`) | — |
| `E_38` | `symptom/B` | `musculoskeletal` | Do you have pain or weakness in your jaw? | PASS | PASS | PASS | Match (`E_38:confirmed=True`) | — |
| `E_39` | `symptom/B` | `neurological_psychiatric` | Have you felt confused or disorientated lately? | PASS | PASS | PASS | Match (`E_39:confirmed=True`) | — |
| `E_40` | `antecedent/B` | `respiratory_ent` | Have you been in contact with someone who has had pertussis (whoooping cough)? | PASS | PASS | PASS | Match (`E_40:confirmed=True`) | — |
| `E_41` | `antecedent/B` | `constitutional_systemic` | Have you been in contact with a person with similar symptoms in the past 2 weeks? | PASS | PASS | PASS | Match (`E_41:confirmed=True`) | — |
| `E_42` | `symptom/B` | `dermatological_allergic` | Have you been in contact with or ate something that you have an allergy to? | PASS | PASS | PASS | Match (`E_42:confirmed=True`) | — |
| `E_43` | `symptom/B` | `neurological_psychiatric` | Have you lost consciousness associated with violent and sustained muscle contractions or had an absence episode? | FAIL | PASS | PASS | L1: exp `E_43:confirmed=True` got `E_159:confirmed=True` | L1:mismatched_evidence_or_value |
| `E_44` | `antecedent/B` | `exposure_lifestyle_history` | Do you take corticosteroids? | PASS | PASS | PASS | Match (`E_44:confirmed=True`) | — |
| `E_45` | `symptom/B` | `respiratory_ent` | Have you been coughing up blood? | FAIL | PASS | PASS | L1: exp `E_45:confirmed=True` got `E_77:confirmed=True` | L1:mismatched_evidence_or_value |
| `E_46` | `antecedent/B` | `respiratory_ent` | Have you had 2 or more asthma attacks in the past year? | PASS | PASS | PASS | Match (`E_46:confirmed=True`) | — |
| `E_47` | `antecedent/B` | `gastrointestinal_hepatic` | Do you suffer from Crohn’s disease or ulcerative colitis (UC)? | PASS | PASS | PASS | Match (`E_47:confirmed=True`) | — |
| `E_48` | `antecedent/B` | `exposure_lifestyle_history` | Do you live with 4 or more people? | PASS | PASS | PASS | Match (`E_48:confirmed=True`) | — |
| `E_49` | `antecedent/B` | `exposure_lifestyle_history` | Do you attend or work in a daycare? | FAIL | PASS | PASS | L1: exp `E_49:confirmed=True` got `[]` | L1:missed_recognition |
| `E_50` | `symptom/B` | `constitutional_systemic` | Have you had significantly increased sweating? | FAIL | PASS | PASS | L1: exp `E_50:confirmed=True` got `[]` | L1:missed_recognition |
| `E_51` | `symptom/B` | `gastrointestinal_hepatic` | Have you had diarrhea or an increase in stool frequency? | PASS | PASS | PASS | Match (`E_51:confirmed=True`) | — |
| `E_52` | `symptom/B` | `ophthalmologic` | Do you have the perception of seeing two images of a single object seen overlapping or adjacent to each other (double vision)? | FAIL | PASS | FAIL | L1: exp `E_52:confirmed=True` got `[]` / L3: exp `E_52:confirmed=True` got `[]` | L1:missed_recognition, L3:missed_recognition |
| `E_53` | `symptom/B` | `musculoskeletal` | Do you have pain somewhere, related to your reason for consulting? | PASS | PASS | PASS | Match (`E_53:confirmed=True`) | — |
| `E_54` | `symptom/M` | `musculoskeletal` | Characterize your pain: | PASS | FAIL | PASS | L2: exp `E_54:confirmed=['V_182', 'V_192']` got `E_54:confirmed=['V_192']` | L2:mismatched_evidence_or_value |
| `E_55` | `symptom/M` | `musculoskeletal` | Do you feel pain somewhere? | FAIL | FAIL | PASS | L1: exp `E_55:confirmed=['V_75', 'V_97']` got `E_55:confirmed=['V_109', 'V_89']` / L2: exp `E_55:confirmed=['V_77']` got `E_55:confirmed=['V_197']` | L1:mismatched_evidence_or_value, L2:mismatched_evidence_or_value |
| `E_56` | `symptom/C` | `musculoskeletal` | How intense is the pain? | FAIL | FAIL | PASS | L1: exp `E_56:confirmed=7` got `[]` / L2: exp `E_56:confirmed=4` got `[]` | L1:missed_recognition, L2:missed_recognition |
| `E_57` | `symptom/M` | `musculoskeletal` | Does the pain radiate to another location? | FAIL | FAIL | FAIL | L1: exp `E_57:confirmed=['V_35']` got `[]` / L2: exp `E_57:confirmed=['V_94']` got `E_57:confirmed=['V_84']` / L3: exp `E_57:confirmed=['V_134']` got `E_57:confirmed=['V_128']` | L1:missed_recognition, L2:mismatched_evidence_or_value, L3:mismatched_evidence_or_value |
| `E_58` | `symptom/C` | `musculoskeletal` | How precisely is the pain located? | PASS | PASS | PASS | Match (`E_58:confirmed=2`) | — |
| `E_59` | `symptom/C` | `musculoskeletal` | How fast did the pain appear? | PASS | PASS | PASS | Match (`E_59:confirmed=2`) | — |
| `E_60` | `antecedent/B` | `exposure_lifestyle_history` | Do you consume energy drinks regularly? | PASS | PASS | PASS | Match (`E_60:confirmed=True`) | — |
| `E_61` | `antecedent/B` | `exposure_lifestyle_history` | Are you currently using intravenous drugs? | PASS | PASS | PASS | Match (`E_61:confirmed=True`) | — |
| `E_62` | `antecedent/B` | `exposure_lifestyle_history` | Do you regularly take stimulant drugs? | FAIL | PASS | PASS | L1: exp `E_62:confirmed=True` got `[]` | L1:missed_recognition |
| `E_63` | `symptom/B` | `neurological_psychiatric` | Do you have difficulty articulating words/speaking? | PASS | PASS | PASS | Match (`E_63:confirmed=True`) | — |
| `E_64` | `symptom/B` | `respiratory_ent` | Do you feel out of breath with minimal physical effort? | FAIL | PASS | PASS | L1: exp `E_64:confirmed=True` got `[]` | L1:missed_recognition |
| `E_65` | `symptom/B` | `gastrointestinal_hepatic` | Do you have difficulty swallowing, or have a feeling of discomfort/blockage when swallowing? | PASS | PASS | PASS | Match (`E_65:confirmed=True`) | — |
| `E_66` | `symptom/B` | `respiratory_ent` | Are you experiencing shortness of breath or difficulty breathing in a significant way? | FAIL | PASS | PASS | L1: exp `E_66:confirmed=True` got `[]` | L1:missed_recognition |
| `E_67` | `symptom/B` | `cardiovascular` | Do you have bouts of choking or shortness of breath that wake you up at night? | PASS | PASS | PASS | Match (`E_67:confirmed=True`) | — |
| `E_70` | `antecedent/B` | `constitutional_systemic` | Are you significantly overweight compared to people of the same height as you? | PASS | PASS | PASS | Match (`E_70:confirmed=True`) | — |
| `E_71` | `antecedent/B` | `cardiovascular` | Do you have high cholesterol or do you take medications to treat high cholesterol? | PASS | PASS | PASS | Match (`E_71:confirmed=True`) | — |
| `E_72` | `antecedent/B` | `respiratory_ent` | Have you had one or several flare ups of chronic obstructive pulmonary disease (COPD) in the past year? | PASS | PASS | PASS | Match (`E_72:confirmed=True`) | — |
| `E_73` | `antecedent/B` | `constitutional_systemic` | In the last month, have you been in contact with anyone infected with the Ebola virus? | PASS | PASS | PASS | Match (`E_73:confirmed=True`) | — |
| `E_74` | `symptom/B` | `ophthalmologic` | Have you noticed a diffuse (widespread) redness in one or both eyes? | PASS | PASS | PASS | Match (`E_74:confirmed=True`) | — |
| `E_75` | `symptom/B` | `respiratory_ent` | Do you feel like you are (or were) choking or suffocating? | FAIL | PASS | PASS | L1: exp `E_75:confirmed=True` got `[]` | L1:missed_recognition |
| `E_76` | `symptom/B` | `neurological_psychiatric` | Do you feel slightly dizzy or lightheaded? | FAIL | PASS | PASS | L1: exp `E_76:confirmed=True` got `[]` | L1:missed_recognition |
| `E_77` | `symptom/B` | `respiratory_ent` | Do you have a cough that produces colored or more abundant sputum than usual? | FAIL | PASS | PASS | L1: exp `E_77:confirmed=True` got `E_201:confirmed=True` | L1:mismatched_evidence_or_value |
| `E_78` | `antecedent/B` | `exposure_lifestyle_history` | Do you drink alcohol excessively or do you have an addiction to alcohol? | FAIL | PASS | PASS | L1: exp `E_78:confirmed=True` got `[]` | L1:missed_recognition |
| `E_79` | `antecedent/B` | `exposure_lifestyle_history` | Do you smoke cigarettes? | PASS | PASS | PASS | Match (`E_79:confirmed=True`) | — |
| `E_80` | `antecedent/B` | `neurological_psychiatric` | Have you ever been diagnosed with depression? | PASS | PASS | PASS | Match (`E_80:confirmed=True`) | — |
| `E_81` | `antecedent/B` | `neurological_psychiatric` | Do you suffer from chronic anxiety? | PASS | PASS | PASS | Match (`E_81:confirmed=True`) | — |
| `E_82` | `symptom/B` | `cardiovascular` | Do you feel lightheaded and dizzy or do you feel like you are about to faint? | FAIL | PASS | PASS | L1: exp `E_82:confirmed=True` got `[]` | L1:missed_recognition |
| `E_83` | `symptom/B` | `neurological_psychiatric` | Have you noticed weakness in your facial muscles and/or eyes? | PASS | FAIL | PASS | L2: exp `E_83:confirmed=True` got `E_83:confirmed=True; E_84:confirmed=True` | L2:spurious_extra_match |
| `E_84` | `symptom/B` | `neurological_psychiatric` | Do you feel weakness in both arms and/or both legs? | FAIL | PASS | PASS | L1: exp `E_84:confirmed=True` got `[]` | L1:missed_recognition |
| `E_86` | `antecedent/B` | `dermatological_allergic` | Do you have any close family members who suffer from allergies (any type), hay fever or eczema? | PASS | PASS | PASS | Match (`E_86:confirmed=True`) | — |
| `E_88` | `symptom/B` | `constitutional_systemic` | Do you feel so tired that you are unable to do your usual activities or are you stuck in your bed all day long? | FAIL | PASS | PASS | L1: exp `E_88:confirmed=True` got `E_88:confirmed=False` | L1:mismatched_evidence_or_value |
| `E_89` | `symptom/B` | `constitutional_systemic` | Do you constantly feel fatigued or do you have non-restful sleep? | PASS | PASS | PASS | Match (`E_89:confirmed=True`) | — |
| `E_90` | `symptom/B` | `neurological_psychiatric` | Do your symptoms of muscle weakness increase with fatigue and/or stress? | PASS | PASS | PASS | Match (`E_90:confirmed=True`) | — |
| `E_91` | `symptom/B` | `constitutional_systemic` | Do you have a fever (either felt or measured with a thermometer)? | PASS | PASS | PASS | Match (`E_91:confirmed=True`) | — |
| `E_92` | `symptom/B` | `dermatological_allergic` | Did your cheeks suddenly turn red? | PASS | PASS | PASS | Match (`E_92:confirmed=True`) | — |
| `E_93` | `symptom/B` | `neurological_psychiatric` | Do you have numbness, loss of sensation or tingling in the feet? | PASS | PASS | PASS | Match (`E_93:confirmed=True`) | — |
| `E_94` | `symptom/B` | `constitutional_systemic` | Have you had chills or shivers? | PASS | PASS | PASS | Match (`E_94:confirmed=True`) | — |
| `E_95` | `antecedent/B` | `neurological_psychiatric` | Do you have Parkinson’s disease? | PASS | PASS | PASS | Match (`E_95:confirmed=True`) | — |
| `E_96` | `symptom/B` | `constitutional_systemic` | Have you gained weight recently? | FAIL | PASS | PASS | L1: exp `E_96:confirmed=True` got `E_162:confirmed=True` | L1:mismatched_evidence_or_value |
| `E_97` | `symptom/B` | `respiratory_ent` | Do you have a sore throat? | PASS | PASS | PASS | Match (`E_97:confirmed=True`) | — |
| `E_98` | `antecedent/B` | `gastrointestinal_hepatic` | Do you have a hiatal hernia? | PASS | PASS | PASS | Match (`E_98:confirmed=True`) | — |
| `E_99` | `antecedent/B` | `neurological_psychiatric` | Have you ever had a migraine or is a member of your family known to have migraines? | PASS | PASS | PASS | Match (`E_99:confirmed=True`) | — |
| `E_100` | `antecedent/B` | `exposure_lifestyle_history` | Do you currently take hormones? | PASS | PASS | PASS | Match (`E_100:confirmed=True`) | — |
| `E_101` | `antecedent/B` | `respiratory_ent` | Have you been hospitalized for an asthma attack in the past year? | PASS | PASS | PASS | Match (`E_101:confirmed=True`) | — |
| `E_102` | `antecedent/B` | `cardiovascular` | Are you consulting because you have high blood pressure? | PASS | PASS | PASS | Match (`E_102:confirmed=True`) | — |
| `E_103` | `symptom/B` | `respiratory_ent` | Have you lost your sense of smell? | FAIL | PASS | PASS | L1: exp `E_103:confirmed=True` got `[]` | L1:missed_recognition |
| `E_104` | `antecedent/B` | `cardiovascular` | Do you have high blood pressure or do you take medications to treat high blood pressure? | PASS | PASS | PASS | Match (`E_104:confirmed=True`) | — |
| `E_105` | `antecedent/B` | `cardiovascular` | Have you ever had a heart attack or do you have angina (chest pain)? | PASS | PASS | PASS | Match (`E_105:confirmed=True`) | — |
| `E_106` | `antecedent/B` | `cardiovascular` | Do you have heart failure? | PASS | PASS | PASS | Match (`E_106:confirmed=True`) | — |
| `E_107` | `antecedent/B` | `neurological_psychiatric` | Have you ever had a stroke? | PASS | PASS | FAIL | L3: exp `E_107:confirmed=True` got `[]` | L3:missed_recognition |
| `E_108` | `antecedent/B` | `cardiovascular` | Do you have a problem with poor circulation? | PASS | PASS | PASS | Match (`E_108:confirmed=True`) | — |
| `E_109` | `antecedent/B` | `cardiovascular` | Have you ever had deep vein thrombosis (DVT)? | PASS | PASS | PASS | Match (`E_109:confirmed=True`) | — |
| `E_110` | `antecedent/B` | `exposure_lifestyle_history` | Have you been unable to move or get up for more than 3 consecutive days within the last 4 weeks? | PASS | PASS | PASS | Match (`E_110:confirmed=True`) | — |
| `E_111` | `symptom/B` | `cardiovascular` | Do you feel like you are dying or were you afraid that you were about do die? | PASS | PASS | PASS | Match (`E_111:confirmed=True`) | — |
| `E_112` | `symptom/B` | `respiratory_ent` | Do you wheeze while inhaling or is your breathing noisy after coughing spells? | PASS | PASS | PASS | Match (`E_112:confirmed=True`) | — |
| `E_113` | `antecedent/B` | `genitourinary_reproductive` | Do you have chronic kidney failure? | PASS | PASS | PASS | Match (`E_113:confirmed=True`) | — |
| `E_114` | `symptom/B` | `neurological_psychiatric` | Are you more irritable or has your mood been very unstable recently? | PASS | PASS | PASS | Match (`E_114:confirmed=True`) | — |
| `E_115` | `antecedent/B` | `exposure_lifestyle_history` | Have you had unprotected sex with more than one partner in the last 6 months? | FAIL | PASS | PASS | L1: exp `E_115:confirmed=True` got `[]` | L1:missed_recognition |
| `E_116` | `antecedent/B` | `respiratory_ent` | Have you had a cold in the last 2 weeks? | PASS | PASS | PASS | Match (`E_116:confirmed=True`) | — |
| `E_119` | `antecedent/B` | `respiratory_ent` | Have you been diagnosed with chronic sinusitis? | PASS | PASS | PASS | Match (`E_119:confirmed=True`) | — |
| `E_120` | `antecedent/B` | `respiratory_ent` | Do you have polyps in your nose? | PASS | PASS | PASS | Match (`E_120:confirmed=True`) | — |
| `E_121` | `antecedent/B` | `respiratory_ent` | Do you have a deviated nasal septum? | FAIL | PASS | PASS | L1: exp `E_121:confirmed=True` got `[]` | L1:missed_recognition |
| `E_124` | `antecedent/B` | `respiratory_ent` | Do you have asthma or have you ever had to use a bronchodilator in the past? | PASS | PASS | PASS | Match (`E_124:confirmed=True`) | — |
| `E_125` | `antecedent/B` | `gastrointestinal_hepatic` | Have you ever been diagnosed with gastroesophageal reflux? | PASS | PASS | PASS | Match (`E_125:confirmed=True`) | — |
| `E_126` | `antecedent/B` | `gastrointestinal_hepatic` | Do you have liver cirrhosis? | PASS | PASS | PASS | Match (`E_126:confirmed=True`) | — |
| `E_127` | `symptom/B` | `ophthalmologic` | Do you feel that your eyes produce excessive tears? | FAIL | PASS | PASS | L1: exp `E_127:confirmed=True` got `E_127:confirmed=False` | L1:mismatched_evidence_or_value |
| `E_128` | `symptom/B` | `respiratory_ent` | Have you ever felt like you were suffocating for a very short time associated with inability to breathe or speak? | FAIL | PASS | PASS | L1: exp `E_128:confirmed=True` got `E_128:confirmed=False` | L1:mismatched_evidence_or_value |
| `E_129` | `symptom/B` | `dermatological_allergic` | Do you have any lesions, redness or problems on your skin that you believe are related to the condition you are consulting for? | FAIL | PASS | PASS | L1: exp `E_129:confirmed=True` got `[]` | L1:missed_recognition |
| `E_130` | `symptom/C` | `dermatological_allergic` | What color is the rash? | PASS | PASS | FAIL | L3: exp `E_130:confirmed=V_157` got `E_130:confirmed=V_86` | L3:mismatched_evidence_or_value |
| `E_131` | `symptom/C` | `dermatological_allergic` | Do your lesions peel off? | PASS | PASS | PASS | Match (`E_131:confirmed=V_10`) | — |
| `E_132` | `symptom/C` | `dermatological_allergic` | Is the rash swollen? | PASS | PASS | PASS | Match (`E_132:confirmed=2`) | — |
| `E_133` | `symptom/M` | `dermatological_allergic` | Where is the affected region located? | FAIL | FAIL | FAIL | L1: exp `E_133:confirmed=['V_2']` got `E_133:confirmed=['V_187']` / L2: exp `E_133:confirmed=['V_20']` got `E_133:confirmed=['V_28']` / L3: exp `E_133:confirmed=['V_143']` got `[]` | L1:mismatched_evidence_or_value, L2:mismatched_evidence_or_value, L3:missed_recognition |
| `E_134` | `symptom/C` | `dermatological_allergic` | How intense is the pain caused by the rash? | FAIL | PASS | PASS | L1: exp `E_134:confirmed=8` got `E_53:unknown=None` | L1:mismatched_evidence_or_value |
| `E_135` | `symptom/C` | `dermatological_allergic` | Is the lesion (or are the lesions) larger than 1cm? | PASS | PASS | PASS | Match (`E_135:confirmed=V_10`) | — |
| `E_136` | `symptom/C` | `dermatological_allergic` | How severe is the itching? | PASS | PASS | PASS | Match (`E_136:confirmed=2`) | — |
| `E_137` | `antecedent/B` | `constitutional_systemic` | Have you ever had surgery to remove lymph nodes? | PASS | PASS | PASS | Match (`E_137:confirmed=True`) | — |
| `E_138` | `antecedent/B` | `musculoskeletal` | Do you suffer from fibromyalgia? | PASS | PASS | FAIL | L3: exp `E_138:confirmed=True` got `E_138:confirmed=True; E_81:confirmed=True` | L3:spurious_extra_match |
| `E_139` | `antecedent/B` | `cardiovascular` | Do you have a known heart defect? | PASS | PASS | PASS | Match (`E_139:confirmed=True`) | — |
| `E_140` | `symptom/B` | `gastrointestinal_hepatic` | Have you recently had stools that were black (like coal)? | PASS | PASS | PASS | Match (`E_140:confirmed=True`) | — |
| `E_141` | `antecedent/B` | `genitourinary_reproductive` | Did you have your first menstrual period before the age of 12? | PASS | PASS | PASS | Match (`E_141:confirmed=True`) | — |
| `E_142` | `antecedent/B` | `respiratory_ent` | Does your mother suffer from asthma? | FAIL | PASS | PASS | L1: exp `E_142:confirmed=True` got `[]` | L1:missed_recognition |
| `E_143` | `antecedent/B` | `exposure_lifestyle_history` | Do you exercise regularly, 4 times per week or more? | PASS | PASS | PASS | Match (`E_143:confirmed=True`) | — |
| `E_144` | `symptom/B` | `musculoskeletal` | Do you have diffuse (widespread) muscle pain? | PASS | PASS | PASS | Match (`E_144:confirmed=True`) | — |
| `E_145` | `symptom/B` | `genitourinary_reproductive` | Do you have very abundant or very long menstruation periods? | PASS | PASS | PASS | Match (`E_145:confirmed=True`) | — |
| `E_146` | `antecedent/B` | `cardiovascular` | Are you taking any new oral anticoagulants ((NOACs)? | PASS | PASS | PASS | Match (`E_146:confirmed=True`) | — |
| `E_147` | `antecedent/B` | `neurological_psychiatric` | Have you been treated in hospital recently for nausea, agitation, intoxication or aggressive behavior and received medication via an intravenous or intramuscular route? | PASS | PASS | PASS | Match (`E_147:confirmed=True`) | — |
| `E_148` | `symptom/B` | `gastrointestinal_hepatic` | Are you feeling nauseous or do you feel like vomiting? | FAIL | PASS | PASS | L1: exp `E_148:confirmed=True` got `[]` | L1:missed_recognition |
| `E_149` | `antecedent/B` | `cardiovascular` | Do you take a calcium channel blockers (medication)? | PASS | PASS | PASS | Match (`E_149:confirmed=True`) | — |
| `E_150` | `symptom/B` | `gastrointestinal_hepatic` | Have you been able to pass stools or gas since your symptoms increased? | FAIL | PASS | PASS | L1: exp `E_150:confirmed=True` got `[]` | L1:missed_recognition |
| `E_151` | `symptom/B` | `dermatological_allergic` | Do you have swelling in one or more areas of your body? | FAIL | PASS | PASS | L1: exp `E_151:confirmed=True` got `[]` | L1:missed_recognition |
| `E_152` | `symptom/M` | `dermatological_allergic` | Where is the swelling located? | FAIL | FAIL | FAIL | L1: exp `E_152:confirmed=['V_34', 'V_35']` got `[]` / L2: exp `E_152:confirmed=['V_108', 'V_117']` got `E_152:confirmed=['V_108']` / L3: exp `E_152:confirmed=['V_34', 'V_35']` got `[]` | L1:missed_recognition, L2:mismatched_evidence_or_value, L3:missed_recognition |
| `E_153` | `antecedent/B` | `musculoskeletal` | Are you being treated for osteoporosis? | PASS | PASS | PASS | Match (`E_153:confirmed=True`) | — |
| `E_154` | `symptom/B` | `constitutional_systemic` | Is your skin much paler than usual? | PASS | PASS | PASS | Match (`E_154:confirmed=True`) | — |
| `E_155` | `symptom/B` | `cardiovascular` | Do you feel your heart is beating fast (racing), irregularly (missing a beat) or do you feel palpitations? | PASS | PASS | PASS | Match (`E_155:confirmed=True`) | — |
| `E_156` | `symptom/B` | `neurological_psychiatric` | Have you had weakness or paralysis on one side of the face, which may still be present or completely resolved? | FAIL | PASS | PASS | L1: exp `E_156:confirmed=True` got `[]` | L1:missed_recognition |
| `E_157` | `symptom/B` | `neurological_psychiatric` | Have you recently had numbness, loss of sensation or tingling, in both arms and legs and around your mouth? | FAIL | PASS | PASS | L1: exp `E_157:confirmed=True` got `E_84:confirmed=True` | L1:mismatched_evidence_or_value |
| `E_158` | `antecedent/B` | `constitutional_systemic` | Were you diagnosed with endocrine disease or a hormone dysfunction? | PASS | PASS | PASS | Match (`E_158:confirmed=True`) | — |
| `E_159` | `symptom/B` | `cardiovascular` | Did you lose consciousness? | PASS | PASS | PASS | Match (`E_159:confirmed=True`) | — |
| `E_160` | `antecedent/B` | `exposure_lifestyle_history` | Were you born prematurely or did you suffer any complication at birth? | PASS | PASS | PASS | Match (`E_160:confirmed=True`) | — |
| `E_161` | `symptom/B` | `gastrointestinal_hepatic` | Have you recently had a loss of appetite or do you get full more quickly then usually? | FAIL | FAIL | PASS | L1: exp `E_161:confirmed=True` got `[]` / L2: exp `E_161:confirmed=True` got `E_161:confirmed=True; E_32:confirmed=True` | L1:missed_recognition, L2:spurious_extra_match |
| `E_162` | `symptom/B` | `constitutional_systemic` | Have you had an involuntary weight loss over the last 3 months? | FAIL | PASS | PASS | L1: exp `E_162:confirmed=True` got `E_162:confirmed=False` | L1:mismatched_evidence_or_value |
| `E_163` | `symptom/B` | `genitourinary_reproductive` | Have you had any vaginal discharge? | FAIL | PASS | PASS | L1: exp `E_163:confirmed=True` got `[]` | L1:missed_recognition |
| `E_164` | `symptom/B` | `cardiovascular` | Do you feel your heart is beating very irregularly or in a disorganized pattern? | FAIL | PASS | PASS | L1: exp `E_164:confirmed=True` got `E_155:confirmed=True` | L1:mismatched_evidence_or_value |
| `E_165` | `antecedent/B` | `respiratory_ent` | Have any of your family members ever had a pneumothorax? | FAIL | PASS | PASS | L1: exp `E_165:confirmed=True` got `[]` | L1:missed_recognition |
| `E_166` | `symptom/B` | `respiratory_ent` | Did you vomit after coughing? | PASS | PASS | PASS | Match (`E_166:confirmed=True`) | — |
| `E_167` | `antecedent/B` | `genitourinary_reproductive` | Do you think you are pregnant or are you currently pregnant? | PASS | PASS | PASS | Match (`E_167:confirmed=True`) | — |
| `E_168` | `symptom/B` | `neurological_psychiatric` | Do you have trouble keeping your tongue in your mouth? | PASS | FAIL | PASS | L2: exp `E_168:confirmed=True` got `[]` | L2:missed_recognition |
| `E_169` | `symptom/B` | `dermatological_allergic` | Is your nose or the back of your throat itchy? | PASS | PASS | PASS | Match (`E_169:confirmed=True`) | — |
| `E_170` | `symptom/B` | `ophthalmologic` | Do you have severe itching in one or both eyes? | PASS | PASS | PASS | Match (`E_170:confirmed=True`) | — |
| `E_171` | `symptom/B` | `neurological_psychiatric` | Do you feel like you are detached from your own body or your surroundings? | PASS | PASS | PASS | Match (`E_171:confirmed=True`) | — |
| `E_172` | `symptom/B` | `ophthalmologic` | Do you have a hard time opening/raising one or both eyelids? | PASS | PASS | PASS | Match (`E_172:confirmed=True`) | — |
| `E_173` | `symptom/B` | `gastrointestinal_hepatic` | Do you have a burning sensation that starts in your stomach then goes up into your throat, and can be associated with a bitter taste in your mouth? | PASS | PASS | PASS | Match (`E_173:confirmed=True`) | — |
| `E_174` | `symptom/B` | `constitutional_systemic` | Have you been unintentionally losing weight or have you lost your appetite? | FAIL | PASS | PASS | L1: exp `E_174:confirmed=True` got `[]` | L1:missed_recognition |
| `E_175` | `symptom/B` | `constitutional_systemic` | Have you noticed any new fatigue, generalized and vague discomfort, diffuse (widespread) muscle aches or a change in your general well-being related to your consultation today? | FAIL | FAIL | PASS | L1: exp `E_175:confirmed=True` got `E_53:confirmed=True; E_89:confirmed=True` / L2: exp `E_175:confirmed=True` got `E_144:confirmed=True; E_175:confirmed=True` | L1:mismatched_evidence_or_value, L2:spurious_extra_match |
| `E_176` | `symptom/B` | `neurological_psychiatric` | Did you previously, or do you currently, have any weakness/paralysis in one or more of your limbs or in your face? | FAIL | PASS | PASS | L1: exp `E_176:confirmed=True` got `[]` | L1:missed_recognition |
| `E_177` | `symptom/B` | `neurological_psychiatric` | Do you currently, or did you ever, have numbness, loss of sensitivity or tingling anywhere on your body? | FAIL | PASS | PASS | L1: exp `E_177:confirmed=True` got `[]` | L1:missed_recognition |
| `E_178` | `symptom/B` | `constitutional_systemic` | Have you noticed any unusual bleeding or bruising related to your consultation today? | FAIL | PASS | PASS | L1: exp `E_178:confirmed=True` got `[]` | L1:missed_recognition |
| `E_179` | `symptom/B` | `gastrointestinal_hepatic` | Have you noticed light red blood or blood clots in your stool? | PASS | PASS | FAIL | L3: exp `E_179:confirmed=True` got `E_179:confirmed=True; E_45:confirmed=True` | L3:spurious_extra_match |
| `E_180` | `symptom/B` | `ophthalmologic` | Are you unable to control the direction of your eyes? | PASS | PASS | PASS | Match (`E_180:confirmed=True`) | — |
| `E_181` | `symptom/B` | `respiratory_ent` | Do you have nasal congestion or a clear runny nose? | PASS | PASS | PASS | Match (`E_181:confirmed=True`) | — |
| `E_182` | `symptom/B` | `respiratory_ent` | Do you have greenish or yellowish nasal discharge? | PASS | PASS | PASS | Match (`E_182:confirmed=True`) | — |
| `E_183` | `antecedent/B` | `exposure_lifestyle_history` | Do you live in a rural area? | PASS | PASS | PASS | Match (`E_183:confirmed=True`) | — |
| `E_184` | `antecedent/B` | `cardiovascular` | Do you take medication that dilates your blood vessels? | PASS | PASS | PASS | Match (`E_184:confirmed=True`) | — |
| `E_185` | `antecedent/B` | `neurological_psychiatric` | Have you ever had a head trauma? | PASS | PASS | PASS | Match (`E_185:confirmed=True`) | — |
| `E_186` | `antecedent/B` | `respiratory_ent` | Have you ever been diagnosed with obstructive sleep apnea (OSA)? | PASS | PASS | PASS | Match (`E_186:confirmed=True`) | — |
| `E_187` | `antecedent/B` | `dermatological_allergic` | Did you eat dark-fleshed fish (such as tuna) or Swiss cheese before the reaction occurred? | PASS | PASS | PASS | Match (`E_187:confirmed=True`) | — |
| `E_188` | `symptom/B` | `gastrointestinal_hepatic` | Do you have pale stools and dark urine? | FAIL | PASS | PASS | L1: exp `E_188:confirmed=True` got `E_140:confirmed=True; E_188:confirmed=True` | L1:spurious_extra_match |
| `E_189` | `antecedent/B` | `constitutional_systemic` | Have you had sexual intercourse with an HIV-positive partner in the past 12 months? | PASS | PASS | PASS | Match (`E_189:confirmed=True`) | — |
| `E_190` | `symptom/B` | `gastrointestinal_hepatic` | Have you noticed that you produce more saliva than usual? | PASS | PASS | PASS | Match (`E_190:confirmed=True`) | — |
| `E_191` | `antecedent/B` | `exposure_lifestyle_history` | Are you a former smoker? | PASS | PASS | PASS | Match (`E_191:confirmed=True`) | — |
| `E_192` | `symptom/B` | `musculoskeletal` | Do you feel that muscle spasms or soreness in your neck are keeping you from turning your head to one side? | PASS | PASS | PASS | Match (`E_192:confirmed=True`) | — |
| `E_193` | `symptom/B` | `neurological_psychiatric` | Do you have annoying muscle spasms in your face, neck or any other part of your body? | PASS | PASS | FAIL | L3: exp `E_193:confirmed=True` got `E_192:confirmed=True; E_193:confirmed=True` | L3:spurious_extra_match |
| `E_194` | `symptom/B` | `respiratory_ent` | Have you noticed a high pitched sound when breathing in? | PASS | PASS | PASS | Match (`E_194:confirmed=True`) | — |
| `E_195` | `antecedent/B` | `exposure_lifestyle_history` | Do you live in the suburbs? | PASS | PASS | PASS | Match (`E_195:confirmed=True`) | — |
| `E_196` | `antecedent/B` | `exposure_lifestyle_history` | Have you had surgery within the last month? | PASS | PASS | PASS | Match (`E_196:confirmed=True`) | — |
| `E_197` | `antecedent/B` | `genitourinary_reproductive` | Do you have a known kidney problem resulting in an inability to retain proteins? | PASS | PASS | PASS | Match (`E_197:confirmed=True`) | — |
| `E_198` | `antecedent/B` | `exposure_lifestyle_history` | Do you work in agriculture? | PASS | PASS | PASS | Match (`E_198:confirmed=True`) | — |
| `E_199` | `antecedent/B` | `exposure_lifestyle_history` | Do you work in construction? | PASS | PASS | PASS | Match (`E_199:confirmed=True`) | — |
| `E_200` | `antecedent/B` | `exposure_lifestyle_history` | Do you work in the mining sector? | PASS | PASS | PASS | Match (`E_200:confirmed=True`) | — |
| `E_201` | `symptom/B` | `respiratory_ent` | Do you have a cough? | FAIL | PASS | PASS | L1: exp `E_201:confirmed=True` got `[]` | L1:missed_recognition |
| `E_202` | `symptom/B` | `respiratory_ent` | Does the person have a whooping cough? | FAIL | PASS | PASS | L1: exp `E_202:confirmed=True` got `[]` | L1:missed_recognition |
| `E_203` | `symptom/B` | `respiratory_ent` | Do you have intense coughing fits? | FAIL | PASS | PASS | L1: exp `E_203:confirmed=True` got `[]` | L1:missed_recognition |
| `E_204` | `antecedent/C` | `exposure_lifestyle_history` | Have you traveled out of the country in the last 4 weeks? | PASS | PASS | PASS | Match (`E_204:confirmed=V_10`) | — |
| `E_205` | `symptom/B` | `musculoskeletal` | Do you suddenly have difficulty or an inability to open your mouth or have jaw pain when opening it? | PASS | PASS | PASS | Match (`E_205:confirmed=True`) | — |
| `E_206` | `symptom/B` | `dermatological_allergic` | Do you have painful mouth ulcers or sores? | PASS | PASS | PASS | Match (`E_206:confirmed=True`) | — |
| `E_207` | `antecedent/B` | `exposure_lifestyle_history` | Do you live in in a big city? | PASS | PASS | PASS | Match (`E_207:confirmed=True`) | — |
| `E_208` | `antecedent/B` | `constitutional_systemic` | Is your BMI less than 18.5, or are you underweight? | PASS | PASS | PASS | Match (`E_208:confirmed=True`) | — |
| `E_209` | `antecedent/B` | `exposure_lifestyle_history` | Are your vaccinations up to date? | FAIL | PASS | PASS | L1: exp `E_209:confirmed=True` got `E_209:confirmed=False` | L1:mismatched_evidence_or_value |
| `E_210` | `symptom/B` | `gastrointestinal_hepatic` | Have you recently thrown up blood or something resembling coffee beans? | PASS | PASS | PASS | Match (`E_210:confirmed=True`) | — |
| `E_211` | `symptom/B` | `gastrointestinal_hepatic` | Have you vomited several times or have you made several efforts to vomit? | PASS | PASS | PASS | Match (`E_211:confirmed=True`) | — |
| `E_212` | `symptom/B` | `respiratory_ent` | Have you noticed that the tone of your voice has become deeper, softer or hoarse? | PASS | PASS | PASS | Match (`E_212:confirmed=True`) | — |
| `E_213` | `antecedent/B` | `exposure_lifestyle_history` | Have you recently taken decongestants or other substances that may have stimulant effects? | PASS | PASS | PASS | Match (`E_213:confirmed=True`) | — |
| `E_214` | `symptom/B` | `respiratory_ent` | Have you noticed a wheezing sound when you exhale? | PASS | PASS | PASS | Match (`E_214:confirmed=True`) | — |
| `E_215` | `symptom/B` | `gastrointestinal_hepatic` | Do you have symptoms that get worse after eating? | PASS | PASS | PASS | Match (`E_215:confirmed=True`) | — |
| `E_216` | `symptom/B` | `musculoskeletal` | Do you have pain that is increased with movement? | FAIL | PASS | PASS | L1: exp `E_216:confirmed=True` got `[]` | L1:missed_recognition |
| `E_217` | `symptom/B` | `cardiovascular` | Are your symptoms worse when lying down and alleviated while sitting up? | PASS | PASS | PASS | Match (`E_217:confirmed=True`) | — |
| `E_218` | `symptom/B` | `cardiovascular` | Do you have symptoms that are increased with physical exertion but alleviated with rest? | FAIL | PASS | PASS | L1: exp `E_218:confirmed=True` got `[]` | L1:missed_recognition |
| `E_219` | `symptom/B` | `respiratory_ent` | Are your symptoms more prominent at night? | FAIL | PASS | PASS | L1: exp `E_219:confirmed=True` got `[]` | L1:missed_recognition |
| `E_220` | `symptom/B` | `respiratory_ent` | Do you have pain that is increased when you breathe in deeply? | PASS | PASS | PASS | Match (`E_220:confirmed=True`) | — |
| `E_221` | `symptom/B` | `musculoskeletal` | Are the symptoms or pain increased with coughing, with an effort like lifting a weight or from forcing a bowel movement? | PASS | PASS | FAIL | L3: exp `E_221:confirmed=True` got `E_201:confirmed=True; E_221:confirmed=True` | L3:spurious_extra_match |
| `E_222` | `antecedent/B` | `exposure_lifestyle_history` | Are you exposed to secondhand cigarette smoke on a daily basis? | FAIL | PASS | PASS | L1: exp `E_222:confirmed=True` got `[]` | L1:missed_recognition |
| `E_223` | `antecedent/B` | `gastrointestinal_hepatic` | Are there members of your family who have been diagnosed with pancreatic cancer? | PASS | PASS | PASS | Match (`E_223:confirmed=True`) | — |
| `E_224` | `antecedent/B` | `respiratory_ent` | Do you have family members who have had lung cancer? | PASS | PASS | PASS | Match (`E_224:confirmed=True`) | — |
| `E_225` | `antecedent/B` | `cardiovascular` | Do you have close family members who had a cardiovascular disease problem before the age of 50? | PASS | PASS | PASS | Match (`E_225:confirmed=True`) | — |
| `E_226` | `antecedent/B` | `dermatological_allergic` | Are you more likely to develop common allergies than the general population? | PASS | PASS | PASS | Match (`E_226:confirmed=True`) | — |
| `E_227` | `antecedent/B` | `constitutional_systemic` | Are you immunosuppressed? | PASS | PASS | PASS | Match (`E_227:confirmed=True`) | — |
