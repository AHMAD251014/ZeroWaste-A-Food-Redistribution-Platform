import { QuantityUnit } from '../types/zerowaste';

export function makeId(prefix = 'zw'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function generatePickupCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return String(num);
}

export async function hashPickupCode(code: string): Promise<string> {
  const data = new TextEncoder().encode(code.trim());
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function estimateKg(quantity: number, unit: QuantityUnit): number {
  const factor: Record<QuantityUnit, number> = {
    kg: 1,
    portions: 0.45,
    boxes: 2.2,
    packets: 0.6,
  };
  return Math.round(quantity * (factor[unit] ?? 1) * 10) / 10;
}

export interface ExpiryInfo {
  label: string;
  isExpired: boolean;
  isUrgent2h: boolean;
  isWarning6h: boolean;
  remainingMs: number;
}

export function getExpiryInfo(deadlineIso: string, nowMs: number = Date.now()): ExpiryInfo {
  const target = new Date(deadlineIso).getTime();
  if (Number.isNaN(target)) {
    return {
      label: 'Invalid deadline',
      isExpired: false,
      isUrgent2h: false,
      isWarning6h: false,
      remainingMs: 0,
    };
  }
  const diff = target - nowMs;
  if (diff <= 0) {
    return {
      label: 'Expired',
      isExpired: true,
      isUrgent2h: false,
      isWarning6h: false,
      remainingMs: 0,
    };
  }
  const totalMins = Math.floor(diff / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  const days = Math.floor(hours / 24);

  let label = '';
  if (days >= 1) {
    label = `${days}d ${hours % 24}h left`;
  } else if (hours >= 1) {
    label = `${hours}h ${mins}m left`;
  } else {
    label = `${mins}m left`;
  }

  return {
    label,
    isExpired: false,
    isUrgent2h: diff <= 2 * 3600 * 1000,
    isWarning6h: diff <= 6 * 3600 * 1000,
    remainingMs: diff,
  };
}

export function formatDateTime(value: any): string {
  if (!value) return '—';
  let date: Date;
  if (typeof value?.toDate === 'function') {
    date = value.toDate();
  } else {
    date = new Date(value);
  }
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export async function compressImageToDataUrl(
  file: File,
  maxWidth = 720,
  quality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Failed to decode image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}
