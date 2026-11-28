import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Donation, NgoProfile } from '../types/zerowaste';
import { KARACHI_CENTER } from '../data/karachiLocations';
import { calculateDistanceKm } from '../utils/geo';

interface KarachiMapProps {
  mode: 'discover' | 'picker';
  donations?: Donation[];
  ngos?: NgoProfile[];
  userLocation?: { latitude: number; longitude: number; label?: string };
  radiusKm?: number | null;
  selectedPosition?: { latitude: number; longitude: number };
  onSelectPosition?: (lat: number, lng: number) => void;
  onSelectDonation?: (donation: Donation) => void;
  heightClass?: string;
}

export function KarachiMap({
  mode,
  donations = [],
  ngos = [],
  userLocation = KARACHI_CENTER,
  radiusKm = null,
  selectedPosition,
  onSelectPosition,
  onSelectDonation,
  heightClass = 'h-[460px]',
}: KarachiMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialLat = selectedPosition?.latitude ?? userLocation.latitude ?? KARACHI_CENTER.latitude;
    const initialLng = selectedPosition?.longitude ?? userLocation.longitude ?? KARACHI_CENTER.longitude;

    const map = L.map(containerRef.current, {
      center: [initialLat, initialLng],
      zoom: 12,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (mode === 'picker' && onSelectPosition) {
      const handler = (e: L.LeafletMouseEvent) => {
        onSelectPosition(
          Math.round(e.latlng.lat * 100000) / 100000,
          Math.round(e.latlng.lng * 100000) / 100000
        );
      };
      map.on('click', handler);
      return () => {
        map.off('click', handler);
      };
    }
  }, [mode, onSelectPosition]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (mode === 'picker') {
      const lat = selectedPosition?.latitude ?? KARACHI_CENTER.latitude;
      const lng = selectedPosition?.longitude ?? KARACHI_CENTER.longitude;
      const marker = L.circleMarker([lat, lng], {
        radius: 10,
        color: '#1B5E20',
        weight: 3,
        fillColor: '#43A047',
        fillOpacity: 0.85,
      });
      marker.bindTooltip(`Selected Pickup Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`, {
        permanent: false,
      });
      marker.addTo(group);
      map.setView([lat, lng], map.getZoom());
      return;
    }

    // Discovery mode: User location pin & radius ring
    const uLat = userLocation.latitude;
    const uLng = userLocation.longitude;

    const userPin = L.circleMarker([uLat, uLng], {
      radius: 8,
      color: '#1E293B',
      weight: 2.5,
      fillColor: '#0284C7',
      fillOpacity: 0.9,
    });
    userPin.bindTooltip(userLocation.label || 'Your Reference Location (Karachi)');
    userPin.addTo(group);

    if (radiusKm && radiusKm > 0) {
      L.circle([uLat, uLng], {
        radius: radiusKm * 1000,
        color: '#1B5E20',
        weight: 1.5,
        dashArray: '6 4',
        fillColor: '#43A047',
        fillOpacity: 0.06,
      }).addTo(group);
    }

    // Donation markers
    for (const d of donations) {
      const dist = calculateDistanceKm(uLat, uLng, d.latitude, d.longitude);
      if (radiusKm && dist > radiusKm) continue;

      const isUrgent = Date.parse(d.pickupDeadline) - Date.now() <= 2 * 3600 * 1000;
      const pinColor = isUrgent ? '#D97706' : '#1B5E20';
      const fill = isUrgent ? '#FF9800' : '#43A047';

      const marker = L.circleMarker([d.latitude, d.longitude], {
        radius: 9,
        color: pinColor,
        weight: 2.5,
        fillColor: fill,
        fillOpacity: 0.9,
      });

      const popupDiv = document.createElement('div');
      popupDiv.className = 'text-xs space-y-1 min-w-[190px]';
      popupDiv.innerHTML = `
        <div class="font-semibold text-slate-900">${d.foodName}</div>
        <div class="text-slate-600">${d.donorName} · ${d.area}</div>
        <div class="text-slate-700 font-medium">${d.availableQuantity} ${d.unit} · ${dist} km away</div>
      `;
      if (onSelectDonation) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'View & Request';
        btn.className =
          'mt-1.5 inline-block px-2.5 py-1 bg-[#1B5E20] text-white rounded text-[11px] font-medium hover:bg-[#154A19] cursor-pointer';
        btn.onclick = () => onSelectDonation(d);
        popupDiv.appendChild(btn);
      }

      marker.bindPopup(popupDiv);
      marker.addTo(group);
    }

    // Verified NGO markers
    for (const ngo of ngos) {
      const ngoPin = L.circleMarker([ngo.latitude, ngo.longitude], {
        radius: 6,
        color: '#0F172A',
        weight: 2,
        fillColor: '#FFFFFF',
        fillOpacity: 1,
      });
      ngoPin.bindTooltip(`Verified NGO: ${ngo.organizationName} (${ngo.area})`);
      ngoPin.addTo(group);
    }
  }, [mode, donations, ngos, userLocation, radiusKm, selectedPosition, onSelectDonation]);

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className={`w-full ${heightClass} rounded-xl border border-[#E2E8E2] overflow-hidden bg-[#EEF3EE]`}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#546E7A]">
        <span>
          Map tiles via OpenStreetMap (Karachi, Sindh fallback). Use individual listing cards for turn-by-turn Google Maps directions.
        </span>
        {mode === 'discover' && (
          <span className="font-mono tabular-nums">
            Center: {userLocation.latitude.toFixed(4)}, {userLocation.longitude.toFixed(4)}
          </span>
        )}
      </div>
    </div>
  );
}
