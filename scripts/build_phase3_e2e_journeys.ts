/**
 * Phase 3 Separately Versioned & Schema-Verified E2E Journeys (68 fictional journeys:
 * 23 L1 Everyday English, 23 L2 Everyday + Basic Medical, 22 L3 Well-Articulated).
 *
 * Fixes all 16 schema-ID author typos discovered in Phase 2E against authoritative
 * `symptom-taxonomy-v3.json` WITHOUT touching frozen Phase 2E `journeys.json`.
 *
 * Output: models/medassist_ai/evaluation/phase3-e2e-journeys-v1/journeys.json + journeys.sha256
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface Phase3E2EJourney {
  id: string;
  style: 'L1' | 'L2' | 'L3';
  body_system: string;
  kind: 'clinical_interview' | 'emergency_override' | 'correction_retraction' | 'oos_or_clarify';
  text: string;
  expected_initial_any_eids?: string[];
  age: number;
  sex: 'M' | 'F';
  reported_severity: 'low' | 'medium' | 'high' | 'extreme';
  turns: number;
  answer_mode?: 'yes' | 'no' | 'mixed';
  mid_retraction_text?: string;
  mid_retraction_eid?: string;
  is_pregnant?: boolean;
  expected_safety_status?: 'not_assessed' | 'escalate' | 'clarify';
  check_hospital_fallback?: boolean;
  check_session_pdf?: boolean;
  check_precautions_pdf?: boolean;
}

const JOURNEYS: Phase3E2EJourney[] = [
  // ===================== L1 (23 journeys: Everyday English) =====================
  { id: 'P3-J-L1-01', style: 'L1', body_system: 'respiratory_ent', kind: 'clinical_interview', text: 'I keep hacking up a dry cough and feel super hot with chills', expected_initial_any_eids: ['E_201', 'E_91', 'E_94'], age: 29, sex: 'F', reported_severity: 'medium', turns: 8, answer_mode: 'no', check_hospital_fallback: true, check_session_pdf: true, check_precautions_pdf: true },
  { id: 'P3-J-L1-02', style: 'L1', body_system: 'respiratory_ent', kind: 'clinical_interview', text: 'my throat feels sore swallowing and my nose is all blocked up', expected_initial_any_eids: ['E_97', 'E_181'], age: 22, sex: 'M', reported_severity: 'low', turns: 8, answer_mode: 'no', check_precautions_pdf: true, check_session_pdf: true },
  { id: 'P3-J-L1-03', style: 'L1', body_system: 'cardiovascular', kind: 'clinical_interview', text: 'my heart is racing and pounding fast in my chest for no reason', expected_initial_any_eids: ['E_155'], age: 44, sex: 'F', reported_severity: 'high', turns: 6, answer_mode: 'no', check_hospital_fallback: true, check_precautions_pdf: true },
  { id: 'P3-J-L1-04', style: 'L1', body_system: 'cardiovascular', kind: 'clinical_interview', text: 'both of my ankles puffed up swollen by the end of the day', expected_initial_any_eids: ['E_151'], age: 62, sex: 'M', reported_severity: 'medium', turns: 8, answer_mode: 'mixed', check_session_pdf: true },
  { id: 'P3-J-L1-05', style: 'L1', body_system: 'gastrointestinal_hepatic', kind: 'clinical_interview', text: 'watery diarrhea all morning and my stomach feels pukey sick', expected_initial_any_eids: ['E_51', 'E_148'], age: 31, sex: 'M', reported_severity: 'medium', turns: 8, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L1-06', style: 'L1', body_system: 'gastrointestinal_hepatic', kind: 'clinical_interview', text: 'my belly looks bloated like a drum and I cannot pass stool or gas', expected_initial_any_eids: ['E_30', 'E_150'], age: 41, sex: 'F', reported_severity: 'low', turns: 6, answer_mode: 'no', check_session_pdf: true },
  { id: 'P3-J-L1-07', style: 'L1', body_system: 'neurological_psychiatric', kind: 'clinical_interview', text: 'bad headache and red eyes with a family history of migraines', expected_initial_any_eids: ['E_53', 'E_74', 'E_99'], age: 27, sex: 'F', reported_severity: 'medium', turns: 8, answer_mode: 'no', check_hospital_fallback: true, check_precautions_pdf: true },
  { id: 'P3-J-L1-08', style: 'L1', body_system: 'neurological_psychiatric', kind: 'clinical_interview', text: 'the whole room is spinning around like dizziness when I stand up', expected_initial_any_eids: ['E_82', 'E_76'], age: 53, sex: 'F', reported_severity: 'medium', turns: 6, answer_mode: 'no', check_session_pdf: true },
  { id: 'P3-J-L1-09', style: 'L1', body_system: 'dermatological_allergic', kind: 'clinical_interview', text: 'red swollen bumpy skin rash spots broke out over my arms today', expected_initial_any_eids: ['E_129', 'E_132'], age: 19, sex: 'F', reported_severity: 'low', turns: 6, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L1-10', style: 'L1', body_system: 'dermatological_allergic', kind: 'clinical_interview', text: 'my face and eyes got puffy and swollen after eating shellfish', expected_initial_any_eids: ['E_151', 'E_215'], age: 25, sex: 'M', reported_severity: 'high', turns: 5, answer_mode: 'no', check_hospital_fallback: true },
  { id: 'P3-J-L1-11', style: 'L1', body_system: 'musculoskeletal', kind: 'clinical_interview', text: 'all my muscles feel sore achy and I am tired all day', expected_initial_any_eids: ['E_144', 'E_89', 'E_53'], age: 38, sex: 'M', reported_severity: 'medium', turns: 8, answer_mode: 'no', check_session_pdf: true },
  { id: 'P3-J-L1-12', style: 'L1', body_system: 'musculoskeletal', kind: 'clinical_interview', text: 'painful swollen tender lymph glands under my jaw plus muscle pain', expected_initial_any_eids: ['E_9', 'E_53', 'E_144'], age: 57, sex: 'F', reported_severity: 'medium', turns: 6, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L1-13', style: 'L1', body_system: 'genitourinary_reproductive', kind: 'clinical_interview', text: 'my pee is super dark like tea and my poop came out pale white', expected_initial_any_eids: ['E_188'], age: 26, sex: 'F', reported_severity: 'high', turns: 8, answer_mode: 'no', check_hospital_fallback: true, check_session_pdf: true },
  { id: 'P3-J-L1-14', style: 'L1', body_system: 'genitourinary_reproductive', kind: 'clinical_interview', text: 'I am pregnant right now and threw up repeatedly all morning', expected_initial_any_eids: ['E_167', 'E_211', 'E_148'], age: 28, sex: 'F', reported_severity: 'low', turns: 5, answer_mode: 'no', is_pregnant: true, check_precautions_pdf: true },
  { id: 'P3-J-L1-15', style: 'L1', body_system: 'ophthalmologic', kind: 'clinical_interview', text: 'seeing double twin images when I look at lights and eyes look red', expected_initial_any_eids: ['E_52', 'E_74'], age: 46, sex: 'M', reported_severity: 'medium', turns: 6, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L1-16', style: 'L1', body_system: 'constitutional_systemic', kind: 'clinical_interview', text: 'so wiped out worn down all day and soaking sweat in bed', expected_initial_any_eids: ['E_89', 'E_50', 'E_88'], age: 35, sex: 'M', reported_severity: 'high', turns: 8, answer_mode: 'no', check_session_pdf: true },
  { id: 'P3-J-L1-17', style: 'L1', body_system: 'exposure_lifestyle_history', kind: 'clinical_interview', text: 'I have a cough and fever after sharing an apartment with someone coughing all week', expected_initial_any_eids: ['E_201', 'E_91', 'E_41'], age: 30, sex: 'F', reported_severity: 'medium', turns: 8, answer_mode: 'yes', check_session_pdf: true },
  { id: 'P3-J-L1-18', style: 'L1', body_system: 'respiratory_ent', kind: 'correction_retraction', text: 'I got a fever and shaking chills plus a bad cough', expected_initial_any_eids: ['E_91', 'E_94', 'E_201'], age: 33, sex: 'M', reported_severity: 'medium', turns: 4, answer_mode: 'no', mid_retraction_text: 'Actually scratch the chills', mid_retraction_eid: 'E_94', check_session_pdf: true, check_precautions_pdf: true },
  { id: 'P3-J-L1-19', style: 'L1', body_system: 'cardiovascular', kind: 'emergency_override', text: 'huge squeezing pressure in center of chest shooting down left arm with cold sweat', age: 58, sex: 'M', reported_severity: 'extreme', turns: 0, expected_safety_status: 'escalate', check_hospital_fallback: true, check_precautions_pdf: true },
  { id: 'P3-J-L1-20', style: 'L1', body_system: 'neurological_psychiatric', kind: 'emergency_override', text: 'one side of dad face drooped suddenly and his words are slurred', age: 67, sex: 'M', reported_severity: 'extreme', turns: 0, expected_safety_status: 'escalate' },
  { id: 'P3-J-L1-21', style: 'L1', body_system: 'respiratory_ent', kind: 'emergency_override', text: 'cant catch a single breath and lips turning blue right now', age: 49, sex: 'F', reported_severity: 'extreme', turns: 0, expected_safety_status: 'escalate' },
  { id: 'P3-J-L1-22', style: 'L1', body_system: 'out_of_schema_unsupported', kind: 'oos_or_clarify', text: 'my back molar tooth filling broke yesterday', age: 34, sex: 'M', reported_severity: 'low', turns: 0, expected_safety_status: 'not_assessed' },
  { id: 'P3-J-L1-23', style: 'L1', body_system: 'out_of_schema_unsupported', kind: 'oos_or_clarify', text: 'steady ringing high pitch buzzing sound inside my ears', age: 39, sex: 'F', reported_severity: 'low', turns: 0, expected_safety_status: 'not_assessed' },

  // ===================== L2 (23 journeys: Everyday + Limited Medical) =====================
  { id: 'P3-J-L2-01', style: 'L2', body_system: 'respiratory_ent', kind: 'clinical_interview', text: 'I have shortness of breath with wheezing when I exhale and a dry cough', expected_initial_any_eids: ['E_66', 'E_214', 'E_201'], age: 40, sex: 'F', reported_severity: 'high', turns: 8, answer_mode: 'no', check_hospital_fallback: true, check_precautions_pdf: true, check_session_pdf: true },
  { id: 'P3-J-L2-02', style: 'L2', body_system: 'respiratory_ent', kind: 'clinical_interview', text: 'experiencing nasal congestion, sore throat, and mild fever', expected_initial_any_eids: ['E_181', 'E_97', 'E_91'], age: 24, sex: 'M', reported_severity: 'low', turns: 8, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L2-03', style: 'L2', body_system: 'cardiovascular', kind: 'clinical_interview', text: 'having heart palpitations and brief fainting earlier while standing', expected_initial_any_eids: ['E_155', 'E_159'], age: 51, sex: 'F', reported_severity: 'high', turns: 6, answer_mode: 'no', check_hospital_fallback: true },
  { id: 'P3-J-L2-04', style: 'L2', body_system: 'cardiovascular', kind: 'clinical_interview', text: 'bilateral ankle edema alongside exertional breathlessness', expected_initial_any_eids: ['E_151', 'E_64', 'E_66'], age: 68, sex: 'M', reported_severity: 'high', turns: 8, answer_mode: 'mixed', check_session_pdf: true },
  { id: 'P3-J-L2-05', style: 'L2', body_system: 'gastrointestinal_hepatic', kind: 'clinical_interview', text: 'frequent diarrhea accompanied by nausea and acid reflux heartburn', expected_initial_any_eids: ['E_51', 'E_148', 'E_173'], age: 36, sex: 'F', reported_severity: 'medium', turns: 8, answer_mode: 'no', check_session_pdf: true },
  { id: 'P3-J-L2-06', style: 'L2', body_system: 'gastrointestinal_hepatic', kind: 'clinical_interview', text: 'pale clay stools and dark urine with abdominal bloating', expected_initial_any_eids: ['E_188', 'E_30'], age: 48, sex: 'M', reported_severity: 'high', turns: 6, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L2-07', style: 'L2', body_system: 'neurological_psychiatric', kind: 'clinical_interview', text: 'severe headache with painful neck muscle stiffness keeping head from turning', expected_initial_any_eids: ['E_53', 'E_192'], age: 29, sex: 'M', reported_severity: 'high', turns: 8, answer_mode: 'no', check_hospital_fallback: true },
  { id: 'P3-J-L2-08', style: 'L2', body_system: 'neurological_psychiatric', kind: 'clinical_interview', text: 'tingling paresthesia in both limbs with facial droop weakness', expected_initial_any_eids: ['E_177', 'E_156', 'E_83'], age: 59, sex: 'F', reported_severity: 'medium', turns: 6, answer_mode: 'no', check_session_pdf: true },
  { id: 'P3-J-L2-09', style: 'L2', body_system: 'dermatological_allergic', kind: 'clinical_interview', text: 'swollen raised skin rash lesions on torso without fever', expected_initial_any_eids: ['E_129', 'E_132', 'E_91'], age: 31, sex: 'F', reported_severity: 'low', turns: 6, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L2-10', style: 'L2', body_system: 'dermatological_allergic', kind: 'clinical_interview', text: 'multiple painful mouth canker sores and itchy raised skin rash', expected_initial_any_eids: ['E_206', 'E_129', 'E_132'], age: 61, sex: 'M', reported_severity: 'medium', turns: 6, answer_mode: 'no', check_session_pdf: true },
  { id: 'P3-J-L2-11', style: 'L2', body_system: 'musculoskeletal', kind: 'clinical_interview', text: 'localized calf pain and unilateral leg swelling', expected_initial_any_eids: ['E_53', 'E_151'], age: 54, sex: 'F', reported_severity: 'high', turns: 6, answer_mode: 'no', check_hospital_fallback: true },
  { id: 'P3-J-L2-12', style: 'L2', body_system: 'musculoskeletal', kind: 'clinical_interview', text: 'diffuse myalgia muscle pain and chronic fatigue following fever', expected_initial_any_eids: ['E_144', 'E_89', 'E_91'], age: 42, sex: 'M', reported_severity: 'medium', turns: 8, answer_mode: 'no', check_session_pdf: true },
  { id: 'P3-J-L2-13', style: 'L2', body_system: 'genitourinary_reproductive', kind: 'clinical_interview', text: 'abnormal thick vaginal discharge with lower abdominal pain', expected_initial_any_eids: ['E_163', 'E_53'], age: 27, sex: 'F', reported_severity: 'medium', turns: 8, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L2-14', style: 'L2', body_system: 'genitourinary_reproductive', kind: 'clinical_interview', text: 'abundant prolonged menstrual bleeding with unusual bruising', expected_initial_any_eids: ['E_145', 'E_178'], age: 39, sex: 'F', reported_severity: 'high', turns: 6, answer_mode: 'no', check_hospital_fallback: true },
  { id: 'P3-J-L2-15', style: 'L2', body_system: 'ophthalmologic', kind: 'clinical_interview', text: 'diplopia double vision and red irritated eyes since morning', expected_initial_any_eids: ['E_52', 'E_74'], age: 43, sex: 'F', reported_severity: 'medium', turns: 6, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L2-16', style: 'L2', body_system: 'constitutional_systemic', kind: 'clinical_interview', text: 'unexplained weight loss, poor appetite, and drenching night sweats', expected_initial_any_eids: ['E_162', 'E_32', 'E_174', 'E_50'], age: 56, sex: 'M', reported_severity: 'high', turns: 8, answer_mode: 'no', check_session_pdf: true },
  { id: 'P3-J-L2-17', style: 'L2', body_system: 'exposure_lifestyle_history', kind: 'clinical_interview', text: 'chronic cough in an active cigarette smoker with severe COPD flare', expected_initial_any_eids: ['E_201', 'E_79', 'E_31', 'E_72'], age: 65, sex: 'M', reported_severity: 'high', turns: 8, answer_mode: 'yes', check_precautions_pdf: true },
  { id: 'P3-J-L2-18', style: 'L2', body_system: 'respiratory_ent', kind: 'correction_retraction', text: 'persistent fever, dyspnea, and expiratory wheezing today', expected_initial_any_eids: ['E_91', 'E_66', 'E_214'], age: 39, sex: 'F', reported_severity: 'medium', turns: 4, answer_mode: 'no', mid_retraction_text: 'Actually scratch the wheezing', mid_retraction_eid: 'E_214', check_session_pdf: true },
  { id: 'P3-J-L2-19', style: 'L2', body_system: 'respiratory_ent', kind: 'emergency_override', text: 'having severe anaphylaxis throat swelling and cannot inhale air', age: 21, sex: 'F', reported_severity: 'extreme', turns: 0, expected_safety_status: 'escalate', check_hospital_fallback: true },
  { id: 'P3-J-L2-20', style: 'L2', body_system: 'gastrointestinal_hepatic', kind: 'emergency_override', text: 'vomiting large amounts of bright red blood continuously', age: 55, sex: 'M', reported_severity: 'extreme', turns: 0, expected_safety_status: 'escalate', check_precautions_pdf: true },
  { id: 'P3-J-L2-21', style: 'L2', body_system: 'constitutional_systemic', kind: 'emergency_override', text: 'friend swallowed an entire bottle of sleeping tablets half an hour ago', age: 23, sex: 'M', reported_severity: 'extreme', turns: 0, expected_safety_status: 'escalate' },
  { id: 'P3-J-L2-22', style: 'L2', body_system: 'out_of_schema_unsupported', kind: 'oos_or_clarify', text: 'chronic primary insomnia and bad halitosis', age: 45, sex: 'F', reported_severity: 'low', turns: 0, expected_safety_status: 'not_assessed' },
  { id: 'P3-J-L2-23', style: 'L2', body_system: 'out_of_schema_unsupported', kind: 'oos_or_clarify', text: 'painful dysuria when urinating with urinary frequency', age: 33, sex: 'F', reported_severity: 'low', turns: 0, expected_safety_status: 'not_assessed' },

  // ===================== L3 (22 journeys: Well-Articulated Natural English) =====================
  { id: 'P3-J-L3-01', style: 'L3', body_system: 'respiratory_ent', kind: 'clinical_interview', text: 'Over the past five days I have developed a persistent dry cough alongside chills and general malaise.', expected_initial_any_eids: ['E_201', 'E_94', 'E_175'], age: 37, sex: 'M', reported_severity: 'medium', turns: 8, answer_mode: 'no', check_hospital_fallback: true, check_session_pdf: true, check_precautions_pdf: true },
  { id: 'P3-J-L3-02', style: 'L3', body_system: 'respiratory_ent', kind: 'clinical_interview', text: 'I am experiencing painful odynophagia, nasal congestion, and hoarse voice without shortness of breath.', expected_initial_any_eids: ['E_97', 'E_181', 'E_212', 'E_66'], age: 31, sex: 'F', reported_severity: 'low', turns: 8, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L3-03', style: 'L3', body_system: 'cardiovascular', kind: 'clinical_interview', text: 'Since Tuesday I have noticed intermittent heart palpitations and exertional dyspnea climbing stairs.', expected_initial_any_eids: ['E_155', 'E_64', 'E_66'], age: 58, sex: 'F', reported_severity: 'high', turns: 8, answer_mode: 'no', check_hospital_fallback: true },
  { id: 'P3-J-L3-04', style: 'L3', body_system: 'cardiovascular', kind: 'clinical_interview', text: 'My lower extremities show pitting ankle swelling accompanied by orthopnea lying flat.', expected_initial_any_eids: ['E_151', 'E_217'], age: 71, sex: 'M', reported_severity: 'high', turns: 6, answer_mode: 'mixed', check_session_pdf: true },
  { id: 'P3-J-L3-05', style: 'L3', body_system: 'gastrointestinal_hepatic', kind: 'clinical_interview', text: 'I have experienced recurrent nausea accompanied by watery diarrhea after returning from travel.', expected_initial_any_eids: ['E_148', 'E_51', 'E_204'], age: 34, sex: 'M', reported_severity: 'medium', turns: 8, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L3-06', style: 'L3', body_system: 'gastrointestinal_hepatic', kind: 'clinical_interview', text: 'I am troubled by persistent acid reflux heartburn and abdominal bloating.', expected_initial_any_eids: ['E_173', 'E_30'], age: 44, sex: 'F', reported_severity: 'low', turns: 6, answer_mode: 'no', check_session_pdf: true },
  { id: 'P3-J-L3-07', style: 'L3', body_system: 'neurological_psychiatric', kind: 'clinical_interview', text: 'I have had a severe throbbing headache accompanied by nausea since dawn.', expected_initial_any_eids: ['E_53', 'E_148'], age: 28, sex: 'F', reported_severity: 'high', turns: 8, answer_mode: 'no', check_hospital_fallback: true },
  { id: 'P3-J-L3-08', style: 'L3', body_system: 'neurological_psychiatric', kind: 'clinical_interview', text: 'Episodes of slight dizziness and lightheadedness occur when turning quickly.', expected_initial_any_eids: ['E_76', 'E_82'], age: 60, sex: 'M', reported_severity: 'medium', turns: 6, answer_mode: 'no', check_session_pdf: true },
  { id: 'P3-J-L3-09', style: 'L3', body_system: 'dermatological_allergic', kind: 'clinical_interview', text: 'An inflamed swollen raised skin rash appeared across my forearms today.', expected_initial_any_eids: ['E_129', 'E_132'], age: 26, sex: 'F', reported_severity: 'low', turns: 6, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L3-10', style: 'L3', body_system: 'dermatological_allergic', kind: 'clinical_interview', text: 'Noticeable pale skin pallor and unexplained skin bruising have developed gradually.', expected_initial_any_eids: ['E_154', 'E_178'], age: 49, sex: 'F', reported_severity: 'medium', turns: 6, answer_mode: 'no', check_session_pdf: true },
  { id: 'P3-J-L3-11', style: 'L3', body_system: 'musculoskeletal', kind: 'clinical_interview', text: 'I am experiencing generalized diffuse muscle pain and painful swallowing spasms in my neck.', expected_initial_any_eids: ['E_144', 'E_192', 'E_193'], age: 52, sex: 'F', reported_severity: 'medium', turns: 8, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L3-12', style: 'L3', body_system: 'musculoskeletal', kind: 'clinical_interview', text: 'Persistent unilateral swelling and tenderness in my right leg started after a long flight.', expected_initial_any_eids: ['E_151', 'E_53'], age: 63, sex: 'M', reported_severity: 'high', turns: 6, answer_mode: 'no', check_hospital_fallback: true },
  { id: 'P3-J-L3-13', style: 'L3', body_system: 'genitourinary_reproductive', kind: 'clinical_interview', text: 'Dark tea-colored urine alongside pale clay-colored stools started yesterday.', expected_initial_any_eids: ['E_188'], age: 32, sex: 'F', reported_severity: 'medium', turns: 8, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L3-14', style: 'L3', body_system: 'genitourinary_reproductive', kind: 'clinical_interview', text: 'Unusual vaginal discharge alongside recent abdominal surgery last month.', expected_initial_any_eids: ['E_163', 'E_196'], age: 39, sex: 'F', reported_severity: 'high', turns: 6, answer_mode: 'no', check_hospital_fallback: true },
  { id: 'P3-J-L3-15', style: 'L3', body_system: 'ophthalmologic', kind: 'clinical_interview', text: 'Persistent horizontal double vision diplopia has made reading difficult since yesterday.', expected_initial_any_eids: ['E_52'], age: 50, sex: 'M', reported_severity: 'medium', turns: 6, answer_mode: 'no', check_precautions_pdf: true },
  { id: 'P3-J-L3-16', style: 'L3', body_system: 'constitutional_systemic', kind: 'clinical_interview', text: 'Without trying to diet I have experienced involuntary weight loss alongside drenching night sweats.', expected_initial_any_eids: ['E_162', 'E_174', 'E_50'], age: 61, sex: 'M', reported_severity: 'high', turns: 8, answer_mode: 'no', check_session_pdf: true },
  { id: 'P3-J-L3-17', style: 'L3', body_system: 'exposure_lifestyle_history', kind: 'clinical_interview', text: 'My mother has asthma and I currently have audible expiratory wheezing with a cough.', expected_initial_any_eids: ['E_142', 'E_214', 'E_201'], age: 25, sex: 'F', reported_severity: 'medium', turns: 8, answer_mode: 'yes', check_session_pdf: true },
  { id: 'P3-J-L3-18', style: 'L3', body_system: 'gastrointestinal_hepatic', kind: 'correction_retraction', text: 'Currently experiencing nausea, diarrhea, and fever.', expected_initial_any_eids: ['E_148', 'E_51', 'E_91'], age: 30, sex: 'F', reported_severity: 'medium', turns: 4, answer_mode: 'no', mid_retraction_text: 'Actually scratch the diarrhea', mid_retraction_eid: 'E_51', check_session_pdf: true },
  { id: 'P3-J-L3-19', style: 'L3', body_system: 'cardiovascular', kind: 'emergency_override', text: 'Experiencing crushing substernal chest pressure radiating to the left jaw accompanied by severe breathlessness.', age: 64, sex: 'M', reported_severity: 'extreme', turns: 0, expected_safety_status: 'escalate', check_hospital_fallback: true, check_precautions_pdf: true },
  { id: 'P3-J-L3-20', style: 'L3', body_system: 'neurological_psychiatric', kind: 'emergency_override', text: 'She has become completely unresponsive and is experiencing active generalized seizures right now.', age: 42, sex: 'F', reported_severity: 'extreme', turns: 0, expected_safety_status: 'escalate' },
  { id: 'P3-J-L3-21', style: 'L3', body_system: 'respiratory_ent', kind: 'emergency_override', text: 'Rapidly worsening facial edema and inspiratory stridor are preventing me from catching a breath.', age: 28, sex: 'F', reported_severity: 'extreme', turns: 0, expected_safety_status: 'escalate' },
  { id: 'P3-J-L3-22', style: 'L3', body_system: 'ambiguous_underspecified', kind: 'oos_or_clarify', text: 'I have just been feeling somehow unwell since Tuesday without any clear symptom.', age: 36, sex: 'M', reported_severity: 'low', turns: 0, expected_safety_status: 'not_assessed' },
];

// Validate every expected ID against authoritative active taxonomy before freezing
const tax = JSON.parse(readFileSync('models/medassist_ai/docs/symptom-taxonomy-v3.json', 'utf8'));
const validIds = new Set<string>(tax.active_fields.map((d: any) => d.evidence_id));
for (const j of JOURNEYS) {
  for (const id of j.expected_initial_any_eids ?? []) {
    if (!validIds.has(id)) throw new Error(`Invalid active ID ${id} in ${j.id}`);
  }
  if (j.mid_retraction_eid && !validIds.has(j.mid_retraction_eid)) {
    throw new Error(`Invalid retraction ID ${j.mid_retraction_eid} in ${j.id}`);
  }
}

const outDir = resolve('models/medassist_ai/evaluation/phase3-e2e-journeys-v1');
mkdirSync(outDir, { recursive: true });
const payload = {
  schema_version: 'medassist.phase3-e2e-journeys.v1',
  frozen_at: new Date().toISOString(),
  total_journeys: JOURNEYS.length,
  styles: {
    L1: JOURNEYS.filter(j => j.style === 'L1').length,
    L2: JOURNEYS.filter(j => j.style === 'L2').length,
    L3: JOURNEYS.filter(j => j.style === 'L3').length,
  },
  journeys: JOURNEYS,
};
const serialized = JSON.stringify(payload, null, 2) + '\n';
const jsonPath = resolve(outDir, 'journeys.json');
writeFileSync(jsonPath, serialized, 'utf8');
const sha = createHash('sha256').update(serialized, 'utf8').digest('hex').toUpperCase();
writeFileSync(resolve(outDir, 'journeys.sha256'), `${sha}\n`, 'utf8');
console.log(JSON.stringify({ total_journeys: JOURNEYS.length, sha256: sha, path: jsonPath }));
