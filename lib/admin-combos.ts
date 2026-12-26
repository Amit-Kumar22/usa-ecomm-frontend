import { formatMoney } from './catalog';
import type { Combo, ComboDiscountType, CreateComboRequest } from '../types/combo.types';

/** ComboRequest limits from the backend schema. */
export const COMBO_LIMITS = {
  nameMax: 160,
  slugMax: 80,
  descriptionMax: 1000,
  imageUrlMax: 500,
  itemsMin: 1,
  itemsMax: 10,
  qtyMin: 1,
  qtyMax: 20,
  /** "one set needs at least 2 units in all". */
  unitsPerSetMin: 2,
  percentMin: 0.01,
  percentMax: 99.99,
  amountMin: 0.01,
  sortOrderMin: 0,
  sortOrderMax: 10000,
} as const;

export const COMBO_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const COMBO_DISCOUNT_TYPES: { value: ComboDiscountType; label: string }[] = [
  { value: 'PERCENTAGE', label: 'Percentage off' },
  { value: 'FLAT', label: 'Flat amount off (USD)' },
];

export const COMBO_SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'sortOrder,ASC', label: 'Sort order (low → high)' },
  { value: 'sortOrder,DESC', label: 'Sort order (high → low)' },
  { value: 'name,ASC', label: 'Name (A → Z)' },
  { value: 'name,DESC', label: 'Name (Z → A)' },
  { value: 'createdAt,DESC', label: 'Created (newest)' },
  { value: 'createdAt,ASC', label: 'Created (oldest)' },
  { value: 'validTo,ASC', label: 'Ends (soonest)' },
  { value: 'validTo,DESC', label: 'Ends (latest)' },
];

export const DEFAULT_COMBO_SORT = 'sortOrder,ASC';

export function slugifyComboName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, COMBO_LIMITS.slugMax)
    .replace(/-+$/g, '');
}

/** "15% off" or "$5.00 off", from the backend's own values. */
export function comboDiscountLabel(combo: Pick<Combo, 'discountType' | 'percentOff' | 'amountOff'>): string {
  if (combo.discountType === 'PERCENTAGE') {
    return typeof combo.percentOff === 'number' ? `${combo.percentOff}% off` : 'Percentage';
  }
  if (combo.discountType === 'FLAT') {
    return combo.amountOff ? `${formatMoney(combo.amountOff)} off` : 'Flat amount';
  }
  return String(combo.discountType || '—');
}

export function money(value?: Parameters<typeof formatMoney>[0]): string {
  return value ? formatMoney(value) : '—';
}

export function formatComboDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** ISO instant → value for <input type="datetime-local"> in the admin's time zone. */
export function isoToLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value → ISO instant, or undefined when blank/invalid. */
export function localInputToIso(value: string): string | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export interface ComboFormItem {
  variantId: string;
  quantity: string;
  productName?: string;
  variantName?: string;
  sku?: string;
  imageUrl?: string | null;
  available?: boolean;
}

export interface ComboFormValues {
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  /**
   * Media asset id of a finished upload whose URL is in imageUrl (null when the
   * URL was typed or came from the saved combo). Only the URL is sent.
   */
  imageAssetId?: string | null;
  active: boolean;
  discountType: ComboDiscountType;
  percentOff: string;
  amountOff: string;
  sortOrder: string;
  validFrom: string;
  validTo: string;
  items: ComboFormItem[];
}

export type ComboFormErrors = Partial<Record<
  'name' | 'slug' | 'description' | 'imageUrl' | 'discount' | 'sortOrder' | 'validFrom' | 'validTo' | 'items',
  string
>> & { itemQty?: Record<string, string> };

export const EMPTY_COMBO_FORM: ComboFormValues = {
  name: '',
  slug: '',
  description: '',
  imageUrl: '',
  imageAssetId: null,
  active: false,
  discountType: 'PERCENTAGE',
  percentOff: '',
  amountOff: '',
  sortOrder: '0',
  validFrom: '',
  validTo: '',
  items: [],
};

export function comboToForm(combo: Combo): ComboFormValues {
  const type: ComboDiscountType = combo.discountType === 'FLAT' ? 'FLAT' : 'PERCENTAGE';
  return {
    name: combo.name || '',
    slug: combo.slug || '',
    description: combo.description || '',
    imageUrl: combo.imageUrl || '',
    active: Boolean(combo.active),
    discountType: type,
    percentOff: typeof combo.percentOff === 'number' ? String(combo.percentOff) : '',
    amountOff: combo.amountOff?.amount ?? '',
    sortOrder: typeof combo.sortOrder === 'number' ? String(combo.sortOrder) : '0',
    validFrom: isoToLocalInput(combo.validFrom),
    validTo: isoToLocalInput(combo.validTo),
    items: (combo.items || []).map((item) => ({
      variantId: item.variantId,
      quantity: String(item.quantity ?? 1),
      productName: item.productName,
      variantName: item.variantName,
      imageUrl: item.imageUrl,
      available: item.available,
    })),
  };
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * The media library returns root-relative URLs such as /media/images/2026/12/x.jpg,
 * served same-origin by app/media/[...path]. Accept those, but not protocol-relative
 * "//host" or paths with spaces or backslashes.
 */
function isSitePath(value: string): boolean {
  return /^\/(?![\/\\])[^\s\\]*$/.test(value);
}

/** An image URL the form can send: absolute http(s) or a site path like the uploader returns. */
export function isAcceptedImageUrl(value: string): boolean {
  return isHttpUrl(value) || isSitePath(value);
}

/** Validates against the ComboRequest schema and builds the documented body. */
export function buildComboRequest(values: ComboFormValues): { errors: ComboFormErrors; payload: CreateComboRequest | null } {
  const errors: ComboFormErrors = {};
  const name = values.name.trim();
  const slug = values.slug.trim();
  const description = values.description.trim();
  const imageUrl = values.imageUrl.trim();

  if (!name) errors.name = 'Combo name is required.';
  else if (name.length > COMBO_LIMITS.nameMax) errors.name = `Use at most ${COMBO_LIMITS.nameMax} characters.`;

  if (!slug) errors.slug = 'Slug is required.';
  else if (slug.length > COMBO_LIMITS.slugMax) errors.slug = `Use at most ${COMBO_LIMITS.slugMax} characters.`;
  else if (!COMBO_SLUG_PATTERN.test(slug)) errors.slug = 'Use lowercase letters, numbers and single hyphens, e.g. chhath-puja-combo.';

  if (description.length > COMBO_LIMITS.descriptionMax) errors.description = `Use at most ${COMBO_LIMITS.descriptionMax} characters.`;

  if (imageUrl) {
    if (imageUrl.length > COMBO_LIMITS.imageUrlMax) errors.imageUrl = `Use at most ${COMBO_LIMITS.imageUrlMax} characters.`;
    // A finished upload's URL is accepted as returned; typed values must look like a URL.
    else if (!values.imageAssetId && !isAcceptedImageUrl(imageUrl)) {
      errors.imageUrl = 'Enter a full image URL (https://…) or a media path (/media/…), or upload an image.';
    }
  }

  let percentOff: number | undefined;
  let amountOff: number | undefined;
  if (values.discountType === 'PERCENTAGE') {
    const n = Number(values.percentOff);
    if (!values.percentOff.trim() || !Number.isFinite(n)) errors.discount = 'Enter the percentage off.';
    else if (n < COMBO_LIMITS.percentMin || n > COMBO_LIMITS.percentMax) errors.discount = `Enter ${COMBO_LIMITS.percentMin} to ${COMBO_LIMITS.percentMax}%.`;
    else if (!/^\d+(\.\d{1,2})?$/.test(values.percentOff.trim())) errors.discount = 'Use at most two decimal places.';
    else percentOff = n;
  } else {
    const n = Number(values.amountOff);
    if (!values.amountOff.trim() || !Number.isFinite(n)) errors.discount = 'Enter the amount off each set.';
    else if (n < COMBO_LIMITS.amountMin) errors.discount = `Enter at least $${COMBO_LIMITS.amountMin}.`;
    else if (!/^\d+(\.\d{1,2})?$/.test(values.amountOff.trim())) errors.discount = 'Use at most two decimal places.';
    else amountOff = n;
  }

  const sortText = values.sortOrder.trim();
  const sortOrder = sortText === '' ? 0 : Number(sortText);
  if (!/^\d+$/.test(sortText || '0') || sortOrder < COMBO_LIMITS.sortOrderMin || sortOrder > COMBO_LIMITS.sortOrderMax) {
    errors.sortOrder = `Enter a whole number from ${COMBO_LIMITS.sortOrderMin} to ${COMBO_LIMITS.sortOrderMax}.`;
  }

  const validFrom = localInputToIso(values.validFrom);
  const validTo = localInputToIso(values.validTo);
  if (values.validFrom && !validFrom) errors.validFrom = 'Enter a valid date and time.';
  if (values.validTo && !validTo) errors.validTo = 'Enter a valid date and time.';
  if (validFrom && validTo && new Date(validTo).getTime() <= new Date(validFrom).getTime()) {
    errors.validTo = 'The end must be after the start.';
  }

  const itemQty: Record<string, string> = {};
  const seen = new Set<string>();
  let units = 0;
  for (const item of values.items) {
    const q = Number(item.quantity);
    if (!/^\d+$/.test(item.quantity.trim()) || q < COMBO_LIMITS.qtyMin || q > COMBO_LIMITS.qtyMax) {
      itemQty[item.variantId] = `${COMBO_LIMITS.qtyMin}–${COMBO_LIMITS.qtyMax}`;
    } else {
      units += q;
    }
    seen.add(item.variantId);
  }
  if (values.items.length < COMBO_LIMITS.itemsMin) errors.items = 'Add at least one product variant.';
  else if (values.items.length > COMBO_LIMITS.itemsMax) errors.items = `A combo can have at most ${COMBO_LIMITS.itemsMax} different variants.`;
  else if (seen.size !== values.items.length) errors.items = 'Each variant can be added only once.';
  else if (Object.keys(itemQty).length > 0) errors.items = `Each quantity must be a whole number from ${COMBO_LIMITS.qtyMin} to ${COMBO_LIMITS.qtyMax}.`;
  else if (units < COMBO_LIMITS.unitsPerSetMin) errors.items = 'One set needs at least 2 units in total: add another variant or raise a quantity.';
  if (Object.keys(itemQty).length > 0) errors.itemQty = itemQty;

  if (Object.keys(errors).length > 0) return { errors, payload: null };

  const payload: CreateComboRequest = {
    active: values.active,
    discountType: values.discountType,
    ...(values.discountType === 'PERCENTAGE' ? { percentOff } : { amountOff }),
    ...(description ? { description } : {}),
    ...(imageUrl ? { imageUrl } : {}),
    items: values.items.map((item) => ({ variantId: item.variantId, quantity: Number(item.quantity) })),
    name,
    slug,
    sortOrder,
    ...(validFrom ? { validFrom } : {}),
    ...(validTo ? { validTo } : {}),
  };
  return { errors, payload };
}

/** Readable text for a failed combo call; the backend's own detail where it has one. */
export function comboErrorMessage(err: unknown, fallback: string): string {
  const status = (err as { status?: unknown } | null)?.status;
  const data = (err as { data?: unknown } | null)?.data;
  const code = data && typeof data === 'object' ? (data as { errorCode?: unknown }).errorCode : undefined;
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403 || code === 'ACCESS_DENIED') return 'Only ADMIN or SUPER_ADMIN accounts can manage buy-together deals.';
  if (status === 404) return 'This combo was not found. It may have been deleted.';
  if (status === 409) return 'This slug is already used by another combo. Choose a different slug.';
  if (status === undefined && err instanceof TypeError) return 'Could not reach the server. Check your connection and try again.';
  return err instanceof Error && err.message ? err.message : fallback;
}
