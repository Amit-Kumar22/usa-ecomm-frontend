import { publicProductService } from '../services/public/public-product.service';
import type { ProductDetail, ProductSummary } from '../types/product.types';
import type { SaleProduct } from '../types/sale.types';

/**
 * A sale lists only {productId, name, slug} per product, and the catalog has no id filter, so a card
 * is found by searching the product's name and matching its slug, falling back to the product page.
 * Results are kept for the page's lifetime so paging back does not ask again.
 */
const cache = new Map<string, Promise<ProductSummary | null>>();

export function detailToSummary(d: ProductDetail): ProductSummary {
  const variants = Array.isArray(d.variants) ? d.variants : [];
  const variant = variants.find((v) => v.stockStatus !== 'OUT_OF_STOCK') ?? variants[0];
  const image = (d.images ?? []).find((img) => !img.variantId || img.variantId === variant?.publicId) ?? d.images?.[0];
  return {
    publicId: d.publicId,
    slug: d.slug,
    name: d.name,
    productType: d.productType ?? null,
    shortDescription: d.shortDescription ?? null,
    imageUrl: image?.url ?? null,
    veg: d.veg,
    price: variant?.price ?? null,
    compareAtPrice: variant?.compareAtPrice ?? null,
    rating: d.rating ?? null,
    defaultVariantId: variant?.publicId ?? null,
    defaultVariantName: variant?.name ?? null,
    variantCount: variants.length,
    stockStatus: d.stockStatus ?? variant?.stockStatus ?? 'OUT_OF_STOCK',
    tags: Array.isArray(d.tags) ? d.tags : [],
  };
}

async function resolve(item: SaleProduct): Promise<ProductSummary | null> {
  const slug = (item.slug || '').trim();
  if (!slug) return null;
  const name = (item.name || '').trim();
  if (name) {
    try {
      const page = await publicProductService.list({ q: name, page: 0, size: 12 });
      const hit = (page?.content ?? []).find((p) => p.slug === slug || p.publicId === item.productId);
      if (hit) return hit;
    } catch {
      // Fall through to the product page.
    }
  }
  try {
    return detailToSummary(await publicProductService.getBySlug(slug));
  } catch {
    // Not on sale to the public any more (archived or hidden): leave it out.
    return null;
  }
}

export function resolveSaleProduct(item: SaleProduct): Promise<ProductSummary | null> {
  const key = item.slug || item.productId;
  const hit = cache.get(key);
  if (hit) return hit;
  const pending = resolve(item);
  cache.set(key, pending);
  // A failure is not remembered, so a later visit can try again.
  pending.then((r) => { if (!r) cache.delete(key); }, () => cache.delete(key));
  return pending;
}

/** Resolves a batch a few at a time, keeping the sale's order. */
export async function resolveSaleProducts(items: SaleProduct[], concurrency = 4): Promise<Array<ProductSummary | null>> {
  const out: Array<ProductSummary | null> = new Array(items.length).fill(null);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await resolveSaleProduct(items[i]).catch(() => null);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return out;
}
