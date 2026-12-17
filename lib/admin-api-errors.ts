// Turns errors thrown by apiFetch (lib/api.ts) into messages an admin can act on.
// Keeps the backend's field-level errors (fieldErrors / errors / violations) as a
// separate list so forms can show exactly what needs fixing.

import { extractErrorDetails, type ApiError } from './api';

export interface AdminErrorInfo {
  message: string;
  details: string[];
  status?: number;
  code?: string;
}

const FIELD_LABELS: Record<string, string> = {
  categoryId: 'Category',
  category: 'Category',
  name: 'Name',
  slug: 'Slug',
  brand: 'Brand',
  variants: 'Variants',
  variant: 'Variants',
  images: 'Images',
  image: 'Images',
  ingredients: 'Ingredients',
  nutrition: 'Nutrition Facts',
  shelfLifeDays: 'Shelf life',
  hsCode: 'HS Code',
  storageInstructions: 'Storage instructions',
  'apparel.fabricComposition': 'Fabric composition',
  'apparel.careInstructions': 'Care instructions',
  'apparel.sizeChart': 'Size chart',
  fabricComposition: 'Fabric composition',
  careInstructions: 'Care instructions',
  sku: 'SKU',
  barcode: 'Barcode',
  colourHex: 'Colour hex',
  price: 'Price',
  compareAtPrice: 'Compare-at price',
  netWeightG: 'Net weight',
  shippingWeightG: 'Shipping weight',
  maxQtyPerOrder: 'Max quantity per order',
  altText: 'Alt text',
  mediaAssetId: 'Media asset',
};

function humanizeField(field: string): string {
  if (FIELD_LABELS[field]) return FIELD_LABELS[field];
  const nutrition = /^nutrition\.(\w+)$/.exec(field);
  if (nutrition) return `Nutrition Facts – ${humanizeField(nutrition[1]).replace(/ (mg|kcal)$/i, '')}`;
  const last = field.split('.').pop() || field;
  if (FIELD_LABELS[last]) return FIELD_LABELS[last];
  return last
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\bMg\b/, '(mg)')
    .replace(/^\w/, (c) => c.toUpperCase());
}

function readFieldErrors(data: unknown): string[] {
  if (!data || typeof data !== 'object') return [];
  const d = data as Record<string, unknown>;
  const list = Array.isArray(d.fieldErrors) ? d.fieldErrors : Array.isArray(d.errors) ? d.errors : null;
  if (!list) return extractErrorDetails(data);
  const out: string[] = [];
  for (const item of list) {
    if (typeof item === 'string') {
      out.push(item);
    } else if (item && typeof item === 'object') {
      const o = item as Record<string, unknown>;
      const msg = String(o.message ?? o.defaultMessage ?? o.detail ?? '').trim();
      const field = typeof o.field === 'string' ? humanizeField(o.field) : '';
      if (field && msg) out.push(`${field}: ${msg}`);
      else if (msg || field) out.push(msg || `${field} is invalid`);
    }
  }
  return out;
}

function readCode(data: unknown): string | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const d = data as Record<string, unknown>;
  const code = d.errorCode ?? d.code ?? d.error;
  return typeof code === 'string' && /^[A-Z0-9_]+$/.test(code) ? code : undefined;
}

/**
 * @param subject what the request was about, e.g. "Product" or "Variant" (used for 404s)
 */
export function toAdminError(err: unknown, fallback: string, subject = 'Item'): AdminErrorInfo {
  if (!(err instanceof Error)) return { message: fallback, details: [] };
  const apiErr = err as ApiError;
  const status = apiErr.status;
  const code = readCode(apiErr.data);
  const details = readFieldErrors(apiErr.data);

  if (status === 401) {
    return { status, code, details: [], message: 'Your session has expired. Please sign in again to continue.' };
  }
  if (status === 403) {
    return {
      status, code, details: [],
      message: 'You do not have permission to manage products. This action requires an ADMIN or SUPER_ADMIN account.',
    };
  }
  if (status === 404) {
    return { status, code, details: [], message: `${subject} not found. It may have been deleted — refresh the list and try again.` };
  }
  if (code === 'SLUG_ALREADY_EXISTS' || (status === 409 && /slug/i.test(err.message))) {
    return { status, code, details: [], message: 'That URL slug is already used by another product. Choose a different slug.' };
  }
  if (code === 'PRODUCT_NOT_PUBLISHABLE') {
    return {
      status, code, details,
      message: details.length
        ? 'This product cannot be ACTIVE yet. Complete the following and try again:'
        : 'This product cannot be ACTIVE yet. Check the publish checklist and try again.',
    };
  }
  if (status === 400 || status === 422) {
    const base = typeof (apiErr.data as Record<string, unknown> | null)?.message === 'string'
      ? String((apiErr.data as Record<string, unknown>).message)
      : 'Please correct the highlighted information and try again.';
    return { status, code, details, message: details.length ? base.replace(/\s*\(.*\)\s*$/, '') : err.message || base };
  }
  return { status, code, details: [], message: err.message || fallback };
}
