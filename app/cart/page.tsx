'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag, Trash2, AlertTriangle } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'next/navigation';
import StoreHeader from '../../components/layout/StoreHeader';

function formatMoney(m?: { amount: string; currency: string } | null) {
  if (!m) return '';
  const num = Number(m.amount);
  const value = Number.isFinite(num) ? num.toFixed(2) : m.amount;
  return m.currency && m.currency !== 'USD' ? `${m.currency} ${value}` : `$${value}`;
}

const ISSUE_LABELS: Record<string, string> = {
  PRICE_CHANGED: 'Price changed',
  UNAVAILABLE: 'Unavailable',
  OUT_OF_STOCK: 'Out of stock',
  INSUFFICIENT_STOCK: 'Insufficient stock',
  MAX_QUANTITY_EXCEEDED: 'Max quantity exceeded',
};

export default function CartPage() {
  const { items, count, subtotal, readyForCheckout, loading, error, updateItem, removeItem, clear, acceptPrices, refresh } = useCart();
  const { requireAuth } = useAuth();
  const router = useRouter();
  const [clearConfirm, setClearConfirm] = useState(false);

  const handleCheckout = () => {
    if (!readyForCheckout) return;
    requireAuth(() => router.push('/checkout'));
  };

  const hasBlockingIssues = items.some((i) => (i.issues || []).some((x) => x !== 'PRICE_CHANGED'));
  const hasPriceChanges = items.some((i) => (i.issues || []).includes('PRICE_CHANGED'));

  if (!loading && items.length === 0) {
    return (
      <>
        <StoreHeader />
        <main className="wrap cart-empty-page">
          <div className="empty-state cart-empty-state">
            <span className="cart-empty-icon"><ShoppingBag size={26} /></span>
            <p className="eyebrow">YOUR BIHAR BASKET</p>
            <h1>Your cart is taking a little break</h1>
            <p>Browse our authentic Bihari collection and add something delicious.</p>
            <Link className="btn primary" href="/shop">Explore the shop</Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <StoreHeader />
      <main className="wrap cart-layout">
      <div className="cart-main">
        <header className="cart-page-head">
          <div>
            <p className="eyebrow">YOUR BIHAR BASKET</p>
            <h1>Your basket <span>{count} {count === 1 ? 'item' : 'items'}</span></h1>
            <p className="cart-page-sub">A little taste of Bihar is almost yours.</p>
          </div>
          <Link className="cart-continue-link" href="/shop">Continue shopping</Link>
        </header>
        {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}
        {loading && <div className="muted cart-updating">Updating your basket...</div>}

        <div className="cart-items">
          {items.map((item) => {
            const issues = item.issues || [];
            return (
              <div className="cart-item" key={item.variantId} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <div className="cart-item-main">
                  {item.imageUrl ? <img src={item.imageUrl} alt={item.productName} /> : <div className="cart-item-fallback" />}
                  <div className="cart-item-info">
                    <h4>{item.productName}</h4>
                    <small>{item.variantName}{item.sku ? ` | SKU ${item.sku}` : ''}</small>
                    <div className="cart-item-pricing">
                      <b>{formatMoney(item.unitPrice)}</b>
                      {item.compareAtPrice && <del style={{ marginLeft: 8, color: 'var(--muted)' }}>{formatMoney(item.compareAtPrice)}</del>}
                    </div>
                    {item.previousUnitPrice && issues.includes('PRICE_CHANGED') && (
                      <div className="cart-item-note">Previously {formatMoney(item.previousUnitPrice)}</div>
                    )}
                  </div>
                  <div className="quantity">
                    <button onClick={() => updateItem(item.variantId, item.quantity - 1)} disabled={loading || item.quantity <= 1} aria-label="Decrease"><Minus size={14} /></button>
                    <b>{item.quantity}</b>
                    <button onClick={() => updateItem(item.variantId, item.quantity + 1)} disabled={loading || item.quantity >= (item.maxQuantity || 99)} aria-label="Increase"><Plus size={14} /></button>
                  </div>
                  <button className="cart-remove" onClick={() => removeItem(item.variantId)} disabled={loading} aria-label={`Remove ${item.productName}`}><Trash2 size={16} /></button>
                </div>

                {issues.length > 0 && (
                  <div className="cart-item-issues">
                    {issues.map((iss) => (
                      <span key={iss} className="badge red">
                        <AlertTriangle size={12} /> {ISSUE_LABELS[iss] || iss}
                      </span>
                    ))}
                  </div>
                )}
                {issues.includes('INSUFFICIENT_STOCK') && (
                  <div className="cart-item-note">Only {item.maxQuantity} available.</div>
                )}
                {issues.includes('MAX_QUANTITY_EXCEEDED') && (
                  <div className="cart-item-note">Max allowed: {item.maxQuantity}.</div>
                )}
                <div className="cart-line-total">
                  <span>Item total</span> <b>{formatMoney(item.lineTotal)}</b>
                </div>
              </div>
            );
          })}
        </div>

        <div className="btn-row cart-actions">
          <button className="btn ghost" onClick={() => setClearConfirm(true)} disabled={loading}>Clear cart</button>
          <Link className="btn ghost" href="/shop">Keep browsing</Link>
        </div>

        {clearConfirm && (
          <div className="modal-backdrop" onClick={() => !loading && setClearConfirm(false)}>
            <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
              <h3>Clear cart?</h3>
              <p className="muted">Remove all items from your cart?</p>
              <div className="btn-row">
                <button className="btn ghost" onClick={() => setClearConfirm(false)} disabled={loading}>Cancel</button>
                <button className="btn" style={{ background: '#b42318', color: '#fff' }} onClick={async () => { await clear(); setClearConfirm(false); }} disabled={loading}>Clear</button>
              </div>
            </div>
          </div>
        )}
      </div>

      <aside className="cart-summary">
        <div className="cart-summary-head">
          <div>
            <p className="eyebrow">AT A GLANCE</p>
            <h3>Order summary</h3>
          </div>
          <span className="summary-item-count">{count} {count === 1 ? 'item' : 'items'}</span>
        </div>
        <div className="summary-line"><span>Items</span><span>{count}</span></div>
        <div className="summary-line"><span>Subtotal</span><span>{formatMoney(subtotal)}</span></div>
        <div className="summary-line total"><span>Total</span><span>{formatMoney(subtotal)}</span></div>
        <p className="cart-summary-note">Shipping and applicable taxes are calculated at checkout.</p>

        {hasPriceChanges && (
          <div style={{ marginTop: 12 }}>
            <button className="btn ghost" style={{ width: '100%' }} onClick={() => acceptPrices()} disabled={loading}>Accept price changes</button>
          </div>
        )}

        {!readyForCheckout && (
          <div className="auth-error" style={{ marginTop: 12, fontSize: 12 }}>
            {hasBlockingIssues ? 'Resolve cart issues before checkout.' : 'Cart not ready for checkout.'}
          </div>
        )}

        <button
          className="btn primary"
          style={{ width: '100%', marginTop: 16 }}
          onClick={handleCheckout}
          disabled={loading || !readyForCheckout}
        >
          Continue to checkout <span aria-hidden>→</span>
        </button>
        <button className="btn ghost" style={{ width: '100%', marginTop: 8 }} onClick={() => refresh()} disabled={loading}>Refresh cart</button>
      </aside>
    </main>
    </>
  );
}
