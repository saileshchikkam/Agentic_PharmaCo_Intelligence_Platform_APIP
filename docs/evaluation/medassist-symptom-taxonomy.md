# MedAssist Systematic Symptom & Antecedent Taxonomy (v3)

- **Total DDXPlus Schema Definitions Audited:** `223`
- **Supported Active Fields:** `218` (`110` Symptoms + `108` Antecedents; `203` Boolean `B`, `15` Categorical/Multi-Choice `C`/`M`)
- **Quarantined Fields (Strictly Excluded):** `E_118, E_123, E_37, E_69, E_87`
- **Tracked Out-of-Schema Common Symptoms:** `8` categories across 3 English styles
- **Tracked Ambiguous Expressions:** `12` patterns

## Coverage Across Human Body Systems

| Body System | Symptoms | Antecedents | Total Active |
| --- | ---: | ---: | ---: |
| Respiratory, Airway & ENT (`respiratory_ent`) | 21 | 19 | 40 |
| Cardiovascular & Circulatory (`cardiovascular`) | 11 | 14 | 25 |
| Neurological, Sensory & Psychiatric (`neurological_psychiatric`) | 16 | 11 | 27 |
| Gastrointestinal & Hepatobiliary (`gastrointestinal_hepatic`) | 15 | 6 | 21 |
| Dermatological, Mucosa & Allergic (`dermatological_allergic`) | 14 | 4 | 18 |
| Musculoskeletal & Pain (`musculoskeletal`) | 13 | 3 | 16 |
| Genitourinary, Renal & Obstetric (`genitourinary_reproductive`) | 2 | 7 | 9 |
| Ophthalmologic (Eye & Vision) (`ophthalmologic`) | 6 | 0 | 6 |
| Constitutional, Endocrine, Hematology & Infectious (`constitutional_systemic`) | 12 | 14 | 26 |
| Exposures, Habits, Medications & Living Context (`exposure_lifestyle_history`) | 0 | 30 | 30 |

## Coverage Boundaries
- Unsupported symptoms (e.g., tinnitus, chronic hiccups, hair loss, dental molar pain, primary insomnia, halitosis, brittle nails, nocturnal calf cramps) remain explicitly classified as unsupported out-of-schema items without forced mapping into unrelated evidence IDs.
- Partially supported temporal/quantitative qualifiers and unmapped details are retained cleanly in narrative context.
