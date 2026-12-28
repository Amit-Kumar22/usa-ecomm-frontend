'use client';

import React, { useEffect, useState } from 'react';
import ProductSlider from './ProductSlider';
import { publicProductService } from '../../services/public/public-product.service';
import type { ProductSummary } from '../../types/product.types';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; products: ProductSummary[] }
  | { status: 'hidden' };

/**
 * "Frequently Bought Together" slider for the product page, from
 * GET /public/catalog/products/{slug}/bought-together. It renders nothing when
 * the list is empty (no paid orders pair this product yet) or the request fails,
 * so the page's "You May Also Like" section is what customers see then.
 */
export default function BoughtTogetherSection({ slug }: { slug: string }) {
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    // One request per slug; navigating to another product aborts the old one,
    // so a late answer can never show the previous product's list.
    const controller = new AbortController();
    setState({ status: 'loading' });
    publicProductService
      .boughtTogether(slug, controller.signal)
      .then((list) => {
        if (controller.signal.aborted) return;
        const products = list.filter((p) => p && p.slug && p.slug !== slug).slice(0, 8);
        setState(products.length > 0 ? { status: 'ready', products } : { status: 'hidden' });
      })
      .catch(() => {
        // 404, network or server error: hide the section; the rest of the page is unaffected.
        if (!controller.signal.aborted) setState({ status: 'hidden' });
      });
    return () => controller.abort();
  }, [slug]);

  if (state.status === 'hidden') return null;

  return (
    <ProductSlider
      id="bought-together-title"
      title="Frequently Bought Together"
      subtitle="Customers often buy these products together."
      products={state.status === 'ready' ? state.products : null}
      showDescription
    />
  );
}
