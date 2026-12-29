import { orderService } from '../services/order.service';
import { publicProductService } from '../services/public/public-product.service';
import type { OrderItem } from '../types/order.types';
import type { ReturnItem } from '../types/return.types';

/**
 * What a return line does not say about its product (name, variant, SKU, image) comes from the order
 * it belongs to. Orders are read once per page visit and shared.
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

/**
 * The order line a return line is about: by order line id, else by variant, else by SKU. With none of
 * them to compare, an order of one line leaves only one answer. Undefined rather than a guess.
 */
function findOrderItem(items: OrderItem[], line: ReturnItem): OrderItem | undefined {
  const by = (key: 'itemId' | 'variantId' | 'sku') => (line[key] ? items.find((item) => item[key] === line[key]) : undefined);
  return by('itemId') ?? by('variantId') ?? by('sku')
    ?? (items.length === 1 && !line.variantId && !line.sku && !line.productName ? items[0] : undefined);
}

export interface ReturnLineProduct {
  /** Empty when it is not known. */
  name: string;
  variant: string;
  sku: string;
  productId?: string;
  imageUrl?: string;
}

/** The product of a return line: what the return says itself, completed from its order. */
export function returnLineProduct(line: ReturnItem, orderItems: OrderItem[] | null | undefined): ReturnLineProduct {
  const item = findOrderItem(orderItems ?? [], line);
  return {
    name: line.productName || item?.productName || '',
    variant: line.variantName || item?.variantName || '',
    sku: line.sku || item?.sku || '',
    productId: line.productId || item?.productId || undefined,
    imageUrl: line.imageUrl || undefined,
  };
}

/** The name to show, or why there is none. */
export function returnLineName(product: ReturnLineProduct, loading = false): string {
  return product.name || (loading ? 'Loading product…' : 'Product details unavailable');
}
