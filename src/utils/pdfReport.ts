import { jsPDF } from 'jspdf';
import { FoodDonation, NgoProfile, UserPublicProfile } from '../types/zerowaste';
import { estimateKg } from './helpers';

export function exportImpactPdfReport(params: {
  donations: FoodDonation[];
  users: UserPublicProfile[];
  ngos: NgoProfile[];
  startDate?: string;
  endDate?: string;
}) {
  const { donations, users, ngos, startDate, endDate } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  const filtered = donations.filter((d) => {
    const t = new Date(d.preparationDate).getTime();
    if (Number.isNaN(t)) return true;
    if (startDate && t < new Date(startDate).getTime()) return false;
    if (endDate && t > new Date(endDate).getTime() + 86400000) return false;
    return true;
  });

  const completed = filtered.filter((d) => ['Completed', 'Collected'].includes(d.status));
  const expired = filtered.filter((d) => d.status === 'Expired');
  const totalEstimatedKg = completed.reduce(
    (acc, d) => acc + (d.estimatedKg ?? estimateKg(d.totalQuantity, d.unit)),
    0
  );
  const expiredKg = expired.reduce(
    (acc, d) => acc + (d.estimatedKg ?? estimateKg(d.totalQuantity, d.unit)),
    0
  );
  const verifiedNgos = ngos.filter((n) => n.verificationStatus === 'verified').length;
  const activeDonors = users.filter((u) => u.role === 'donor' && u.accountStatus === 'active').length;
  const successRate =
    filtered.length > 0 ? Math.round((completed.length / filtered.length) * 100) : 0;

  let y = 52;
  doc.setFillColor(27, 94, 32);
  doc.rect(40, y - 24, 515, 54, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('ZeroWaste — Food Redistribution Impact Report', 54, y);
  doc.setFontSize(10);
  doc.text(
    `Sindh Madarsatul Islam University (SMIU), Karachi  |  Generated: ${new Date().toLocaleDateString()}`,
    54,
    y + 18
  );

  y += 56;
  doc.setTextColor(38, 50, 56);
  doc.setFontSize(11);
  doc.text(
    `Date Range: ${startDate || 'All Records'} to ${endDate || 'Present'}`,
    40,
    y
  );

  y += 24;
  doc.setFontSize(13);
  doc.text('Platform Summary Metrics', 40, y);
  y += 16;
  doc.setFontSize(10);
  const lines = [
    `Total Food Listings Evaluated: ${filtered.length}`,
    `Completed & Collected Donations: ${completed.length} (${successRate}% completion rate)`,
    `Estimated Food Redistributed: ${totalEstimatedKg.toFixed(1)} kg (estimated from unit conversions)`,
    `Expired Food Quantity: ${expiredKg.toFixed(1)} kg (${expired.length} listings)`,
    `Active Donors: ${activeDonors}  |  Verified NGOs: ${verifiedNgos}`,
  ];
  for (const line of lines) {
    doc.text(`• ${line}`, 48, y);
    y += 16;
  }

  y += 14;
  doc.setFontSize(13);
  doc.text('Distribution by Food Category', 40, y);
  y += 16;
  doc.setFontSize(10);

  const byCategory: Record<string, { count: number; kg: number }> = {};
  for (const d of filtered) {
    const key = d.category;
    if (!byCategory[key]) byCategory[key] = { count: 0, kg: 0 };
    byCategory[key].count += 1;
    byCategory[key].kg += d.estimatedKg ?? estimateKg(d.totalQuantity, d.unit);
  }

  Object.entries(byCategory).forEach(([cat, stats]) => {
    doc.text(`• ${cat}: ${stats.count} listings (~${stats.kg.toFixed(1)} kg)`, 48, y);
    y += 15;
  });

  y += 18;
  doc.setFontSize(9);
  doc.setTextColor(84, 110, 122);
  doc.text(
    'Methodological Note: Kilogram totals are estimates derived from donor-reported units (portions, boxes, packets, kg).',
    40,
    y
  );
  doc.text(
    'Unverified environmental savings (e.g., exact CO2 or water offsets) are intentionally excluded from factual totals.',
    40,
    y + 13
  );

  doc.save(`ZeroWaste_Impact_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
}
