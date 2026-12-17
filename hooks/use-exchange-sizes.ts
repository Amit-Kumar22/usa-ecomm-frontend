'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { errorMessage } from '../lib/issues';
import { publicProductService } from '../services/public/public-product.service';
import type { Money } from '../types/category.types';
import type { OrderItem } from '../types/order.types';
import type { ProductVariant } from '../types/variant.types';

/** One size the customer may ask for instead of the ordered one. */
export interface ExchangeSizeOption {
  variantId: string;
  /** Size, plus colour when it differs from the ordered colour. */
  label: string;
  sku: string;
  /** Set when the size cannot be chosen; the reason is shown next to it. */
  disabledReason?: string;
}

export interface ExchangeSizeState {
  status: 'loading' | 'ready' | 'unavailable' | 'error';
  options: ExchangeSizeOption[];
  /** Why this item has no choosable size (unavailable / error). */
  message?: string;
}

/** Search page size used to find an ordered product in the public catalog. */
const SEARCH_PAGE_SIZE = 50;

function sizeLabel(variant: ProductVariant): string {
  return variant.size?.trim() || variant.name?.trim() || variant.sku || 'Size';
}

/** True when the variant clearly costs more than the unit price paid (same currency only). */
function costsMore(price: Money | null | undefined, paid: Money | null | undefined): boolean {
  if (!price || !paid || !price.currency || price.currency !== paid.currency) return false;
  const priceMinor = Number(price.amountMinor);
  const paidMinor = Number(paid.amountMinor);
  return Number.isFinite(priceMinor) && Number.isFinite(paidMinor) && priceMinor > paidMinor;
}

/**
 * Builds the replacement sizes for one ordered line. The backend accepts only another
 * live size of the same clothing product costing no more than was paid; sold-out sizes
 * are shown but cannot be chosen because the exchange has to hold stock when approved.
 */
function buildOptions(item: OrderItem, variants: ProductVariant[]): ExchangeSizeOption[] {
  const ordered = variants.find((variant) => variant.publicId === item.variantId);
  const orderedColour = ordered?.colour?.trim().toLowerCase() || '';
  const options = variants
    .filter((variant) => variant.publicId && variant.publicId !== item.variantId)
    .map((variant) => {
      const colour = variant.colour?.trim() || '';
      const sameColour = !orderedColour || colour.toLowerCase() === orderedColour;
      const disabledReason = variant.stockStatus === 'OUT_OF_STOCK'
        ? 'Out of stock'
        : costsMore(variant.price, item.unitPrice)
          ? 'Costs more than you paid'
          : undefined;
      return {
        sameColour,
        option: {
          variantId: variant.publicId,
          label: sameColour || !colour ? sizeLabel(variant) : `${sizeLabel(variant)} · ${colour}`,
          sku: variant.sku || '',
          ...(disabledReason ? { disabledReason } : {}),
        } as ExchangeSizeOption,
      };
    });
  // Same colour first: a size exchange normally keeps the colour that was ordered.
  return [
    ...options.filter((entry) => entry.sameColour),
    ...options.filter((entry) => !entry.sameColour),
  ].map((entry) => entry.option);
}

async function loadProductSizes(productId: string, productName: string, lines: OrderItem[]) {
  const page = await publicProductService.list({ q: productName, size: SEARCH_PAGE_SIZE });
  const summary = (page?.content ?? []).find((product) => product.publicId === productId);
  if (!summary?.slug) {
    return { kind: 'unavailable' as const, message: 'This product is no longer available, so its size cannot be exchanged.' };
  }
  if (summary.productType && summary.productType !== 'APPAREL') {
    return { kind: 'unavailable' as const, message: 'Only clothing can be exchanged for another size.' };
  }
  const detail = await publicProductService.getBySlug(summary.slug);
  if (detail?.productType && detail.productType !== 'APPAREL') {
    return { kind: 'unavailable' as const, message: 'Only clothing can be exchanged for another size.' };
  }
  const variants = Array.isArray(detail?.variants) ? detail.variants : [];
  return {
    kind: 'ready' as const,
    byVariant: Object.fromEntries(lines.map((line) => [line.variantId as string, buildOptions(line, variants)])),
  };
}

function groupByProduct(items: OrderItem[]) {
  const byProduct = new Map<string, { productName: string; lines: OrderItem[] }>();
  const missingProduct: string[] = [];
  for (const item of items) {
    const variantId = item.variantId?.trim();
    if (!variantId) continue;
    const productId = item.productId?.trim();
    if (!productId || !item.productName?.trim()) {
      missingProduct.push(variantId);
      continue;
    }
    const group = byProduct.get(productId) ?? { productName: item.productName.trim(), lines: [] };
    if (!group.lines.some((line) => line.variantId === item.variantId)) group.lines.push(item);
    byProduct.set(productId, group);
  }
  return { byProduct, missingProduct };
}

/**
 * Loads replacement sizes for each ordered variant from the public catalog, only once the
 * customer picks SIZE_EXCHANGE (`enabled`). Results are keyed by the ordered variantId and
 * kept when the customer switches type and back.
 */
export function useExchangeSizes(items: OrderItem[], enabled: boolean) {
  const [sizes, setSizes] = useState<Record<string, ExchangeSizeState>>({});
  const [reloadKey, setReloadKey] = useState(0);
  const fetchedKey = useRef('');
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const itemsKey = useMemo(
    () => items.map((item) => `${item.productId ?? ''}:${item.variantId ?? ''}`).join('|'),
    [items],
  );

  useEffect(() => {
    const key = `${itemsKey}#${reloadKey}`;
    if (!enabled || fetchedKey.current === key) return;
    fetchedKey.current = key;

    let active = true;
    const { byProduct, missingProduct } = groupByProduct(itemsRef.current);
    let pending = byProduct.size;
    const initial: Record<string, ExchangeSizeState> = {};
    missingProduct.forEach((variantId) => {
      initial[variantId] = { status: 'unavailable', options: [], message: 'Size details are not available for this item.' };
    });
    byProduct.forEach((group) => group.lines.forEach((line) => {
      initial[line.variantId as string] = { status: 'loading', options: [] };
    }));
    setSizes(initial);

    const update = (lines: OrderItem[], stateFor: (variantId: string) => ExchangeSizeState) => {
      setSizes((current) => {
        const next = { ...current };
        lines.forEach((line) => { next[line.variantId as string] = stateFor(line.variantId as string); });
        return next;
      });
    };

    byProduct.forEach((group, productId) => {
      loadProductSizes(productId, group.productName, group.lines)
        .then((result) => {
          if (!active) return;
          update(group.lines, (variantId) => {
            if (result.kind === 'unavailable') return { status: 'unavailable', options: [], message: result.message };
            const options = result.byVariant[variantId] ?? [];
            return options.length
              ? { status: 'ready', options }
              : { status: 'unavailable', options: [], message: 'No other sizes are available for this item.' };
          });
        })
        .catch((cause: unknown) => {
          if (!active) return;
          const message = errorMessage(cause, 'Sizes could not be loaded.');
          update(group.lines, () => ({ status: 'error', options: [], message }));
        })
        .finally(() => { pending -= 1; });
    });

    return () => {
      active = false;
      // Torn down mid-request (e.g. React strict mode): let the next run fetch again.
      if (pending > 0) fetchedKey.current = '';
    };
  }, [enabled, itemsKey, reloadKey]);

  const loading = Object.values(sizes).some((state) => state.status === 'loading');
  const retry = useCallback(() => setReloadKey((key) => key + 1), []);

  return { sizes, loading, retry };
}
