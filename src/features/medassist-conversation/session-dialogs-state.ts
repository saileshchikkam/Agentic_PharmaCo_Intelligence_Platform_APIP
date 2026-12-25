import type { UrgencyLevel } from '../medassist-severity/severity-contracts';

export type AssistanceDialogContext = 'manual' | 'medium' | 'high' | 'extreme';
export type ActiveMedAssistDialog = 'emergency' | 'hospitals' | 'precautions' | null;

export interface DialogAuditEvent {
  kind:
    | 'header_emergency_help'
    | 'auto_emergency_dialog'
    | 'auto_assistance_dialog'
    | 'hospital_discovery_opened'
    | 'precautions_dialog_opened'
    | 'precautions_pdf_downloaded';
  context: string;
  at: string;
}

export interface SessionDialogsState {
  activeDialog: ActiveMedAssistDialog;
  emergencyContext: AssistanceDialogContext;
  openedCompletionKey: string | null;
  openedEmergencyKey: string | null;
  auditEvents: DialogAuditEvent[];
}

export function createInitialSessionDialogsState(): SessionDialogsState {
  return {
    activeDialog: null,
    emergencyContext: 'manual',
    openedCompletionKey: null,
    openedEmergencyKey: null,
    auditEvents: [],
  };
}

export type SessionDialogsAction =
  | { type: 'OPEN_MANUAL_EMERGENCY_HELP'; context?: AssistanceDialogContext; at: string }
  | { type: 'AUTO_OPEN_EMERGENCY'; key: string; context: 'high' | 'extreme'; at: string }
  | { type: 'AUTO_OPEN_COMPLETION_ASSISTANCE'; key: string; context: 'medium' | 'high'; at: string }
  | { type: 'OPEN_HOSPITALS'; at: string }
  | { type: 'OPEN_PRECAUTIONS'; at: string }
  | { type: 'RECORD_PDF_DOWNLOAD'; context: string; at: string }
  | { type: 'CLOSE_DIALOG' }
  | { type: 'RESET' };

export function sessionDialogsReducer(
  state: SessionDialogsState,
  action: SessionDialogsAction,
): SessionDialogsState {
  switch (action.type) {
    case 'OPEN_MANUAL_EMERGENCY_HELP':
      return {
        ...state,
        activeDialog: 'emergency',
        emergencyContext: action.context ?? 'manual',
        auditEvents: [
          ...state.auditEvents,
          { kind: 'header_emergency_help', context: action.context ?? 'manual', at: action.at },
        ],
      };

    case 'AUTO_OPEN_EMERGENCY':
      if (state.openedEmergencyKey === action.key) return state;
      return {
        ...state,
        activeDialog: 'emergency',
        emergencyContext: action.context,
        openedEmergencyKey: action.key,
        auditEvents: [
          ...state.auditEvents,
          { kind: 'auto_emergency_dialog', context: action.key, at: action.at },
        ],
      };

    case 'AUTO_OPEN_COMPLETION_ASSISTANCE':
      if (state.openedCompletionKey === action.key) return state;
      return {
        ...state,
        activeDialog: 'emergency',
        emergencyContext: action.context,
        openedCompletionKey: action.key,
        auditEvents: [
          ...state.auditEvents,
          { kind: 'auto_assistance_dialog', context: action.key, at: action.at },
        ],
      };

    case 'OPEN_HOSPITALS':
      return {
        ...state,
        activeDialog: 'hospitals',
        auditEvents: [
          ...state.auditEvents,
          { kind: 'hospital_discovery_opened', context: state.emergencyContext, at: action.at },
        ],
      };

    case 'OPEN_PRECAUTIONS':
      return {
        ...state,
        activeDialog: 'precautions',
        auditEvents: [
          ...state.auditEvents,
          { kind: 'precautions_dialog_opened', context: state.emergencyContext, at: action.at },
        ],
      };

    case 'RECORD_PDF_DOWNLOAD':
      return {
        ...state,
        auditEvents: [
          ...state.auditEvents,
          { kind: 'precautions_pdf_downloaded', context: action.context, at: action.at },
        ],
      };

    case 'CLOSE_DIALOG':
      return {
        ...state,
        activeDialog: null,
      };

    case 'RESET':
      return createInitialSessionDialogsState();

    default:
      return state;
  }
}

export function shouldAutoOpenAssistanceOnCompletion(
  assessedUrgency: UrgencyLevel,
  finished: boolean,
  hasActiveEmergencyOverride: boolean,
): 'medium' | 'high' | null {
  if (hasActiveEmergencyOverride || assessedUrgency === 'extreme') return null;
  if (!finished) return null;
  if (assessedUrgency === 'medium') return 'medium';
  if (assessedUrgency === 'high') return 'high';
  return null;
}
