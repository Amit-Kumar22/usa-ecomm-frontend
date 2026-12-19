import type { Money } from './category.types';

export type { Money };
export type {
  AdminPage,
  AdminPageSummary,
  AdminPageUpdateRequest,
  PageSlug,
} from './page.types';

export interface PublicPageSummary {
  exists: boolean;
  published: boolean;
  slug: string;
  title: string;
  updatedAt?: string;
}

export interface PublicPageDetail {
  body: string;
  published: boolean;
  publishedAt?: string | null;
  seoDescription?: string | null;
  seoTitle?: string | null;
  slug: string;
  title: string;
  updatedAt?: string | null;
}

export type PublicPage = PublicPageDetail;

export interface PublicStoreInfo {
  freeShippingThreshold?: Money | null;
  minOrderValue?: Money | null;
  supportEmail?: string | null;
  supportWhatsapp?: string | null;
}

export interface StoreSettingsMoney {
  amount: string;
  amountMinor: number;
  currency: string;
}

/** The API omits fields that are null. */
export interface StoreSettings {
  /** Absent when shipping is never free. */
  freeShippingThreshold?: StoreSettingsMoney | null;
  minOrderValue?: StoreSettingsMoney | null;
  reservationTtlMinutes?: number | null;
  /** False while the server's default settings apply. */
  saved: boolean;
  supportEmail?: string | null;
  supportWhatsapp?: string | null;
  updatedAt?: string | null;
}

/** PUT replaces every field, so all of them must be sent. Amounts are USD. */
export interface StoreSettingsUpdateRequest {
  /** Null for never free. */
  freeShippingThreshold: number | null;
  /** 0 for no minimum. */
  minOrderValue: number;
  reservationTtlMinutes: number;
  supportEmail: string;
  /** E.164; null for none. */
  supportWhatsapp: string | null;
}
