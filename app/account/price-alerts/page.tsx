'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, LoaderCircle, Package, RotateCcw, Trash2, TrendingDown, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useCurrency } from '../../../context/CurrencyContext';
import { priceAlertService } from '../../../services/price-alert.service';
import { forgetPriceAlert } from '../../../hooks/use-price-alert-for-variant';
import { useBodyScrollLock } from '../../../hooks/use-body-scroll-lock';
import { formatAlertDate, isListedAlert, moneyAmount, priceAlertErrorMessage, priceAlertStatus } from '../../../lib/price-alerts';
import type { PriceAlert, PriceAlertPage } from '../../../types/price-alert.types';

const PAGE_SIZE = 10;

interface Toast {
  type: 'success' | 'error';
  message: string;
}

function isUnauthorized(error: unknown): boolean {
  return (error as { status?: unknown } | null)?.status === 401;
}

function alertLabel(alert: PriceAlert): string {
  return `${alert.productName || 'Product'}${alert.variantName ? ` (${alert.variantName})` : ''}`;
}

export default function PriceAlertsPage() {
  const { accessToken, logout } = useAuth();
  const { formatCharge } = useCurrency();
  const [data, setData] = useState<PriceAlertPage | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<Toast | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PriceAlert | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [restartingId, setRestartingId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; text: string } | null>(null);
  const requestId = useRef(0);
  const deletingRef = useRef(false);
  useBodyScrollLock(Boolean(pendingDelete));

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((next: Toast) => {
    setToast(next);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const load = useCallback(async () => {
    if (!accessToken) return;
    const current = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const result = await priceAlertService.getMyPriceAlerts({ page, size: PAGE_SIZE }, accessToken);
      if (current !== requestId.current) return;
      const totalPages = result?.totalPages ?? 0;
      // A page emptied by deletions: step back to the last real page.
      if (page > 0 && page >= totalPages) {
        setPage(Math.max(0, totalPages - 1));
        return;
      }
      setData(result);
    } catch (err) {
      if (current !== requestId.current) return;
      if (isUnauthorized(err)) { logout(); return; }
      setError(priceAlertErrorMessage(err, 'load'));
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [accessToken, logout, page]);

  useEffect(() => {
    void load();
    return () => { requestId.current += 1; };
  }, [load]);

  // The list holds ACTIVE and NOTIFIED alerts, in the order the API returns them (newest first).
  const alerts = (data?.content ?? []).filter(isListedAlert);
  const totalPages = data?.totalPages ?? 0;
  const totalElements = data?.totalElements ?? 0;

  const confirmDelete = async () => {
    const alert = pendingDelete;
    if (!alert || !accessToken || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    setDeleteError('');
    try {
      await priceAlertService.deletePriceAlert(alert.alertId, accessToken);
      forgetPriceAlert(alert.alertId);
      setPendingDelete(null);
      setData((prev) => (prev ? { ...prev, content: prev.content.filter((a) => a.alertId !== alert.alertId), totalElements: Math.max(0, prev.totalElements - 1) } : prev));
      showToast({ type: 'success', message: 'Price alert deleted successfully.' });
      void load();
    } catch (err) {
      if (isUnauthorized(err)) { logout(); return; }
      if ((err as { status?: unknown })?.status === 404) {
        // Already gone: sync with the server.
        forgetPriceAlert(alert.alertId);
        setPendingDelete(null);
        showToast({ type: 'error', message: 'That alert no longer exists. Your list has been refreshed.' });
        void load();
      } else {
        setDeleteError(priceAlertErrorMessage(err, 'delete'));
      }
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  /** Same POST as the product page: restarts the alert from today's price. */
  const restart = async (alert: PriceAlert) => {
    if (!accessToken || restartingId || !alert.variantId) return;
    setRestartingId(alert.alertId);
    setRowError(null);
    try {
      const target = moneyAmount(alert.targetPrice);
      await priceAlertService.createPriceAlert({ variantId: alert.variantId, targetPrice: target ?? undefined }, accessToken);
      showToast({ type: 'success', message: "Your price alert has been set successfully. We'll notify you when the price drops." });
      // Re-read so the list shows the restarted alert as the API stores it.
      if (page === 0) void load(); else setPage(0);
    } catch (err) {
      if (isUnauthorized(err)) { logout(); return; }
      const status = (err as { status?: unknown })?.status;
      setRowError({
        id: alert.alertId,
        text: status === 400 && alert.targetPrice
          ? 'Your target is no longer below the current price. Open the product to choose a new target.'
          : priceAlertErrorMessage(err, 'create'),
      });
    } finally {
      setRestartingId(null);
    }
  };

  return (
    <section className="account-card orders-page stock-alerts-page price-alerts-page">
      <header className="orders-page-head stock-alerts-head">
        <div>
          <h1>My price alerts</h1>
          <p className="stock-alerts-sub">
            We check prices every 15 minutes and notify you once, by email, push and in-app, when a price drops.
            {totalElements > 0 && <> · {totalElements} alert{totalElements === 1 ? '' : 's'}</>}
          </p>
        </div>
      </header>

      {toast && (
        <div className={`review-toast is-${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
          {toast.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{toast.message}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setToast(null)}><X size={14} /></button>
        </div>
      )}

      {error && (
        <div className="auth-error orders-error" role="alert">
          <span>{error}</span>
          <button className="btn ghost" type="button" onClick={() => void load()} disabled={loading}>Try again</button>
        </div>
      )}

      {loading && !data ? (
        <div className="orders-skeletons" aria-label="Loading price alerts">
          {[0, 1, 2].map((item) => <div className="orders-skeleton" key={item} />)}
        </div>
      ) : !loading && alerts.length === 0 && !error ? (
        <div className="orders-empty">
          <span className="orders-empty-icon"><TrendingDown size={24} /></span>
          <h2>No price alerts yet</h2>
          <p>On any product page, open “Want a lower price?” and we&apos;ll tell you when the price drops.</p>
          <Link className="btn primary" href="/products">Browse products</Link>
        </div>
      ) : alerts.length > 0 ? (
        <>
          <div className={`orders-list stock-alerts-list ${loading ? 'orders-list-loading' : ''}`} aria-busy={loading}>
            {alerts.map((alert) => {
              const status = priceAlertStatus(alert.status);
              const productHref = alert.productSlug ? `/products/${encodeURIComponent(alert.productSlug)}` : null;
              const notified = String(alert.status).toUpperCase() === 'NOTIFIED';
              const created = formatAlertDate(alert.createdAt);
              const notifiedAt = formatAlertDate(alert.notifiedAt);
              const restarting = restartingId === alert.alertId;
              return (
                <article className="orders-list-card stock-alert-card price-alert-card" key={alert.alertId}>
                  <div className="orders-list-image stock-alert-image">
                    {alert.imageUrl ? <img src={alert.imageUrl} alt="" /> : <span><Package size={18} /></span>}
                  </div>
                  <div className="orders-list-main stock-alert-main">
                    <h2 className="stock-alert-name">
                      {productHref ? <Link href={productHref}>{alert.productName || 'Product'}</Link> : alert.productName || 'Product'}
                    </h2>
                    {alert.variantName && <div className="stock-alert-variant"><span>{alert.variantName}</span></div>}
                    <div className="stock-alert-badges">
                      <span className={`badge ${status.tone}`} title={status.hint}>{status.label}</span>
                    </div>
                    <dl className="price-alert-prices">
                      <div><dt>Current</dt><dd>{alert.currentPrice ? formatCharge(alert.currentPrice) : '—'}</dd></div>
                      <div><dt>When set</dt><dd>{alert.referencePrice ? formatCharge(alert.referencePrice) : '—'}</dd></div>
                      <div><dt>Target</dt><dd className="is-target">{alert.targetPrice ? formatCharge(alert.targetPrice) : 'Any price drop'}</dd></div>
                    </dl>
                    <div className="orders-list-meta stock-alert-dates">
                      {created && <span>Created {created}</span>}
                      {notifiedAt && <span>Notified {notifiedAt}</span>}
                    </div>
                    {rowError?.id === alert.alertId && <p className="stock-alert-error" role="alert">{rowError.text}</p>}
                  </div>
                  <div className="orders-list-side stock-alert-actions">
                    {productHref && <Link className="btn dark" href={productHref}>View product</Link>}
                    {notified && alert.variantId && (
                      <button
                        type="button"
                        className="btn ghost"
                        onClick={() => void restart(alert)}
                        disabled={Boolean(restartingId)}
                        aria-label={`Set the price alert for ${alertLabel(alert)} again`}
                      >
                        {restarting ? <><LoaderCircle size={14} className="orders-spinning" /> Setting…</> : <><RotateCcw size={14} /> Set again</>}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn ghost price-alert-delete"
                      onClick={() => { setDeleteError(''); setPendingDelete(alert); }}
                      disabled={deleting}
                      aria-label={`Delete price alert for ${alertLabel(alert)}`}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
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

      {pendingDelete && (
        <div className="review-modal-backdrop" role="presentation" onClick={() => !deleting && setPendingDelete(null)}>
          <section className="review-delete-modal" role="dialog" aria-modal="true" aria-labelledby="price-alert-delete-title" onClick={(e) => e.stopPropagation()}>
            <header>
              <span><Trash2 size={18} /></span>
              <button type="button" aria-label="Close dialog" onClick={() => setPendingDelete(null)} disabled={deleting}><X size={16} /></button>
            </header>
            <h2 id="price-alert-delete-title">Delete this price alert?</h2>
            <p>
              <b>{pendingDelete.productName || 'Product'}</b>
              {pendingDelete.variantName ? <> · {pendingDelete.variantName}</> : null}
              <br />We&apos;ll stop watching its price. You can set a new alert from the product page anytime.
            </p>
            {deleteError && <p className="auth-error" role="alert">{deleteError}</p>}
            <div className="review-delete-actions">
              <button className="btn outline" type="button" onClick={() => setPendingDelete(null)} disabled={deleting}>Keep alert</button>
              <button className="btn primary is-danger" type="button" onClick={() => void confirmDelete()} disabled={deleting}>
                {deleting ? <><LoaderCircle size={14} className="orders-spinning" /> Deleting…</> : 'Delete alert'}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
