import type { QuestionPage, QuestionStatus } from './question.types';

/** A product question as staff see it (schema AdminQuestion). */
export interface AdminQuestion {
  questionId: string;
  question: string;
  status: QuestionStatus | string;
  authorName?: string | null;
  /** Null after the asker deleted their account. */
  authorEmail?: string | null;
  productId?: string | null;
  productName?: string | null;
  productSlug?: string | null;
  askedAt?: string | null;
  answer?: string | null;
  answeredAt?: string | null;
  /** Staff public id of whoever answered. */
  answeredBy?: string | null;
  rejectionReason?: string | null;
}

export type AdminQuestionPage = QuestionPage<AdminQuestion>;

export interface AdminQuestionQuery {
  status?: QuestionStatus | '';
  productId?: string;
  page?: number;
  /** 1-100, default 20. */
  size?: number;
}

/** POST /admin/questions/{id}/answer (schema AnswerQuestionRequest): up to 2000 characters. */
export interface AnswerQuestionRequest {
  answer: string;
}

/** POST /admin/questions/{id}/reject (schema RejectQuestionRequest): up to 500 characters, shown to the asker. */
export interface RejectQuestionRequest {
  reason: string;
}
