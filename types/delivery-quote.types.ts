import type { Money } from './category.types';

/** Backend enum DeliveryQuoteOption.serviceLevel (other values are shown as returned). */
export type DeliveryServiceLevel = 'STANDARD' | 'EXPRESS';

/** One way to ship (schema DeliveryQuoteOption). */
export interface DeliveryQuoteOption {
  serviceLevel: DeliveryServiceLevel | string;
  label?: string | null;
  /** Shipping for this quantity alone; the cart may cost less per item. */
  fee?: Money | null;
  minBusinessDays?: number | null;
  maxBusinessDays?: number | null;
  /** YYYY-MM-DD, earliest arrival if ordered today (US Eastern). */
  arrivesFrom?: string | null;
  /** YYYY-MM-DD, latest arrival if ordered today. */
  arrivesBy?: string | null;
}

/** GET /public/delivery-quote (schema DeliveryQuote). */
export interface DeliveryQuote {
  state: string;
  /** Cheapest first; empty when the state is not served or the item is too heavy. */
  options: DeliveryQuoteOption[];
  /** Free shipping from this order value at checkout; null when there is none. */
  freeShippingThreshold?: Money | null;
}

export interface DeliveryQuoteParams {
  variantId: string;
  /** 1-50, default 1. */
  quantity?: number;
  /** Two-letter US state code. */
  state: string;
  /** Optional 5-digit or ZIP+4. */
  zip?: string;
}
