export type IssueStatus = 'OPEN' | 'REFUND_APPROVED' | 'RESHIP_APPROVED' | 'REJECTED';

export type IssueType = 'DAMAGED' | 'WRONG_ITEM' | 'MISSING_ITEM';

export interface IssueItem {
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
  quantity: number;
  variantId: string;
}

export interface CreateIssueRequest {
  description: string;
  items: IssueItemRequest[];
  photoIds: string[];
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

export type IssueAction = 'refund' | 'reship' | 'reject';

export type IssueStatusFilter = IssueStatus | null;
