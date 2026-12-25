/**
 * Configurable Regional Emergency Telephone Configuration.
 * Defaults to India (108 ambulance, 112 general emergency) and can be
 * overridden for other regions without hardcoding regional numbers in UI components.
 */
export interface RegionalEmergencyConfig {
  countryCode: string;
  countryLabel: string;
  ambulanceNumber: string;
  emergencyNumber: string;
  ambulanceUri: string;
  emergencyUri: string;
}

export const REGIONAL_EMERGENCY_PRESETS: Record<string, RegionalEmergencyConfig> = {
  IN: {
    countryCode: 'IN',
    countryLabel: 'India',
    ambulanceNumber: '108',
    emergencyNumber: '112',
    ambulanceUri: 'tel:108',
    emergencyUri: 'tel:112',
  },
  US: {
    countryCode: 'US',
    countryLabel: 'United States',
    ambulanceNumber: '911',
    emergencyNumber: '911',
    ambulanceUri: 'tel:911',
    emergencyUri: 'tel:911',
  },
  GB: {
    countryCode: 'GB',
    countryLabel: 'United Kingdom',
    ambulanceNumber: '999',
    emergencyNumber: '999',
    ambulanceUri: 'tel:999',
    emergencyUri: 'tel:999',
  },
  EU: {
    countryCode: 'EU',
    countryLabel: 'European Union',
    ambulanceNumber: '112',
    emergencyNumber: '112',
    ambulanceUri: 'tel:112',
    emergencyUri: 'tel:112',
  },
};

export const DEFAULT_REGIONAL_EMERGENCY_CONFIG: RegionalEmergencyConfig =
  REGIONAL_EMERGENCY_PRESETS.IN;

export function buildTelephoneUri(rawNumber: string): string {
  const sanitized = rawNumber.replace(/[^\d+*#]/g, '');
  return `tel:${sanitized || DEFAULT_REGIONAL_EMERGENCY_CONFIG.ambulanceNumber}`;
}

export function getRegionalEmergencyConfig(
  regionCode = 'IN',
  overrides?: Partial<Pick<RegionalEmergencyConfig, 'ambulanceNumber' | 'emergencyNumber' | 'countryLabel'>>,
): RegionalEmergencyConfig {
  const base =
    REGIONAL_EMERGENCY_PRESETS[regionCode.trim().toUpperCase()] ??
    DEFAULT_REGIONAL_EMERGENCY_CONFIG;
  const ambulanceNumber = (overrides?.ambulanceNumber || base.ambulanceNumber).trim();
  const emergencyNumber = (overrides?.emergencyNumber || base.emergencyNumber).trim();
  return {
    countryCode: base.countryCode,
    countryLabel: overrides?.countryLabel ?? base.countryLabel,
    ambulanceNumber,
    emergencyNumber,
    ambulanceUri: buildTelephoneUri(ambulanceNumber),
    emergencyUri: buildTelephoneUri(emergencyNumber),
  };
}
