import { apiFetch } from '../../lib/api';
import type {
  AdminQuestion,
  AdminQuestionPage,
  AdminQuestionQuery,
  AnswerQuestionRequest,
  RejectQuestionRequest,
} from '../../types/admin-question.types';

const BASE = '/api/v1/admin/questions';

export const adminQuestionService = {
  /** GET /admin/questions — PENDING oldest first, others newest first (server order). */
  getQuestions(params: AdminQuestionQuery, token: string, signal?: AbortSignal) {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.productId && params.productId.trim()) query.set('productId', params.productId.trim());
    query.set('page', String(params.page ?? 0));
    query.set('size', String(params.size ?? 20));
    return apiFetch<AdminQuestionPage>(`${BASE}?${query.toString()}`, { cache: 'no-store', signal }, token);
  },

  getQuestion(questionId: string, token: string, signal?: AbortSignal) {
    return apiFetch<AdminQuestion>(`${BASE}/${encodeURIComponent(questionId)}`, { cache: 'no-store', signal }, token);
  },

  /** Publishes or edits the answer; the backend notifies the asker the first time. */
  answer(questionId: string, body: AnswerQuestionRequest, token: string) {
    return apiFetch<AdminQuestion>(
      `${BASE}/${encodeURIComponent(questionId)}/answer`,
      { method: 'POST', body: JSON.stringify({ answer: body.answer }) },
      token,
    );
  },

  /** Hides the question (also when answered); the asker sees the reason. */
  reject(questionId: string, body: RejectQuestionRequest, token: string) {
    return apiFetch<AdminQuestion>(
      `${BASE}/${encodeURIComponent(questionId)}/reject`,
      { method: 'POST', body: JSON.stringify({ reason: body.reason }) },
      token,
    );
  },

  /** 204 — permanent. */
  remove(questionId: string, token: string) {
    return apiFetch<void>(`${BASE}/${encodeURIComponent(questionId)}`, { method: 'DELETE' }, token);
  },
};
