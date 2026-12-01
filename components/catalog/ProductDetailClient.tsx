'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Minus, Plus, ShoppingBag } from 'lucide-react';
import ProductCard from '../catalog/ProductCard';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import type { ProductDetail, ProductSummary } from '../../types/product.types';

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

export default function ProductDetailClient({ product, related }: { product: ProductDetail; related: ProductSummary[] }) {
  const { requireAuth } = useAuth();
  const { addItem } = useCart();
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(product.variants?.[0]?.publicId ?? null);
  const [mainImage, setMainImage] = useState<string | null>(product.images?.[0]?.url ?? null);
  const [qty, setQty] = useState(1);

  const selectedVariant = useMemo(() => {
    return product.variants?.find((v) => v.publicId === selectedVariantId) ?? product.variants?.[0] ?? null;
  }, [product.variants, selectedVariantId]);

  const displayPrice = selectedVariant?.price ?? null;
  const displayCompare = selectedVariant?.compareAtPrice ?? null;
  const discount = discountPercent(displayPrice, displayCompare);

  const images = product.images || [];

  return (
    <main className="product-page">
      <div className="product-page-top">
        <div className="wrap product-breadcrumb">
          <Link href="/products"><ArrowLeft size={15} /> Back to products</Link>
          <span>Home / Shop / {product.name}</span>
        </div>
      </div>
      <section className="wrap detail-grid">
        <div className="detail-gallery">
          <div className="detail-main-image">
            {mainImage ? <img src={mainImage} alt={product.name} /> : <div style={{ height: 440, background: 'var(--cream)' }} />}
          </div>
          {images.length > 1 && (
            <div className="detail-thumbs">
              {images.map((img, i) => (
                <img
                  key={img.publicId || i}
                  src={img.url}
                  alt={img.altText || product.name}
                  onClick={() => setMainImage(img.url)}
                  style={{ cursor: 'pointer', border: mainImage === img.url ? '2px solid var(--green)' : undefined }}
                />
              ))}
            </div>
          )}
        </div>
        <div className="detail-copy">
          <p className="eyebrow">{product.brand || 'AUTHENTICALLY BIHARI'}</p>
          <h1>{product.name}</h1>
          {product.shortDescription && <p className="detail-sub">{product.shortDescription}</p>}
          {product.category && (
            <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 8 }}>
              Category: {product.category.name}
            </div>
          )}
          {product.breadcrumbs && product.breadcrumbs.length > 0 && (
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 12 }}>
              {product.breadcrumbs.map((b) => b.name).join(' / ')}
            </div>
          )}
          <div className="detail-price">
            <b>{formatMoney(displayPrice)}</b>
            {displayCompare && <><del>{formatMoney(displayCompare)}</del><span>Save {discount}%</span></>}
          </div>
          {product.veg !== undefined && (
            <div style={{ marginBottom: 8, fontSize: 13 }}>{product.veg ? 'Vegetarian' : 'Non-Vegetarian'}</div>
          )}
          {product.stockStatus && <div style={{ marginBottom: 12, fontSize: 13 }}>Stock: {product.stockStatus}</div>}

          {product.variants && product.variants.length > 0 && (
            <>
              <div className="option-label"><b>Variant</b></div>
              <div className="pack-options">
                {product.variants.map((v) => (
                  <button
                    key={v.publicId}
className={selectedVariant?.publicId === v.publicId ? 'selected' : ''}
onClick={() => setSelectedVariantId(v.publicId)}
                  >
                    {v.name}
                  </button>
                ))}
              </div>
              {selectedVariant && (
                <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 12 }}>
                  SKU: {selectedVariant.sku} {selectedVariant.netWeightG ? `· ${selectedVariant.netWeightG}g` : ''} {selectedVariant.maxQtyPerOrder ? `· Max ${selectedVariant.maxQtyPerOrder}` : ''}
                </div>
              )}
            </>
          )}

          <div className="detail-buy" style={{ marginTop: 16 }}>
            <div className="quantity">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity"><Minus size={15} /></button>
              <b>{qty}</b>
              <button onClick={() => setQty((q) => q + 1)} aria-label="Increase quantity"><Plus size={15} /></button>
            </div>
            <button
              className="detail-add"
              disabled={!selectedVariant}
              onClick={() =>
                requireAuth(() => {
                  if (selectedVariant?.publicId) void addItem(selectedVariant.publicId, qty);
                })
              }
            >
              <ShoppingBag size={17} /> Add to cart
            </button>
          </div>

          {product.description && <p className="detail-description">{product.description}</p>}

          <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
            {product.ingredients && <div><b>Ingredients:</b> {product.ingredients}</div>}
            {product.allergens && product.allergens.length > 0 && <div><b>Allergens:</b> {product.allergens.join(', ')}</div>}
            {product.countryOfOrigin && <div><b>Country of Origin:</b> {product.countryOfOrigin}</div>}
            {product.originPlace && <div><b>Origin Place:</b> {product.originPlace}</div>}
            {product.originStory && <div><b>Origin Story:</b> {product.originStory}</div>}
            {product.shelfLifeDays && <div><b>Shelf Life:</b> {product.shelfLifeDays} days</div>}
            {product.storageInstructions && <div><b>Storage:</b> {product.storageInstructions}</div>}
            {product.fragile && <div><b>Fragile:</b> Yes</div>}
            {product.tags && product.tags.length > 0 && (
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {product.tags.map((t) => <span key={t} className="badge">{t}</span>)}
              </div>
            )}
          </div>

          {product.nutrition && (
            <div style={{ marginTop: 16 }}>
              <h3>Nutrition</h3>
              <div style={{ fontSize: 13, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                {Object.entries(product.nutrition).map(([k, v]) => (
                  <div key={k}>{k}: {String(v)}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {related && related.length > 0 && (
        <section className="section wrap">
          <div className="section-head"><h2>Related Products</h2></div>
          <div className="listing-grid">
            {related.slice(0, 8).map((p) => (
              <ProductCard key={p.publicId || p.slug} product={p} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
