import React, { useState } from 'react';
import { M3Button } from '../../components/material/core';
import type { UrgencyLevel } from '../medassist-severity/severity-contracts';

export interface SessionCompletionActionProps {
  assessedUrgency: UrgencyLevel;
  emergencyOverride: boolean;
  onDownloadLowSeverityPdf: () => string;
  onOpenPrecautionsDialog: () => void;
}

/**
 * Minimal Session Completion Action displayed at the end of a completed chat session.
 * Renders a concise acknowledgment and strictly ONE primary action labeled "Precautions":
 * - Low severity -> generates and downloads a clean single-page A4 PDF directly.
 * - Medium / High / Extreme / Inconclusive -> opens the dedicated PrecautionsDialog.
 */
export const SessionCompletionAction: React.FC<SessionCompletionActionProps> = ({
  assessedUrgency,
  emergencyOverride,
  onDownloadLowSeverityPdf,
  onOpenPrecautionsDialog,
}) => {
  const [downloadedFilename, setDownloadedFilename] = useState<string | null>(null);
  const isLowSeverity = !emergencyOverride && assessedUrgency === 'low';

  function handlePrecautionsClick() {
    if (isLowSeverity) {
      const filename = onDownloadLowSeverityPdf();
      setDownloadedFilename(filename);
    } else {
      onOpenPrecautionsDialog();
    }
  }

  return (
    <div className="conversation-completion-card" role="region" aria-label="Session completion">
      <div className="conversation-completion-row">
        <p className="conversation-completion-note" role="status">
          Interview completed. Research prototype only; not a diagnosis or clinical triage.
        </p>
        <M3Button
          id="medassist-completion-precautions-btn"
          variant="filled"
          leadingIcon={isLowSeverity ? 'download' : 'health_and_safety'}
          onClick={handlePrecautionsClick}
        >
          Precautions
        </M3Button>
      </div>
      {downloadedFilename && (
        <p className="conversation-download-confirmation" role="status" aria-live="polite">
          Downloaded <code>{downloadedFilename}</code>
        </p>
      )}
    </div>
  );
};
