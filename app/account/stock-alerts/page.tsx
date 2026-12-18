'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { BellRing, ChevronLeft, ChevronRight, Package } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useCart } from '../../../context/CartContext';
import { useStockAlerts } from '../../../context/StockAlertContext';
import { stockAlertService } from '../../../services/stock-alert.service';
import { stockLabel, stockTone } from '../../../lib/catalog';
import type { StockAlert, StockAlertPage } from '../../../types/stock-alert.types';

const PAGE_SIZE = 10;

const ALERT_STATUS: Record<string, { label: string; hint: string; tone: string }> = {
  ACTIVE: { label: 'Active', hint: 'Notification pending', tone: 'saffron' },
  NOTIFIED: { label: 'Notified', hint: 'You have been notified', tone: 'blue' },
};

function isUnauthorized(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'status' in error && (error as { status?: unknown }).status === 401);
}

function formatAlertDate(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function newestFirst(left: StockAlert, right: StockAlert): number {
  const l = Date.parse(left.createdAt);
  const r = Date.parse(right.createdAt);
  if (Number.isNaN(l)) return Number.isNaN(r) ? 0 : 1;
  if (Number.isNaN(r)) return -1;
  return r - l;
}

export default function StockAlertsPage() {
  const { accessToken, logout } = useAuth();
  const { notify } = useCart();
  const { cancel } = useStockAlerts();
  const [data, setData] = useState<StockAlertPage | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<{ id: string; text: string } | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      setError('Please sign in to view your stock alerts.');
      return;
    }
    const current = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const result = await stockAlertService.list(accessToken, page, PAGE_SIZE);
      if (current !== requestId.current) return;
      const totalPages = result?.totalPages ?? 0;
      // A page emptied by cancellations elsewhere: step back to the last real page.
      if (page > 0 && totalPages > 0 && page >= totalPages) {
        setPage(totalPages - 1);
        return;
      }
      setData(result);
    } catch (requestError) {
      if (current !== requestId.current) return;
      if (isUnauthorized(requestError)) {
        logout();
        return;
      }
      setError(requestError instanceof Error ? requestError.message : 'Unable to load your stock alerts.');
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [accessToken, logout, page]);

  useEffect(() => {
    void load();
    return () => { requestId.current += 1; };
  }, [load]);

  const alerts = useMemo(
    () => (data?.content ?? [])
      .filter((alert) => alert.status === 'ACTIVE' || alert.status === 'NOTIFIED')
      .sort(newestFirst),
    [data?.content],
  );
  const totalPages = data?.totalPages ?? 0;
  const totalElements = data?.totalElements ?? 0;

  const cancelAlert = async (alert: StockAlert) => {
    if (cancellingId) return;
    setCancellingId(alert.alertId);
    setCancelError(null);
    setNotice('');
    try {
      await cancel(alert);
      setConfirmingId(null);
      const remaining = alerts.filter((item) => item.alertId !== alert.alertId);
      setData((prev) => (prev ? {
        ...prev,
        content: prev.content.filter((item) => item.alertId !== alert.alertId),
        totalElements: Math.max(0, prev.totalElements - 1),
      } : prev));
      const message = `Alert cancelled for ${alert.productName}${alert.variantName ? ` (${alert.variantName})` : ''}.`;
      setNotice(message);
      notify(message);
      // Refill the page from the server (or step back when it is now empty).
      if (remaining.length === 0 && page > 0) setPage((p) => Math.max(0, p - 1));
      else if (page + 1 < totalPages) void load();
    } catch (cancelFailure) {
      if (isUnauthorized(cancelFailure)) return;
      const status = (cancelFailure as { status?: number })?.status;
      if (status === 404) {
        // Already gone (cancelled elsewhere or notified): sync with the server.
        setConfirmingId(null);
        setNotice('That alert no longer exists. Your list has been refreshed.');
        void load();
      } else {
        setCancelError({
          id: alert.alertId,
          text: cancelFailure instanceof Error ? cancelFailure.message : 'Could not cancel the alert. Please try again.',
        });
      }
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <section className="account-card orders-page stock-alerts-page">
      <header className="orders-page-head stock-alerts-head">
        <div>
          <h1>My stock alerts</h1>
          <p className="stock-alerts-sub">
            We'll notify you once — by email, push and in-app — when a sold-out item is back.
            {totalElements > 0 && <> · {totalElements} alert{totalElements === 1 ? '' : 's'}</>}
          </p>
        </div>
      </header>

      {notice && (
        <div className="stock-alerts-notice" role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss message">×</button>
        </div>
      )}

      {error && (
        <div className="auth-error orders-error" role="alert">
          <span>{error}</span>
          <button className="btn ghost" type="button" onClick={() => void load()} disabled={loading}>
            Try again
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="orders-skeletons" aria-label="Loading stock alerts">
          {[0, 1, 2].map((item) => <div className="orders-skeleton" key={item} />)}
        </div>
      ) : !loading && alerts.length === 0 && !error ? (
        <div className="orders-empty">
          <span className="orders-empty-icon"><BellRing size={24} /></span>
          <h2>No stock alerts yet</h2>
          <p>When a product option is sold out, tap “Notify Me When Available” and we&apos;ll let you know when it&apos;s back.</p>
          <Link className="btn primary" href="/products">Browse products</Link>
        </div>
      ) : alerts.length > 0 ? (
        <>
          <div className={`orders-list stock-alerts-list ${loading ? 'orders-list-loading' : ''}`} aria-busy={loading}>
            {alerts.map((alert) => {
              const status = ALERT_STATUS[alert.status] ?? { label: alert.status, hint: '', tone: 'gray' };
              const productHref = alert.productSlug ? `/products/${encodeURIComponent(alert.productSlug)}` : null;
              const available = alert.stockStatus === 'IN_STOCK' || alert.stockStatus === 'LOW_STOCK';
              const isActive = alert.status === 'ACTIVE';
              const confirming = confirmingId === alert.alertId;
              const cancelling = cancellingId === alert.alertId;
              const created = formatAlertDate(alert.createdAt);
              const notified = formatAlertDate(alert.notifiedAt);
              return (
                <article className="orders-list-card stock-alert-card" key={alert.alertId}>
                  <div className="orders-list-image stock-alert-image">
                    {alert.imageUrl ? <img src={alert.imageUrl} alt="" /> : <span><Package size={18} /></span>}
                  </div>
                  <div className="orders-list-main stock-alert-main">
                    <h2 className="stock-alert-name">
                      {productHref ? <Link href={productHref}>{alert.productName}</Link> : alert.productName}
                    </h2>
                    <div className="stock-alert-variant">
                      {alert.variantName && <span>{alert.variantName}</span>}
                      {alert.sku && <span>SKU: {alert.sku}</span>}
                    </div>
                    <div className="stock-alert-badges">
                      <span className={`badge ${status.tone}`} title={status.hint}>
                        {status.label}{status.hint ? ` · ${status.hint}` : ''}
                      </span>
                      {alert.stockStatus && (
                        <span className={`badge ${stockTone(alert.stockStatus)}`}>{stockLabel(alert.stockStatus)}</span>
                      )}
                    </div>
                    <div className="orders-list-meta stock-alert-dates">
                      {created && <span>Requested {created}</span>}
                      {notified && <span>Notified {notified}</span>}
                    </div>
                    {cancelError?.id === alert.alertId && (
                      <p className="stock-alert-error" role="alert">{cancelError.text}</p>
                    )}
                  </div>
                  <div className="orders-list-side stock-alert-actions">
                    {available && productHref && (
                      <Link className="btn dark" href={productHref}>Shop now</Link>
                    )}
                    {isActive && (confirming ? (
                      <div className="stock-alert-confirm" role="group" aria-label="Confirm cancelling this alert">
                        <span>Cancel alert?</span>
                        <button
                          type="button"
                          className="btn dark"
                          onClick={() => void cancelAlert(alert)}
                          disabled={cancelling}
                        >
                          {cancelling ? 'Cancelling…' : 'Yes, cancel'}
                        </button>
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => setConfirmingId(null)}
                          disabled={cancelling}
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn ghost"
                        onClick={() => { setCancelError(null); setConfirmingId(alert.alertId); }}
                        disabled={Boolean(cancellingId)}
                        aria-label={`Cancel stock alert for ${alert.productName}${alert.variantName ? ` ${alert.variantName}` : ''}`}
                      >
                        Cancel alert
                      </button>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <footer className="orders-pagination">
              <span>Page {page + 1} of {totalPages}</span>
              <div className="orders-page-controls">
                <button
                  className="orders-page-button"
                  type="button"
                  aria-label="Previous page"
                  onClick={() => { setNotice(''); setPage((current) => Math.max(0, current - 1)); }}
                  disabled={loading || page <= 0}
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  className="orders-page-button"
                  type="button"
                  aria-label="Next page"
                  onClick={() => { setNotice(''); setPage((current) => Math.min(totalPages - 1, current + 1)); }}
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
