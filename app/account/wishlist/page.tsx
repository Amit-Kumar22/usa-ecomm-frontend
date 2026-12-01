'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../../context/AuthContext';
import { wishlistService } from '../../../services/wishlist.service';
import { products } from '../../../lib/products';

export default function WishlistPage() {
  const { accessToken } = useAuth();
  const [slugs, setSlugs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    wishlistService.get(accessToken)
      .then((raw: any) => {
        const list = raw?.data ?? raw ?? [];
        const mapped = list.map((w: any) => w.slug || w.productSlug).filter(Boolean);
        setSlugs(mapped);
      })
      .catch(() => setError('Wishlist API pending backend integration'))
      .finally(() => setLoading(false));
  }, [accessToken]);

  const items = products.filter((p) => slugs.includes(p.slug));

  return (
    <div className="account-card">
      <h2>Wishlist</h2>
      {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}
      {loading ? <p className="muted">Loading...</p> : items.length === 0 ? (
        <div className="empty-state"><p>Your wishlist is empty.</p><Link className="btn primary" href="/products">Browse products</Link></div>
      ) : (
        <div className="listing-grid">
          {items.map((p) => (
            <article className="listing-card" key={p.slug}>
              <Link href={`/products/${p.slug}`} className="listing-card-link">
                <div className="listing-image"><img src={`https://images.unsplash.com/${p.image}?auto=format&fit=crop&w=400&q=80`} alt={p.name} /></div>
              </Link>
              <div className="listing-card-info">
                <Link href={`/products/${p.slug}`} className="listing-product-title"><h3>{p.name}</h3></Link>
                <div className="listing-card-bottom"><b>${p.price.toFixed(2)}</b></div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}