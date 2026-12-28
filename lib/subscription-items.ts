import { publicProductService } from '../services/public/public-product.service';
import type { ProductSummary } from '../types/product.types';
import type { SubscriptionPlanItem } from '../types/subscription.types';

export interface PlanProduct {
  variantId: string;
  quantity: number;
  /** Null when the variant is not in the public catalog. */
  product: { name: string; slug: string | null; variantName: string | null; imageUrl: string | null } | null;
  /** The API says this product cannot be bought right now. */
  unavailable?: boolean;
}

const PAGE_SIZE = 100;
const MAX_PAGES = 5;
const CONCURRENCY = 4;

/** The products as the plan itself names them; null when it leaves any unnamed. */
export function namedPlanProducts(items: SubscriptionPlanItem[]): PlanProduct[] | null {
  if (items.some((item) => !item.productName)) return null;
  return items.map((item) => ({
    variantId: item.variantId,
    quantity: item.quantity,
    unavailable: item.available === false,
    product: { name: item.productName as string, slug: item.productSlug || null, variantName: item.variantName || null, imageUrl: item.imageUrl || null },
  }));
}

/**
 * For a plan that gives only variant ids. No public API looks a variant up, so: match each
 * product's default variant in the catalog list, then open the products that have other variants until
 * all are found. A product that is not public stays unnamed; nothing is guessed.
 */
export async function resolvePlanProducts(items: SubscriptionPlanItem[]): Promise<PlanProduct[]> {
  const found = new Map<string, NonNullable<PlanProduct['product']>>();
  const missing = new Set(items.map((item) => item.variantId));
  const several: ProductSummary[] = [];

  for (let page = 0; page < MAX_PAGES && missing.size > 0; page += 1) {
    const data = await publicProductService.list({ page, size: PAGE_SIZE });
    for (const p of data?.content ?? []) {
      if (p.defaultVariantId && missing.delete(p.defaultVariantId)) {
        found.set(p.defaultVariantId, { name: p.name, slug: p.slug, variantName: p.defaultVariantName ?? null, imageUrl: p.imageUrl ?? null });
      }
      if ((p.variantCount ?? 0) > 1) several.push(p);
    }
    if (page + 1 >= (data?.totalPages ?? 0)) break;
  }

  let next = 0;
  const worker = async () => {
    while (missing.size > 0 && next < several.length) {
      const summary = several[next++];
      const detail = await publicProductService.getBySlug(summary.slug).catch(() => null);
      for (const variant of detail?.variants ?? []) {
        if (!missing.delete(variant.publicId)) continue;
        const image = detail?.images?.find((img) => img.variantId === variant.publicId);
        found.set(variant.publicId, { name: summary.name, slug: summary.slug, variantName: variant.name ?? null, imageUrl: image?.url ?? summary.imageUrl ?? null });
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  return items.map((item) => ({ variantId: item.variantId, quantity: item.quantity, product: found.get(item.variantId) ?? null }));
}
