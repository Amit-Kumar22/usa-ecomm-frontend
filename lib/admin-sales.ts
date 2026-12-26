import type { Sale, SaleRequest, SaleStatus } from '../types/sale.types';
import { errorMessage, errorStatus } from './issues';
import { isAcceptedImageUrl, isoToLocalInput, localInputToIso } from './admin-combos';

/** SaleRequest limits from Swagger. */
export const SALE_LIMITS = {
  nameMax: 120,
  slugMax: 140,
  descriptionMax: 500,
  bannerUrlMax: 500,
  percentMin: 1,
  percentMax: 90,
  productsMax: 500,
  categoriesMax: 20,
} as const;

export const SALE_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const SALE_STATUS_FILTERS: Array<{ value: SaleStatus | ''; label: string }> = [
  { value: '', label: 'All sales' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'RUNNING', label: 'Running' },
  { value: 'ENDED', label: 'Ended' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export interface SaleFormValues {
  name: string;
  slug: string;
  description: string;
  bannerUrl: string;
  percentOff: string;
  /** datetime-local values (viewer's time zone). */
  startsAt: string;
  endsAt: string;
  productIds: string[];
  categoryIds: string[];
}

export type SaleFormErrors = Partial<Record<'name' | 'slug' | 'description' | 'bannerUrl' | 'percentOff' | 'startsAt' | 'endsAt' | 'targets', string>>;

export const EMPTY_SALE_FORM: SaleFormValues = {
  name: '',
  slug: '',
  description: '',
  bannerUrl: '',
  percentOff: '',
  startsAt: '',
  endsAt: '',
  productIds: [],
  categoryIds: [],
};

export function slugifySaleName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SALE_LIMITS.slugMax)
    .replace(/-+$/g, '');
}

/**
 * Edit prefill. Categories are expanded into products when a sale is saved, so a saved sale only
 * lists products: the category list starts empty.
 */
export function saleToForm(sale: Sale): SaleFormValues {
  return {
    name: sale.name ?? '',
    slug: sale.slug ?? '',
    description: sale.description ?? '',
    bannerUrl: sale.bannerUrl ?? '',
    percentOff: sale.percentOff != null ? String(sale.percentOff) : '',
    startsAt: isoToLocalInput(sale.startsAt),
    endsAt: isoToLocalInput(sale.endsAt),
    productIds: Array.from(new Set((sale.products ?? []).map((p) => p.productId).filter(Boolean))),
    categoryIds: [],
  };
}

/** Validates against SaleRequest and builds the body. `now` lets the start-in-the-past check be tested. */
export function buildSaleRequest(values: SaleFormValues, now: number = Date.now()): { errors: SaleFormErrors; payload: SaleRequest | null } {
  const errors: SaleFormErrors = {};
  const name = values.name.trim();
  const slug = values.slug.trim();
  const description = values.description.trim();
  const bannerUrl = values.bannerUrl.trim();

  if (!name) errors.name = 'Enter a sale name.';
  else if (name.length > SALE_LIMITS.nameMax) errors.name = `Use at most ${SALE_LIMITS.nameMax} characters.`;

  if (slug) {
    if (slug.length > SALE_LIMITS.slugMax) errors.slug = `Use at most ${SALE_LIMITS.slugMax} characters.`;
    else if (!SALE_SLUG_PATTERN.test(slug)) errors.slug = 'Use lowercase letters, numbers and single hyphens (e.g. holi-flash-sale).';
  }

  if (description.length > SALE_LIMITS.descriptionMax) errors.description = `Use at most ${SALE_LIMITS.descriptionMax} characters.`;

  if (bannerUrl) {
    if (bannerUrl.length > SALE_LIMITS.bannerUrlMax) errors.bannerUrl = `Use at most ${SALE_LIMITS.bannerUrlMax} characters.`;
    else if (!isAcceptedImageUrl(bannerUrl)) errors.bannerUrl = 'Enter an http(s) image URL or upload an image.';
  }

  const percentText = values.percentOff.trim();
  const percent = Number(percentText);
  if (!percentText) errors.percentOff = 'Enter the percentage off.';
  else if (!/^\d+(\.\d{1,2})?$/.test(percentText) || !Number.isFinite(percent)) errors.percentOff = 'Enter a number, e.g. 15.';
  else if (percent < SALE_LIMITS.percentMin || percent > SALE_LIMITS.percentMax) errors.percentOff = `Use ${SALE_LIMITS.percentMin}–${SALE_LIMITS.percentMax}%.`;

  const startsAt = localInputToIso(values.startsAt);
  const endsAt = localInputToIso(values.endsAt);
  if (!values.startsAt) errors.startsAt = 'Choose when the sale starts.';
  else if (!startsAt) errors.startsAt = 'Enter a valid date and time.';
  else if (new Date(startsAt).getTime() <= now) errors.startsAt = 'The start must be in the future.';
  if (!values.endsAt) errors.endsAt = 'Choose when the sale ends.';
  else if (!endsAt) errors.endsAt = 'Enter a valid date and time.';
  else if (startsAt && new Date(endsAt).getTime() <= new Date(startsAt).getTime()) errors.endsAt = 'The end must be after the start.';

  const productIds = Array.from(new Set(values.productIds.filter(Boolean)));
  const categoryIds = Array.from(new Set(values.categoryIds.filter(Boolean)));
  if (productIds.length === 0 && categoryIds.length === 0) errors.targets = 'Choose at least one product or category.';
  else if (productIds.length > SALE_LIMITS.productsMax) errors.targets = `Choose at most ${SALE_LIMITS.productsMax} products.`;
  else if (categoryIds.length > SALE_LIMITS.categoriesMax) errors.targets = `Choose at most ${SALE_LIMITS.categoriesMax} categories.`;

  if (Object.keys(errors).length > 0 || !startsAt || !endsAt) return { errors, payload: null };
  return {
    errors,
    payload: {
      name,
      ...(slug ? { slug } : {}),
      description,
      bannerUrl,
      percentOff: percent,
      startsAt,
      endsAt,
      productIds,
      categoryIds,
    },
  };
}

/** Field messages from a 400 response's fieldErrors. */
export function saleFieldErrors(err: unknown): SaleFormErrors {
  const data = (err as { data?: unknown } | null)?.data;
  const list = data && typeof data === 'object' ? (data as { fieldErrors?: unknown }).fieldErrors : undefined;
  const errors: SaleFormErrors = {};
  if (!Array.isArray(list)) return errors;
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const field = String((raw as { field?: unknown }).field ?? '');
    const message = String((raw as { message?: unknown }).message ?? '').trim();
    if (!message) continue;
    const text = `${message.charAt(0).toUpperCase()}${message.slice(1)}`;
    if (field === 'name' || field === 'slug' || field === 'description' || field === 'bannerUrl' || field === 'percentOff' || field === 'startsAt' || field === 'endsAt') {
      errors[field] = errors[field] || text;
    } else if (field.startsWith('productIds') || field.startsWith('categoryIds')) {
      errors.targets = errors.targets || text;
    }
  }
  return errors;
}

/** Messages for the documented statuses; the API's own detail wins when it gives one. */
export function adminSaleError(err: unknown, fallback: string, action: 'load' | 'save' | 'stop' = 'load'): string {
  const status = errorStatus(err);
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to manage sales.';
  if (status === 404) return errorMessage(err, 'This sale no longer exists.');
  if (status === 409) {
    if (action === 'stop') return errorMessage(err, 'This sale has already finished.');
    if (action === 'save') return errorMessage(err, 'This slug is taken, or the sale has already started.');
  }
  return errorMessage(err, fallback);
}

/** Only a sale that has not started can be edited; scheduled and running sales can be stopped. */
export function saleActions(sale: Pick<Sale, 'status'>): { edit: boolean; stop: boolean } {
  const s = String(sale.status || '').toUpperCase();
  return { edit: s === 'SCHEDULED', stop: s === 'SCHEDULED' || s === 'RUNNING' };
}
