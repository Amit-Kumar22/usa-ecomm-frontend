import type { Sale, SaleStatus } from '../types/sale.types';

/** Link to a sale's storefront page. */
export function saleHref(slug: string): string {
  return `/sales/${encodeURIComponent(slug)}`;
}

/** "15% off", without trailing zeros ("12.5% off"). */
export function percentOffLabel(percentOff: number | null | undefined): string {
  const n = Number(percentOff);
  if (!Number.isFinite(n) || n <= 0) return '';
  return `${Number(n.toFixed(2))}% off`;
}

export function toTime(iso: string | null | undefined): number {
  if (!iso) return NaN;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? NaN : t;
}

export type SalePhase = 'upcoming' | 'running' | 'ended';

/**
 * Which phase a sale is in at `now`. Swagger: RUNNING counts down to endsAt, SCHEDULED to startsAt.
 * The clock moves a scheduled sale on once startsAt passes (the API flips its status shortly after).
 */
export function salePhase(sale: Pick<Sale, 'status' | 'startsAt' | 'endsAt'>, now: number): SalePhase {
  const status = String(sale.status || '').toUpperCase();
  if (status === 'ENDED' || status === 'CANCELLED') return 'ended';
  const start = toTime(sale.startsAt);
  const end = toTime(sale.endsAt);
  if (Number.isFinite(end) && now >= end) return 'ended';
  if (status === 'SCHEDULED' && Number.isFinite(start) && now < start) return 'upcoming';
  if (status === 'SCHEDULED' && !Number.isFinite(start)) return 'upcoming';
  return 'running';
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function countdownParts(ms: number): CountdownParts {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

/** "2d 04h 09m 05s", dropping the days part when zero. */
export function formatCountdown(ms: number): string {
  const p = countdownParts(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  const rest = `${pad(p.hours)}h ${pad(p.minutes)}m ${pad(p.seconds)}s`;
  return p.days > 0 ? `${p.days}d ${rest}` : rest;
}

/** "20 Dec 2026, 2:45 pm" in the viewer's time zone. */
export function formatSaleDateTime(iso: string | null | undefined): string {
  const t = toTime(iso);
  if (!Number.isFinite(t)) return '—';
  return new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
}

const STATUS_INFO: Record<SaleStatus, { label: string; tone: string }> = {
  SCHEDULED: { label: 'Scheduled', tone: 'blue' },
  RUNNING: { label: 'Running', tone: 'green' },
  ENDED: { label: 'Ended', tone: 'gray' },
  CANCELLED: { label: 'Cancelled', tone: 'red' },
};

export function saleStatusInfo(status: string | null | undefined): { label: string; tone: string } {
  const key = String(status || '').toUpperCase() as SaleStatus;
  return STATUS_INFO[key] ?? { label: status ? String(status) : 'Unknown', tone: 'gray' };
}
