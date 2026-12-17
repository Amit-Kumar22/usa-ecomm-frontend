export type IssueStatus =
  | 'OPEN'
  | 'REFUND_APPROVED'
  | 'RESHIP_APPROVED'
  | 'EXCHANGE_APPROVED'
  | 'REJECTED';

export type IssueType = 'DAMAGED' | 'WRONG_ITEM' | 'MISSING_ITEM' | 'SIZE_EXCHANGE';

/** SIZE_EXCHANGE only: the size the customer asked for instead of the one ordered. */
export interface IssueExchange {
  sku: string;
  variantId: string;
  variantName: string;
}

export interface IssueItem {
  /** Replacement size for SIZE_EXCHANGE reports; null for every other type. */
  exchange?: IssueExchange | null;
  productName: string;
  quantity: number;
  sku: string;
  variantId: string;
  variantName: string;
}

export interface Issue {
  createdAt: string;
  decidedAt?: string | null;
  description: string;
  items: IssueItem[];
  photoIds: string[];
  publicId: string;
  resolutionNote?: string | null;
  status: IssueStatus;
  type: IssueType;
}

export interface AdminIssue {
  customerEmail?: string | null;
  customerId?: string | null;
  customerName?: string | null;
  decidedBy?: string | null;
  issue: Issue;
  orderId: string;
  orderNumber: string;
}

export interface IssueItemRequest {
  /**
   * SIZE_EXCHANGE only, and required there: variantId of the size wanted instead.
   * Must be another live size of the same clothing product, costing no more than was paid.
   */
  exchangeVariantId?: string;
  quantity: number;
  /** variantId from the order. */
  variantId: string;
}

export interface CreateIssueRequest {
  description: string;
  items: IssueItemRequest[];
  /** Uploaded photo ids. Required for DAMAGED and WRONG_ITEM, optional otherwise. */
  photoIds?: string[];
  type: IssueType;
}

export interface IssuePhotoResponse {
  photoId: string;
}

export interface IssueFilterValues {
  from: string;
  search: string;
  to: string;
  type: IssueType | '';
}

export interface IssuePage {
  content: AdminIssue[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface IssueListParams {
  /** With a status the backend returns oldest first; without one, newest first. */
  status?: IssueStatus;
  page?: number;
  size?: number;
}

export interface IssueRefundRequest {
  amount: number;
  note: string;
}

export interface IssueDecisionRequest {
  note: string;
}

/** exchange is for SIZE_EXCHANGE reports only; reship is never allowed for them (409 ISSUE_NOT_ALLOWED). */
export type IssueAction = 'refund' | 'reship' | 'exchange' | 'reject';

export type IssueStatusFilter = IssueStatus | null;
