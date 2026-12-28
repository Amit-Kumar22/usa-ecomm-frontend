'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import ProductGrid from '../catalog/ProductGrid';
import ClearHistoryButton from './ClearHistoryButton';
import { useRecentlyViewed } from '../../context/RecentlyViewedContext';

/** The full recently viewed page, with loading, empty and error states. */
export default function RecentlyViewedList() {
  const { owner, products, failed, load } = useRecentlyViewed();

  useEffect(() => {
    if (owner) load();
  }, [owner, load]);

  return (
    <section className="related-section recently-viewed-list" aria-labelledby="recently-viewed-page-title" aria-busy={!products && !failed}>
      <header className="recently-viewed-head">
        <div>
          <h1 id="recently-viewed-page-title">Recently Viewed</h1>
          <p>The products you opened last, newest first.</p>
        </div>
        {products && products.length > 0 && <ClearHistoryButton />}
      </header>
      {failed && !products ? (
        <div className="listing-state" role="alert">
          <b>We couldn’t load your recently viewed products</b>
          <span>Please check your connection and try again.</span>
          <button type="button" className="btn primary" onClick={() => load()}>Try again</button>
        </div>
      ) : (
        <ProductGrid
          products={products ?? []}
          loading={!products}
          skeletonCount={5}
          gridClassName="product-grid"
          emptyTitle="No recently viewed products"
          emptyText="Products you open will show up here."
          emptyAction={<Link className="btn primary" href="/shop">Browse the shop</Link>}
        />
      )}
    </section>
  );
}
