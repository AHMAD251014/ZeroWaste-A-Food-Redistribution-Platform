/// <reference types="google.maps" />
import React, { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, MapPin, Navigation, Search } from 'lucide-react';
import { DEFAULT_CENTER, FoodDonation } from '../types/zerowaste';
import { calculateDistanceKm, getExpiryInfo } from '../utils/helpers';

const KARACHI_PRESETS = [
  { label: 'SMIU / Saddar', lat: 24.8546, lng: 67.0011 },
  { label: 'Clifton Block 4', lat: 24.8138, lng: 67.0299 },
  { label: 'Gulshan-e-Iqbal', lat: 24.918, lng: 67.0971 },
  { label: 'PECHS / Tariq Rd', lat: 24.8719, lng: 67.0598 },
  { label: 'Korangi Industrial', lat: 24.8355, lng: 67.1312 },
];

interface PlaceAutocompleteBoxProps {
  onPlacePicked: (lat: number, lng: number, address: string) => void;
}

function PlaceAutocompleteBox({ onPlacePicked }: PlaceAutocompleteBoxProps) {
  const map = useMap();
  const placesLibrary = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!map || !placesLibrary || !containerRef.current) return;

    const autocomplete = new placesLibrary.PlaceAutocompleteElement();
    containerRef.current.appendChild(autocomplete);

    const handleSelect = (e: Event) => {
      const event = e as any;
      const prediction = event?.placePrediction;
      if (!prediction?.toPlace) return;
      const place = prediction.toPlace();
      void place
        .fetchFields({
          fields: ['location', 'viewport', 'displayName', 'formattedAddress'],
        })
        .then(() => {
          if (place.viewport) {
            map.fitBounds(place.viewport);
          } else if (place.location) {
            map.setCenter(place.location);
            map.setZoom(14);
          }
          if (place.location) {
            const lat =
              typeof place.location.lat === 'function'
                ? place.location.lat()
                : Number(place.location.lat);
            const lng =
              typeof place.location.lng === 'function'
                ? place.location.lng()
                : Number(place.location.lng);
            onPlacePicked(
              lat,
              lng,
              place.formattedAddress || place.displayName || 'Selected location'
            );
          }
        })
        .catch((err: unknown) => {
          const msg = String(err);
          if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT')) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          console.error('Place fetchFields error:', err);
        });
    };

    autocomplete.addEventListener('gmp-select', handleSelect);
    return () => {
      autocomplete.removeEventListener('gmp-select', handleSelect);
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, [map, placesLibrary, onPlacePicked]);

  return (
    <div className="bg-white border border-[#DCE5DC] rounded-lg p-1.5 shadow-sm w-full max-w-sm">
      <div ref={containerRef} className="w-full" />
    </div>
  );
}

interface RouteOverlayProps {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  onRouteComputed?: (summary: { distanceKm: number; durationMins: number }) => void;
}

function RouteOverlay({ origin, destination, onRouteComputed }: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    if (!map || !routesLib || !origin || !destination) return;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    const request = {
      origin,
      destination,
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    (routesLib.Route as any)
      .computeRoutes(request)
      .then(({ routes }: { routes: any[] }) => {
        if (!routes || routes.length === 0) return;
        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#1B5E20',
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;
        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport);
        }
        onRouteComputed?.({
          distanceKm: Math.round(((primaryRoute.distanceMeters ?? 0) / 1000) * 10) / 10,
          durationMins: Math.max(1, Math.round((primaryRoute.durationMillis ?? 0) / 60000)),
        });
      })
      .catch((err: unknown) => {
        const msg = String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Routes API computeRoutes failed:', err);
      });

    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, origin.lat, origin.lng, destination.lat, destination.lng]);

  return null;
}

interface LocationPickerMapProps {
  mapsApiKey: string;
  latitude: number;
  longitude: number;
  address: string;
  onChange: (lat: number, lng: number, address?: string) => void;
}

export function LocationPickerMap({
  mapsApiKey,
  latitude,
  longitude,
  address,
  onChange,
}: LocationPickerMapProps) {
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState('');

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }
    setGpsLoading(true);
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        onChange(
          Math.round(pos.coords.latitude * 100000) / 100000,
          Math.round(pos.coords.longitude * 100000) / 100000
        );
      },
      (err) => {
        setGpsLoading(false);
        setGpsError(err.message || 'Location permission denied.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#546E7A] tabular-nums">
          Coordinates: {latitude.toFixed(5)}, {longitude.toFixed(5)}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {KARACHI_PRESETS.slice(0, 3).map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => onChange(p.lat, p.lng, `${p.label}, Karachi`)}
              className="px-2.5 py-1 text-xs rounded-md border border-[#DCE5DC] bg-white text-[#263238] hover:bg-[#F5F8F5] transition-colors whitespace-nowrap"
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={handleUseGps}
            disabled={gpsLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md bg-[#1B5E20] text-white hover:bg-[#226B27] transition-colors whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5" />
            {gpsLoading ? 'Locating...' : 'Use Current GPS'}
          </button>
        </div>
      </div>

      {gpsError && (
        <p className="text-xs text-amber-700">{gpsError}</p>
      )}

      {mapsApiKey ? (
        <div className="rounded-xl overflow-hidden border border-[#DCE5DC] h-[280px] relative">
          <APIProvider apiKey={mapsApiKey}>
            <GoogleMap
              style={{ width: '100%', height: '100%' }}
              center={{ lat: latitude, lng: longitude }}
              defaultZoom={13}
              mapId="DEMO_MAP_ID"
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              onClick={(ev) => {
                if (ev.detail.latLng) {
                  onChange(
                    Math.round(ev.detail.latLng.lat * 100000) / 100000,
                    Math.round(ev.detail.latLng.lng * 100000) / 100000
                  );
                }
              }}
            >
              <div className="absolute top-3 left-3 z-10 right-14">
                <PlaceAutocompleteBox
                  onPlacePicked={(lat, lng, addr) => onChange(lat, lng, addr)}
                />
              </div>
              <AdvancedMarker position={{ lat: latitude, lng: longitude }}>
                <Pin background="#1B5E20" glyphColor="#FFFFFF" borderColor="#144417" />
              </AdvancedMarker>
            </GoogleMap>
          </APIProvider>
        </div>
      ) : (
        <div className="rounded-xl border border-[#DCE5DC] bg-[#F5F8F5] p-4">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div>
              <p className="text-xs font-semibold text-[#263238]">
                Development Coordinate Fallback (Google Maps Key Unavailable)
              </p>
              <p className="text-xs text-[#546E7A] mt-0.5">
                Select a Karachi hub preset, use GPS, or adjust latitude/longitude directly.
              </p>
            </div>
            <MapPin className="w-5 h-5 text-[#1B5E20] shrink-0" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-[#546E7A]">Latitude</span>
              <input
                type="number"
                step="0.0001"
                value={latitude}
                onChange={(e) => onChange(Number(e.target.value), longitude, address)}
                className="mt-1 w-full px-3 py-1.5 text-xs font-mono bg-white border border-[#DCE5DC] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#546E7A]">Longitude</span>
              <input
                type="number"
                step="0.0001"
                value={longitude}
                onChange={(e) => onChange(latitude, Number(e.target.value), address)}
                className="mt-1 w-full px-3 py-1.5 text-xs font-mono bg-white border border-[#DCE5DC] rounded-lg"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

interface NearbyDonationsMapProps {
  mapsApiKey: string;
  donations: FoodDonation[];
  userLocation: { lat: number; lng: number };
  radiusKm: number;
  selectedDonation: FoodDonation | null;
  onSelectDonation: (donation: FoodDonation | null) => void;
  showRouteToSelected?: boolean;
}

export function NearbyDonationsMap({
  mapsApiKey,
  donations,
  userLocation,
  radiusKm,
  selectedDonation,
  onSelectDonation,
  showRouteToSelected = false,
}: NearbyDonationsMapProps) {
  const [routeSummary, setRouteSummary] = useState<{
    distanceKm: number;
    durationMins: number;
  } | null>(null);

  if (!mapsApiKey) {
    return (
      <div className="rounded-xl border border-[#DCE5DC] bg-white p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#DCE5DC] pb-4 mb-4">
          <div>
            <h3 className="text-base font-semibold text-[#263238]">
              Development Proximity Grid (Maps Key Unavailable)
            </h3>
            <p className="text-xs text-[#546E7A] mt-1">
              Calculating live Haversine distances from {userLocation.lat.toFixed(4)},{' '}
              {userLocation.lng.toFixed(4)} within {radiusKm} km radius.
            </p>
          </div>
          <Search className="w-5 h-5 text-[#1B5E20] shrink-0" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {donations.map((d) => {
            const dist = calculateDistanceKm(
              userLocation.lat,
              userLocation.lng,
              d.latitude,
              d.longitude
            );
            const exp = getExpiryInfo(d.pickupDeadline);
            return (
              <button
                key={d.donationId}
                type="button"
                onClick={() => onSelectDonation(d)}
                className={`text-left p-4 rounded-xl border transition-colors ${
                  selectedDonation?.donationId === d.donationId
                    ? 'border-[#1B5E20] bg-[#F5F8F5]'
                    : 'border-[#DCE5DC] bg-white hover:bg-[#F5F8F5]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-[#263238] truncate">
                    {d.foodName}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[#1B5E20] shrink-0">
                    {dist} km
                  </span>
                </div>
                <p className="text-xs text-[#546E7A] mt-1 truncate">{d.address}</p>
                <p className="text-xs text-[#546E7A] mt-2 tabular-nums">
                  {d.availableQuantity} {d.unit} · {exp.label}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl overflow-hidden border border-[#DCE5DC] h-[440px] relative">
        <APIProvider apiKey={mapsApiKey}>
          <GoogleMap
            style={{ width: '100%', height: '100%' }}
            defaultCenter={userLocation || DEFAULT_CENTER}
            defaultZoom={12}
            mapId="DEMO_MAP_ID"
            gestureHandling="greedy"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          >
            {/* Current NGO / User Marker */}
            <AdvancedMarker position={userLocation} title="Your Service Location">
              <Pin background="#263238" glyphColor="#FFFFFF" borderColor="#111827" />
            </AdvancedMarker>

            {/* Donation Pickup Markers */}
            {donations.map((d) => {
              const exp = getExpiryInfo(d.pickupDeadline);
              const pinBg = exp.isUrgent2h ? '#FF9800' : '#1B5E20';
              return (
                <AdvancedMarker
                  key={d.donationId}
                  position={{ lat: d.latitude, lng: d.longitude }}
                  title={d.foodName}
                  onClick={() => onSelectDonation(d)}
                >
                  <Pin background={pinBg} glyphColor="#FFFFFF" borderColor="#144417" />
                </AdvancedMarker>
              );
            })}

            {selectedDonation && (
              <InfoWindow
                position={{
                  lat: selectedDonation.latitude,
                  lng: selectedDonation.longitude,
                }}
                onCloseClick={() => onSelectDonation(null)}
              >
                <div className="p-1 max-w-[230px]">
                  <p className="font-semibold text-sm text-[#263238]">
                    {selectedDonation.foodName}
                  </p>
                  <p className="text-xs text-[#546E7A] mt-0.5">
                    {selectedDonation.donorName} · {selectedDonation.availableQuantity}{' '}
                    {selectedDonation.unit}
                  </p>
                  <p className="text-xs text-[#546E7A] mt-1">
                    {selectedDonation.address}
                  </p>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${selectedDonation.latitude},${selectedDonation.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 mt-2 text-xs font-semibold text-[#1B5E20] hover:underline"
                  >
                    <Navigation className="w-3 h-3" />
                    Open Turn-by-Turn Directions
                  </a>
                </div>
              </InfoWindow>
            )}

            {showRouteToSelected && selectedDonation && (
              <RouteOverlay
                origin={userLocation}
                destination={{
                  lat: selectedDonation.latitude,
                  lng: selectedDonation.longitude,
                }}
                onRouteComputed={setRouteSummary}
              />
            )}
          </GoogleMap>
        </APIProvider>
      </div>

      {showRouteToSelected && selectedDonation && routeSummary && (
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-2.5 rounded-lg bg-white border border-[#DCE5DC] text-xs">
          <span className="text-[#263238] font-medium">
            Driving route to {selectedDonation.donorName}
          </span>
          <span className="font-mono tabular-nums text-[#1B5E20] font-semibold">
            {routeSummary.distanceKm} km · Est. {routeSummary.durationMins} mins
          </span>
        </div>
      )}
    </div>
  );
}
