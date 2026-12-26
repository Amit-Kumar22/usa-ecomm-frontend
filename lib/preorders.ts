import type { PreorderHoldStatus } from '../types/order.types';

/**
 * Customer-facing labels for PreorderHold.status. The backend values stay as they are;
 * RELEASED (cancelled or expired) is in the API enum too, so it gets a label as well.
 */
export function preorderStatusInfo(status?: PreorderHoldStatus | string | null): { label: string; meaning: string; tone: string } {
  switch (status) {
    case 'CONFIRMED': return { label: 'Stock ka intezaar', meaning: 'Waiting for stock', tone: 'saffron' };
    case 'ALLOCATED': return { label: 'Pack ho raha hai', meaning: 'Being prepared', tone: 'green' };
    case 'ACTIVE': return { label: 'Payment baaki', meaning: 'Payment pending', tone: 'blue' };
    case 'RELEASED': return { label: 'Released', meaning: 'Cancelled or expired', tone: 'gray' };
    default: return { label: status ? String(status) : 'Unknown', meaning: '', tone: 'gray' };
  }
}

export function formatPreorderDateTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
