'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag, Trash2, AlertTriangle, Gift } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useRouter } from 'next/navigation';
import StoreHeader from '../../components/layout/StoreHeader';
import { useStoreInfo } from '../../context/StoreInfoContext';
import { useCurrency } from '../../context/CurrencyContext';
import { formatShipsAround, preorderRemaining, usePreorders } from '../../hooks/use-preorders';
import type { Money } from '../../types/cart.types';

/** Line issues from GET /api/v1/cart. */
const ISSUE_LABELS: Record<string, string> = {
  PRICE_CHANGED: 'Product price has changed.',
  UNAVAILABLE: 'This product is currently unavailable.',
  OUT_OF_STOCK: 'This product is out of stock.',
  INSUFFICIENT_STOCK: 'Requested quantity exceeds available stock.',
  MAX_QUANTITY_EXCEEDED: 'Maximum purchase quantity exceeded.',
};

function minorUnits(m?: Money | null): number {
  if (!m) return 0;
  if (typeof m.amountMinor === 'number' && Number.isFinite(m.amountMinor)) return m.amountMinor;
  const n = Number(m.amount);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

function fromMinor(minor: number, currency = 'USD'): Money {
  return { amount: (minor / 100).toFixed(2), amountMinor: minor, currency };
}

export default function CartPage() {
  const {
    cart, items, count, subtotal, comboDiscount, combos, readyForCheckout, loading, error, itemErrors,
    updateItem, removeItem, clear, acceptPrices, refresh,
  } = useCart();
  // The cart response has no pre-order flag: GET /public/preorders says which variants are on pre-order.
  const { byVariant: preorders } = usePreorders(items.map((item) => item.productSlug));
  const { format: formatMoney, isConverted, formatCharge } = useCurrency();
  const router = useRouter();
  const [clearConfirm, setClearConfirm] = useState(false);

  const handleCheckout = () => {
    if (!readyForCheckout) return;
    // Guests continue too: checkout asks for their email and a one-time code.
    router.push('/checkout');
  };

  const hasBlockingIssues = items.some((i) => (i.issues || []).some((x) => x !== 'PRICE_CHANGED'));
  const hasPriceChanges = items.some((i) => (i.issues || []).includes('PRICE_CHANGED'));
  // Shown and used only when the backend reports a saving above zero.
  const comboMinor = Math.max(0, minorUnits(comboDiscount));
  // The cart's subtotal is before combo savings (they are applied at checkout); shipping,
  // duty and tax are priced at checkout, which confirms the payable total.
  const estimatedTotal = subtotal && comboMinor > 0
    ? fromMinor(Math.max(0, minorUnits(subtotal) - comboMinor), subtotal.currency)
    : null;
  // Store rules from GET /api/v1/public/store; display only, checkout still decides.
  const store = useStoreInfo();
  const goodsMinor = subtotal ? Math.max(0, minorUnits(subtotal) - comboMinor) : null;
  const freeShippingMinor = store?.freeShippingThreshold ? minorUnits(store.freeShippingThreshold) : null;
  const minOrderMinor = store?.minOrderValue ? minorUnits(store.minOrderValue) : 0;
  const shippingNote = goodsMinor == null || freeShippingMinor == null || freeShippingMinor <= 0
    ? ''
    : goodsMinor >= freeShippingMinor
      ? 'Your order qualifies for free standard shipping (confirmed at checkout).'
      : `Add ${formatMoney(fromMinor(freeShippingMinor - goodsMinor, store?.freeShippingThreshold?.currency))} more for free standard shipping.`;
  const belowMinimum = goodsMinor != null && minOrderMinor > 0 && goodsMinor < minOrderMinor;

  // The cart could not be read at all: say so instead of showing an empty basket.
  if (!loading && !cart && error) {
    return (
      <>
        <StoreHeader />
        <main className="wrap cart-empty-page">
          <div className="empty-state cart-empty-state">
            <span className="cart-empty-icon"><AlertTriangle size={26} /></span>
            <h1>We couldn&apos;t load your cart</h1>
            <p role="alert">{error}</p>
            <button type="button" className="btn primary" onClick={() => void refresh()}>Try again</button>
          </div>
        </main>
      </>
    );
  }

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
            <h1>Your cart</h1>
          </div>
          <Link className="cart-continue-link" href="/shop">Continue shopping</Link>
        </header>
        {error && <div className="auth-error" style={{ marginBottom: 12 }} role="alert">{error}</div>}
        {hasPriceChanges && (
          <div className="cart-price-alert" role="status">
            <span><AlertTriangle size={15} /> Some prices in your cart have changed. Review the updated prices below.</span>
            <button type="button" className="btn dark small" onClick={() => void acceptPrices()} disabled={loading}>
              Accept updated prices
            </button>
          </div>
        )}
        {loading && <div className="muted cart-updating">Updating your basket...</div>}

        <div className="cart-items">
          {items.map((item) => {
            const preorder = preorders.get(item.variantId);
            // Pre-order only while the variant has no live stock (maxQuantity 0) and the API allows it.
            const preorderLeft = preorderRemaining(preorder);
            const isPreorder = preorder?.available === true && !(typeof item.maxQuantity === 'number' && item.maxQuantity > 0);
            // A pre-order line has no live stock; it is not shown as an ordinary out-of-stock item.
            const issues = (item.issues || []).filter((iss) => !(isPreorder && iss === 'OUT_OF_STOCK'));
            const limit = item.maxQuantity && item.maxQuantity > 0
              ? item.maxQuantity
              : isPreorder
                ? (preorderLeft !== null && preorderLeft > 0 ? preorderLeft : 99)
                : item.quantity;
            const overLimit = (issues.includes('INSUFFICIENT_STOCK') || issues.includes('MAX_QUANTITY_EXCEEDED'))
              && typeof item.maxQuantity === 'number' && item.maxQuantity > 0 && item.quantity > item.maxQuantity;
            const lineError = itemErrors[item.variantId];
            return (
              <div className="cart-item" key={item.variantId} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <div className="cart-item-main">
                  {item.imageUrl ? <img src={item.imageUrl} alt={item.productName} /> : <div className="cart-item-fallback" />}
                  <div className="cart-item-info">
                    <h4>
                      {item.productSlug ? <Link href={`/products/${encodeURIComponent(item.productSlug)}`}>{item.productName}</Link> : item.productName}
                      {isPreorder && <span className="badge saffron cart-preorder-badge">Pre-order</span>}
                    </h4>
                    <small>{item.variantName}{item.sku ? ` | SKU ${item.sku}` : ''}</small>
                    <div className="cart-item-pricing">
                      <b>{formatMoney(item.unitPrice)}</b>
                      {item.compareAtPrice && <del style={{ marginLeft: 8, color: 'var(--muted)' }}>{formatMoney(item.compareAtPrice)}</del>}
                    </div>
                    {item.previousUnitPrice && issues.includes('PRICE_CHANGED') && (
                      <div className="cart-item-note">Was {formatMoney(item.previousUnitPrice)}, now <b>{formatMoney(item.unitPrice)}</b></div>
                    )}
                    {isPreorder && (
                      <div className="cart-item-note">
                        Ships when stock arrives{preorder?.shipsOn ? <> · ships around <b>{formatShipsAround(preorder.shipsOn)}</b></> : null}
                      </div>
                    )}
                    {isPreorder && preorderLeft !== null && preorderLeft > 0 && item.quantity >= preorderLeft && (
                      <div className="cart-item-note is-limit">
                        Only {preorderLeft} unit{preorderLeft === 1 ? ' is' : 's are'} currently available for pre-order.
                      </div>
                    )}
                  </div>
                  <div className="quantity">
                    <button onClick={() => updateItem(item.variantId, item.quantity - 1)} disabled={loading || item.quantity <= 1} aria-label="Decrease"><Minus size={14} /></button>
                    <b>{item.quantity}</b>
                    <button onClick={() => updateItem(item.variantId, item.quantity + 1)} disabled={loading || item.quantity >= Math.min(limit, 99)} aria-label="Increase"><Plus size={14} /></button>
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
                {issues.includes('INSUFFICIENT_STOCK') && typeof item.maxQuantity === 'number' && (
                  <div className="cart-item-note">Only {item.maxQuantity} available.</div>
                )}
                {issues.includes('MAX_QUANTITY_EXCEEDED') && typeof item.maxQuantity === 'number' && (
                  <div className="cart-item-note">Max allowed: {item.maxQuantity}.</div>
                )}
                {(overLimit || issues.includes('UNAVAILABLE') || issues.includes('OUT_OF_STOCK')) && (
                  <div className="cart-item-fix">
                    {overLimit && (
                      <button type="button" className="btn ghost small" onClick={() => void updateItem(item.variantId, item.maxQuantity as number)} disabled={loading}>
                        Change to {item.maxQuantity}
                      </button>
                    )}
                    <button type="button" className="btn ghost small" onClick={() => void removeItem(item.variantId)} disabled={loading}>
                      Remove item
                    </button>
                  </div>
                )}
                {lineError && <div className="auth-error cart-line-error" role="alert">{lineError}</div>}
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
        <div className="summary-line"><span>Subtotal ({count} items)</span><b>{formatMoney(subtotal)}</b></div>
        {comboMinor > 0 && (
          <div className="summary-line cart-combo-line"><span>Combo savings</span><b>−{formatMoney(fromMinor(comboMinor, comboDiscount?.currency))}</b></div>
        )}
        {combos.length > 0 && (
          <ul className="cart-combo-list">
            {combos.map((combo, index) => (
              <li key={combo.comboId || combo.slug || `${combo.name}-${index}`}>
                <span>
                  <Gift size={13} aria-hidden /> <b>{combo.name || 'Combo offer'}</b>
                  {typeof combo.sets === 'number' && combo.sets > 0 && <small> · Sets: {combo.sets}</small>}
                </span>
                {combo.saving && minorUnits(combo.saving) > 0 && (
                  <em>You save −{formatMoney(fromMinor(minorUnits(combo.saving), combo.saving.currency))}</em>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="summary-line"><span>Shipping, duty and tax</span><span>At checkout</span></div>
        {estimatedTotal && (
          <div className="summary-line total"><span>Estimated total</span><b>{formatMoney(estimatedTotal)}</b></div>
        )}
        {belowMinimum && store?.minOrderValue && (
          <p className="cart-summary-note cart-min-order-note" role="status">
            The minimum order is {formatMoney(store.minOrderValue)}. Add {formatMoney(fromMinor(minOrderMinor - (goodsMinor ?? 0), store.minOrderValue.currency))} more to check out.
          </p>
        )}
        {shippingNote && <p className="cart-summary-note">{shippingNote}</p>}
        {isConverted && subtotal && (
          <p className="currency-charge-note">
            Prices shown are estimates. Your order is charged in USD (<b>{formatCharge(estimatedTotal ?? subtotal)}</b> before shipping, duty and tax).
          </p>
        )}

        {hasPriceChanges && (
          <div style={{ marginTop: 12 }}>
            <button className="btn ghost" style={{ width: '100%' }} onClick={() => acceptPrices()} disabled={loading}>Accept updated prices</button>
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
