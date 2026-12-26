/** Backend enum MyQuestion.status. */
export type QuestionStatus = 'PENDING' | 'ANSWERED' | 'REJECTED';

/** Page wrapper the question endpoints return (PageResponsePublicQuestion / PageResponseMyQuestion). */
export interface QuestionPage<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** An answered question on the product page (schema PublicQuestion). */
export interface PublicQuestion {
  questionId: string;
  question: string;
  answer?: string | null;
  authorName?: string | null;
  askedAt?: string | null;
  answeredAt?: string | null;
}

/** One of the signed-in customer's questions, any status (schema MyQuestion). */
export interface MyQuestion {
  questionId: string;
  productId?: string;
  productName?: string | null;
  productSlug?: string | null;
  question: string;
  status: QuestionStatus | string;
  answer?: string | null;
  answeredAt?: string | null;
  askedAt?: string | null;
  /** Why it was not published, when REJECTED. */
  rejectionReason?: string | null;
}

/** POST /me/questions body (schema AskQuestionRequest). */
export interface AskQuestionRequest {
  /** Product public id. */
  productId: string;
  /** 10-500 characters. */
  question: string;
}
