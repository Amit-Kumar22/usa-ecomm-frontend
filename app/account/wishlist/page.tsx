'use client';

import React from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import ProductCard from '../../../components/catalog/ProductCard';
import { useWishlist } from '../../../context/WishlistContext';

export default function WishlistPage() {
  const {
    entries,
    loading,
    loadingMore,
    error,
    count,
    page,
    totalPages,
    totalElements,
    hasMore,
    loadMore,
    refresh,
  } = useWishlist();

  const items = entries.filter((entry) => entry.product != null);
  const totalCount = typeof totalElements === 'number' ? totalElements : count;

  return (
    <div className="account-card wishlist-card">
      <div className="wishlist-head">
        <div>
          <p className="eyebrow">Saved for later</p>
          <h2>Wishlist</h2>
          <p className="muted">{totalCount} item{totalCount === 1 ? '' : 's'} saved</p>
        </div>
        <Link className="btn ghost small" href="/products">Browse products</Link>
      </div>

      {error && (
        <div className="auth-error" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span>{error}</span>
          <button type="button" className="btn ghost small" onClick={() => void refresh()}>Retry</button>
        </div>
      )}

      {loading ? (
        <div className="wishlist-skeleton">
          {[0, 1, 2, 3].map((i) => <span key={i} className="skeleton" />)}
        </div>
      ) : items.length === 0 ? (
        <div className="wishlist-empty">
          <span className="wishlist-empty-icon"><Heart size={22} /></span>
          <b>Your wishlist is empty</b>
          <p>Tap the heart on any product to save it for later.</p>
          <Link className="btn primary" href="/products">Discover products</Link>
        </div>
      ) : (
        <div className="listing-grid wishlist-grid">
          {items.map((entry) => (
            <ProductCard
              key={entry.product?.publicId || entry.product?.slug || entry.addedAt}
              product={entry.product as NonNullable<typeof entry.product>}
              addedAt={entry.addedAt}
              available={entry.available}
            />
          ))}
        </div>
      )}

      {!loading && (hasMore || totalPages > 1) && (
        <div className="wishlist-pagination">
          <button
            type="button"
            className="btn ghost small"
            onClick={() => void loadMore()}
            disabled={!hasMore || loadingMore}
          >
            {loadingMore ? 'Loading more...' : 'Load more'}
          </button>
          <span className="muted">Page {page + 1} of {totalPages > 0 ? totalPages : 1}</span>
        </div>
      )}
    </div>
  );
}
