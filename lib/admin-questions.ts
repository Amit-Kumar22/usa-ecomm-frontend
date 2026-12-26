import type { AdminQuestion } from '../types/admin-question.types';

/** AnswerQuestionRequest.answer and RejectQuestionRequest.reason maxLength. */
export const ADMIN_QUESTION_LIMITS = { answerMax: 2000, reasonMax: 500 } as const;

export const QUESTION_STATUS_FILTERS = [
  { value: '', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'ANSWERED', label: 'Answered' },
  { value: 'REJECTED', label: 'Rejected' },
] as const;

/** What each backend status allows (status is the source of truth). */
export function questionActions(q: Pick<AdminQuestion, 'status'>) {
  return {
    canAnswer: q.status === 'PENDING',
    canEditAnswer: q.status === 'ANSWERED',
    canReject: q.status === 'PENDING' || q.status === 'ANSWERED',
    canDelete: true,
  };
}

export function statusClass(status?: string | null): string {
  switch (status) {
    case 'PENDING': return 'is-pending';
    case 'ANSWERED': return 'is-answered';
    case 'REJECTED': return 'is-rejected';
    default: return 'is-other';
  }
}

export function formatAdminQuestionDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** Trims and collapses repeated spaces; keeps line breaks (max two in a row). */
export function cleanText(text: string): string {
  return text.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Readable message for a failed admin question call, preferring the server's own detail. */
export function adminQuestionError(err: unknown, action: string): string {
  const e = err as { status?: unknown; data?: unknown } | null;
  const status = typeof e?.status === 'number' ? e.status : undefined;
  const data = e?.data && typeof e.data === 'object' ? e.data as Record<string, unknown> : {};
  const detail = typeof data.detail === 'string' ? data.detail : '';
  const fieldErrors = Array.isArray(data.fieldErrors) ? data.fieldErrors as Array<{ message?: unknown }> : [];
  const fieldMessage = typeof fieldErrors[0]?.message === 'string' ? fieldErrors[0].message as string : '';
  if (status === 401) return `Your admin session expired. Sign in again to ${action}.`;
  if (status === 403) return `Your account does not have permission to ${action}.`;
  if (status === 404) return 'This question no longer exists. It may have been deleted.';
  if (status === 400) return fieldMessage || detail || 'Some details are invalid. Check the form and try again.';
  if (status === 409 || status === 422) return detail || `Could not ${action}.`;
  if (status === undefined && err instanceof TypeError) return 'Could not reach the server. Check your connection and try again.';
  return detail || (err instanceof Error && err.message) || `Could not ${action}.`;
}
