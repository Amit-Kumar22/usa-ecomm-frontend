'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import type { ProductSummary } from '../../types/product.types';

function formatMoney(m?: { amount: string; currency: string } | null) {
  if (!m) return '';
  const num = Number(m.amount);
  const value = Number.isFinite(num) ? num.toFixed(2) : m.amount;
  return m.currency && m.currency !== 'USD' ? `${m.currency} ${value}` : `$${value}`;
}

function discountPercent(price?: { amount: string } | null, compare?: { amount: string } | null) {
  if (!price || !compare) return 0;
  const p = Number(price.amount);
  const c = Number(compare.amount);
  if (!Number.isFinite(p) || !Number.isFinite(c) || c <= p) return 0;
  return Math.round(((c - p) / c) * 100);
}

export default function ProductCard({ product }: { product: ProductSummary }) {
  const { requireAuth } = useAuth();
  const { addItem } = useCart();
  const discount = discountPercent(product.price, product.compareAtPrice);

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    requireAuth(() => {
      if (!product.defaultVariantId) return;
      void addItem(product.defaultVariantId, 1);
    });
  };

  return (
    <article className="product">
      <Link className="product-link" href={`/products/${product.slug}`}>
        <div className="product-img">
          {product.imageUrl ? (
            <img src={product.imageUrl} alt={product.name} loading="lazy" />
          ) : (
            <div style={{ width: '100%', height: 200, background: 'var(--cream)', display: 'grid', placeItems: 'center', color: 'var(--muted)' }}>
              No image
            </div>
          )}
          {discount > 0 && <span className="sale">-{discount}%</span>}
          {product.veg === true && <span className="detail-badge" style={{ top: 12, right: 12, left: 'auto' }}>VEG</span>}
        </div>
        <div className="product-info">
          {product.defaultVariantName && (
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>{product.defaultVariantName}</div>
          )}
          <h3>{product.name}</h3>
          {product.shortDescription && <p>{product.shortDescription}</p>}
          <div className="product-bottom">
            <div>
              <b>{formatMoney(product.price)}</b>
              {product.compareAtPrice && <del>{formatMoney(product.compareAtPrice)}</del>}
              <small>{product.stockStatus || ''}</small>
            </div>
            <button className="add" onClick={handleAdd} disabled={product.stockStatus === 'OUT_OF_STOCK'}>
              <ShoppingBag size={14} /> Add
            </button>
          </div>
          {Array.isArray(product.tags) && product.tags.length > 0 && (
            <div style={{ marginTop: 8, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {product.tags.slice(0, 4).map((t) => (
                <span key={t} className="badge" style={{ fontSize: 10 }}>{t}</span>
              ))}
            </div>
          )}
        </div>
      </Link>
    </article>
  );
}
