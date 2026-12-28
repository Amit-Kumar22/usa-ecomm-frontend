'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Package, RotateCcw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { CustomerOrderStatusBadge, OrderVerificationNote } from '../../../components/orders/CustomerOrderStatus';
import { humanizeOrderStatus, paymentStatusTone } from '../../../lib/orders';
import { useCurrency } from '../../../context/CurrencyContext';
import { ORDER_LIST_REFRESH_EVENT, orderService } from '../../../services/order.service';
import { publicProductService } from '../../../services/public/public-product.service';
import type { OrderListResponse } from '../../../types/order.types';
import { useReturnPolicy } from '../../../hooks/use-return-policy';

const DEFAULT_PAGE_SIZE = 20;

interface OrderPreview {
  name: string;
  imageUrl?: string | null;
}

function errorStatusOf(error: unknown): number | undefined {
  const status = error && typeof error === 'object' && 'status' in error ? error.status : undefined;
  return typeof status === 'number' ? status : undefined;
}

function isUnauthorized(error: unknown): boolean {
  return errorStatusOf(error) === 401;
}

function upper(value?: string | null): string {
  return String(value || '').toUpperCase();
}

function formatOrderListDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date);
}

export default function OrdersPage() {
  const { format, formatCharge, isConverted } = useCurrency();
  // Return Items shows only while the store's return policy is switched on.
  const { enabled: returnsEnabled } = useReturnPolicy();
  const { accessToken, logout } = useAuth();
  const [response, setResponse] = useState<OrderListResponse | null>(null);
  const [page, setPage] = useState(0);
  const size = DEFAULT_PAGE_SIZE;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previews, setPreviews] = useState<Record<string, OrderPreview>>({});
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
      // The list can shrink (e.g. after a cancellation) so this page may now be past the end.
      if (result.content.length === 0 && page > 0 && result.totalPages > 0 && page >= result.totalPages) {
        setPage(result.totalPages - 1);
        return;
      }
      setResponse(result);
      if (result.page !== page) setPage(result.page);
      void Promise.allSettled([
        publicProductService.list({ page: 0, size: 100 }),
        ...result.content.map((order) => orderService.getOrderDetails(order.publicId, accessToken)),
      ]).then((settled) => {
        if (currentRequest !== requestId.current) return;
        const catalogResult = settled[0];
        const catalog = catalogResult.status === 'fulfilled' ? catalogResult.value.content : [];
        const nextPreviews: Record<string, OrderPreview> = {};

        settled.slice(1).forEach((detailResult, index) => {
          if (detailResult.status !== 'fulfilled') return;
          if (!('order' in detailResult.value)) return;
          const order = result.content[index];
          const firstItem = detailResult.value.order.items?.[0];
          if (!order || !firstItem) return;
          const product = catalog.find((item) => item.publicId === firstItem.productId);
          nextPreviews[order.publicId] = {
            name: firstItem.productName || product?.name || 'Product',
            imageUrl: product?.imageUrl || null,
          };
        });
        setPreviews(nextPreviews);
      });
    } catch (requestError) {
      if (currentRequest !== requestId.current) return;
      if (isUnauthorized(requestError)) {
        logout();
        return;
      }
      setError(errorStatusOf(requestError) === 404
        ? 'These orders are not available to your account.'
        : requestError instanceof Error ? requestError.message : 'Unable to load your orders.');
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

  const orders = useMemo(
    () => [...(response?.content ?? [])].sort((left, right) => {
      const leftTime = Date.parse(left.createdAt);
      const rightTime = Date.parse(right.createdAt);
      if (Number.isNaN(leftTime)) return Number.isNaN(rightTime) ? 0 : 1;
      if (Number.isNaN(rightTime)) return -1;
      return rightTime - leftTime;
    }),
    [response?.content],
  );
  const totalPages = response?.totalPages ?? 0;

  return (
    <section className="account-card orders-page">
      <header className="orders-page-head">
        <h1>My orders</h1>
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
                <div className="orders-list-image" aria-hidden={!previews[order.publicId]?.imageUrl}>
                  {previews[order.publicId]?.imageUrl ? (
                    // The API provides the public product catalog image URL.
                    <img src={previews[order.publicId].imageUrl || ''} alt="" />
                  ) : (
                    <span><Package size={18} /></span>
                  )}
                </div>
                <div className="orders-list-main">
                  {previews[order.publicId]?.name && (
                    <p className="orders-list-product">{previews[order.publicId].name}</p>
                  )}
                  <div className="orders-list-title">
                    <h2>{order.orderNumber}</h2>
                    <CustomerOrderStatusBadge status={order.status} />
                    <span className={`badge ${paymentStatusTone(order.paymentStatus)}`}>{humanizeOrderStatus(order.paymentStatus)}</span>
                  </div>
                  <div className="orders-list-meta">
                    <span>{formatOrderListDate(order.createdAt)}{typeof order.itemCount === 'number' ? ` · ${order.itemCount} item${order.itemCount === 1 ? '' : 's'}` : ''}</span>
                  </div>
                  <OrderVerificationNote status={order.status} />
                </div>
                <div className="orders-list-side">
                  <div className="orders-total">
                    <small>Total</small>
                    <strong title={isConverted ? `Charged ${formatCharge(order.total)}` : undefined}>{format(order.total) || '—'}</strong>
                  </div>
                  {['PENDING', 'UNPAID'].includes(upper(order.paymentStatus))
                    && !['CANCELLED', 'EXPIRED'].includes(upper(order.status)) ? (
                      <Link className="btn dark orders-pay-now" href={`/payment/${encodeURIComponent(order.publicId)}`}>
                        Pay now
                      </Link>
                    ) : (
                      <Link className="btn dark" href={`/account/orders/${encodeURIComponent(order.publicId)}`}>
                        View details
                      </Link>
                    )}
                  {returnsEnabled && upper(order.status) === 'DELIVERED' && (
                    // Eligibility is checked on the order page before the form opens.
                    <Link className="btn outline orders-list-return" href={`/account/orders/${encodeURIComponent(order.publicId)}?return=1`}>
                      <RotateCcw size={13} /> Return items
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>

          {totalPages > 1 && (
            <footer className="orders-pagination">
              <span>Page {page + 1} of {totalPages}</span>
              <div className="orders-page-controls">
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
                  disabled={loading || page >= totalPages - 1}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </footer>
          )}
        </>
      ) : null}
    </section>
  );
}
