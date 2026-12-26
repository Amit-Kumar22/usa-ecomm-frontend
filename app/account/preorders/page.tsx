'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarClock, ChevronRight, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { orderService } from '../../../services/order.service';
import { formatShipsAround } from '../../../hooks/use-preorders';
import { formatPreorderDateTime, preorderStatusInfo } from '../../../lib/preorders';
import type { PreorderHold } from '../../../types/order.types';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; list: PreorderHold[] }
  | { status: 'error'; message: string };

function loadError(err: unknown): string {
  const status = (err as { status?: number } | null)?.status;
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === undefined && err instanceof TypeError) return 'Couldn’t reach the store. Check your connection and try again.';
  return 'Couldn’t load your pre-orders.';
}

/** GET /me/preorders: the signed-in customer's pre-ordered units, newest first (account layout requires sign-in). */
export default function MyPreordersPage() {
  const { accessToken } = useAuth();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    setState((prev) => (prev.status === 'ready' ? prev : { status: 'loading' }));
    orderService.getMyPreorders(accessToken)
      .then((list) => { if (active) setState({ status: 'ready', list }); })
      .catch((err) => { if (active) setState({ status: 'error', message: loadError(err) }); });
    return () => { active = false; };
  }, [accessToken, reloadKey]);

  const refreshing = state.status === 'loading';

  return (
    <section className="account-card reviews-page preorders-page">
      <header className="reviews-page-heading">
        <div>
          <p className="orders-eyebrow">Your account</p>
          <h1>My Pre-orders</h1>
          <p className="muted">Items you ordered before they were in stock, and when they are expected to ship.</p>
        </div>
        <button className="btn outline small" type="button" onClick={() => setReloadKey((v) => v + 1)} disabled={refreshing}>
          <RefreshCw size={14} className={refreshing ? 'orders-spinning' : ''} /> Refresh
        </button>
      </header>

      {state.status === 'error' ? (
        <div className="review-section-error" role="alert">
          <span>{state.message}</span>
          <button type="button" className="btn outline small" onClick={() => setReloadKey((v) => v + 1)}>Try again</button>
        </div>
      ) : state.status === 'loading' ? (
        <div className="preorder-list" aria-busy="true" aria-label="Loading your pre-orders">
          {[0, 1, 2].map((i) => (
            <div className="preorder-card is-skeleton" key={i} aria-hidden="true">
              <span className="skeleton" style={{ width: '45%', height: 13 }} />
              <span className="skeleton" style={{ width: '70%', height: 11 }} />
              <span className="skeleton" style={{ width: '35%', height: 11 }} />
            </div>
          ))}
        </div>
      ) : state.list.length === 0 ? (
        <div className="review-section-empty my-questions-empty">
          <p>You don’t have any pre-orders yet.</p>
          <Link className="btn primary small" href="/shop">Continue shopping</Link>
        </div>
      ) : (
        <div className="preorder-list">
          {state.list.map((p, index) => {
            const status = preorderStatusInfo(p.status);
            const ships = formatShipsAround(p.shipsOn);
            const created = formatPreorderDateTime(p.createdAt);
            const allocated = formatPreorderDateTime(p.allocatedAt);
            return (
              <article className="preorder-card" key={`${p.orderId}-${p.variantId}-${index}`}>
                <header className="preorder-card-head">
                  <div className="preorder-card-title">
                    <b>{p.productName || 'Product'}</b>
                    <small>{[p.variantName, p.sku ? `SKU ${p.sku}` : ''].filter(Boolean).join(' · ')}</small>
                  </div>
                  <span className={`badge ${status.tone} preorder-status`} title={status.meaning}>
                    {status.label}
                    {status.meaning && <em> · {status.meaning}</em>}
                  </span>
                </header>

                {ships && p.status !== 'RELEASED' && (
                  <p className="preorder-ships"><CalendarClock size={14} aria-hidden="true" /> Expected to ship around <b>{ships}</b></p>
                )}

                <dl className="preorder-facts">
                  {p.orderNumber && <div><dt>Order</dt><dd>{p.orderNumber}</dd></div>}
                  {typeof p.quantity === 'number' && <div><dt>Quantity</dt><dd>{p.quantity}</dd></div>}
                  {created && <div><dt>Pre-ordered</dt><dd>{created}</dd></div>}
                  {allocated && <div><dt>Allocated</dt><dd>{allocated}</dd></div>}
                </dl>

                {p.orderId && (
                  <footer className="preorder-card-foot">
                    <Link className="text-link" href={`/account/orders/${encodeURIComponent(p.orderId)}`}>
                      {p.status === 'ACTIVE' ? 'View order & pay' : 'View order'} <ChevronRight size={14} />
                    </Link>
                  </footer>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
