import { formatDateTime } from './payments';
import type { BadgeTone } from './payments';
import type {
  AdminIssue,
  Issue,
  IssueStatus,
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
  { status: 'REJECTED', label: 'Rejected', href: '/admin/issues/rejected' },
];

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  OPEN: 'Open',
  REFUND_APPROVED: 'Refund Approved',
  RESHIP_APPROVED: 'Reship Approved',
  REJECTED: 'Rejected',
};

export const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  DAMAGED: 'Damaged',
  WRONG_ITEM: 'Wrong Item',
  MISSING_ITEM: 'Missing Item',
};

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

export function issueReportingWindow(value?: string | null): { canReport: boolean; label: string } {
  if (!value) return { canReport: false, label: 'Issue reporting is not available for this order.' };
  const deadline = new Date(value);
  if (Number.isNaN(deadline.getTime())) {
    return { canReport: false, label: 'The issue reporting deadline is unavailable.' };
  }
  if (deadline.getTime() <= Date.now()) {
    return {
      canReport: false,
      label: `The reporting window closed on ${formatDateTime(value)}.`,
    };
  }
  return {
    canReport: true,
    label: `You can report an issue until ${formatDateTime(value)}.`,
  };
}

export function issueProductNames(issue?: Pick<Issue, 'items'> | null): string {
  const items = issue?.items ?? [];
  if (items.length === 0) return 'No products listed';
  return items.map((item) => item.productName || 'Unknown product').join(', ');
}

export function issueSortNote(status: IssueStatusFilter): string {
  return status ? 'Oldest first (backend order)' : 'Newest first (backend order)';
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
  action: 'refund' | 'reship' | 'reject',
): string {
  const status = issueStatusLabel(updated.issue?.status);
  const order = updated.orderNumber || 'the order';
  switch (action) {
    case 'refund':
      return `Refund approved for ${order}. Issue status is now ${status}.`;
    case 'reship':
      return `Reshipment approved for ${order}. Issue status is now ${status}.`;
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
