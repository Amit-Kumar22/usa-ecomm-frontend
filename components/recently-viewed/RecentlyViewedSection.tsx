'use client';

import React, { useEffect, useMemo } from 'react';
import Link from 'next/link';
import ProductSlider from '../catalog/ProductSlider';
import ClearHistoryButton from './ClearHistoryButton';
import { useRecentlyViewed } from '../../context/RecentlyViewedContext';

const SECTION_LIMIT = 12;

/** Row of recently viewed products. Renders nothing when there are none or they cannot be loaded. */
export default function RecentlyViewedSection({ currentSlug }: {
  /** The product page's own product, left out of the row. */
  currentSlug?: string;
}) {
  const { owner, products, failed, load } = useRecentlyViewed();

  useEffect(() => {
    if (owner) load(currentSlug);
  }, [owner, currentSlug, load]);

  // The slider scrolls back to the start whenever it gets a new list.
  const shown = useMemo(
    () => products?.filter((product) => product.slug !== currentSlug).slice(0, SECTION_LIMIT) ?? null,
    [products, currentSlug],
  );

  if (!owner || (shown ? shown.length === 0 : failed)) return null;

  return (
    <ProductSlider
      id="recently-viewed-title"
      title="Recently Viewed"
      subtitle="Pick up where you left off."
      products={shown}
      action={shown && (
        <>
          <ClearHistoryButton />
          <Link className="text-link" href="/recently-viewed">View All</Link>
        </>
      )}
    />
  );
}
