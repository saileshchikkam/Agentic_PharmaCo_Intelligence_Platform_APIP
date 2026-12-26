import React from 'react';
import type { SeverityLevel } from '../medassist-severity/severity-contracts';

export interface SeverityAssessmentPanelProps {
  patientSeverity: SeverityLevel | null;
  assessedStatus: 'assessed' | 'unable_to_assess';
  assessedUrgency: SeverityLevel | 'unable_to_assess' | null;
  emergencyOverride: boolean;
  interviewStarted: boolean;
  interviewFinished: boolean;
}

type VisibleSeverity = 'low' | 'medium' | 'high' | 'extreme';

const SEVERITY_META: ReadonlyArray<{
  level: VisibleSeverity;
  label: string;
  dotClass: string;
  highlightClass: string;
}> = [
  { level: 'low', label: 'Low', dotClass: 'severity-dot-low', highlightClass: 'highlight-low' },
  { level: 'medium', label: 'Medium', dotClass: 'severity-dot-medium', highlightClass: 'highlight-medium' },
  { level: 'high', label: 'High', dotClass: 'severity-dot-high', highlightClass: 'highlight-high' },
  { level: 'extreme', label: 'Extreme', dotClass: 'severity-dot-extreme', highlightClass: 'highlight-extreme' },
];

const SeverityScaleList: React.FC<{
  selectedLevel: VisibleSeverity | null;
  scaleLabel: string;
}> = ({ selectedLevel, scaleLabel }) => (
  <div className="severity-level-list" role="list" aria-label={scaleLabel}>
    {SEVERITY_META.map(({ level, label, dotClass, highlightClass }) => {
      const isSelected = selectedLevel === level;
      return (
        <div
          key={level}
          role="listitem"
          className={`severity-level-row ${isSelected ? `highlighted ${highlightClass}` : 'muted'}`}
          aria-selected={isSelected}
        >
          <div className="severity-level-content">
            <span className={`severity-dot ${dotClass}`} aria-hidden="true" />
            <span>{label}</span>
          </div>
          {isSelected && (
            <span className="severity-row-check" aria-label={`${label} selected`}>
              ✓
            </span>
          )}
        </div>
      );
    })}
  </div>
);

/**
 * Minimal Assessment Sidebar displaying strictly two sections:
 * 1. Your Reported Severity
 * 2. Symptom-Based Assessment
 *
 * Keeps user-reported severity separate from symptom-based assessment and
 * avoids duplicated precautions, warnings, hospitals, or specialty cards.
 */
export const SeverityAssessmentPanel: React.FC<SeverityAssessmentPanelProps> = ({
  patientSeverity,
  assessedStatus,
  assessedUrgency,
  emergencyOverride,
  interviewStarted,
  interviewFinished,
}) => {
  const selectedReported: VisibleSeverity | null =
    patientSeverity && patientSeverity !== 'not_sure' ? patientSeverity : null;

  const selectedAssessed: VisibleSeverity | null =
    emergencyOverride
      ? 'extreme'
      : assessedStatus === 'assessed' &&
          assessedUrgency &&
          assessedUrgency !== 'unable_to_assess' &&
          assessedUrgency !== 'not_sure'
        ? assessedUrgency
        : null;

  return (
    <aside className="conversation-assessment" aria-label="Severity assessment">
      <div className="assessment-urgency-card">
        <h3 className="assessment-box-title">Your Reported Severity</h3>
        <SeverityScaleList selectedLevel={selectedReported} scaleLabel="Your reported severity levels" />
        {(!patientSeverity || patientSeverity === 'not_sure') && (
          <div className="severity-neutral-indicator">
            <span className="severity-dot severity-dot-neutral" aria-hidden="true" />
            <span>{patientSeverity === 'not_sure' ? 'Reported as not sure' : 'Not reported yet'}</span>
          </div>
        )}
      </div>

      <div className="assessment-urgency-card">
        <h3 className="assessment-box-title">Symptom-Based Assessment</h3>
        <SeverityScaleList selectedLevel={selectedAssessed} scaleLabel="Symptom-based assessment levels" />
        {!selectedAssessed && (
          <div className="severity-neutral-indicator">
            <span className="severity-dot severity-dot-neutral" aria-hidden="true" />
            <span>
              {!interviewStarted
                ? 'Not reported yet'
                : interviewFinished && assessedStatus === 'unable_to_assess'
                  ? 'Inconclusive assessment'
                  : 'Assessment in progress'}
            </span>
          </div>
        )}
      </div>
    </aside>
  );
};
