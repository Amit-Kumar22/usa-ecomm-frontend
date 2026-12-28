import { refundRoleLimitMessage } from './refund-limit';
import { formatDateTime } from './payments';
import { isAdminRole, normalizeRole } from './authHelpers';
import type { BadgeTone } from './payments';
import type {
  AdminIssue,
  Issue,
  IssueStatus,
  IssueAction,
  IssueStatusFilter,
  IssueType,
} from '../types/issue.types';

export { formatDateShort, formatDateTime, humanizeStatus, shortId } from './payments';

export const MAX_ISSUE_NOTE_LENGTH = 1000;
export const MAX_REFUND_AMOUNT_DECIMALS = 2;

export const ISSUE_STATUS_TABS: ReadonlyArray<{
  status: IssueStatusFilter;
  label: string;
  href: string;
}> = [
  { status: null, label: 'All Issues', href: '/admin/issues' },
  { status: 'OPEN', label: 'Open Issues', href: '/admin/issues/open' },
  { status: 'REFUND_APPROVED', label: 'Refund Approved', href: '/admin/issues/refund-approved' },
  { status: 'RESHIP_APPROVED', label: 'Reship Approved', href: '/admin/issues/reship-approved' },
  { status: 'EXCHANGE_APPROVED', label: 'Exchange Approved', href: '/admin/issues/exchange-approved' },
  { status: 'REJECTED', label: 'Rejected', href: '/admin/issues/rejected' },
];

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  OPEN: 'Open',
  REFUND_APPROVED: 'Refund Approved',
  RESHIP_APPROVED: 'Reship Approved',
  EXCHANGE_APPROVED: 'Exchange Approved',
  REJECTED: 'Rejected',
};

export const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  DAMAGED: 'Damaged',
  WRONG_ITEM: 'Wrong Item',
  MISSING_ITEM: 'Missing Item',
  SIZE_EXCHANGE: 'Size Exchange',
};

/** Order of the issue types offered to customers and in admin filters. */
export const ISSUE_TYPES: readonly IssueType[] = ['DAMAGED', 'WRONG_ITEM', 'MISSING_ITEM', 'SIZE_EXCHANGE'];

/** Backend rule: photoIds are required for DAMAGED and WRONG_ITEM only. */
export function issuePhotosRequired(type: IssueType): boolean {
  return type === 'DAMAGED' || type === 'WRONG_ITEM';
}

/** Readable label for the replacement size of a SIZE_EXCHANGE line, or '' when there is none. */
export function issueExchangeLabel(
  exchange?: { sku?: string | null; variantName?: string | null; variantId?: string | null } | null,
): string {
  if (!exchange) return '';
  return [exchange.variantName, exchange.sku].filter(Boolean).join(' · ')
    || (exchange.variantId ? `Variant ${exchange.variantId}` : '');
}

export function issueStatusLabel(status?: string | null): string {
  if (!status) return '—';
  return ISSUE_STATUS_LABELS[status as IssueStatus] ?? status;
}

export function issueTypeLabel(type?: string | null): string {
  if (!type) return '—';
  return ISSUE_TYPE_LABELS[type as IssueType] ?? type;
}

export function issueStatusTone(status?: string | null): BadgeTone {
  switch (status) {
    case 'OPEN':
      return 'saffron';
    case 'REFUND_APPROVED':
      return 'green';
    case 'RESHIP_APPROVED':
    case 'EXCHANGE_APPROVED':
      return 'blue';
    case 'REJECTED':
      return 'red';
    default:
      return 'gray';
  }
}

export function issueTypeTone(type?: string | null): BadgeTone {
  switch (type) {
    case 'DAMAGED':
      return 'saffron';
    case 'WRONG_ITEM':
      return 'blue';
    case 'MISSING_ITEM':
      return 'red';
    case 'SIZE_EXCHANGE':
      return 'green';
    default:
      return 'gray';
  }
}

export function isOpenIssue(issue?: Pick<Issue, 'status'> | null): boolean {
  return issue?.status === 'OPEN';
}

export function issueUnitCount(issue?: Pick<Issue, 'items'> | null): number {
  return (issue?.items ?? []).reduce((total, item) => total + (Number(item.quantity) || 0), 0);
}

export function issueReportingWindow(value?: string | null): {
  canReport: boolean;
  /** True only when a real deadline exists and has passed. */
  expired: boolean;
  label: string;
} {
  if (!value) return { canReport: false, expired: false, label: 'Issue reporting is not available for this order.' };
  const deadline = new Date(value);
  if (Number.isNaN(deadline.getTime())) {
    return { canReport: false, expired: false, label: 'The issue reporting deadline is unavailable.' };
  }
  if (deadline.getTime() <= Date.now()) {
    return {
      canReport: false,
      expired: true,
      label: `The reporting window closed on ${formatDateTime(value)}. New problem reports can no longer be submitted for this order.`,
    };
  }
  return {
    canReport: true,
    expired: false,
    label: `You can report an issue until ${formatDateTime(value)}.`,
  };
}

export function issueProductNames(issue?: Pick<Issue, 'items'> | null): string {
  const items = issue?.items ?? [];
  if (items.length === 0) return 'No products listed';
  return items.map((item) => item.productName || 'Unknown product').join(', ');
}

export function issueSortNote(status: IssueStatusFilter): string {
  return status ? 'Oldest first' : 'Newest first';
}

/**
 * Decisions an admin may take on a report. Only OPEN reports can be decided.
 * SIZE_EXCHANGE reports are approved through /exchange and never through /reship
 * (the backend answers 409 ISSUE_NOT_ALLOWED); refund and reject stay available to them.
 */
export function issueActionsFor(issue?: Pick<Issue, 'status' | 'type'> | null): IssueAction[] {
  if (!issue || issue.status !== 'OPEN') return [];
  return issue.type === 'SIZE_EXCHANGE'
    ? ['exchange', 'refund', 'reject']
    : ['refund', 'reship', 'reject'];
}

/** ADMIN, SUPER_ADMIN and SUPPORT may view reports and record decisions; the API enforces the same rule. */
export function canDecideIssues(role: unknown): boolean {
  return isAdminRole(role) || normalizeRole(role).includes('SUPPORT');
}

export function canTakeIssueAction(issue: Pick<Issue, 'status' | 'type'> | null | undefined, action: IssueAction): boolean {
  return issueActionsFor(issue).includes(action);
}

function errorCode(error: unknown): string {
  const data = error && typeof error === 'object' ? (error as { data?: unknown }).data : undefined;
  if (!data || typeof data !== 'object') return '';
  const record = data as Record<string, unknown>;
  const code = record.errorCode ?? record.code ?? record.error;
  return typeof code === 'string' ? code.toUpperCase() : '';
}

const ISSUE_ERROR_CODES: Record<string, string> = {
  ISSUE_ALREADY_DECIDED: 'This report has already been decided by someone else. The latest status has been loaded.',
  ISSUE_NOT_ALLOWED: 'This action is not allowed for this report. Size exchanges can only be approved as an exchange, and the requested size must still be on sale.',
  INSUFFICIENT_STOCK: 'There is not enough stock to send the replacement. Restock the item or choose another resolution.',
  SHIPMENT_STATE_CONFLICT: 'Another parcel for this order is still being handled in the warehouse. Finish or cancel it first.',
  ORDER_NOT_REFUNDABLE: 'This order can no longer be refunded.',
  REFUND_LIMIT_EXCEEDED: 'The refund is more than what can still be refunded on this order.',
};

/** True when the backend says the report was decided meanwhile, so lists should be reloaded. */
export function isIssueAlreadyDecided(error: unknown): boolean {
  return errorCode(error) === 'ISSUE_ALREADY_DECIDED';
}

/** Meaningful message for admin issue API failures (list, detail and decisions). */
export function adminIssueErrorMessage(error: unknown, fallback: string): string {
  const aboveLimit = refundRoleLimitMessage(error);
  if (aboveLimit) return aboveLimit;
  const code = errorCode(error);
  if (code && ISSUE_ERROR_CODES[code]) return ISSUE_ERROR_CODES[code];
  switch (errorStatus(error)) {
    case 401:
      return 'Your session has expired. Please sign in again.';
    case 403:
      return 'Your role is not allowed to do this. Issue reports are available to Admin, Super Admin and Support.';
    case 404:
      return 'This issue report was not found. It may have been removed.';
    case 409:
      return errorMessage(error, 'This report changed in the meantime. Refresh and try again.');
    case 502:
    case 503:
    case 504:
      // Refunds go to PayPal; a gateway failure means nothing was decided.
      return errorMessage(error, 'The payment provider could not be reached. Nothing was changed; please try again shortly.');
    default:
      return errorMessage(error, fallback);
  }
}

export function validateIssueNote(note: string): string | null {
  const trimmed = note.trim();
  if (!trimmed) return 'A resolution note is required.';
  if (trimmed.length > MAX_ISSUE_NOTE_LENGTH) {
    return `Resolution note cannot exceed ${MAX_ISSUE_NOTE_LENGTH} characters.`;
  }
  return null;
}

export function parseRefundAmount(value: string): { amount?: number; error?: string } {
  const trimmed = value.trim();
  if (!trimmed) return { error: 'Refund amount is required.' };
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return { error: 'Enter a positive amount with up to 2 decimal places.' };
  }
  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount < 0.01) {
    return { error: 'Refund amount must be at least 0.01.' };
  }
  return { amount: Number(amount.toFixed(2)) };
}

export function issueResolutionMessage(
  updated: AdminIssue,
  action: IssueAction,
): string {
  const status = issueStatusLabel(updated.issue?.status);
  const order = updated.orderNumber || 'the order';
  switch (action) {
    case 'refund':
      return `Refund approved for ${order}. Issue status is now ${status}.`;
    case 'reship':
      return `Reshipment approved for ${order}. Issue status is now ${status}.`;
    case 'exchange':
      return `Size exchange approved for ${order}. Issue status is now ${status}.`;
    case 'reject':
      return `Issue rejected for ${order}. Issue status is now ${status}.`;
    default:
      return `Issue updated for ${order}. Current status: ${status}.`;
  }
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function errorStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error && typeof (error as { status?: unknown }).status === 'number') {
    return (error as { status: number }).status;
  }
  return undefined;
}
