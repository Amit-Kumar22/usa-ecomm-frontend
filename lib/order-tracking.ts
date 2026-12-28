import type { DeliveryEstimate, GuestOrderTracking } from '../types/order.types';
import { ORDER_VERIFICATION_LABEL, ORDER_VERIFICATION_MESSAGE } from './orders';

export type TrackingTone = 'active' | 'success' | 'problem' | 'neutral';

interface StatusInfo {
  label: string;
  /** Wording once the order has moved on, when it differs. */
  pastLabel?: string;
  tone: TrackingTone;
  /** Position in the usual journey; unset for statuses outside it. */
  rank?: number;
  /** The journey stops here, so no further steps are shown. */
  ended?: boolean;
  message?: string;
}

/**
 * Wording for visitors who are not signed in. Payment states are described only by
 * what they mean for the delivery, and ON_HOLD only as a verification step.
 */
const STATUS: Record<string, StatusInfo> = {
  PENDING_PAYMENT: { label: 'Order Placed', tone: 'neutral', rank: 0, message: 'Your order isn’t confirmed yet. We’ll start preparing it once it is.' },
  PAYMENT_PENDING_REVIEW: { label: 'Order Placed', tone: 'neutral', rank: 0, message: 'Your order isn’t confirmed yet. We’ll start preparing it once it is.' },
  PAID: { label: 'Order Confirmed', tone: 'active', rank: 0, message: 'We’ve received your order and will start preparing it soon.' },
  PROCESSING: { label: 'Processing', tone: 'active', rank: 1, message: 'We’re preparing your order.' },
  PACKED: { label: 'Packed', tone: 'active', rank: 2, message: 'Your order is packed and will be handed to the courier soon.' },
  SHIPPED: { label: 'Shipped', tone: 'active', rank: 3, message: 'Your parcel has been handed to the courier.' },
  IN_TRANSIT: { label: 'In Transit', tone: 'active', rank: 4, message: 'Your parcel is on its way.' },
  CUSTOMS_CLEARANCE: { label: 'Customs Clearance', tone: 'active', rank: 4, message: 'Your parcel is going through customs. This can take a few days.' },
  OUT_FOR_DELIVERY: { label: 'Out for Delivery', tone: 'active', rank: 5, message: 'Your parcel is out for delivery.' },
  DELIVERED: { label: 'Delivered', tone: 'success', rank: 6, ended: true, message: 'Your parcel has been delivered. Enjoy!' },
  ON_HOLD: { label: ORDER_VERIFICATION_LABEL, pastLabel: 'Order Verification', tone: 'neutral', message: ORDER_VERIFICATION_MESSAGE },
  DELIVERY_FAILED: { label: 'Delivery Attempt Failed', tone: 'problem', ended: true, message: 'The courier couldn’t deliver your parcel. Check the courier’s tracking page or contact our support team for the next step.' },
  RETURNED_TO_ORIGIN: { label: 'Returned to Sender', tone: 'problem', ended: true, message: 'Your parcel is coming back to us. Please contact our support team for help.' },
  CANCELLED: { label: 'Cancelled', tone: 'problem', ended: true, message: 'This order was cancelled, so there are no more delivery updates.' },
  REFUNDED: { label: 'Order Closed', tone: 'neutral', ended: true, message: 'This order is closed, so there are no more delivery updates.' },
  EXPIRED: { label: 'Order Not Completed', tone: 'problem', ended: true, message: 'This order wasn’t completed, so nothing will be shipped.' },
};

const UPCOMING = ['PROCESSING', 'PACKED', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'];

const SHIPMENT_LABELS: Record<string, string> = {
  READY: 'Preparing',
  PICKING: 'Preparing',
  BOOKED: 'Courier Booked',
};

/** A status this page does not know gets neutral wording, never its internal name. */
export function trackingStatus(value?: string | null): StatusInfo {
  return STATUS[(value || '').toUpperCase()] ?? { label: 'Update in Progress', tone: 'neutral' };
}

export function shipmentStatusLabel(value?: string | null): string {
  return SHIPMENT_LABELS[(value || '').toUpperCase()] ?? trackingStatus(value).label;
}

export interface TrackingStep {
  key: string;
  label: string;
  at?: string | null;
  state: 'done' | 'current' | 'upcoming';
  tone: TrackingTone;
}

function timeOf(value?: string | null): number {
  const time = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(time) ? 0 : time;
}

/**
 * The order's own history, then its current status, then the steps still to come.
 * A step that never happened is not filled in, and ended orders have nothing to come.
 */
export function trackingSteps(order: GuestOrderTracking): TrackingStep[] {
  const events = [...(order.timeline ?? [])]
    .filter((event) => event.status)
    .sort((left, right) => timeOf(left.at) - timeOf(right.at))
    .map((event) => ({ status: String(event.status).toUpperCase(), at: event.at }));
  const current = order.status.toUpperCase();

  if (order.placedAt && trackingStatus(events[0]?.status).label !== 'Order Placed') {
    events.unshift({ status: 'PENDING_PAYMENT', at: order.placedAt });
  }
  if (events[events.length - 1]?.status !== current) events.push({ status: current, at: null });

  // Two statuses with the same wording in a row are one step, dated from the first.
  const history = events.filter((event, index) => (
    index === 0 || trackingStatus(event.status).label !== trackingStatus(events[index - 1].status).label
  ));

  const steps: TrackingStep[] = history.map((event, index) => {
    const info = trackingStatus(event.status);
    const last = index === history.length - 1;
    return {
      key: `${event.status}-${index}`,
      label: last ? info.label : info.pastLabel ?? info.label,
      at: event.at,
      state: last ? 'current' : 'done',
      tone: info.tone,
    };
  });

  if (!trackingStatus(current).ended) {
    // Outside the usual journey (e.g. being verified), continue from the last usual step.
    const reached = trackingStatus(current).rank
      ?? history.reduce((rank, event) => trackingStatus(event.status).rank ?? rank, 0);
    UPCOMING.filter((status) => (STATUS[status].rank ?? 0) > reached).forEach((status) => {
      steps.push({ key: `next-${status}`, label: STATUS[status].label, state: 'upcoming', tone: 'neutral' });
    });
  }
  return steps;
}

export function deliveryEstimateText(estimate?: DeliveryEstimate | null): string {
  const label = estimate?.label?.trim();
  if (label) return label;
  const min = estimate?.minBusinessDays;
  const max = estimate?.maxBusinessDays;
  if (min && max && min !== max) return `${min}–${max} business days`;
  const days = max || min;
  return days ? `${days} business day${days === 1 ? '' : 's'}` : '';
}
