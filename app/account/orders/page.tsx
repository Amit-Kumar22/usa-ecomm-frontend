'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Package, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { formatOrderDate, formatOrderMoney, humanizeOrderStatus, orderStatusTone, paymentStatusTone } from '../../../lib/orders';
import { ORDER_LIST_REFRESH_EVENT, orderService } from '../../../services/order.service';
import type { OrderListResponse } from '../../../types/order.types';

const DEFAULT_PAGE_SIZE = 20;

function isUnauthorized(error: unknown): boolean {
  return Boolean(
    error
    && typeof error === 'object'
    && 'status' in error
    && error.status === 401,
  );
}

export default function OrdersPage() {
  const { accessToken, logout } = useAuth();
  const [response, setResponse] = useState<OrderListResponse | null>(null);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(DEFAULT_PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestId = useRef(0);
  const requestInFlight = useRef(false);

  const loadOrders = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      setError('Please sign in to view your orders.');
      return;
    }
    if (requestInFlight.current) return;

    requestInFlight.current = true;
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const result = await orderService.getOrders(page, size, accessToken);
      if (currentRequest !== requestId.current) return;
      setResponse(result);
      if (result.page !== page) setPage(result.page);
    } catch (requestError) {
      if (currentRequest !== requestId.current) return;
      if (isUnauthorized(requestError)) {
        logout();
        return;
      }
      setError(requestError instanceof Error ? requestError.message : 'Unable to load your orders.');
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
        requestInFlight.current = false;
      }
    }
  }, [accessToken, logout, page, size]);

  useEffect(() => {
    void loadOrders();
    return () => {
      requestId.current += 1;
      requestInFlight.current = false;
    };
  }, [loadOrders]);

  useEffect(() => {
    const refresh = () => void loadOrders();
    window.addEventListener(ORDER_LIST_REFRESH_EVENT, refresh);
    return () => window.removeEventListener(ORDER_LIST_REFRESH_EVENT, refresh);
  }, [loadOrders]);

  const orders = response?.content ?? [];
  const totalPages = response?.totalPages ?? 0;

  return (
    <section className="account-card orders-page">
      <header className="orders-page-head">
        <div>
          <p className="orders-eyebrow">Your account</p>
          <h1>My Orders</h1>
          <p className="muted">View your purchases, payment status, and delivery progress.</p>
        </div>
        <button className="btn outline orders-refresh" type="button" onClick={() => void loadOrders()} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'orders-spinning' : ''} />
          Refresh
        </button>
      </header>

      {error && (
        <div className="auth-error orders-error" role="alert">
          <span>{error}</span>
          <button className="btn outline" type="button" onClick={() => void loadOrders()} disabled={loading}>
            Try again
          </button>
        </div>
      )}

      {loading && !response ? (
        <div className="orders-skeletons" aria-label="Loading orders">
          {[0, 1, 2].map((item) => <div className="orders-skeleton" key={item} />)}
        </div>
      ) : !loading && orders.length === 0 && !error ? (
        <div className="orders-empty">
          <span className="orders-empty-icon"><Package size={24} /></span>
          <h2>No orders yet</h2>
          <p>Your orders will appear here after you complete a purchase.</p>
          <Link className="btn primary" href="/products">Continue shopping</Link>
        </div>
      ) : orders.length > 0 ? (
        <>
          <div className={`orders-list ${loading ? 'orders-list-loading' : ''}`}>
            {orders.map((order) => (
              <article className="orders-list-card" key={order.publicId}>
                <div className="orders-list-main">
                  <div className="orders-list-title">
                    <div>
                      <span className="orders-eyebrow">Order number</span>
                      <h2>{order.orderNumber}</h2>
                    </div>
                    <span className={`badge ${orderStatusTone(order.status)}`}>{humanizeOrderStatus(order.status)}</span>
                  </div>
                  <div className="orders-list-meta">
                    <span><small>Placed</small>{formatOrderDate(order.createdAt)}</span>
                    <span><small>Items</small>{order.itemCount}</span>
                    <span><small>Payment</small><span className={`badge ${paymentStatusTone(order.paymentStatus)}`}>{humanizeOrderStatus(order.paymentStatus)}</span></span>
                  </div>
                </div>
                <div className="orders-list-side">
                  <div className="orders-total">
                    <small>Total</small>
                    <strong>{formatOrderMoney(order.total)}</strong>
                  </div>
                  <Link className="btn dark" href={`/account/orders/${encodeURIComponent(order.publicId)}`}>
                    View details
                  </Link>
                </div>
              </article>
            ))}
          </div>

          <footer className="orders-pagination">
            <label>
              <span>Orders per page</span>
              <select
                value={size}
                onChange={(event) => {
                  setPage(0);
                  setSize(Number(event.target.value));
                }}
                disabled={loading}
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>
            <div className="orders-page-controls">
              <span>{totalPages > 0 ? `Page ${page + 1} of ${totalPages}` : 'No pages'}</span>
              <button
                className="orders-page-button"
                type="button"
                aria-label="Previous page"
                onClick={() => setPage((current) => Math.max(0, current - 1))}
                disabled={loading || page <= 0}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                className="orders-page-button"
                type="button"
                aria-label="Next page"
                onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}
                disabled={loading || totalPages === 0 || page >= totalPages - 1}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </footer>
        </>
      ) : null}
    </section>
  );
}
