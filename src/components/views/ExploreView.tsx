import { useMemo, useState } from 'react';
import { Clock, Flag, MapPin, Search, Utensils } from 'lucide-react';
import type { Announcement, Donation, FoodCategory, NgoProfile } from '../../types/zerowaste';
import { HERO_IMAGE_URL, KARACHI_HUBS } from '../../data/karachiLocations';
import { calculateDistanceKm } from '../../utils/geo';
import {
  estimateKgEquivalent,
  getEffectiveDonationStatus,
  getExpiryCountdown,
} from '../../utils/formatters';

interface ExploreViewProps {
  donations: Donation[];
  ngos: NgoProfile[];
  announcements: Announcement[];
  userLocation: { latitude: number; longitude: number; label: string };
  onSelectDonation: (d: Donation) => void;
  onReportDonation: (d: Donation) => void;
  onNavigate: (view: 'map' | 'donor' | 'ngo' | 'reports' | 'ai') => void;
}

const CATEGORIES: Array<'All' | FoodCategory> = [
  'All',
  'Cooked Meals',
  'Bakery & Breads',
  'Fresh Produce',
  'Dairy & Chilled',
  'Dry Rations',
];

export function ExploreView({
  donations,
  ngos,
  announcements,
  userLocation,
  onSelectDonation,
  onReportDonation,
  onNavigate,
}: ExploreViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | FoodCategory>('All');
  const [areaFilter, setAreaFilter] = useState<string>('All');
  const [hideExpired, setHideExpired] = useState(true);

  const areaOptions = useMemo(() => {
    const set = new Set<string>(KARACHI_HUBS.map((h) => h.area));
    donations.forEach((d) => {
      if (d.area) set.add(d.area);
    });
    return ['All', ...Array.from(set)];
  }, [donations]);

  const filtered = useMemo(() => {
    return donations.filter((d) => {
      const effective = getEffectiveDonationStatus(d);
      if (hideExpired && (effective === 'Expired' || effective === 'Cancelled' || effective === 'Completed')) {
        return false;
      }
      if (category !== 'All' && d.category !== category) return false;
      if (areaFilter !== 'All' && d.area !== areaFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${d.foodName} ${d.donorName} ${d.area} ${d.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [donations, category, areaFilter, search, hideExpired]);

  const metrics = useMemo(() => {
    const active = donations.filter((d) => {
      const st = getEffectiveDonationStatus(d);
      return st === 'Available' || st === 'Requested' || st === 'Accepted' || st === 'Ready for Pickup';
    });
    const completed = donations.filter((d) => d.status === 'Completed' || d.status === 'Collected');
    const availableKg = active.reduce(
      (sum, d) => sum + estimateKgEquivalent(d.availableQuantity, d.unit),
      0
    );
    return {
      activeCount: active.length,
      availableKg: Math.round(availableKg * 10) / 10,
      verifiedNgos: ngos.filter((n) => n.verificationStatus === 'verified').length,
      completedCount: completed.length,
    };
  }, [donations, ngos]);

  const latestAnnouncement = announcements[0];

  return (
    <div className="space-y-8">
      {/* Hero section: clean 2-column split with 16:9 documentary photo */}
      <section className="grid lg:grid-cols-12 gap-6 items-stretch bg-white border border-[#E2E8E2] rounded-xl overflow-hidden">
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#1B5E20]">
              Karachi, Sindh, Pakistan · Sindh Madarsatul Islam University FYP
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#263238] leading-tight [text-wrap:balance]">
              Save Food, Share Hope across Karachi neighborhoods.
            </h1>
            <p className="text-sm sm:text-base text-[#546E7A] max-w-2xl leading-relaxed">
              ZeroWaste connects restaurants, wedding halls, bakeries, and markets in Saddar, Clifton, PECHS, Bahadurabad, and Gulshan with verified NGOs before surplus food expires.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('donor')}
              className="px-5 py-2.5 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#154A19] transition-colors whitespace-nowrap"
            >
              Donate Surplus Food
            </button>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="px-5 py-2.5 rounded-lg border border-[#E2E8E2] bg-white text-[#263238] text-sm font-medium hover:bg-[#F5F8F5] transition-colors whitespace-nowrap"
            >
              Open Karachi Map
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="px-4 py-2.5 rounded-lg text-[#546E7A] text-sm font-medium hover:text-[#263238] transition-colors whitespace-nowrap"
            >
              Report an Issue
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[240px] bg-[#EEF3EE]">
          <img
            src={HERO_IMAGE_URL}
            alt="Prepared surplus community meal containers organized for charity pickup"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover lg:absolute lg:inset-0"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 text-white text-xs">
            <span className="font-medium">Active Corridor:</span> Saddar · Clifton · PECHS · Bahadurabad · Gulshan-e-Iqbal
          </div>
        </div>
      </section>

      {/* Full-width 4-column KPI strip below hero */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-5">
          <div className="text-xs text-[#546E7A]">Active Karachi Listings</div>
          <div className="text-2xl font-bold text-[#263238] font-mono tabular-nums mt-1">
            {metrics.activeCount}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-5">
          <div className="text-xs text-[#546E7A]">Estimated Surplus Available</div>
          <div className="text-2xl font-bold text-[#1B5E20] font-mono tabular-nums mt-1">
            {metrics.availableKg} kg
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-5">
          <div className="text-xs text-[#546E7A]">Verified Partner NGOs</div>
          <div className="text-2xl font-bold text-[#263238] font-mono tabular-nums mt-1">
            {metrics.verifiedNgos}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-5">
          <div className="text-xs text-[#546E7A]">Completed Distributions</div>
          <div className="text-2xl font-bold text-[#263238] font-mono tabular-nums mt-1">
            {metrics.completedCount}
          </div>
        </div>
      </section>

      {latestAnnouncement && (
        <section className="bg-white border border-[#E2E8E2] rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-[#263238]">
            <span className="font-semibold text-[#1B5E20]">{latestAnnouncement.title}:</span>{' '}
            <span className="text-[#546E7A]">{latestAnnouncement.message}</span>
          </div>
          <span className="text-xs text-[#546E7A] whitespace-nowrap">Platform Notice</span>
        </section>
      )}

      {/* Filter Toolbar */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E2E8E2] rounded-lg">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-[#1B5E20] text-white'
                    : 'text-[#546E7A] hover:text-[#263238] hover:bg-[#F5F8F5]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-60">
              <Search className="w-4 h-4 text-[#546E7A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search biryani, bakery, Saddar..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white border border-[#E2E8E2] rounded-lg text-sm focus:outline-none focus:border-[#1B5E20]"
              />
            </div>

            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              aria-label="Filter by Karachi area"
              className="px-3 py-2 bg-white border border-[#E2E8E2] rounded-lg text-sm text-[#263238] focus:outline-none focus:border-[#1B5E20]"
            >
              {areaOptions.map((area) => (
                <option key={area} value={area}>
                  {area === 'All' ? 'All Karachi Areas' : area}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 text-xs text-[#546E7A] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hideExpired}
                onChange={(e) => setHideExpired(e.target.checked)}
                className="rounded border-[#E2E8E2] text-[#1B5E20] focus:ring-[#1B5E20]"
              />
              Active only
            </label>
          </div>
        </div>

        {/* Listings Grid */}
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E2E8E2] rounded-xl p-10 text-center space-y-3">
            <p className="text-base font-semibold text-[#263238]">No matching surplus food listings</p>
            <p className="text-sm text-[#546E7A]">
              Try clearing your area filter or post a new surplus food donation from your kitchen.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setAreaFilter('All');
                setSearch('');
              }}
              className="px-4 py-2 rounded-lg border border-[#E2E8E2] text-sm font-medium text-[#263238] hover:bg-[#F5F8F5]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((donation) => {
              const countdown = getExpiryCountdown(donation.pickupDeadline || donation.expiryTime);
              const effective = getEffectiveDonationStatus(donation);
              const distKm = calculateDistanceKm(
                userLocation.latitude,
                userLocation.longitude,
                donation.latitude,
                donation.longitude
              );

              return (
                <article
                  key={donation.donationId}
                  className="bg-white border border-[#E2E8E2] rounded-xl overflow-hidden flex flex-col justify-between hover:border-[#1B5E20]/50 transition-colors"
                >
                  <div>
                    <div className="relative h-44 bg-[#EEF3EE]">
                      {donation.imageUrl ? (
                        <img
                          src={donation.imageUrl}
                          alt={donation.foodName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-[#546E7A] gap-1.5">
                          <Utensils className="w-6 h-6" />
                          <span className="text-xs">{donation.category}</span>
                        </div>
                      )}
                    </div>

                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#546E7A]">
                        <span className="truncate">
                          {donation.category} · {donation.area}
                        </span>
                        <span
                          className={`font-mono tabular-nums whitespace-nowrap shrink-0 flex items-center gap-1 ${
                            countdown.urgency === 'expired'
                              ? 'text-red-700 font-semibold'
                              : countdown.urgency === 'urgent'
                              ? 'text-amber-700 font-semibold'
                              : 'text-[#1B5E20]'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          {countdown.label}
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-[#263238] leading-snug">
                        {donation.foodName}
                      </h3>

                      <p className="text-xs text-[#546E7A] line-clamp-2 leading-relaxed">
                        {donation.description}
                      </p>

                      <div className="pt-2 border-t border-[#E2E8E2] flex items-center justify-between text-xs text-[#546E7A]">
                        <span className="font-mono tabular-nums font-semibold text-[#263238]">
                          {donation.availableQuantity} {donation.unit} · {effective}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <MapPin className="w-3 h-3 text-[#1B5E20]" />
                          {distKm} km
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 py-3 bg-[#F5F8F5]/70 border-t border-[#E2E8E2] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onReportDonation(donation)}
                      className="inline-flex items-center gap-1 text-xs text-[#546E7A] hover:text-red-700 transition-colors"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Report
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectDonation(donation)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#1B5E20] text-white text-xs font-semibold hover:bg-[#154A19] transition-colors whitespace-nowrap"
                    >
                      View & Request
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
