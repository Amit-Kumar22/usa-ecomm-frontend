import type { BadgeTone } from './payments';
import type { PaginatedResponse } from '../types/payment.types';
import type {
  PurchaseOrder,
  PurchaseOrderFilterValues,
  PurchaseOrderListQuery,
  PurchaseOrderSortField,
  PurchaseOrderStatus,
  Supplier,
  SupplierFilterValues,
  SupplierFormErrors,
  SupplierFormValues,
  SupplierListQuery,
  SupplierRequest,
  SupplierSortField,
} from '../types/procurement.types';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

export const PURCHASE_ORDER_STATUS_OPTIONS: { value: PurchaseOrderStatus; label: string }[] = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SENT', label: 'Sent' },
  { value: 'PARTIALLY_RECEIVED', label: 'Partially Received' },
  { value: 'RECEIVED', label: 'Received' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export const PURCHASE_ORDER_SORT_OPTIONS: { value: PurchaseOrderSortField; label: string }[] = [
  { value: 'createdAt', label: 'Created date' },
  { value: 'poNumber', label: 'PO number' },
  { value: 'expectedDate', label: 'Expected date' },
  { value: 'status', label: 'Status' },
  { value: 'updatedAt', label: 'Last updated' },
];

export const SUPPLIER_SORT_OPTIONS: { value: SupplierSortField; label: string }[] = [
  { value: 'name', label: 'Name' },
  { value: 'code', label: 'Supplier code' },
  { value: 'createdAt', label: 'Created date' },
  { value: 'rating', label: 'Rating' },
];

export const EMPTY_PURCHASE_ORDER_FILTERS: PurchaseOrderFilterValues = {
  status: '',
  supplierId: '',
  q: '',
};

export const EMPTY_SUPPLIER_FILTERS: SupplierFilterValues = {
  q: '',
  active: '',
};

export const EMPTY_SUPPLIER_FORM: SupplierFormValues = {
  name: '',
  contactPerson: '',
  email: '',
  phone: '',
  active: true,
  rating: '',
  notes: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  district: '',
  state: '',
  postalCode: '',
  gstin: '',
  fssaiLicenseNo: '',
  fssaiValidUntil: '',
  accountHolderName: '',
  accountNumber: '',
  bankName: '',
  branch: '',
  ifsc: '',
};

/* ------------------------------------------------------------------ */
/* Labels & tones                                                      */
/* ------------------------------------------------------------------ */

export function purchaseOrderStatusLabel(status?: string | null): string {
  const found = PURCHASE_ORDER_STATUS_OPTIONS.find((option) => option.value === status);
  if (found) return found.label;
  if (!status) return '—';
  return status
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function purchaseOrderStatusTone(status?: string | null): BadgeTone {
  switch (status) {
    case 'DRAFT':
      return 'gray';
    case 'SENT':
      return 'blue';
    case 'PARTIALLY_RECEIVED':
      return 'saffron';
    case 'RECEIVED':
      return 'green';
    case 'CANCELLED':
      return 'red';
    default:
      return 'gray';
  }
}

export function supplierActiveTone(active?: boolean | null): BadgeTone {
  return active === false ? 'gray' : 'green';
}

export function supplierRatingLabel(rating?: number | null): string {
  if (rating == null || !Number.isFinite(rating)) return '—';
  return `${rating}/5`;
}

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

/** Formats a `YYYY-MM-DD` value without the UTC shift that `new Date(str)` causes. */
export function formatDateOnly(value?: string | null): string {
  if (!value) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match) {
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    }
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString();
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Tolerates responses that wrap the page in `data`/`result` envelopes. */
export function unwrapPagePayload<T>(raw: unknown): PaginatedResponse<T> {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const page = ('content' in source
    ? source
    : (source.data && typeof source.data === 'object' && 'content' in (source.data as object)
      ? source.data
      : (source.result && typeof source.result === 'object' && 'content' in (source.result as object)
        ? source.result
        : source))) as Record<string, unknown>;
  const content = Array.isArray(page.content) ? (page.content as T[]) : [];
  const size = toFiniteNumber(page.size, content.length);
  const totalElements = toFiniteNumber(page.totalElements, content.length);
  return {
    content,
    page: toFiniteNumber(page.page, 0),
    size,
    totalElements,
    totalPages: toFiniteNumber(page.totalPages, size > 0 ? Math.ceil(totalElements / size) : 0),
  };
}

/** Tolerates responses that wrap an entity in `data`/`result` envelopes. */
export function unwrapEntityPayload<T>(raw: unknown): T {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const wrapped = source.data ?? source.result;
  return (wrapped && typeof wrapped === 'object' ? wrapped : source) as T;
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  if (typeof error === 'string' && error.trim()) return error;
  return fallback;
}

/* ------------------------------------------------------------------ */
/* Query builders                                                      */
/* ------------------------------------------------------------------ */

export function buildPurchaseOrderQuery(params: PurchaseOrderListQuery = {}): string {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.supplierId) query.set('supplierId', params.supplierId);
  const q = params.q?.trim();
  if (q) query.set('q', q.slice(0, 32));
  query.set('page', String(params.page ?? 0));
  query.set('size', String(params.size ?? 20));
  const sort = params.sort?.length ? params.sort : ['createdAt,DESC'];
  sort.forEach((value) => query.append('sort', value));
  return query.toString();
}

export function buildSupplierQuery(params: SupplierListQuery = {}): string {
  const query = new URLSearchParams();
  const q = params.q?.trim();
  if (q) query.set('q', q);
  if (typeof params.active === 'boolean') query.set('active', String(params.active));
  query.set('page', String(params.page ?? 0));
  query.set('size', String(params.size ?? 20));
  query.set('sort', params.sort || 'name,ASC');
  return query.toString();
}

/* ------------------------------------------------------------------ */
/* Purchase order helpers                                              */
/* ------------------------------------------------------------------ */

/** Units on a purchase order. The API gives quantities per item only; null when it sent no items. */
export function purchaseOrderQuantities(
  order: Pick<PurchaseOrder, 'items'>,
): { ordered: number; received: number; remaining: number } | null {
  if (!order.items?.length) return null;
  return order.items.reduce((sum, item) => {
    const ordered = item.qtyOrdered ?? 0;
    const received = item.qtyReceived ?? 0;
    return {
      ordered: sum.ordered + ordered,
      received: sum.received + received,
      remaining: sum.remaining + (item.qtyRemaining ?? Math.max(0, ordered - received)),
    };
  }, { ordered: 0, received: 0, remaining: 0 });
}

export function canSendPurchaseOrder(order?: Pick<PurchaseOrder, 'status'> | null): boolean {
  return order?.status === 'DRAFT';
}

export function canCancelPurchaseOrder(
  order?: Pick<PurchaseOrder, 'status' | 'receipts'> | null,
): boolean {
  if (!order) return false;
  if (order.status !== 'DRAFT' && order.status !== 'SENT') return false;
  return (order.receipts?.length ?? 0) === 0;
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_RE = /^\+[1-9]\d{7,14}$/;
export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const POSTAL_CODE_RE = /^[1-9][0-9]{5}$/;
export const FSSAI_RE = /^[0-9]{14}$/;
export const ACCOUNT_NUMBER_RE = /^[0-9]{9,18}$/;

export function formHasBankInput(values: SupplierFormValues): boolean {
  return Boolean(
    values.accountHolderName.trim()
    || values.accountNumber.trim()
    || values.bankName.trim()
    || values.branch.trim()
    || values.ifsc.trim(),
  );
}

export function validateSupplierForm(
  values: SupplierFormValues,
  options: { includeBank: boolean },
): SupplierFormErrors {
  const errors: SupplierFormErrors = {};

  if (!values.name.trim()) {
    errors.name = 'Supplier name is required.';
  } else if (values.name.trim().length > 160) {
    errors.name = 'Supplier name must be 160 characters or fewer.';
  }

  if (values.contactPerson.trim().length > 120) {
    errors.contactPerson = 'Contact person must be 120 characters or fewer.';
  }
  if (values.email.trim()) {
    if (values.email.trim().length > 254) errors.email = 'Email must be 254 characters or fewer.';
    else if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Enter a valid email address.';
  }
  if (values.phone.trim() && !PHONE_RE.test(values.phone.trim())) {
    errors.phone = 'Use international format, e.g. +919876543210.';
  }
  if (values.rating.trim()) {
    const rating = Number(values.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      errors.rating = 'Rating must be a whole number between 1 and 5.';
    }
  }
  if (values.notes.trim().length > 1000) {
    errors.notes = 'Notes must be 1000 characters or fewer.';
  }

  if (values.addressLine1.trim().length > 120) errors.addressLine1 = 'Maximum 120 characters.';
  if (values.addressLine2.trim().length > 120) errors.addressLine2 = 'Maximum 120 characters.';
  if (values.city.trim().length > 64) errors.city = 'Maximum 64 characters.';
  if (values.district.trim().length > 64) errors.district = 'Maximum 64 characters.';
  if (values.state.trim().length > 64) errors.state = 'Maximum 64 characters.';
  if (values.postalCode.trim() && !POSTAL_CODE_RE.test(values.postalCode.trim())) {
    errors.postalCode = 'Postal code must be 6 digits and cannot start with 0.';
  }

  if (values.gstin.trim() && !GSTIN_RE.test(values.gstin.trim().toUpperCase())) {
    errors.gstin = 'Enter a valid 15-character GSTIN.';
  }
  if (values.fssaiLicenseNo.trim() && !FSSAI_RE.test(values.fssaiLicenseNo.trim())) {
    errors.fssaiLicenseNo = 'FSSAI licence must be exactly 14 digits.';
  }
  if (values.fssaiValidUntil.trim() && Number.isNaN(new Date(values.fssaiValidUntil).getTime())) {
    errors.fssaiValidUntil = 'Enter a valid date.';
  }

  if (options.includeBank) {
    if (!values.accountHolderName.trim()) errors.accountHolderName = 'Account holder name is required.';
    else if (values.accountHolderName.trim().length > 120) errors.accountHolderName = 'Maximum 120 characters.';
    if (!values.accountNumber.trim()) errors.accountNumber = 'Account number is required.';
    else if (!ACCOUNT_NUMBER_RE.test(values.accountNumber.trim())) {
      errors.accountNumber = 'Account number must be 9–18 digits.';
    }
    if (!values.bankName.trim()) errors.bankName = 'Bank name is required.';
    else if (values.bankName.trim().length > 120) errors.bankName = 'Maximum 120 characters.';
    if (values.branch.trim().length > 120) errors.branch = 'Maximum 120 characters.';
    if (!values.ifsc.trim()) errors.ifsc = 'IFSC code is required.';
    else if (!IFSC_RE.test(values.ifsc.trim().toUpperCase())) {
      errors.ifsc = 'Enter a valid IFSC, e.g. SBIN0001234.';
    }
  }

  return errors;
}

export function hasValidationErrors(errors: SupplierFormErrors): boolean {
  return Object.keys(errors).length > 0;
}

/* ------------------------------------------------------------------ */
/* Supplier form <-> request mapping                                   */
/* ------------------------------------------------------------------ */

export function supplierToFormValues(supplier: Supplier): SupplierFormValues {
  return {
    name: supplier.name ?? '',
    contactPerson: supplier.contactPerson ?? '',
    email: supplier.email ?? '',
    phone: supplier.phone ?? '',
    active: supplier.active !== false,
    rating: supplier.rating != null ? String(supplier.rating) : '',
    notes: supplier.notes ?? '',
    addressLine1: supplier.addressLine1 ?? '',
    addressLine2: supplier.addressLine2 ?? '',
    city: supplier.city ?? '',
    district: supplier.district ?? '',
    state: supplier.state ?? '',
    postalCode: supplier.postalCode ?? '',
    gstin: supplier.gstin ?? '',
    fssaiLicenseNo: supplier.fssaiLicenseNo ?? '',
    fssaiValidUntil: (supplier.fssaiValidUntil ?? '').slice(0, 10),
    accountHolderName: supplier.bankDetails?.accountHolderName ?? '',
    // Never pre-fill the (masked) account number; it is only sent when re-entered.
    accountNumber: '',
    bankName: supplier.bankDetails?.bankName ?? '',
    branch: supplier.bankDetails?.branch ?? '',
    ifsc: supplier.bankDetails?.ifsc ?? '',
  };
}

function assignOptional(target: Record<string, unknown>, key: string, value: string): void {
  const trimmed = value.trim();
  if (trimmed) target[key] = trimmed;
}

export function buildSupplierRequest(
  values: SupplierFormValues,
  options: { includeBank: boolean },
): SupplierRequest {
  const payload: Record<string, unknown> = {
    name: values.name.trim(),
    active: values.active,
  };

  assignOptional(payload, 'contactPerson', values.contactPerson);
  assignOptional(payload, 'email', values.email);
  assignOptional(payload, 'phone', values.phone);
  assignOptional(payload, 'notes', values.notes);
  assignOptional(payload, 'addressLine1', values.addressLine1);
  assignOptional(payload, 'addressLine2', values.addressLine2);
  assignOptional(payload, 'city', values.city);
  assignOptional(payload, 'district', values.district);
  assignOptional(payload, 'state', values.state);
  assignOptional(payload, 'postalCode', values.postalCode);
  assignOptional(payload, 'gstin', values.gstin.toUpperCase());
  assignOptional(payload, 'fssaiLicenseNo', values.fssaiLicenseNo);
  assignOptional(payload, 'fssaiValidUntil', values.fssaiValidUntil);

  if (values.rating.trim()) payload.rating = Number(values.rating);

  if (options.includeBank) {
    payload.bankDetails = {
      accountHolderName: values.accountHolderName.trim(),
      accountNumber: values.accountNumber.trim(),
      bankName: values.bankName.trim(),
      ifsc: values.ifsc.trim().toUpperCase(),
      ...(values.branch.trim() ? { branch: values.branch.trim() } : {}),
    };
  }

  return payload as unknown as SupplierRequest;
}
