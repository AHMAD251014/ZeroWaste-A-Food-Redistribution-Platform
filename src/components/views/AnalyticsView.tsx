import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import type { Donation, NgoProfile } from '../../types/zerowaste';
import {
  downloadDonationsCsv,
  estimateKgEquivalent,
  getEffectiveDonationStatus,
} from '../../utils/formatters';

interface AnalyticsViewProps {
  donations: Donation[];
  ngos: NgoProfile[];
}

export function AnalyticsView({ donations, ngos }: AnalyticsViewProps) {
  const [areaFilter, setAreaFilter] = useState('All');

  const scoped = useMemo(
    () => (areaFilter === 'All' ? donations : donations.filter((d) => d.area === areaFilter)),
    [donations, areaFilter]
  );

  const summary = useMemo(() => {
    let totalKg = 0;
    let rescuedKg = 0;
    let expiredKg = 0;
    let completedCount = 0;
    const categoryTotals: Record<string, number> = {};
    const areaCounts: Record<string, number> = {};

    for (const d of scoped) {
      const kg = estimateKgEquivalent(d.totalQuantity, d.unit);
      const claimedKg = estimateKgEquivalent(d.totalQuantity - d.availableQuantity, d.unit);
      const eff = getEffectiveDonationStatus(d);

      totalKg += kg;
      if (eff === 'Completed' || eff === 'Collected') {
        rescuedKg += kg;
        completedCount += 1;
      } else if (eff === 'Expired') {
        expiredKg += estimateKgEquivalent(d.availableQuantity, d.unit);
        rescuedKg += claimedKg;
      } else {
        rescuedKg += claimedKg;
      }

      categoryTotals[d.category] = (categoryTotals[d.category] || 0) + kg;
      areaCounts[d.area] = (areaCounts[d.area] || 0) + 1;
    }

    const successRate =
      scoped.length > 0 ? Math.round(((completedCount || rescuedKg > 0 ? Math.max(completedCount, 1) : 0) / scoped.length) * 100) : 0;

    return {
      totalKg: Math.round(totalKg * 10) / 10,
      rescuedKg: Math.round(rescuedKg * 10) / 10,
      expiredKg: Math.round(expiredKg * 10) / 10,
      completedCount,
      verifiedNgos: ngos.filter((n) => n.verificationStatus === 'verified').length,
      successRate: Math.min(100, successRate),
      categoryEntries: Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]),
      areaEntries: Object.entries(areaCounts).sort((a, b) => b[1] - a[1]),
    };
  }, [scoped, ngos]);

  const maxCatKg = Math.max(1, ...summary.categoryEntries.map(([, v]) => v));
  const areas = useMemo(
    () => ['All', ...Array.from(new Set(donations.map((d) => d.area).filter(Boolean)))],
    [donations]
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#263238]">Impact Analytics &amp; Reports</h2>
          <p className="text-sm text-[#546E7A]">
            Live Karachi redistribution volume, category breakdown, and downloadable reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            aria-label="Filter analytics by Karachi area"
            className="px-3 py-2 bg-white border border-[#E2E8E2] rounded-lg text-xs text-[#263238]"
          >
            {areas.map((a) => (
              <option key={a} value={a}>
                {a === 'All' ? 'All Karachi Areas' : a}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => downloadDonationsCsv(scoped)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E8E2] bg-white text-xs font-medium text-[#263238] hover:bg-[#F5F8F5]"
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1B5E20] text-white text-xs font-semibold hover:bg-[#154A19]"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-5">
          <div className="text-xs text-[#546E7A]">Total Listed Food (Est.)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#263238] mt-1">
            {summary.totalKg} kg
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-5">
          <div className="text-xs text-[#546E7A]">Claimed / Rescued (Est.)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#1B5E20] mt-1">
            {summary.rescuedKg} kg
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-5">
          <div className="text-xs text-[#546E7A]">Verified Partner NGOs</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#263238] mt-1">
            {summary.verifiedNgos}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-5">
          <div className="text-xs text-[#546E7A]">Expired Unclaimed (Est.)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {summary.expiredKg} kg
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Category Distribution Bar Chart */}
        <section className="bg-white border border-[#E2E8E2] rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#263238]">
            Surplus Food by Category (Estimated kg)
          </h3>
          {summary.categoryEntries.length === 0 ? (
            <p className="text-sm text-[#546E7A]">No category data available for this selection.</p>
          ) : (
            <div className="space-y-3.5">
              {summary.categoryEntries.map(([cat, kg]) => (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#263238]">{cat}</span>
                    <span className="font-mono tabular-nums text-[#546E7A]">
                      {Math.round(kg * 10) / 10} kg
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#EEF3EE] overflow-hidden">
                    <div
                      className="h-full bg-[#1B5E20] rounded-full"
                      style={{ width: `${Math.max(6, (kg / maxCatKg) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Active Karachi Locations */}
        <section className="bg-white border border-[#E2E8E2] rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#263238]">
            Most Active Karachi Neighborhoods
          </h3>
          {summary.areaEntries.length === 0 ? (
            <p className="text-sm text-[#546E7A]">No neighborhood activity recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#E2E8E2]">
              {summary.areaEntries.map(([areaName, count]) => (
                <div key={areaName} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="text-[#263238] font-medium">{areaName}, Karachi</span>
                  <span className="font-mono tabular-nums text-xs text-[#546E7A]">
                    {count} listing{count === 1 ? '' : 's'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Methodology Note */}
      <div className="p-4 rounded-xl bg-white border border-[#E2E8E2] text-xs text-[#546E7A] leading-relaxed">
        <span className="font-semibold text-[#263238]">Impact Estimation Disclaimer:</span> Kilogram figures are estimated using standard conversion factors (1 portion ≈ 0.45 kg, 1 box ≈ 2.5 kg, 1 packet ≈ 0.5 kg) for reporting transparency. Unverified environmental carbon/water multipliers are intentionally omitted rather than presented as measured facts.
      </div>
    </div>
  );
}
