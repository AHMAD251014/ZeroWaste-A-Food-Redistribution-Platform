import type { Donation, DonationStatus } from '../types/zerowaste';

export function getEffectiveDonationStatus(donation: Donation, nowMs = Date.now()): DonationStatus {
  const deadlineMs = Date.parse(donation.pickupDeadline || donation.expiryTime);
  if (
    !Number.isNaN(deadlineMs) &&
    deadlineMs <= nowMs &&
    (donation.status === 'Available' || donation.status === 'Requested')
  ) {
    return 'Expired';
  }
  return donation.status;
}

export function getExpiryCountdown(isoTime: string, nowMs = Date.now()): {
  label: string;
  urgency: 'expired' | 'urgent' | 'warning' | 'nominal';
  minutesLeft: number;
} {
  const target = Date.parse(isoTime);
  if (Number.isNaN(target)) {
    return { label: 'Schedule pending', urgency: 'nominal', minutesLeft: 9999 };
  }
  const diffMs = target - nowMs;
  const minutesLeft = Math.floor(diffMs / 60000);
  if (minutesLeft <= 0) {
    return { label: 'Expired', urgency: 'expired', minutesLeft: 0 };
  }
  const hours = Math.floor(minutesLeft / 60);
  const mins = minutesLeft % 60;
  if (minutesLeft <= 120) {
    return {
      label: hours > 0 ? `${hours}h ${mins}m left` : `${mins}m left`,
      urgency: 'urgent',
      minutesLeft,
    };
  }
  if (minutesLeft <= 360) {
    return {
      label: `${hours}h ${mins}m left`,
      urgency: 'warning',
      minutesLeft,
    };
  }
  return {
    label: hours >= 24 ? `${Math.floor(hours / 24)}d ${hours % 24}h left` : `${hours}h ${mins}m left`,
    urgency: 'nominal',
    minutesLeft,
  };
}

export function estimateKgEquivalent(quantity: number, unit: string): number {
  switch (unit) {
    case 'kg':
      return quantity;
    case 'portions':
      return Math.round(quantity * 0.45 * 10) / 10;
    case 'boxes':
      return Math.round(quantity * 2.5 * 10) / 10;
    case 'packets':
      return Math.round(quantity * 0.5 * 10) / 10;
    default:
      return quantity;
  }
}

export function formatShortDate(value: unknown): string {
  if (!value) return 'Just now';
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    if (!Number.isNaN(ms)) {
      return new Date(ms).toLocaleString('en-PK', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    return value;
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toLocaleString('en-PK', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return 'Recently';
}

export async function compressImageToDataUrl(
  file: File,
  maxWidth = 800,
  quality = 0.72
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file selected.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mimeType = 'image/jpeg';
        const dataUrl = canvas.toDataURL(mimeType, quality);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ dataUrl, base64, mimeType });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function downloadDonationsCsv(donations: Donation[], filename = 'zerowaste-karachi-report.csv') {
  const headers = [
    'Donation ID',
    'Food Name',
    'Category',
    'Food Type',
    'Donor',
    'Area',
    'City',
    'Total Quantity',
    'Available Quantity',
    'Unit',
    'Est. Kg',
    'Status',
    'Pickup Deadline',
  ];
  const escape = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const rows = donations.map((d) =>
    [
      d.donationId,
      d.foodName,
      d.category,
      d.foodType,
      d.donorName,
      d.area,
      d.city,
      d.totalQuantity,
      d.availableQuantity,
      d.unit,
      estimateKgEquivalent(d.totalQuantity, d.unit),
      getEffectiveDonationStatus(d),
      d.pickupDeadline,
    ]
      .map(escape)
      .join(',')
  );
  const csv = [headers.map(escape).join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
