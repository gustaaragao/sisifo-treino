import type { DurationUnit, WeightUnit } from '@/types/models';

export function roundClean(num: number): number {
  const n = Number(num);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

export function roundToHalf(num: number): number {
  const n = Number(num);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 2) / 2;
}

export function formatNumber(num: number | string | null | undefined, maxDecimals = 1): string {
  const n = Number(num) || 0;
  return n.toLocaleString('pt-BR', { maximumFractionDigits: maxDecimals });
}

export function formatVolume(vol: number, unit: WeightUnit = 'kg'): string {
  const v = Math.round(Number(vol) || 0);
  return `${v.toLocaleString('pt-BR')} ${unit}`;
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function formatDurationHuman(seconds: number): string {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}min`;
  if (m > 0) return `${m} min`;
  return `${s} s`;
}

export function formatExerciseDuration(val: number, unit: DurationUnit = 's'): string {
  const n = Number(val) || 0;
  return unit === 'min' ? `${formatNumber(n)} min` : `${formatNumber(n)} s`;
}

export function formatDateShort(iso: string | Date | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function formatDateFull(iso: string | Date | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

export function formatTimeHM(iso: string | Date | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function toDateInputValue(iso: string | Date | null | undefined): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return toDateInputValue(new Date());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatSnapshotDate(iso: string | null | undefined): string {
  if (!iso) return '';
  return `${formatDateShort(iso)} às ${formatTimeHM(iso)}`;
}
