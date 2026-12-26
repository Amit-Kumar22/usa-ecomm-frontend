import { apiFetch } from '../lib/api';
import type { AskQuestionRequest, MyQuestion, PublicQuestion, QuestionPage } from '../types/question.types';

const myQuestionsPath = '/api/v1/me/questions';

export const questionService = {
  /** GET /public/catalog/products/{slug}/questions — answered questions, newest answer first. size 1-50 (default 10). */
  getProductQuestions(slug: string, page = 0, size = 10, signal?: AbortSignal) {
    const params = new URLSearchParams({ page: String(page), size: String(size) });
    return apiFetch<QuestionPage<PublicQuestion>>(
      `/api/v1/public/catalog/products/${encodeURIComponent(slug)}/questions?${params.toString()}`,
      { cache: 'no-store', signal },
    );
  },

  /** GET /me/questions — the signed-in customer's questions, every status, newest first. size 1-100 (default 20). */
  getMyQuestions(page: number, size: number, token: string, signal?: AbortSignal) {
    const params = new URLSearchParams({ page: String(page), size: String(size) });
    return apiFetch<QuestionPage<MyQuestion>>(
      `${myQuestionsPath}?${params.toString()}`,
      { cache: 'no-store', signal },
      token,
    );
  },

  /** POST /me/questions — 201 with the new question (status PENDING). Up to 10 a day. */
  askQuestion(payload: AskQuestionRequest, token: string) {
    const body: AskQuestionRequest = { productId: payload.productId, question: payload.question };
    return apiFetch<MyQuestion>(myQuestionsPath, { method: 'POST', body: JSON.stringify(body) }, token);
  },

  /** DELETE /me/questions/{questionId} — 204; 404 when it is not the customer's question. */
  deleteMyQuestion(questionId: string, token: string) {
    return apiFetch<void>(`${myQuestionsPath}/${encodeURIComponent(questionId)}`, { method: 'DELETE' }, token);
  },
};
