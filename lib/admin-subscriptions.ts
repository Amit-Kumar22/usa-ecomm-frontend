import { isAcceptedImageUrl } from './admin-combos';
import { errorMessage, errorStatus } from './issues';
import { boxState } from './subscriptions';
import type { SubscriptionBox } from '../types/subscription.types';
import type { AdminSubscriptionPlan, AdminSubscriptionSettings, SubscriptionPlanRequest } from '../types/admin-subscription.types';

/** Limits from Swagger (SubscriptionPlanRequest, SubscriptionSettingsRequest). */
export const SUBSCRIPTION_LIMITS = {
  nameMax: 120,
  descriptionMax: 2000,
  imageUrlMax: 500,
  intervalMin: 7,
  intervalMax: 365,
  discountMax: 90,
  itemsMax: 30,
  qtyMax: 99,
  maxActiveMax: 20,
  payWithinMax: 60,
} as const;

const wholeNumber = (text: string, min: number, max: number): number | null => {
  const value = Number(text);
  return /^\d+$/.test(text.trim()) && value >= min && value <= max ? value : null;
};

/* ---------- Settings ---------- */

export interface SubscriptionSettingsForm { enabled: boolean; maxActivePerCustomer: string; payWithinDays: string }
export type SubscriptionSettingsErrors = Partial<Record<'maxActivePerCustomer' | 'payWithinDays', string>>;

export function settingsToForm(settings: AdminSubscriptionSettings): SubscriptionSettingsForm {
  return {
    enabled: settings.enabled === true,
    maxActivePerCustomer: String(settings.maxActivePerCustomer ?? ''),
    payWithinDays: String(settings.payWithinDays ?? ''),
  };
}

export function buildSettingsRequest(form: SubscriptionSettingsForm): { errors: SubscriptionSettingsErrors; payload: AdminSubscriptionSettings | null } {
  const errors: SubscriptionSettingsErrors = {};
  const maxActivePerCustomer = wholeNumber(form.maxActivePerCustomer, 1, SUBSCRIPTION_LIMITS.maxActiveMax);
  const payWithinDays = wholeNumber(form.payWithinDays, 1, SUBSCRIPTION_LIMITS.payWithinMax);
  if (maxActivePerCustomer === null) errors.maxActivePerCustomer = `Enter 1 to ${SUBSCRIPTION_LIMITS.maxActiveMax}.`;
  if (payWithinDays === null) errors.payWithinDays = `Enter 1 to ${SUBSCRIPTION_LIMITS.payWithinMax} days.`;
  if (maxActivePerCustomer === null || payWithinDays === null) return { errors, payload: null };
  return { errors, payload: { enabled: form.enabled, maxActivePerCustomer, payWithinDays } };
}

/* ---------- Plans ---------- */

export interface PlanFormItem {
  variantId: string;
  quantity: string;
  /** Known when it was added on this form; a saved plan carries only the id. */
  productName?: string;
  variantName?: string;
  sku?: string;
  imageUrl?: string | null;
}

export interface PlanFormValues {
  name: string;
  description: string;
  imageUrl: string;
  intervalDays: string;
  discountPercent: string;
  active: boolean;
  items: PlanFormItem[];
}
export type PlanFormErrors = Partial<Record<'name' | 'description' | 'imageUrl' | 'intervalDays' | 'discountPercent' | 'items', string>>;

export const EMPTY_PLAN_FORM: PlanFormValues = { name: '', description: '', imageUrl: '', intervalDays: '30', discountPercent: '0', active: true, items: [] };

export function planToForm(plan: AdminSubscriptionPlan): PlanFormValues {
  return {
    name: plan.name ?? '',
    description: plan.description ?? '',
    imageUrl: plan.imageUrl ?? '',
    intervalDays: String(plan.intervalDays ?? ''),
    discountPercent: String(plan.discountPercent ?? 0),
    active: plan.active === true,
    items: (plan.items ?? []).map((item) => ({ variantId: item.variantId, quantity: String(item.quantity) })),
  };
}

/** The saved plan as a full request, with only its active flag changed. */
export function planWithActive(plan: AdminSubscriptionPlan, active: boolean): SubscriptionPlanRequest {
  return {
    name: plan.name,
    description: plan.description ?? '',
    imageUrl: plan.imageUrl ?? '',
    intervalDays: plan.intervalDays,
    discountPercent: plan.discountPercent ?? 0,
    active,
    items: (plan.items ?? []).map(({ variantId, quantity }) => ({ variantId, quantity })),
  };
}

export const isValidQuantity = (text: string) => wholeNumber(text, 1, SUBSCRIPTION_LIMITS.qtyMax) !== null;

/** `savedImageUrl`: the plan's current image, accepted as it is. */
export function buildPlanRequest(values: PlanFormValues, savedImageUrl = ''): { errors: PlanFormErrors; payload: SubscriptionPlanRequest | null } {
  const L = SUBSCRIPTION_LIMITS;
  const errors: PlanFormErrors = {};
  const name = values.name.trim();
  const description = values.description.trim();
  const imageUrl = values.imageUrl.trim();
  if (!name) errors.name = 'Enter a plan name.';
  else if (name.length > L.nameMax) errors.name = `Use at most ${L.nameMax} characters.`;
  if (description.length > L.descriptionMax) errors.description = `Use at most ${L.descriptionMax} characters.`;
  if (imageUrl.length > L.imageUrlMax) errors.imageUrl = `Use at most ${L.imageUrlMax} characters.`;
  else if (imageUrl && imageUrl !== savedImageUrl && !isAcceptedImageUrl(imageUrl)) errors.imageUrl = 'Enter a full image URL (https://…), or upload an image.';

  const intervalDays = wholeNumber(values.intervalDays, L.intervalMin, L.intervalMax);
  if (intervalDays === null) errors.intervalDays = `Enter ${L.intervalMin} to ${L.intervalMax} days.`;
  const discountText = values.discountPercent.trim();
  const discountPercent = Number(discountText);
  if (!/^\d+(\.\d{1,2})?$/.test(discountText) || discountPercent > L.discountMax) errors.discountPercent = `Enter 0 to ${L.discountMax}, with at most 2 decimals.`;

  if (values.items.length === 0) errors.items = 'Add at least one product.';
  else if (values.items.length > L.itemsMax) errors.items = `Use at most ${L.itemsMax} products.`;
  else if (new Set(values.items.map((item) => item.variantId)).size !== values.items.length) errors.items = 'Each variant can be added only once.';
  else if (values.items.some((item) => !isValidQuantity(item.quantity))) errors.items = `Each quantity must be a whole number from 1 to ${L.qtyMax}.`;

  if (Object.keys(errors).length > 0 || intervalDays === null) return { errors, payload: null };
  return {
    errors,
    payload: {
      name, description, imageUrl, intervalDays, discountPercent, active: values.active,
      items: values.items.map((item) => ({ variantId: item.variantId, quantity: Number(item.quantity) })),
    },
  };
}

/** Field messages from a 400 response's fieldErrors. */
export function planServerErrors(err: unknown): PlanFormErrors {
  const list = (err as { data?: { fieldErrors?: unknown } } | null)?.data?.fieldErrors;
  const errors: PlanFormErrors = {};
  if (!Array.isArray(list)) return errors;
  for (const raw of list as { field?: unknown; message?: unknown }[]) {
    const field = String(raw?.field ?? '').split(/[.[]/)[0] as keyof PlanFormErrors;
    const message = String(raw?.message ?? '').trim();
    if (!message || errors[field] || !['name', 'description', 'imageUrl', 'intervalDays', 'discountPercent', 'items'].includes(field)) continue;
    errors[field] = message.charAt(0).toUpperCase() + message.slice(1);
  }
  return errors;
}

/* ---------- Subscribers ---------- */

export function latestBoxInfo(boxes?: SubscriptionBox[] | null): { label: string; tone: string } | null {
  return boxes?.[0] ? boxInfo(boxes[0]) : null;
}

export function boxInfo(box: SubscriptionBox): { label: string; tone: string } {
  switch (boxState(box)) {
    case 'ordered': return { label: 'Ordered', tone: 'green' };
    case 'ready': return { label: 'Awaiting order', tone: 'saffron' };
    case 'expired': return { label: 'Coupon expired', tone: 'red' };
    default: return { label: 'Prepared', tone: 'blue' };
  }
}

/* ---------- Errors ---------- */

type ErrorAction = 'settings' | 'saveSettings' | 'plans' | 'createPlan' | 'updatePlan' | 'subscribers' | 'run';

const FALLBACK: Record<ErrorAction, string> = {
  settings: 'The subscription settings could not be loaded. Please try again.',
  saveSettings: 'We could not confirm that the settings were saved. Refresh and check them.',
  plans: 'The subscription plans could not be loaded. Please try again.',
  createPlan: 'We could not confirm that the plan was created. Check the plan list before trying again, so it is not created twice.',
  updatePlan: 'We could not confirm that the plan was saved. Refresh and check it.',
  subscribers: 'The subscribers could not be loaded. Please try again.',
  run: 'We could not confirm that the run finished. Refresh the subscribers before running it again.',
};

/** The backend's own detail for a refused request; server faults and lost connections get a plain sentence. */
export function adminSubscriptionError(err: unknown, action: ErrorAction): string {
  const status = errorStatus(err);
  if (status === undefined || status >= 500) return FALLBACK[action];
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to manage subscription boxes.';
  if (status === 404 && action === 'updatePlan') return 'This plan no longer exists. Refresh the list.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  return errorMessage(err, FALLBACK[action]);
}
