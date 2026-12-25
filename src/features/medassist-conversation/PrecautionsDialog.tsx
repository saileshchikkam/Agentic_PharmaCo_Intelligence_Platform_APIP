import React from 'react';
import { M3Button } from '../../components/material/core';
import { M3ModalDialog } from './M3ModalDialog';
import type { SimplifiedPrecaution } from '../medassist-precautions/simplified-precautions';

export interface PrecautionsDialogProps {
  open: boolean;
  onClose: () => void;
  onDownloadPdf: () => void;
  confirmedSymptoms: string[];
  reportedSeverity?: string | null;
  assessedSeverity: string;
  emergencyOverride?: boolean;
  precautions: SimplifiedPrecaution[];
}

function displaySeverityLabel(level?: string | null): string {
  if (!level) return 'Not reported';
  const norm = level.trim().toLowerCase();
  if (norm === 'low') return 'Low';
  if (norm === 'medium') return 'Medium';
  if (norm === 'high') return 'High';
  if (norm === 'extreme') return 'Extreme';
  if (norm === 'unknown') return 'Not sure';
  if (norm === 'unable_to_assess') return 'Inconclusive';
  return level;
}

/**
 * Dedicated Material 3 Precautions Dialog for Medium, High, and Extreme sessions.
 * Displays confirmed symptoms, severity levels, structured precautions, warning signs,
 * and Download PDF action outside the chat stream.
 */
export const PrecautionsDialog: React.FC<PrecautionsDialogProps> = ({
  open,
  onClose,
  onDownloadPdf,
  confirmedSymptoms,
  reportedSeverity,
  assessedSeverity,
  emergencyOverride = false,
  precautions,
}) => {
  const titleId = 'medassist-precautions-dialog-title';
  const descId = 'medassist-precautions-dialog-desc';
  const isHighOrEmergency =
    emergencyOverride ||
    assessedSeverity.toLowerCase() === 'extreme' ||
    assessedSeverity.toLowerCase() === 'high';

  const generalItems = precautions.filter(p => !p.isWarning);
  const warningItems = precautions.filter(p => p.isWarning);

  return (
    <M3ModalDialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      descriptionId={descId}
      size="wide"
      tone={isHighOrEmergency ? 'emergency' : 'default'}
      closeLabel="Close precautions dialog"
    >
      <div className="medassist-dialog-header">
        <div className="medassist-dialog-title-row">
          <span className="material-symbols-outlined medassist-dialog-badge-icon" aria-hidden="true">
            health_and_safety
          </span>
          <h2 id={titleId} className="medassist-dialog-title">
            Precautions and Care Guidance
          </h2>
        </div>
        <button
          type="button"
          className="medassist-dialog-close-btn"
          onClick={onClose}
          aria-label="Close precautions dialog"
        >
          <span className="material-symbols-outlined" aria-hidden="true">close</span>
        </button>
      </div>

      <p id={descId} className="medassist-dialog-body-copy">
        Informational guidance grounded in your confirmed symptoms. Research prototype only; not medical advice.
      </p>

      {(emergencyOverride || assessedSeverity.toLowerCase() === 'extreme') && (
        <div className="medassist-precautions-urgent-banner" role="alert">
          <strong>Emergency Care Priority:</strong> Home precautions are not a substitute for immediate medical attention. Contact <strong>112 / 108</strong> or visit the nearest Emergency Department now.
        </div>
      )}

      <div className="medassist-precautions-meta-strip">
        <div className="medassist-precautions-meta-item">
          <span className="medassist-meta-label">Symptom-Based Assessment</span>
          <strong className="medassist-meta-value">
            {displaySeverityLabel(assessedSeverity)}
            {emergencyOverride ? ' (Emergency Override)' : ''}
          </strong>
        </div>
        <div className="medassist-precautions-meta-item">
          <span className="medassist-meta-label">Your Reported Severity</span>
          <strong className="medassist-meta-value">{displaySeverityLabel(reportedSeverity)}</strong>
        </div>
      </div>

      <section className="medassist-precautions-section" aria-label="Confirmed symptoms">
        <h3 className="medassist-precautions-subheading">Confirmed Symptoms</h3>
        {confirmedSymptoms.length > 0 ? (
          <ul className="medassist-precautions-symptoms">
            {confirmedSymptoms.map((symptom, idx) => (
              <li key={idx}>{symptom}</li>
            ))}
          </ul>
        ) : (
          <p className="medassist-muted-note">No confirmed symptoms recorded.</p>
        )}
      </section>

      {generalItems.length > 0 && (
        <section className="medassist-precautions-section" aria-label="Recommended precautions">
          <h3 className="medassist-precautions-subheading">Recommended Care & Precautions</h3>
          <ul className="simplified-precautions-list">
            {generalItems.map((item, idx) => (
              <li key={idx}>{item.text}</li>
            ))}
          </ul>
        </section>
      )}

      {warningItems.length > 0 && (
        <section className="medassist-precautions-section" aria-label="Warning signs">
          <h3 className="medassist-precautions-subheading is-warning">Warning Signs & Escalation Guidance</h3>
          <ul className="simplified-precautions-list">
            {warningItems.map((item, idx) => (
              <li key={idx} className="precaution-warning-item">{item.text}</li>
            ))}
          </ul>
        </section>
      )}

      <div className="medassist-dialog-footer-actions">
        <M3Button
          id="medassist-precautions-download-pdf-btn"
          variant="filled"
          leadingIcon="download"
          onClick={onDownloadPdf}
        >
          Download PDF
        </M3Button>
        <M3Button variant="outlined" onClick={onClose}>
          Close
        </M3Button>
      </div>
    </M3ModalDialog>
  );
};
