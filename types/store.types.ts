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

export interface StoreSettings {
  freeShippingThreshold: StoreSettingsMoney;
  minOrderValue: StoreSettingsMoney;
  reservationTtlMinutes: number;
  saved: boolean;
  supportEmail: string;
  supportWhatsapp: string;
  updatedAt: string;
}

export interface StoreSettingsUpdateRequest {
  freeShippingThreshold: number;
  minOrderValue: number;
  reservationTtlMinutes: number;
  supportEmail: string;
  supportWhatsapp: string;
}
