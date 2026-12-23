/** GET/POST/PUT /api/v1/admin/exchange-rates — ExchangeRate (OpenAPI). */
export interface ExchangeRate {
  id: string;
  /** ISO date (YYYY-MM-DD). The rate is used from this date until the next rate. */
  effectiveDate: string;
  /** e.g. "USD". */
  baseCurrency?: string | null;
  /** e.g. "INR". */
  quoteCurrency?: string | null;
  /** Rupees for one US dollar. */
  rate: number;
  note?: string | null;
  updatedAt?: string | null;
  /** Staff user id of the last editor. */
  updatedBy?: string | null;
}

/** POST / PUT body — ExchangeRateRequest (OpenAPI). */
export interface ExchangeRateRequest {
  /** YYYY-MM-DD, required. */
  effectiveDate: string;
  /** 1–1000, required. Rupees for one US dollar. */
  rate: number;
  /** Optional, max 255 characters. */
  note?: string;
}

export interface ExchangeRatePage {
  content: ExchangeRate[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
