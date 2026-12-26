import React, { useEffect, useRef, useState } from 'react';
import { M3Button, M3TextField } from '../../components/material/core';
import { M3ModalDialog } from './M3ModalDialog';
import type { NavigationRequest } from '../medassist-intelligence/governance';
import type { FacilityNavigationContract } from '../medassist-precautions/precaution-contracts';
import {
  discoverHealthcareFacilities,
  type DiscoveredFacility,
  type FacilityDiscoveryRequest,
  type FacilityDiscoveryResponse,
} from '../medassist-discovery';
import { mapsSearch, requestLocation } from '../medassist-safety/navigation';

export interface HospitalDiscoveryDialogProps {
  open: boolean;
  emergency: boolean;
  navigationContract?: FacilityNavigationContract;
  onClose: () => void;
}

/**
 * Dedicated Hospital Discovery Modal Dialog.
 * Opens strictly on user request ("Nearby Hospitals" or explicit navigation intent),
 * preserves strict patient privacy (no symptoms or transcripts sent externally),
 * never fabricates live hospital listings when credentials are absent,
 * and shows clearly labeled Google Maps search fallback when unavailable.
 */
export const HospitalDiscoveryDialog: React.FC<HospitalDiscoveryDialogProps> = ({
  open,
  emergency,
  navigationContract,
  onClose,
}) => {
  const [place, setPlace] = useState('');
  const [coordinates, setCoordinates] = useState<NavigationRequest | null>(null);
  const [status, setStatus] = useState('');
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [discoveryResponse, setDiscoveryResponse] = useState<FacilityDiscoveryResponse | null>(null);
  const [filterVerifiedOnly, setFilterVerifiedOnly] = useState(false);

  const generation = useRef(0);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => {
    generation.current++;
    abort.current?.abort();
  }, []);

  const titleId = 'medassist-hospital-dialog-title';
  const descId = 'medassist-hospital-dialog-desc';

  const effectiveService =
    navigationContract?.required_service ??
    (emergency ? 'Emergency Medicine & Trauma Care' : 'General Medicine / Internal Medicine');

  const queryLocationText = coordinates
    ? `${coordinates.location.latitude.toFixed(4)}, ${coordinates.location.longitude.toFixed(4)}`
    : place.trim() || 'me';

  const externalMapsUrl = coordinates
    ? mapsSearch(queryLocationText, emergency) ??
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${effectiveService} hospital near ${queryLocationText}`)}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${effectiveService} hospital near ${queryLocationText}`)}`;

  function clearSearch() {
    generation.current++;
    abort.current?.abort();
    setBusy(false);
    setPlace('');
    setCoordinates(null);
    setDiscoveryResponse(null);
    setPermissionDenied(false);
    setStatus('');
  }

  async function locate() {
    const version = ++generation.current;
    abort.current?.abort();
    setBusy(true);
    setPermissionDenied(false);
    setStatus('Requesting device location permission…');
    setCoordinates(null);
    setDiscoveryResponse(null);

    try {
      const value = await requestLocation(navigator.geolocation);
      if (version !== generation.current) return;
      setCoordinates(value);
      setPlace(`${value.location.latitude.toFixed(3)}, ${value.location.longitude.toFixed(3)}`);
      setStatus('Location permission granted. Approximate coordinates ready for facility lookup.');
    } catch (e) {
      if (version !== generation.current) return;
      if (e instanceof Error && e.message === 'LOCATION_PERMISSION_DENIED') {
        setPermissionDenied(true);
        setStatus('Location permission was denied. Enter your City, Area or PIN Code below to continue.');
      } else {
        setStatus('Device location is unavailable or timed out. Enter your City, Area or PIN Code below.');
      }
    } finally {
      if (version === generation.current) setBusy(false);
    }
  }

  async function discoverFacilities() {
    const version = ++generation.current;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;

    if (!coordinates && !place.trim()) {
      setStatus('Select "Use My Location" or enter your City, Area or PIN Code to search nearby facilities.');
      return;
    }

    setBusy(true);
    setStatus('Searching suitable healthcare facilities…');

    const effectiveContract: FacilityNavigationContract = navigationContract ?? {
      schema_version: 'medassist.facility-navigation.v1',
      research_only: true,
      clinical_claim: false,
      required_service: effectiveService,
      alternative_service: emergency ? null : 'Family Medicine & General Practice',
      required_capabilities: emergency ? ['emergency_resuscitation'] : ['outpatient_consultation'],
      urgency_level: emergency ? 'extreme' : 'low',
      emergency_department_required: emergency,
      facility_verification_requirements: ['verified_specialist_consultation'],
      explicit_exclusions: emergency ? ['clinics_polyclinics', 'diagnostic_centres'] : [],
      eligible_facility_tiers: emergency
        ? [
            'emergency_departments_trauma',
            'government_general_district_hospitals',
            'private_multispecialty_hospitals',
            'medical_college_hospitals',
          ]
        : [
            'clinics_polyclinics',
            'primary_health_centres',
            'community_health_centres',
            'small_private_hospitals',
            'government_general_district_hospitals',
            'private_multispecialty_hospitals',
            'medical_college_hospitals',
          ],
    };

    const discoveryReq: FacilityDiscoveryRequest = {
      schema_version: 'medassist.facility-discovery-request.v1',
      consent_granted: true,
      latitude: coordinates ? coordinates.location.latitude : undefined,
      longitude: coordinates ? coordinates.location.longitude : undefined,
      manual_locality: coordinates ? undefined : place.trim(),
      navigation_contract: effectiveContract,
      search_radius_meters: 10000,
    };

    try {
      let result: FacilityDiscoveryResponse | null = null;
      try {
        const response = await fetch('/api/research/medassist/facilities', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(discoveryReq),
          signal: controller.signal,
        });
        if (response.ok) {
          result = (await response.json()) as FacilityDiscoveryResponse;
        }
      } catch {
        // Fall back to local deterministic classification status if backend API is offline
      }

      if (!result) {
        const localFallback = discoverHealthcareFacilities(discoveryReq);
        result = {
          ...localFallback,
          provider_status: 'live_api_failed',
        };
      }

      if (version !== generation.current || controller.signal.aborted) return;
      setDiscoveryResponse(result);
      if (result.provider_status === 'live_api_active') {
        setStatus(`Found ${result.facilities.length} ranked healthcare facilities matching ${result.searched_service}.`);
      } else {
        setStatus('Live hospital lookup is currently unavailable. Use the Google Maps fallback below.');
      }
    } catch {
      if (version === generation.current) {
        setStatus('Unable to reach hospital discovery service. Use Google Maps fallback or retry.');
      }
    } finally {
      if (version === generation.current) setBusy(false);
    }
  }

  const isLiveActive = discoveryResponse?.provider_status === 'live_api_active';
  const displayedFacilities: DiscoveredFacility[] = isLiveActive
    ? (discoveryResponse?.facilities ?? [])
        .filter(fac => (filterVerifiedOnly ? fac.capability_verification_status === 'verified_registry' : true))
        .slice(0, 5)
    : [];

  return (
    <M3ModalDialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      descriptionId={descId}
      size="wide"
      tone={emergency ? 'emergency' : 'default'}
      closeLabel="Close nearby hospitals dialog"
    >
      <div className="medassist-dialog-header">
        <div className="medassist-dialog-title-row">
          <span
            className={`material-symbols-outlined medassist-dialog-badge-icon ${emergency ? 'is-emergency' : ''}`}
            aria-hidden="true"
          >
            local_hospital
          </span>
          <h2 id={titleId} className="medassist-dialog-title">
            {emergency ? 'Nearby Emergency Hospitals' : 'Nearby Healthcare Facilities'}
          </h2>
        </div>
        <button
          type="button"
          className="medassist-dialog-close-btn"
          onClick={onClose}
          aria-label="Close nearby hospitals dialog"
        >
          <span className="material-symbols-outlined" aria-hidden="true">close</span>
        </button>
      </div>

      <p id={descId} className="medassist-dialog-body-copy">
        Facility category matched to your assessment: <strong>{effectiveService}</strong>. Only generic healthcare categories and your permitted location are used; raw symptoms and chat messages are never sent to external mapping services.
      </p>

      <div className="medassist-hospital-search-card">
        <div className="medassist-hospital-search-controls">
          <M3Button
            id="medassist-use-location-btn"
            variant={coordinates ? 'filled' : 'outlined'}
            leadingIcon="my_location"
            onClick={() => void locate()}
            disabled={busy}
          >
            {coordinates ? 'GPS Location Ready' : 'Use My Location'}
          </M3Button>

          <M3TextField
            id="medassist-hospital-locality-input"
            label="City, Area or PIN Code"
            placeholder="e.g. Banjara Hills, Hyderabad or 500034"
            value={place}
            maxLength={180}
            onChange={event => {
              generation.current++;
              abort.current?.abort();
              setBusy(false);
              setPlace(event.target.value);
              setCoordinates(null);
              setDiscoveryResponse(null);
              setPermissionDenied(false);
              setStatus('');
            }}
          />
        </div>

        <div className="medassist-hospital-action-row">
          <M3Button
            id="medassist-search-facilities-btn"
            variant="filled"
            leadingIcon="search"
            onClick={() => void discoverFacilities()}
            disabled={busy || (!place.trim() && !coordinates)}
          >
            {busy ? 'Searching…' : 'Find Suitable Facilities'}
          </M3Button>

          <a
            href={externalMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
            className="medassist-external-link-btn"
          >
            <M3Button variant="tonal" leadingIcon="open_in_new">
              Search in Google Maps
            </M3Button>
          </a>

          {(place || coordinates || discoveryResponse) && (
            <M3Button variant="text" onClick={clearSearch}>
              Reset
            </M3Button>
          )}
        </div>
      </div>

      {status && (
        <p className={`medassist-status-line ${permissionDenied ? 'is-warning' : ''}`} role="status" aria-live="polite">
          {status}
        </p>
      )}

      {discoveryResponse && !isLiveActive && (
        <div className="medassist-hospital-fallback-card" role="status">
          <p className="medassist-fallback-title">
            Provider Unavailable ({discoveryResponse.provider_status === 'live_api_pending_credentials' ? 'Google Maps API key not configured' : 'Live lookup failed'})
          </p>
          <p className="medassist-fallback-copy">
            MedAssist does not fabricate unverified hospital listings when live directory access is unavailable. Use Google Maps directly to view verified real facilities near {place.trim() || 'your location'}.
          </p>
          <div className="medassist-hospital-action-row">
            <a
              href={externalMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
              className="medassist-external-link-btn"
            >
              <M3Button
                variant="filled"
                leadingIcon="open_in_new"
                ariaLabel={`Open ${effectiveService} in Google Maps`}
              >
                Open in Google Maps
              </M3Button>
            </a>
            <M3Button variant="outlined" leadingIcon="refresh" onClick={() => void discoverFacilities()}>
              Retry Lookup
            </M3Button>
          </div>
        </div>
      )}

      {isLiveActive && displayedFacilities.length > 0 && (
        <>
          <div className="medassist-hospital-filter-row">
            <M3Button
              variant={filterVerifiedOnly ? 'filled' : 'outlined'}
              onClick={() => setFilterVerifiedOnly(v => !v)}
            >
              {filterVerifiedOnly ? '✓ Verified Specialty Only' : 'Filter: Verified Specialty'}
            </M3Button>
            <span className="medassist-count-caption">
              Showing {displayedFacilities.length} of {Math.min(5, discoveryResponse.facilities.length)} suitable facilities
            </span>
          </div>

          <ul className="medassist-facility-results-list" aria-label="Hospital discovery results">
            {displayedFacilities.map(fac => (
              <li key={fac.facility_id} className="medassist-facility-item">
                <div className="medassist-facility-top">
                  <div>
                    <h3 className="medassist-facility-name">{fac.name}</h3>
                    <p className="medassist-facility-address">{fac.address}</p>
                  </div>
                  <div className="medassist-facility-badges">
                    <span className="facility-badge">{fac.facility_category_display}</span>
                    <span
                      className={`facility-badge ${
                        fac.capability_verification_status === 'verified_registry'
                          ? 'verified'
                          : fac.capability_verification_status === 'provisional_match'
                            ? 'provisional'
                            : 'unverified'
                      }`}
                    >
                      {fac.capability_verification_status === 'verified_registry'
                        ? 'Verified Specialty'
                        : fac.capability_verification_status === 'provisional_match'
                          ? 'Provisional Match'
                          : 'Capability Unverified'}
                    </span>
                    {fac.emergency_capable && <span className="facility-badge emergency">24x7 ER</span>}
                  </div>
                </div>

                <div className="medassist-facility-meta">
                  {fac.distance_text && <span>Distance: {fac.distance_text}</span>}
                  <span>Hours: {fac.is_24x7 ? '24x7 Open' : fac.opening_hours_text || 'Hours unverified'}</span>
                </div>

                <div className="medassist-hospital-action-row">
                  <a
                    href={fac.directions_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    referrerPolicy="no-referrer"
                    className="medassist-external-link-btn"
                  >
                    <M3Button variant="filled" leadingIcon="directions">
                      Open Directions
                    </M3Button>
                  </a>
                  <a
                    href={fac.maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    referrerPolicy="no-referrer"
                    className="medassist-external-link-btn"
                  >
                    <M3Button variant="outlined">
                      View on Maps
                    </M3Button>
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {isLiveActive && displayedFacilities.length === 0 && (
        <div className="medassist-hospital-fallback-card" role="status">
          <p className="medassist-fallback-title">No Matching Facilities Found</p>
          <p className="medassist-fallback-copy">
            No matching {effectiveService} facilities were returned in this search radius. Try widening the area or searching Google Maps directly.
          </p>
          <div className="medassist-hospital-action-row">
            <a
              href={externalMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
              className="medassist-external-link-btn"
            >
              <M3Button variant="outlined" leadingIcon="open_in_new">
                Search Google Maps Directly
              </M3Button>
            </a>
            <M3Button variant="text" onClick={() => setFilterVerifiedOnly(false)}>
              Reset Filter
            </M3Button>
          </div>
        </div>
      )}
    </M3ModalDialog>
  );
};
