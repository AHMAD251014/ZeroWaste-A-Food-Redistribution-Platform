import { useMemo, useState } from 'react';
import { ExternalLink, LocateFixed, MapPin } from 'lucide-react';
import type { Donation, NgoProfile } from '../../types/zerowaste';
import { KARACHI_HUBS } from '../../data/karachiLocations';
import { KarachiMap } from '../KarachiMap';
import { buildGoogleMapsDirectionsUrl, calculateDistanceKm } from '../../utils/geo';
import { getEffectiveDonationStatus, getExpiryCountdown } from '../../utils/formatters';

interface MapViewProps {
  donations: Donation[];
  ngos: NgoProfile[];
  userLocation: { latitude: number; longitude: number; label: string };
  onChangeUserLocation: (loc: { latitude: number; longitude: number; label: string }) => void;
  onSelectDonation: (d: Donation) => void;
}

export function MapView({
  donations,
  ngos,
  userLocation,
  onChangeUserLocation,
  onSelectDonation,
}: MapViewProps) {
  const [radiusKm, setRadiusKm] = useState<number | null>(15);
  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);

  const activeDonations = useMemo(() => {
    return donations
      .filter((d) => {
        const st = getEffectiveDonationStatus(d);
        return st === 'Available' || st === 'Requested';
      })
      .map((d) => ({
        donation: d,
        distanceKm: calculateDistanceKm(
          userLocation.latitude,
          userLocation.longitude,
          d.latitude,
          d.longitude
        ),
      }))
      .filter((item) => !radiusKm || item.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [donations, userLocation, radiusKm]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Browser geolocation is unavailable. Select a Karachi neighborhood hub instead.');
      return;
    }
    setLocating(true);
    setGeoMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChangeUserLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          label: 'Your Live GPS Position',
        });
        setLocating(false);
      },
      () => {
        setGeoMessage('Location permission denied. Using Karachi Saddar hub coordinates.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#263238]">Karachi Food Redistribution Map</h2>
          <p className="text-sm text-[#546E7A]">
            Discover nearby surplus food pickup points and verified NGO centers across Karachi, Sindh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value=""
            onChange={(e) => {
              const hub = KARACHI_HUBS.find((h) => h.id === e.target.value);
              if (hub) {
                onChangeUserLocation({
                  latitude: hub.latitude,
                  longitude: hub.longitude,
                  label: hub.name,
                });
              }
            }}
            aria-label="Jump to Karachi hub"
            className="px-3 py-2 bg-white border border-[#E2E8E2] rounded-lg text-xs text-[#263238]"
          >
            <option value="">Switch Karachi Hub ({userLocation.label})</option>
            {KARACHI_HUBS.map((hub) => (
              <option key={hub.id} value={hub.id}>
                {hub.area} — {hub.name}
              </option>
            ))}
          </select>

          <select
            value={radiusKm ?? 'all'}
            onChange={(e) => setRadiusKm(e.target.value === 'all' ? null : Number(e.target.value))}
            aria-label="Search radius"
            className="px-3 py-2 bg-white border border-[#E2E8E2] rounded-lg text-xs text-[#263238]"
          >
            <option value="5">Within 5 km</option>
            <option value="10">Within 10 km</option>
            <option value="15">Within 15 km</option>
            <option value="25">Within 25 km</option>
            <option value="all">All Karachi</option>
          </select>

          <button
            type="button"
            disabled={locating}
            onClick={handleUseGps}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1B5E20] text-white text-xs font-semibold hover:bg-[#154A19] disabled:opacity-60 whitespace-nowrap"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            {locating ? 'Locating...' : 'My GPS Location'}
          </button>
        </div>
      </div>

      {geoMessage && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
          {geoMessage}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-[#E2E8E2] rounded-xl p-4">
          <KarachiMap
            mode="discover"
            donations={activeDonations.map((i) => i.donation)}
            ngos={ngos.filter((n) => n.verificationStatus === 'verified')}
            userLocation={userLocation}
            radiusKm={radiusKm}
            onSelectDonation={onSelectDonation}
            heightClass="h-[500px]"
          />
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E2E8E2] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8E2] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#263238]">
              Nearby Surplus ({activeDonations.length})
            </h3>
            <span className="text-xs text-[#546E7A] font-mono tabular-nums">
              {radiusKm ? `≤ ${radiusKm} km` : 'City-wide'}
            </span>
          </div>

          {activeDonations.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#546E7A] space-y-2">
              <p>No active food donations within {radiusKm} km of {userLocation.label}.</p>
              <button
                type="button"
                onClick={() => setRadiusKm(null)}
                className="text-[#1B5E20] font-semibold hover:underline"
              >
                Expand to All Karachi
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8E2] max-h-[470px] overflow-y-auto">
              {activeDonations.map(({ donation, distanceKm }) => {
                const cd = getExpiryCountdown(donation.pickupDeadline);
                return (
                  <div key={donation.donationId} className="p-4 space-y-2 hover:bg-[#F5F8F5]/70">
                    <div className="flex items-center justify-between text-xs text-[#546E7A]">
                      <span>{donation.area}</span>
                      <span className="font-mono tabular-nums font-semibold text-[#1B5E20]">
                        {distanceKm} km · {cd.label}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-[#263238]">{donation.foodName}</div>
                    <div className="text-xs text-[#546E7A] flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{donation.address}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <a
                        href={buildGoogleMapsDirectionsUrl(
                          donation.latitude,
                          donation.longitude,
                          userLocation.latitude,
                          userLocation.longitude
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#546E7A] hover:text-[#263238]"
                      >
                        Directions
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onSelectDonation(donation)}
                        className="px-3 py-1 rounded-md bg-[#1B5E20] text-white text-xs font-medium hover:bg-[#154A19]"
                      >
                        Details
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
