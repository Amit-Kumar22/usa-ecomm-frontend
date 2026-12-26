import type { QuestionStatus } from '../types/question.types';

/** AskQuestionRequest.question limits and the documented daily cap. */
export const QUESTION_LIMITS = { min: 10, max: 500, perDay: 10 } as const;

/** Collapses runs of whitespace and trims, as sent to the API. */
export function normalizeQuestion(text: string): string {
  return text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

export function validateQuestion(text: string): string | null {
  const value = normalizeQuestion(text);
  if (!value) return 'Please enter your question.';
  if (value.length < QUESTION_LIMITS.min) return `Your question needs at least ${QUESTION_LIMITS.min} characters.`;
  if (value.length > QUESTION_LIMITS.max) return `Your question can be at most ${QUESTION_LIMITS.max} characters.`;
  return null;
}

export function formatQuestionDate(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function questionStatusInfo(status?: QuestionStatus | string | null): { label: string; tone: string } {
  switch (status) {
    case 'ANSWERED': return { label: 'Answered', tone: 'green' };
    case 'PENDING': return { label: 'Awaiting answer', tone: 'saffron' };
    case 'REJECTED': return { label: 'Not published', tone: 'red' };
    default: return { label: status ? String(status) : 'Unknown', tone: 'gray' };
  }
}

function problem(err: unknown): { status?: number; code?: string; detail?: string; fieldMessage?: string } {
  const e = err as { status?: unknown; data?: unknown } | null;
  const data = e?.data && typeof e.data === 'object' ? e.data as Record<string, unknown> : {};
  const fieldErrors = Array.isArray(data.fieldErrors) ? data.fieldErrors as Array<{ field?: unknown; message?: unknown }> : [];
  const questionError = fieldErrors.find((f) => f?.field === 'question') ?? fieldErrors[0];
  return {
    status: typeof e?.status === 'number' ? e.status : undefined,
    code: typeof data.errorCode === 'string' ? data.errorCode : undefined,
    detail: typeof data.detail === 'string' ? data.detail : undefined,
    fieldMessage: typeof questionError?.message === 'string' ? questionError.message : undefined,
  };
}

/** Message for a failed POST /me/questions (429 is handled by the rate-limit countdown). */
export function askQuestionErrorMessage(err: unknown): string {
  const p = problem(err);
  if (p.status === 400) return p.fieldMessage || `Your question must be ${QUESTION_LIMITS.min}–${QUESTION_LIMITS.max} characters.`;
  if (p.status === 401) return 'Your session has expired. Please sign in again to ask a question.';
  if (p.status === 403) return 'Your account can’t ask questions right now.';
  if (p.status === 404) return 'This product is no longer available, so questions can’t be added.';
  if (p.status === 422) {
    // The documented 422 is the daily cap ("Daily limit reached").
    return /limit/i.test(p.detail || '')
      ? `You’ve reached the limit of ${QUESTION_LIMITS.perDay} questions a day. Please try again tomorrow.`
      : p.detail || 'This question can’t be submitted.';
  }
  if (p.status === 409) return p.detail || 'This question was already submitted.';
  if (p.status === undefined) return 'Couldn’t reach the store. Check your connection and try again.';
  return p.detail || (err instanceof Error && err.message) || 'Couldn’t submit your question. Please try again.';
}

/** Message for a failed GET or DELETE on the customer's questions. */
export function myQuestionsErrorMessage(err: unknown, fallback: string): string {
  const p = problem(err);
  if (p.status === 401) return 'Your session has expired. Please sign in again.';
  if (p.status === 403) return 'You don’t have access to these questions.';
  if (p.status === 404) return 'This question was not found. It may already have been deleted.';
  if (p.status === undefined) return 'Couldn’t reach the store. Check your connection and try again.';
  return p.detail || (err instanceof Error && err.message) || fallback;
}
