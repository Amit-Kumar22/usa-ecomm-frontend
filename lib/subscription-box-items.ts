import { boxState } from './subscriptions';
import type { CartItem } from '../types/cart.types';
import type { SubscriptionBox, SubscriptionPlan, SubscriptionPlanItem } from '../types/subscription.types';

/**
 * The API reports how many of a box's items reached the cart, not which ones or why. They are
 * named here only when the plan's items agree with those counts; otherwise nothing is guessed.
 */
export interface BoxItemsReport {
  missing: number;
  /** Nothing from this box reached the cart. */
  noneAdded: boolean;
  /** Null when the failed items cannot be told apart from the added ones. */
  failed: SubscriptionPlanItem[] | null;
  added: SubscriptionPlanItem[];
  /** Only when `failed` is null: every item of the box, one or more of which failed. Null when the plan no longer matches it. */
  candidates: { item: SubscriptionPlanItem; /** Null when the cart cannot tell. */ inCart: boolean | null }[] | null;
}

/**
 * @param cartItems the customer's cart, or null while it is unknown.
 * @param latest whether this is the newest box; the cart says nothing about earlier ones.
 */
export function boxItemsReport(
  box: SubscriptionBox,
  plan: SubscriptionPlan | undefined,
  cartItems: CartItem[] | null,
  latest: boolean,
): BoxItemsReport | null {
  const missing = box.itemsMissing ?? 0;
  if (missing <= 0) return null;

  const report: BoxItemsReport = { missing, noneAdded: box.itemsAdded === 0, failed: null, added: [], candidates: null };
  const items = plan?.items ?? [];
  // A different total means the plan was edited after this box was prepared.
  if (items.length !== missing + (box.itemsAdded ?? 0) || items.some((item) => !item.productName)) return report;
  if (report.noneAdded) return { ...report, failed: items };
  // Checking out empties the cart, so an ordered box can no longer be compared with it.
  if (!latest || !cartItems || boxState(box) === 'ordered') {
    return { ...report, candidates: items.map((item) => ({ item, inCart: null })) };
  }

  const inCart = new Set(cartItems.map((item) => item.variantId));
  const notInCart = items.filter((item) => !inCart.has(item.variantId));
  const unavailable = notInCart.filter((item) => item.available === false);
  // Not in the cart, or (when the customer has since removed others) not in it and not for sale.
  const failed = [notInCart, unavailable].find((list) => list.length === missing);
  return failed
    ? { ...report, failed, added: items.filter((item) => !failed.includes(item)) }
    : { ...report, candidates: items.map((item) => ({ item, inCart: inCart.has(item.variantId) })) };
}

export function boxItemName(item: SubscriptionPlanItem): string {
  return [item.productName, item.variantName && `(${item.variantName})`].filter(Boolean).join(' ');
}

/** What the API says about the item now; it does not record why adding it failed. */
export function boxItemReason(item: SubscriptionPlanItem): string {
  if (item.available === false) return 'Currently unavailable';
  return item.available === true ? 'No reason given by the store. Available now' : 'No reason given by the store';
}
