'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Package, RotateCcw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useCurrency } from '../../../context/CurrencyContext';
import { returnService } from '../../../services/return.service';
import { useReturnPolicy } from '../../../hooks/use-return-policy';
import { errorStatus } from '../../../lib/issues';
import { loadReturnOrder, returnLineName, returnLineProduct, type ReturnOrderInfo } from '../../../lib/return-orders';
import {
  formatReturnDate,
  hasAmount,
  reasonLabel,
  refundMethodLabel,
  returnErrorMessage,
  returnStatusInfo,
  shortReturnId,
} from '../../../lib/returns';
import ReturnPolicySummary from '../../../components/returns/ReturnPolicySummary';
import type { ReturnPage } from '../../../types/return.types';

const PAGE_SIZE = 10;

export default function MyReturnsPage() {
  const { accessToken, logout } = useAuth();
  const { format } = useCurrency();
  const policyState = useReturnPolicy();
  const [data, setData] = useState<ReturnPage | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [orders, setOrders] = useState<Record<string, ReturnOrderInfo | null>>({});
  const requestId = useRef(0);

  const load = useCallback(async () => {
    if (!accessToken) return;
    const current = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const result = await returnService.getMyReturns(page, PAGE_SIZE, accessToken);
      if (current !== requestId.current) return;
      if (page > 0 && page >= result.totalPages) {
        setPage(Math.max(0, result.totalPages - 1));
        return;
      }
      setData(result);
    } catch (err) {
      if (current !== requestId.current) return;
      if (errorStatus(err) === 401) { logout(); return; }
      setError(returnErrorMessage(err, 'Your returns could not be loaded.'));
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [accessToken, logout, page]);

  useEffect(() => {
    void load();
    return () => { requestId.current += 1; };
  }, [load]);

  // Product names and images come from each return's order.
  useEffect(() => {
    if (!accessToken || !data) return;
    let alive = true;
    const ids = Array.from(new Set(data.content.map((r) => r.orderId).filter((id): id is string => Boolean(id))));
    ids.forEach((id) => {
      void loadReturnOrder(id, accessToken).then((info) => {
        if (alive) setOrders((prev) => ({ ...prev, [id]: info }));
      });
    });
    return () => { alive = false; };
  }, [accessToken, data]);

  const returns = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;
  const totalElements = data?.totalElements ?? 0;

  return (
    <section className="account-card orders-page returns-page">
      <header className="orders-page-head">
        <div>
          <p className="orders-eyebrow">Returns &amp; refunds</p>
          <h1>My returns</h1>
          <p className="stock-alerts-sub">
            Follow your return requests and refunds.
            {totalElements > 0 && <> · {totalElements} return{totalElements === 1 ? '' : 's'}</>}
          </p>
        </div>
      </header>

      <ReturnPolicySummary policy={policyState.policy} loading={policyState.loading} error={policyState.error} onRetry={() => void policyState.reload()} />

      {error && (
        <div className="auth-error orders-error" role="alert">
          <span>{error}</span>
          <button className="btn ghost" type="button" onClick={() => void load()} disabled={loading}>Try again</button>
        </div>
      )}

      {loading && !data ? (
        <div className="orders-skeletons" aria-label="Loading your returns">
          {[0, 1, 2].map((item) => <div className="orders-skeleton" key={item} />)}
        </div>
      ) : !loading && returns.length === 0 && !error ? (
        <div className="orders-empty">
          <span className="orders-empty-icon"><RotateCcw size={24} /></span>
          <h2>You haven&apos;t requested any returns yet.</h2>
          <p>To return something, open a delivered order and choose “Return items”.</p>
          <Link className="btn primary" href="/account/orders">Go to my orders</Link>
        </div>
      ) : returns.length > 0 ? (
        <>
          <div className={`returns-list ${loading ? 'orders-list-loading' : ''}`} aria-busy={loading}>
            {returns.map((record) => {
              const status = returnStatusInfo(record.status);
              const info = record.orderId ? orders[record.orderId] : undefined;
              const lines = (record.items ?? []).map((line) => ({ line, product: returnLineProduct(line, info?.items) }));
              const first = lines[0]?.product;
              const image = first?.imageUrl || (first?.productId ? info?.images[first.productId] : undefined);
              const loadingProducts = info === undefined && Boolean(record.orderId);
              const units = lines.reduce((sum, l) => sum + (Number(l.line.quantity) || 0), 0);
              const href = `/account/returns/${encodeURIComponent(record.returnId)}`;
              const refund = hasAmount(record.refunded) ? record.refunded : null;
              return (
                <article className="returns-card" key={record.returnId}>
                  <Link href={href} className="returns-card-link" aria-label={`Return ${shortReturnId(record.returnId)} details`}>
                    <span className="orders-list-image returns-card-image" aria-hidden="true">
                      {image ? <img src={image} alt="" /> : <span><Package size={18} /></span>}
                    </span>
                    <span className="returns-card-main">
                      <span className="returns-card-title">
                        <b>{shortReturnId(record.returnId)}</b>
                        <span className={`badge ${status.tone}`}>{status.label}</span>
                      </span>
                      <span className="returns-card-products">
                        {lines.length === 0
                          ? 'Items'
                          : lines.map(({ line, product }) => `${returnLineName(product, loadingProducts)}${product.variant ? ` (${product.variant})` : ''} × ${line.quantity ?? '—'}`).join(', ')}
                      </span>
                      <span className="returns-card-meta">
                        {record.orderNumber && <span>Order {record.orderNumber}</span>}
                        <span>{units} unit{units === 1 ? '' : 's'}</span>
                        {record.reason && <span>{reasonLabel(record.reason)}</span>}
                        {record.createdAt && <span>Requested {formatReturnDate(record.createdAt)}</span>}
                        {record.returnTracking && <span>Tracking {[record.returnCarrier, record.returnTracking].filter(Boolean).join(' ')}</span>}
                      </span>
                    </span>
                    <span className="returns-card-side">
                      <small>{refund ? 'Refunded' : 'Expected refund'}</small>
                      <strong>{refund ? format(refund) : record.expectedRefund ? format(record.expectedRefund) : '—'}</strong>
                      {record.refundMethod && <small>{refundMethodLabel(record.refundMethod)}</small>}
                      <ChevronRight size={16} className="returns-card-chevron" aria-hidden="true" />
                    </span>
                  </Link>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <footer className="orders-pagination">
              <span>Page {page + 1} of {totalPages}</span>
              <div className="orders-page-controls">
                <button className="orders-page-button" type="button" aria-label="Previous page" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={loading || page <= 0}>
                  <ChevronLeft size={18} />
                </button>
                <button className="orders-page-button" type="button" aria-label="Next page" onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={loading || page >= totalPages - 1}>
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
