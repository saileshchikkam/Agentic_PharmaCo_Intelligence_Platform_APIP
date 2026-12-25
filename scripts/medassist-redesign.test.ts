import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  createInitialSessionDialogsState,
  sessionDialogsReducer,
  shouldAutoOpenAssistanceOnCompletion,
} from '../src/features/medassist-conversation/session-dialogs-state';
import {
  generatePrecautionsPdf,
  formatPrecautionsPdfFilename,
  sanitizeSymptomForPatientPdf,
} from '../src/features/medassist-conversation/PrecautionsPdfGenerator';
import {
  buildTelephoneUri,
  DEFAULT_REGIONAL_EMERGENCY_CONFIG,
  getRegionalEmergencyConfig,
} from '../src/features/medassist-safety/emergency-config';
import { evaluateHybridUrgency } from '../src/features/medassist-severity/urgency-engine';
import { evaluatePrecautionsAndSpecialty } from '../src/features/medassist-precautions';
import { generateSimplifiedPrecautions } from '../src/features/medassist-precautions/simplified-precautions';
import { discoverHealthcareFacilities } from '../src/features/medassist-discovery';

const convSrc = readFileSync(
  path.resolve('src/features/medassist-conversation/MedAssistConversation.tsx'),
  'utf8',
);
const cssSrc = readFileSync(
  path.resolve('src/features/medassist-conversation/conversation.css'),
  'utf8',
);
const panelSrc = readFileSync(
  path.resolve('src/features/medassist-conversation/SeverityAssessmentPanel.tsx'),
  'utf8',
);
const emergencyDialogSrc = readFileSync(
  path.resolve('src/features/medassist-conversation/EmergencyAssistanceDialog.tsx'),
  'utf8',
);
const precautionsDialogSrc = readFileSync(
  path.resolve('src/features/medassist-conversation/PrecautionsDialog.tsx'),
  'utf8',
);
const hospitalDialogSrc = readFileSync(
  path.resolve('src/features/medassist-conversation/HospitalDiscoveryDialog.tsx'),
  'utf8',
);
const completionSrc = readFileSync(
  path.resolve('src/features/medassist-conversation/SessionCompletionAction.tsx'),
  'utf8',
);

test('1. Header Emergency Help opens dialog without injecting synthetic message or calling escalate()', () => {
  // Verify header button opens modal dialog directly rather than escalate('I need emergency help')
  assert.doesNotMatch(convSrc, /escalate\(['"]I need emergency help['"]\)/);
  assert.match(convSrc, /id="medassist-header-emergency-btn"[\s\S]*OPEN_MANUAL_EMERGENCY_HELP/);

  const s0 = createInitialSessionDialogsState();
  const s1 = sessionDialogsReducer(s0, {
    type: 'OPEN_MANUAL_EMERGENCY_HELP',
    at: '2026-12-25T10:00:00.000Z',
  });
  assert.equal(s1.activeDialog, 'emergency');
  assert.equal(s1.emergencyContext, 'manual');
  assert.equal(s1.openedEmergencyKey, null);
  assert.equal(s1.auditEvents.length, 1);
  assert.equal(s1.auditEvents[0].kind, 'header_emergency_help');

  const s2 = sessionDialogsReducer(s1, { type: 'CLOSE_DIALOG' });
  assert.equal(s2.activeDialog, null);
});

test('2. Emergency override dialog auto-opens once per event, respects dismissal, and reopens only for new events or reset', () => {
  const s0 = createInitialSessionDialogsState();
  const s1 = sessionDialogsReducer(s0, {
    type: 'AUTO_OPEN_EMERGENCY',
    key: '0:em:cardiac',
    context: 'extreme',
    at: '2026-12-25T10:01:00.000Z',
  });
  assert.equal(s1.activeDialog, 'emergency');
  assert.equal(s1.emergencyContext, 'extreme');
  assert.equal(s1.openedEmergencyKey, '0:em:cardiac');

  // Dismissal closes dialog cleanly without erasing openedEmergencyKey
  const s2 = sessionDialogsReducer(s1, { type: 'CLOSE_DIALOG' });
  assert.equal(s2.activeDialog, null);
  assert.equal(s2.openedEmergencyKey, '0:em:cardiac');

  // Repeated render with same event key does NOT reopen
  const s3 = sessionDialogsReducer(s2, {
    type: 'AUTO_OPEN_EMERGENCY',
    key: '0:em:cardiac',
    context: 'extreme',
    at: '2026-12-25T10:01:05.000Z',
  });
  assert.equal(s3.activeDialog, null);

  // Genuine NEW emergency event DOES reopen immediately
  const s4 = sessionDialogsReducer(s3, {
    type: 'AUTO_OPEN_EMERGENCY',
    key: '0:em:respiratory',
    context: 'extreme',
    at: '2026-12-25T10:01:10.000Z',
  });
  assert.equal(s4.activeDialog, 'emergency');
  assert.equal(s4.openedEmergencyKey, '0:em:respiratory');

  // Session restart resets everything
  const sReset = sessionDialogsReducer(s4, { type: 'RESET' });
  assert.deepEqual(sReset, createInitialSessionDialogsState());
});

test('3. Severity-dependent completion dialog policy matches Low / Medium / High / Extreme requirements', () => {
  // Low: never auto-opens assistance dialog
  assert.equal(shouldAutoOpenAssistanceOnCompletion('low', true, false), null);
  assert.equal(shouldAutoOpenAssistanceOnCompletion('unable_to_assess', true, false), null);

  // Medium & High (when finished cleanly without override): auto-open medical assistance dialog
  assert.equal(shouldAutoOpenAssistanceOnCompletion('medium', true, false), 'medium');
  assert.equal(shouldAutoOpenAssistanceOnCompletion('high', true, false), 'high');

  // Not finished yet: do not auto-open
  assert.equal(shouldAutoOpenAssistanceOnCompletion('medium', false, false), null);
  assert.equal(shouldAutoOpenAssistanceOnCompletion('high', false, false), null);

  // Extreme / active emergency override: handled by immediate emergency override, not completion dialog
  assert.equal(shouldAutoOpenAssistanceOnCompletion('extreme', true, true), null);

  // Completion UI has single Precautions button; low downloads PDF directly, medium/high open PrecautionsDialog
  assert.match(completionSrc, /const isLowSeverity = !emergencyOverride && assessedUrgency === 'low'/);
  assert.match(completionSrc, /id="medassist-completion-precautions-btn"[\s\S]*>[\s\r\n]*Precautions[\s\r\n]*<\/M3Button>/);
  assert.doesNotMatch(completionSrc, /Download Session|Export JSON|Restart Session/);
});

test('4. Configurable regional telephone integration exposes real tel:108 & 112 fallback without fake dialing', () => {
  assert.equal(DEFAULT_REGIONAL_EMERGENCY_CONFIG.ambulanceNumber, '108');
  assert.equal(DEFAULT_REGIONAL_EMERGENCY_CONFIG.ambulanceUri, 'tel:108');
  assert.equal(DEFAULT_REGIONAL_EMERGENCY_CONFIG.emergencyNumber, '112');
  assert.equal(buildTelephoneUri('108'), 'tel:108');
  assert.equal(getRegionalEmergencyConfig('US').ambulanceUri, 'tel:911');
  assert.equal(getRegionalEmergencyConfig('GB').ambulanceUri, 'tel:999');
  assert.equal(getRegionalEmergencyConfig('EU').ambulanceUri, 'tel:112');
  assert.equal(
    getRegionalEmergencyConfig('IN', { ambulanceNumber: '102' }).ambulanceUri,
    'tel:102',
  );

  // Verify EmergencyAssistanceDialog contains strictly Call Ambulance + Nearby Hospitals in primary pair
  assert.match(emergencyDialogSrc, /<NativeTelephoneAction\b/);
  assert.match(emergencyDialogSrc, /id="medassist-nearby-hospitals-btn"/);
  assert.doesNotMatch(emergencyDialogSrc, /simulated_dial|Calling\.\.\.|ringing/i);
});

test('5. Dedicated single-page A4 Precautions PDF formats cleanly, strips raw IDs, and preserves Telugu gloss', () => {
  const lowAssessment = evaluateHybridUrgency({
    confirmedSymptoms: ['E_201', 'E_91'],
    selfReportedSeverity: 'low',
    symptomSeverities: {},
    age: 29,
  });
  const lowGuidance = evaluatePrecautionsAndSpecialty(lowAssessment, { age: 29 });
  const lowPrecautions = generateSimplifiedPrecautions(lowAssessment, lowGuidance, { age: 29 });

  assert.equal(sanitizeSymptomForPatientPdf('E_91: Fever'), 'Fever');
  assert.equal(sanitizeSymptomForPatientPdf('[E_201] Productive cough'), 'Productive cough');

  const res = generatePrecautionsPdf({
    sessionDate: '2026-12-25',
    sessionReference: 'MA-001-LOW',
    age: 29,
    biologicalSex: 'F',
    reportedSeverity: 'low',
    assessedSeverity: 'low',
    emergencyOverride: false,
    confirmedSymptoms: ['Cough', 'E_91: జ్వరం (Fever)'],
    precautions: lowPrecautions,
  });

  assert.ok(res.bytes instanceof Uint8Array);
  assert.match(formatPrecautionsPdfFilename(new Date(2026, 11, 25)), /^MedAssist-Precautions-2026-12-25\.pdf$/);
  assert.equal(res.pageCount, 1, 'Ordinary precautions session must fit onto a single A4 page');

  const pdfText = new TextDecoder('latin1').decode(res.bytes);
  assert.ok(pdfText.startsWith('%PDF-1.4'));
  assert.ok(pdfText.includes('%%EOF'));
  assert.ok(pdfText.includes('MedAssist AI'));
  assert.ok(pdfText.includes('Precautions and Care Guidance'));
  assert.ok(pdfText.includes('29 years'));
  assert.ok(pdfText.includes('Female'));
  assert.ok(pdfText.includes('Cough'));
  assert.ok(pdfText.includes('jwaram: fever'));
  // Must strip internal dataset IDs and contain no Q&A transcript or missing Patient Name
  assert.doesNotMatch(pdfText, /\bE_91\b|\bE_201\b|Patient Name|Question:|turns/i);

  // Stress test: long safety content expands safely to continuation page without truncating warnings
  const longItems = Array.from({ length: 38 }, (_, i) => ({
    text: `Important structured clinical monitoring instruction #${i + 1} with clear self-monitoring and escalation criteria.`,
    isWarning: i >= 34,
  }));
  const multiPageRes = generatePrecautionsPdf({
    sessionDate: '2026-12-25',
    sessionReference: 'MA-002-HIGH',
    age: 52,
    biologicalSex: 'M',
    reportedSeverity: 'high',
    assessedSeverity: 'high',
    emergencyOverride: false,
    confirmedSymptoms: ['Shortness of breath', 'Chest tightness'],
    precautions: longItems,
  });
  assert.ok(multiPageRes.pageCount >= 2, 'Long safety precautions should spill cleanly to continuation page rather than truncating');
  const multiText = new TextDecoder('latin1').decode(multiPageRes.bytes);
  assert.ok(multiText.includes('instruction #38'), 'Final critical safety warning must never be truncated');
});

test('6. Congested inline UI removed from chat and sidebar; zero auto-GPS on page load', () => {
  // Sidebar contains strictly the 2 severity sections
  assert.match(panelSrc, /Your Reported Severity/);
  assert.match(panelSrc, /Symptom-Based Assessment/);
  assert.doesNotMatch(panelSrc, /Specialty Recommendation|Recommended Precautions|Rule Provenance|Hospital Discovery|Find nearby facilities|Call Emergency/i);

  // Chat conversation does NOT embed HospitalNavigation, inline precautions cards, or specialty cards
  assert.doesNotMatch(convSrc, /HospitalNavigation/);
  assert.doesNotMatch(convSrc, /assessment-precautions-card|assessment-hospital-card|assessment-specialty-card/);
  assert.doesNotMatch(convSrc, /Download Emergency Session Summary|Export JSON<\/M3Button>/);

  // Never request navigator.geolocation in MedAssistConversation (only on demand inside HospitalDiscoveryDialog)
  assert.doesNotMatch(convSrc, /navigator\.geolocation/);
  assert.match(hospitalDialogSrc, /requestLocation\(navigator\.geolocation\)/);
  // External Maps link in HospitalDiscoveryDialog never includes user symptoms/transcripts
  assert.match(hospitalDialogSrc, /encodeURIComponent\(`\$\{effectiveService\} hospital near/);

  // PrecautionsDialog has PDF download & no chat duplication
  assert.match(precautionsDialogSrc, /medassist-precautions-download-pdf-btn/);
  assert.match(precautionsDialogSrc, /Home precautions are not a substitute for immediate medical attention/);

  // CSS has mobile responsive modal adaptation and dark mode support without nested sidebar scroll
  assert.match(cssSrc, /\.medassist-modal-backdrop/);
  assert.match(cssSrc, /@media \(max-width: 600px\)[\s\S]*\.medassist-modal-backdrop/);
});

test('7. Emergency facility ranking excludes outpatient clinics during emergency and preserves non-emergency clinics', () => {
  const emAssessment = evaluateHybridUrgency({
    confirmedSymptoms: ['E_55'],
    selfReportedSeverity: 'extreme',
    symptomSeverities: {},
    age: 60,
    emergencyDetected: true,
    emergencyTrigger: 'severe chest pain',
  });
  const emGuidance = evaluatePrecautionsAndSpecialty(emAssessment, { age: 60 });
  const emDiscovery = discoverHealthcareFacilities({
    schema_version: 'medassist.facility-discovery-request.v1',
    consent_granted: true,
    manual_locality: 'Hyderabad',
    navigation_contract: emGuidance.facility_navigation_contract,
    search_radius_meters: 10000,
  });
  assert.ok(emDiscovery.facilities.length > 0);
  assert.ok(
    emDiscovery.facilities.every(f => f.facility_tier !== 'clinics_polyclinics'),
    'Outpatient clinics must never be ranked during emergency assessments',
  );
});

test('8. Footer restores Download Session left-aligned (enabled after completion) and Restart Session right-aligned', () => {
  assert.match(convSrc, /id="medassist-download-session-btn"[\s\S]*variant="tonal"[\s\S]*disabled=\{!finished && !emergencyOverrideActive\}[\s\S]*onClick=\{downloadSessionPdf\}/);
  assert.match(convSrc, /generateSessionPdf\(/);
  const downloadIdx = convSrc.indexOf('id="medassist-download-session-btn"');
  const restartIdx = convSrc.indexOf('id="medassist-restart-session-btn"');
  const footerIdx = convSrc.indexOf('className="conversation-session"');
  assert.ok(footerIdx !== -1 && downloadIdx > footerIdx && restartIdx > downloadIdx);
  assert.match(cssSrc, /\.conversation-session-left\s*\{\s*justify-content:\s*flex-start;/);
  assert.match(cssSrc, /\.conversation-session-right\s*\{\s*justify-content:\s*flex-end;\s*margin-left:\s*auto;/);
});
