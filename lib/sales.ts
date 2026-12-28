import type { Sale, SaleStatus } from '../types/sale.types';

/** Link to a sale's storefront page. */
export function saleHref(slug: string): string {
  return `/sales/${encodeURIComponent(slug)}`;
}

/** "15%", without trailing zeros ("12.5%"); empty when there is no discount. */
export function percentText(percentOff: number | null | undefined): string {
  const n = Number(percentOff);
  return Number.isFinite(n) && n > 0 ? `${Number(n.toFixed(2))}%` : '';
}

/** "15% off". */
export function percentOffLabel(percentOff: number | null | undefined): string {
  const text = percentText(percentOff);
  return text && `${text} off`;
}

/** "SALE -15%", the badge on a product that is in a running sale. */
export function saleBadgeText(sale: Pick<Sale, 'percentOff'>): string {
  const text = percentText(sale.percentOff);
  return text ? `SALE -${text}` : 'SALE';
}

export function isNewYearSale(sale: Pick<Sale, 'name'>): boolean {
  return /\bnew[\s-]*year/i.test(sale.name);
}

export function toTime(iso: string | null | undefined): number {
  if (!iso) return NaN;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? NaN : t;
}

export type SalePhase = 'upcoming' | 'running' | 'ended';

/** Which phase a sale is in. The API's status decides; the clock only drives the countdown. */
export function salePhase(sale: Pick<Sale, 'status'>): SalePhase {
  const status = String(sale.status || '').toUpperCase();
  if (status === 'SCHEDULED') return 'upcoming';
  return status === 'RUNNING' ? 'running' : 'ended';
}

/** What the countdown runs to: startsAt for a scheduled sale, endsAt for a running one (NaN otherwise). */
export function saleTargetTime(sale: Pick<Sale, 'status' | 'startsAt' | 'endsAt'>): number {
  const phase = salePhase(sale);
  if (phase === 'ended') return NaN;
  return toTime(phase === 'upcoming' ? sale.startsAt : sale.endsAt);
}

/**
 * Product id to the running sale that sets its price. A product already in a running sale keeps that
 * sale's price when another starts, so the earliest start wins.
 */
export function runningSalesByProduct(sales: Sale[]): Map<string, Sale> {
  const map = new Map<string, Sale>();
  sales
    .filter((s) => salePhase(s) === 'running')
    .sort((a, b) => toTime(a.startsAt) - toTime(b.startsAt))
    .forEach((sale) => (sale.products ?? []).forEach((p) => {
      if (p.productId && !map.has(p.productId)) map.set(p.productId, sale);
    }));
  return map;
}

const REFRESH_MS = 60_000;
const OVERDUE_RETRY_MS = 5_000;
const OVERDUE_WINDOW_MS = 3 * 60_000;

/**
 * How long to wait before asking the API again: just after the next countdown reaches zero, every few
 * seconds while the API has yet to move an overdue sale on, and otherwise once a minute.
 */
export function nextSaleRefreshDelay(sales: Array<Pick<Sale, 'status' | 'startsAt' | 'endsAt'>>, now: number): number {
  let delay = REFRESH_MS;
  for (const sale of sales) {
    const left = saleTargetTime(sale) - now;
    if (left > 0) delay = Math.min(delay, left + 500);
    else if (left > -OVERDUE_WINDOW_MS) delay = Math.min(delay, OVERDUE_RETRY_MS);
  }
  return delay;
}

/** True when a refresh brought nothing new, so the page need not re-render. */
export function sameSaleData(a: Sale | Sale[], b: Sale | Sale[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** "12 discounted variants" when the API gives the count (it may be admin only), else "3 products". */
export function saleCountLabel(sale: Pick<Sale, 'discountedVariants' | 'products'>): string {
  const variants = sale.discountedVariants;
  if (typeof variants === 'number' && variants > 0) return `${variants} discounted variant${variants === 1 ? '' : 's'}`;
  const count = sale.products?.length ?? 0;
  return `${count} product${count === 1 ? '' : 's'}`;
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
