'use client';

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ShoppingBag, Trash2, X } from 'lucide-react';
import CartQuantityControl from './CartQuantityControl';
import FreeShippingProgress from './FreeShippingProgress';
import { useCart } from '../../context/CartContext';
import { useCurrency } from '../../context/CurrencyContext';
import { useBodyScrollLock } from '../../hooks/use-body-scroll-lock';

/**
 * The cart in a side panel, opened from the header. It shows CartContext's cart, so it
 * always matches the cart page and makes no request of its own.
 */
export default function MiniCart({ onClose }: { onClose: () => void }) {
  const { cart, items, count, subtotal, readyForCheckout, loading, error, itemErrors, removeItem, refresh } = useCart();
  const { format } = useCurrency();
  const panelRef = useRef<HTMLDivElement>(null);
  useBodyScrollLock(true);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => opener?.focus?.();
  }, []);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      onClose();
      return;
    }
    if (event.key !== 'Tab' || !panelRef.current) return;
    const focusable = panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)');
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panelRef.current)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  const panel = (
    <div className="mini-cart-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="mini-cart" ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="mini-cart-title" tabIndex={-1} onKeyDown={onKeyDown}>
        <header className="mini-cart-head">
          <h2 id="mini-cart-title">Your cart{count > 0 && <small> ({count} {count === 1 ? 'item' : 'items'})</small>}</h2>
          <button type="button" className="mini-cart-close" aria-label="Close cart" onClick={onClose}><X size={18} /></button>
        </header>

        {error && cart && <div className="auth-error mini-cart-error" role="alert">{error}</div>}

        {items.length > 0 ? (
          <>
            <FreeShippingProgress freeShipping={cart?.freeShipping} updating={loading} compact />
            <ul className="mini-cart-items">
              {items.map((item) => (
                <li key={item.variantId}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span className="mini-cart-image" aria-hidden="true"><ShoppingBag size={18} /></span>}
                  <div className="mini-cart-item">
                    <div className="mini-cart-item-row">
                      {item.productSlug
                        ? <Link href={`/products/${encodeURIComponent(item.productSlug)}`} onClick={onClose}>{item.productName}</Link>
                        : <b>{item.productName}</b>}
                      <button type="button" className="mini-cart-remove" onClick={() => void removeItem(item.variantId)} disabled={loading} aria-label={`Remove ${item.productName || 'item'}`}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                    {item.variantName && <small>{item.variantName}</small>}
                    <div className="mini-cart-item-row">
                      <CartQuantityControl variantId={item.variantId} iconSize={12} stepperLabel={`${item.productName || 'Item'}, quantity ${item.quantity}`} />
                      <b>{format(item.lineTotal)}</b>
                    </div>
                    {itemErrors[item.variantId]
                      ? <small className="mini-cart-issue" role="alert">{itemErrors[item.variantId]}</small>
                      : (item.issues?.length ?? 0) > 0 && <small className="mini-cart-issue">Please review this item in your cart.</small>}
                  </div>
                </li>
              ))}
            </ul>
            <div className="mini-cart-foot">
              <p><span>Subtotal</span><b>{format(subtotal)}</b></p>
              <small>Shipping, duty and tax are worked out at checkout.</small>
              <div>
                <Link className="btn ghost" href="/cart" onClick={onClose}>View cart</Link>
                {readyForCheckout && <Link className="btn primary" href="/checkout" onClick={onClose}>Checkout</Link>}
              </div>
            </div>
          </>
        ) : (
          <div className="mini-cart-empty">
            <ShoppingBag size={26} aria-hidden="true" />
            {cart ? (
              <>
                <b>Your cart is empty</b>
                <Link className="btn primary" href="/shop" onClick={onClose}>Explore the shop</Link>
              </>
            ) : error ? (
              <>
                <b role="alert">We couldn’t load your cart</b>
                <button type="button" className="btn primary" onClick={() => void refresh()} disabled={loading}>Try again</button>
              </>
            ) : <b role="status">Loading your cart…</b>}
          </div>
        )}
      </div>
    </div>
  );
  // The header's blur would otherwise trap the panel inside the header.
  return createPortal(panel, document.querySelector('.storefront-theme') ?? document.body);
}
