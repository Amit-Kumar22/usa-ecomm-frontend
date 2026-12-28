import { apiFetch } from '../../lib/api';
import type { GuestOrderTracking, GuestTrackRequest } from '../../types/order.types';

function list<T>(value: T[] | null | undefined): T[] {
  return Array.isArray(value) ? value.filter((entry) => entry && typeof entry === 'object') : [];
}

/**
 * Tracks an order without login. No token is sent, and nothing is cached or retried:
 * the backend allows 10 tries per 10 minutes. Only the fields the page shows are kept.
 */
export async function trackOrder(request: GuestTrackRequest, signal?: AbortSignal): Promise<GuestOrderTracking> {
  const data = await apiFetch<GuestOrderTracking | null>('/api/v1/public/orders/track', {
    method: 'POST',
    body: JSON.stringify({ email: request.email, orderNumber: request.orderNumber }),
    cache: 'no-store',
    signal,
  });
  if (!data?.orderNumber || !data.status) throw new Error('Unexpected order tracking response');

  return {
    orderNumber: data.orderNumber,
    status: data.status,
    placedAt: data.placedAt,
    itemCount: data.itemCount,
    deliveryEstimate: data.deliveryEstimate,
    items: list(data.items).map(({ productName, quantity, variantName }) => ({ productName, quantity, variantName })),
    timeline: list(data.timeline).map(({ at, status }) => ({ at, status })),
    shipments: list(data.shipments).map((shipment) => ({
      carrier: shipment.carrier,
      deliveredAt: shipment.deliveredAt,
      kind: shipment.kind,
      shipmentId: shipment.shipmentId,
      shippedAt: shipment.shippedAt,
      status: shipment.status,
      trackingNumber: shipment.trackingNumber,
      trackingUrl: shipment.trackingUrl,
    })),
  };
}

export const publicOrderTrackingService = { trackOrder };
