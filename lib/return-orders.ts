import { orderService } from '../services/order.service';
import { publicProductService } from '../services/public/public-product.service';
import type { OrderItem } from '../types/order.types';

/**
 * A return lists only {variantId, quantity} per line, so product names, variants, prices and images
 * come from the order it belongs to. Orders are read once per page visit and shared.
 */
export interface ReturnOrderInfo {
  orderNumber?: string | null;
  items: OrderItem[];
  /** productId -> catalog image URL. */
  images: Record<string, string>;
}

const orderCache = new Map<string, Promise<ReturnOrderInfo | null>>();
let imageIndex: Promise<Record<string, string>> | null = null;

/** Catalog images by product id, read once (same source as the order details page). */
function productImages(): Promise<Record<string, string>> {
  if (!imageIndex) {
    imageIndex = publicProductService.list({ page: 0, size: 100 })
      .then(({ content }) => {
        const map: Record<string, string> = {};
        (content ?? []).forEach((p) => { if (p.publicId && p.imageUrl) map[p.publicId] = p.imageUrl; });
        return map;
      })
      .catch(() => {
        imageIndex = null;
        return {};
      });
  }
  return imageIndex;
}

export function loadReturnOrder(orderId: string, token: string): Promise<ReturnOrderInfo | null> {
  const key = `${token.slice(-12)}:${orderId}`;
  const hit = orderCache.get(key);
  if (hit) return hit;
  const pending = Promise.all([orderService.getOrderDetails(orderId, token), productImages()])
    .then(([detail, images]) => ({
      orderNumber: detail?.order?.orderNumber,
      items: detail?.order?.items ?? [],
      images,
    }))
    .catch(() => {
      // Not cached on failure, so a later visit can try again. The return itself still shows.
      orderCache.delete(key);
      return null;
    });
  orderCache.set(key, pending);
  return pending;
}

export function findOrderItem(info: ReturnOrderInfo | null | undefined, variantId?: string | null): OrderItem | undefined {
  if (!info || !variantId) return undefined;
  return info.items.find((item) => item.variantId === variantId);
}
