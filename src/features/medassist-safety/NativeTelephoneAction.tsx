import React, { useState } from 'react';
import { getRegionalEmergencyConfig, type RegionalEmergencyConfig } from './emergency-config';

export interface NativeTelephoneActionProps {
  regionCode?: string;
  config?: RegionalEmergencyConfig;
  variant?: 'emergency' | 'assistance';
  onActivateCall?: (uri: string, number: string) => void;
  showCopyAction?: boolean;
}

/**
 * Native Telephone Action for Call Ambulance.
 *
 * Uses a real `tel:` link to hand off to the platform dialer when supported
 * and offers a direct copy action when no dialer is registered (e.g., desktop).
 * Never fakes call placement or places calls without user interaction.
 */
export const NativeTelephoneAction: React.FC<NativeTelephoneActionProps> = ({
  regionCode = 'IN',
  config,
  variant = 'emergency',
  onActivateCall,
  showCopyAction = true,
}) => {
  const resolved = config ?? getRegionalEmergencyConfig(regionCode);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  async function copyNumber() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(resolved.ambulanceNumber);
        setCopyStatus(`Number ${resolved.ambulanceNumber} copied.`);
        return;
      }
    } catch {
      // Clipboard API may be restricted on insecure or non-interactive contexts.
    }
    setCopyStatus(`Dial ${resolved.ambulanceNumber} (or ${resolved.emergencyNumber}) on your phone.`);
  }

  return (
    <div className="medassist-telephone-action" data-region={resolved.countryCode}>
      <a
        href={resolved.ambulanceUri}
        className={`medassist-primary-action-btn ${variant === 'emergency' ? 'medassist-action-danger' : 'medassist-action-filled'}`}
        aria-label={`Call Ambulance (${resolved.ambulanceNumber}, ${resolved.countryLabel})`}
        onClick={() => onActivateCall?.(resolved.ambulanceUri, resolved.ambulanceNumber)}
      >
        <span className="material-symbols-outlined medassist-action-icon" aria-hidden="true">call</span>
        <span>Call Ambulance</span>
      </a>
      {showCopyAction && (
        <div className="medassist-telephone-fallback">
          <span className="medassist-telephone-meta">
            Ambulance: <strong>{resolved.ambulanceNumber}</strong> · Emergency: <strong>{resolved.emergencyNumber}</strong> ({resolved.countryLabel})
          </span>
          <button
            type="button"
            className="medassist-copy-number-btn"
            onClick={() => void copyNumber()}
            aria-label={`Copy ambulance number ${resolved.ambulanceNumber}`}
          >
            Copy {resolved.ambulanceNumber}
          </button>
          {copyStatus && (
            <span className="medassist-copy-status" role="status" aria-live="polite">
              {copyStatus}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
