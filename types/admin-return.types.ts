import type { ReturnRequestRecord, ReturnSettings, ReturnStatus } from './return.types';

/** Schema Return as staff see it: the customer fields plus decidedBy (staff only). */
export interface AdminReturn extends ReturnRequestRecord {
  /** Who decided last (staff only). */
  decidedBy?: string | null;
}

export interface AdminReturnPage {
  content: AdminReturn[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface AdminReturnQuery {
  status?: ReturnStatus | '';
  page?: number;
  /** 1-100, default 20. */
  size?: number;
}

/** GET /admin/returns/settings returns ReturnSettings (fee as Money). */
export type AdminReturnSettings = ReturnSettings;

/** PUT /admin/returns/settings (schema ReturnSettingsRequest): send every field; the fee is a plain USD number. */
export interface ReturnSettingsRequest {
  enabled: boolean;
  windowDays: number;
  apparelReturnable: boolean;
  foodReturnable: boolean;
  customerPaysReturnShipping: boolean;
  returnShippingFee: number;
  restockingFeePercent: number;
  storeCreditAllowed: boolean;
  instructions: string;
}

/** approve / reject / receive body (ReturnDecisionRequest): note shown to the customer, max 1000. */
export interface ReturnDecisionRequest {
  note?: string;
}

/** refund body (ReturnRefundRequest): leave amount out to refund expectedRefund. */
export interface ReturnRefundRequest {
  amount?: number;
  note?: string;
}

/** Label upload: an optional file plus carrier (max 60) and tracking number (max 80). */
export interface ReturnLabelUpload {
  file?: File | null;
  carrier?: string;
  trackingNumber?: string;
}
