import { adminProductService } from '../services/admin/admin-product.service';
import { stockService } from '../services/inventory/stock.service';

export interface VariantInfo {
  productName: string;
  variantName: string;
  sku: string;
}

const PAGE_SIZE = 100;
const MAX_PAGES = 30;

/**
 * Names for variant ids. A plan names its products only by variantId and no admin API looks one up,
 * so the stock list (which carries variantId, product and variant name) is read until all are found.
 */
export async function findVariants(ids: string[], token: string | null, isStale: () => boolean): Promise<Map<string, VariantInfo>> {
  const missing = new Set(ids);
  const found = new Map<string, VariantInfo>();
  for (let page = 0; page < MAX_PAGES && missing.size > 0 && !isStale(); page += 1) {
    const res = await stockService.list({ page, size: PAGE_SIZE }, token);
    for (const row of res?.content ?? []) {
      if (missing.delete(row.variantId)) found.set(row.variantId, { productName: row.productName, variantName: row.variantName ?? '', sku: row.sku });
    }
    if (page + 1 >= (res?.totalPages ?? 0)) break;
  }
  return found;
}

/** The variant's own image, else the product's first one. Null when it has none or cannot be read. */
export async function findVariantImage(variantId: string, sku: string, token: string | null): Promise<string | null> {
  try {
    const res = await adminProductService.list({ q: sku, page: 0, size: 5 }, token);
    for (const summary of res?.content ?? []) {
      const product = await adminProductService.get(summary.publicId, token);
      if (!product?.variants?.some((variant) => variant.publicId === variantId)) continue;
      return (product.images?.find((image) => image.variantId === variantId) ?? product.images?.[0])?.url ?? null;
    }
  } catch { /* the name is still shown */ }
  return null;
}
