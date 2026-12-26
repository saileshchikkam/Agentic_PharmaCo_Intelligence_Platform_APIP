import React from 'react';
import { M3Button } from '../../components/material/core';
import { M3ModalDialog } from './M3ModalDialog';
import { NativeTelephoneAction } from '../medassist-safety/NativeTelephoneAction';
import { getRegionalEmergencyConfig } from '../medassist-safety/emergency-config';
import type { AssistanceDialogContext } from './session-dialogs-state';

export interface EmergencyAssistanceDialogProps {
  open: boolean;
  context: AssistanceDialogContext;
  regionCode?: string;
  hasSufficientPrecautions?: boolean;
  onClose: () => void;
  onOpenNearbyHospitals: () => void;
  onOpenPrecautions?: () => void;
  onCallActivated?: (uri: string, number: string) => void;
}

const DIALOG_COPY: Record<
  AssistanceDialogContext,
  { heading: string; body: string; tone: 'default' | 'emergency' }
> = {
  manual: {
    heading: 'Emergency Assistance',
    body: 'If you or someone nearby may be experiencing a serious medical emergency, contact local emergency services (112) or call an ambulance (108) immediately. Your current conversation and confirmed symptoms remain unchanged.',
    tone: 'default',
  },
  medium: {
    heading: 'Medical Assistance Available',
    body: 'Based on your completed assessment (Medium), medical evaluation within 24 to 48 hours is recommended. Use the options below to locate nearby care facilities or contact ambulance assistance if symptoms worsen.',
    tone: 'default',
  },
  high: {
    heading: 'Prompt Medical Assistance Recommended',
    body: 'Your assessment indicates High priority symptoms that warrant timely clinical evaluation (within 12 to 24 hours, or sooner if worsening). You can find suitable nearby facilities or call ambulance assistance directly.',
    tone: 'emergency',
  },
  extreme: {
    heading: 'Immediate Emergency Assistance',
    body: 'Warning signs requiring urgent emergency care were identified. Ordinary follow-up questions are paused so emergency action is not delayed. Call 112 / 108 immediately or proceed to the nearest Emergency Department.',
    tone: 'emergency',
  },
};

/**
 * Dedicated Material 3 Emergency & Medical Assistance Modal Dialog.
 * Contains a concise heading, short explanation, accessible Close control,
 * and strictly two primary actions: Call Ambulance and Nearby Hospitals.
 */
export const EmergencyAssistanceDialog: React.FC<EmergencyAssistanceDialogProps> = ({
  open,
  context,
  regionCode = 'IN',
  hasSufficientPrecautions = false,
  onClose,
  onOpenNearbyHospitals,
  onOpenPrecautions,
  onCallActivated,
}) => {
  const copy = DIALOG_COPY[context];
  const config = getRegionalEmergencyConfig(regionCode);
  const titleId = 'medassist-emergency-dialog-title';
  const descId = 'medassist-emergency-dialog-desc';

  return (
    <M3ModalDialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      descriptionId={descId}
      size="compact"
      tone={copy.tone}
      closeLabel="Close emergency assistance dialog"
    >
      <div className="medassist-dialog-header">
        <div className="medassist-dialog-title-row">
          <span
            className={`material-symbols-outlined medassist-dialog-badge-icon ${copy.tone === 'emergency' ? 'is-emergency' : ''}`}
            aria-hidden="true"
          >
            emergency
          </span>
          <h2 id={titleId} className="medassist-dialog-title">
            {copy.heading}
          </h2>
        </div>
        <button
          type="button"
          className="medassist-dialog-close-btn"
          onClick={onClose}
          aria-label="Close emergency assistance dialog"
        >
          <span className="material-symbols-outlined" aria-hidden="true">close</span>
        </button>
      </div>

      <p id={descId} className="medassist-dialog-body-copy">
        {context === 'manual'
          ? `If you or someone nearby may be experiencing a serious medical emergency, contact local emergency services (${config.emergencyNumber}) or an ambulance (${config.ambulanceNumber}) immediately. Your current session and confirmed symptoms remain unchanged.`
          : copy.body}
      </p>

      <div className="medassist-dialog-primary-pair">
        <NativeTelephoneAction
          config={config}
          variant={copy.tone === 'emergency' ? 'emergency' : 'assistance'}
          onActivateCall={onCallActivated}
        />

        <div className="medassist-hospital-action-wrap">
          <M3Button
            id="medassist-nearby-hospitals-btn"
            variant="outlined"
            leadingIcon="local_hospital"
            className="medassist-nearby-hospitals-btn"
            onClick={onOpenNearbyHospitals}
            ariaLabel="Nearby Hospitals"
          >
            Nearby Hospitals
          </M3Button>
        </div>
      </div>

      {context === 'extreme' && hasSufficientPrecautions && onOpenPrecautions && (
        <div className="medassist-dialog-secondary-footer">
          <span className="medassist-dialog-secondary-note">
            Emergency care comes first.
          </span>
          <M3Button variant="text" onClick={onOpenPrecautions}>
            Open Precautions
          </M3Button>
        </div>
      )}
    </M3ModalDialog>
  );
};
