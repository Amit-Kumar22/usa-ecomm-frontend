// Display helpers shared by the inventory Batches and Near-Expiry pages.
// The API sends expiryDate and daysToExpiry as null for goods that do not
// expire, so nothing here may assume a batch has an expiry.
import type { BadgeTone } from './catalog';
import { formatDateOnly } from './procurement';
import { errorStatus } from './warehouse';

export const BATCH_QC_STATUSES = ['PENDING', 'PASSED', 'FAILED'] as const;
export const BATCH_STATUSES = ['ACTIVE', 'EXPIRED'] as const;

/** Sort criteria the batches endpoint supports (expiryDate, createdAt, batchNo). */
export const BATCH_SORT_OPTIONS = [
  { value: 'expiryDate,asc', label: 'Expiry (soonest first)' },
  { value: 'expiryDate,desc', label: 'Expiry (latest first)' },
  { value: 'createdAt,desc', label: 'Created (newest first)' },
  { value: 'createdAt,asc', label: 'Created (oldest first)' },
  { value: 'batchNo,asc', label: 'Batch no (A–Z)' },
  { value: 'batchNo,desc', label: 'Batch no (Z–A)' },
] as const;

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

export function hasExpiry(batch: { expiryDate?: string | null }): boolean {
  return Boolean(batch.expiryDate);
}

/** "12 Mar 2027", or "Not set" for goods that do not expire. */
export function formatExpiryDate(value?: string | null): string {
  return value ? formatDateOnly(value) : 'Not set';
}

/** "Today", "5 days", "Expired 3 days ago", or "N/A" when there is no expiry. */
export function formatDaysToExpiry(days?: number | null): string {
  if (!isNum(days)) return 'N/A';
  if (days === 0) return 'Today';
  if (days < 0) return `Expired ${-days} day${days === -1 ? '' : 's'} ago`;
  return `${days} day${days === 1 ? '' : 's'}`;
}

export function daysToExpiryTone(days?: number | null): BadgeTone {
  if (!isNum(days)) return 'gray';
  if (days <= 7) return 'red';
  if (days <= 30) return 'saffron';
  return 'green';
}

export function qcTone(status?: string | null): BadgeTone {
  return status === 'PASSED' ? 'green' : status === 'FAILED' ? 'red' : 'saffron';
}

export function formatQty(value?: number | null): string {
  return isNum(value) ? value.toLocaleString() : '—';
}

/**
 * Message for a failed inventory request. 401 means the session could not be
 * refreshed (the caller should sign the user out); 403 means the role lacks access.
 */
export function inventoryErrorMessage(err: unknown, what: string): { message: string; unauthenticated: boolean } {
  const status = errorStatus(err);
  if (status === 401) {
    return { message: 'Your session has expired. Please sign in again.', unauthenticated: true };
  }
  if (status === 403) {
    return { message: `You do not have permission to view ${what}. Ask a Super Admin to grant access.`, unauthenticated: false };
  }
  const detail = err instanceof Error && err.message ? err.message : '';
  return { message: detail ? `Could not load ${what}: ${detail}` : `Could not load ${what}.`, unauthenticated: false };
}
