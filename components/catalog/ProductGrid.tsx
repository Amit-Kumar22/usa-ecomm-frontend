'use client';

import React from 'react';
import ProductCard from './ProductCard';
import type { ProductSummary } from '../../types/product.types';

interface ProductGridProps {
  products: ProductSummary[];
  loading?: boolean;
  skeletonCount?: number;
  gridClassName?: string;
  emptyTitle?: string;
  emptyText?: string;
  emptyAction?: React.ReactNode;
}

function ProductSkeleton() {
  return (
    <div className="product product-skeleton" aria-hidden>
      <div className="product-img">
        <div className="skeleton" style={{ width: '100%', height: 200 }} />
      </div>
      <div className="product-info">
        <div className="skeleton" style={{ width: '40%', height: 10, marginBottom: 8 }} />
        <div className="skeleton" style={{ width: '80%', height: 16, marginBottom: 8 }} />
        <div className="skeleton" style={{ width: '60%', height: 12, marginBottom: 14 }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="skeleton" style={{ width: 70, height: 18 }} />
          <div className="skeleton" style={{ width: 66, height: 30, borderRadius: 999 }} />
        </div>
      </div>
    </div>
  );
}

export default function ProductGrid({
  products,
  loading = false,
  skeletonCount = 9,
  gridClassName = 'listing-grid',
  emptyTitle = 'No products found',
  emptyText = 'Try adjusting your filters or search for something else.',
  emptyAction,
}: ProductGridProps) {
  if (loading) {
    return (
      <div className={gridClassName}>
        {Array.from({ length: skeletonCount }).map((_, i) => (
          <ProductSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (!products || products.length === 0) {
    return (
      <div className="listing-state">
        <b>{emptyTitle}</b>
        <span>{emptyText}</span>
        {emptyAction}
      </div>
    );
  }

  return (
    <div className={gridClassName}>
      {products.map((p) => (
        <ProductCard key={p.publicId || p.slug} product={p} />
      ))}
    </div>
  );
}
