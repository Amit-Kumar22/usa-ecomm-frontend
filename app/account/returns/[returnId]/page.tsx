'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Ban, Check, CheckCircle2, FileDown, Package, RefreshCw, Truck, X } from 'lucide-react';
import { useAuth } from '../../../../context/AuthContext';
import { useCurrency } from '../../../../context/CurrencyContext';
import { returnService } from '../../../../services/return.service';
import { errorStatus } from '../../../../lib/issues';
import { loadReturnOrder, returnLineName, returnLineProduct, type ReturnOrderInfo } from '../../../../lib/return-orders';
import {
  canCancelReturn,
  canMarkReturnShipped,
  formatReturnDate,
  hasAmount,
  reasonLabel,
  refundMethodLabel,
  returnErrorMessage,
  returnStatusInfo,
  returnTracker,
  shortReturnId,
} from '../../../../lib/returns';
import { CancelReturnDialog, ShipReturnDialog, useReturnLabelDownload } from '../../../../components/returns/ReturnActionDialogs';
import type { ReturnRequestRecord } from '../../../../types/return.types';

export default function ReturnDetailsPage() {
  const params = useParams<{ returnId: string }>();
  const returnId = decodeURIComponent(String(params?.returnId || ''));
  const { accessToken, logout } = useAuth();
  const { format } = useCurrency();
  const [record, setRecord] = useState<ReturnRequestRecord | null>(null);
  const [order, setOrder] = useState<ReturnOrderInfo | null | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState<'' | 'cancel' | 'shipped'>('');
  const label = useReturnLabelDownload(accessToken, logout);
  const requestId = useRef(0);

  const load = useCallback(async (quiet = false) => {
    if (!accessToken || !returnId) return;
    const current = ++requestId.current;
    if (!quiet) setLoading(true);
    setError('');
    try {
      const result = await returnService.getReturnDetails(returnId, accessToken);
      if (current !== requestId.current) return;
      setRecord(result);
      setNotFound(false);
    } catch (err) {
      if (current !== requestId.current) return;
      const status = errorStatus(err);
      if (status === 401) { logout(); return; }
      if (status === 404) setNotFound(true);
      else setError(returnErrorMessage(err, 'This return could not be loaded.'));
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [accessToken, logout, returnId]);

  useEffect(() => {
    void load();
    return () => { requestId.current += 1; };
  }, [load]);

  useEffect(() => {
    if (!accessToken || !record?.orderId) return;
    let alive = true;
    void loadReturnOrder(record.orderId, accessToken).then((info) => { if (alive) setOrder(info); });
    return () => { alive = false; };
  }, [accessToken, record?.orderId]);

  const afterAction = (updated: ReturnRequestRecord | null, message: string) => {
    setDialog('');
    if (updated?.returnId) setRecord(updated);
    setNotice(message);
    // Re-read so every field matches what the API stores.
    void load(true);
  };

  if (loading && !record) {
    return (
      <section className="account-card orders-page returns-detail-page" aria-label="Loading return">
        <div className="orders-skeletons">{[0, 1, 2].map((i) => <div className="orders-skeleton" key={i} />)}</div>
      </section>
    );
  }

  if (notFound || (!record && !error)) {
    return (
      <section className="account-card orders-page returns-detail-page">
        <div className="orders-empty">
          <span className="orders-empty-icon"><Package size={24} /></span>
          <h2>Return not found</h2>
          <p>This return is not available to your account.</p>
          <Link className="btn primary" href="/account/returns">Back to my returns</Link>
        </div>
      </section>
    );
  }

  if (!record) {
    return (
      <section className="account-card orders-page returns-detail-page">
        <div className="auth-error orders-error" role="alert">
          <span>{error}</span>
          <button className="btn ghost" type="button" onClick={() => void load()}>Try again</button>
        </div>
      </section>
    );
  }

  const status = returnStatusInfo(record.status);
  const statusKey = String(record.status || '').toUpperCase();
  const steps = returnTracker(record);
  const refunded = hasAmount(record.refunded) ? record.refunded : null;
  const canCancel = canCancelReturn(record);
  const canShip = canMarkReturnShipped(record);

  return (
    <div className="returns-detail-page">
      <Link className="orders-back-link" href="/account/returns"><ArrowLeft size={14} /> My returns</Link>

      <section className="account-card returns-detail-hero">
        <div className="returns-detail-head">
          <div>
            <p className="orders-eyebrow">Return</p>
            <h1>{shortReturnId(record.returnId)}</h1>
            <p className="muted returns-detail-sub">
              {record.orderNumber && <>Order {record.orderId ? <Link href={`/account/orders/${encodeURIComponent(record.orderId)}`}>{record.orderNumber}</Link> : record.orderNumber} · </>}
              Requested {formatReturnDate(record.createdAt, true) || '—'}
            </p>
          </div>
          <div className="returns-detail-actions">
            <span className={`badge ${status.tone}`}>{status.label}</span>
            <button type="button" className="btn ghost" onClick={() => void load(true)} aria-label="Refresh return"><RefreshCw size={14} /></button>
          </div>
        </div>
        {status.hint && <p className="orders-return-hint">{status.hint}</p>}

        <ol className={`returns-tracker${statusKey === 'REJECTED' || statusKey === 'CANCELLED' ? ' is-stopped' : ''}`} aria-label="Return progress">
          {steps.map((step) => (
            <li key={step.key} className={`is-${step.state}`} aria-current={step.state === 'current' ? 'step' : undefined}>
              <span className="returns-tracker-dot" aria-hidden="true">
                {step.state === 'done' ? <Check size={12} /> : step.state === 'stopped' ? <X size={12} /> : null}
              </span>
              <span className="returns-tracker-text">
                <b>{step.state === 'stopped' ? (statusKey === 'REJECTED' ? 'Return rejected' : 'Return cancelled') : step.label}</b>
                {step.state === 'done' && step.at && <small>{formatReturnDate(step.at, true)}</small>}
              </span>
            </li>
          ))}
        </ol>

        {notice && (
          <div className="orders-success-note" role="status">
            <CheckCircle2 size={15} /> {notice}
            <button type="button" className="returns-notice-close" aria-label="Dismiss" onClick={() => setNotice('')}><X size={13} /></button>
          </div>
        )}
        {error && <div className="auth-error orders-inline-error" role="alert">{error}</div>}

        {(record.hasLabel === true || canShip || canCancel) && (
          <div className="returns-detail-buttons">
            {record.hasLabel === true && (
              <button type="button" className="btn primary" onClick={() => void label.download(record.returnId)} disabled={Boolean(label.downloadingId)}>
                <FileDown size={15} /> {label.downloadingId ? 'Downloading…' : 'Download label'}
              </button>
            )}
            {canShip && (
              <button type="button" className="btn outline" onClick={() => setDialog('shipped')}>
                <Truck size={15} /> I&apos;ve shipped the items
              </button>
            )}
            {canCancel && (
              <button type="button" className="btn outline orders-return-cancel" onClick={() => setDialog('cancel')}>
                <Ban size={15} /> Cancel return
              </button>
            )}
          </div>
        )}
        {label.error && <div className="auth-error orders-inline-error" role="alert">{label.error.text}</div>}
        {canShip && record.hasLabel !== true && (
          <p className="orders-muted-note">Your return label isn’t ready yet. We’ll email you when it is, or you can ship with your own carrier.</p>
        )}
      </section>

      <div className="returns-detail-grid">
        <section className="account-card orders-section">
          <div className="orders-section-heading"><Package size={15} /><h2>Returned products</h2></div>
          <ul className="returns-detail-items">
            {(record.items ?? []).map((line, index) => {
              const product = returnLineProduct(line, order?.items);
              const loadingProduct = order === undefined && Boolean(record.orderId);
              const image = product.imageUrl || (product.productId ? order?.images[product.productId] : undefined);
              return (
                <li key={`${line.variantId || 'item'}-${index}`}>
                  <span className="orders-return-thumb" aria-hidden="true">{image ? <img src={image} alt="" /> : <Package size={16} />}</span>
                  <span className="orders-return-name">
                    <strong>{returnLineName(product, loadingProduct)}</strong>
                    <small>{[product.variant, product.sku ? `SKU ${product.sku}` : loadingProduct ? '' : 'SKU not available'].filter(Boolean).join(' · ')}</small>
                  </span>
                  <span className="returns-detail-qty">× {line.quantity ?? '—'}</span>
                </li>
              );
            })}
          </ul>
          <dl className="returns-detail-facts">
            <div><dt>Reason</dt><dd>{reasonLabel(record.reason) || '—'}</dd></div>
            {record.comment && <div className="is-wide"><dt>Your comment</dt><dd>{record.comment}</dd></div>}
            {record.staffNote && <div className="is-wide"><dt>Note from us</dt><dd>{record.staffNote}</dd></div>}
          </dl>
        </section>

        <section className="account-card orders-section">
          <div className="orders-section-heading"><CheckCircle2 size={15} /><h2>Refund</h2></div>
          <dl className="returns-detail-facts">
            {record.itemsValue && <div><dt>Items value</dt><dd>{format(record.itemsValue)}</dd></div>}
            {record.returnShippingFee && <div><dt>Return shipping fee</dt><dd>{hasAmount(record.returnShippingFee) ? `−${format(record.returnShippingFee)}` : 'Free'}</dd></div>}
            {record.restockingFee && <div><dt>Restocking fee</dt><dd>{hasAmount(record.restockingFee) ? `−${format(record.restockingFee)}` : 'None'}</dd></div>}
            <div><dt>Expected refund</dt><dd className="is-strong">{record.expectedRefund ? format(record.expectedRefund) : '—'}</dd></div>
            <div><dt>Refunded</dt><dd className="is-strong">{refunded ? format(refunded) : 'Not yet'}</dd></div>
            <div><dt>Refund method</dt><dd>{refundMethodLabel(record.refundMethod) || '—'}</dd></div>
          </dl>
        </section>

        <section className="account-card orders-section">
          <div className="orders-section-heading"><Truck size={15} /><h2>Shipping &amp; dates</h2></div>
          <dl className="returns-detail-facts">
            <div><dt>Return carrier</dt><dd>{record.returnCarrier || '—'}</dd></div>
            <div><dt>Tracking number</dt><dd>{record.returnTracking || '—'}</dd></div>
            <div><dt>Created</dt><dd>{formatReturnDate(record.createdAt, true) || '—'}</dd></div>
            <div><dt>Approved</dt><dd>{formatReturnDate(record.approvedAt, true) || '—'}</dd></div>
            <div><dt>Shipped</dt><dd>{formatReturnDate(record.customerShippedAt, true) || '—'}</dd></div>
            <div><dt>Received</dt><dd>{formatReturnDate(record.receivedAt, true) || '—'}</dd></div>
            <div><dt>Refunded</dt><dd>{formatReturnDate(record.refundedAt, true) || '—'}</dd></div>
          </dl>
        </section>
      </div>

      {dialog === 'shipped' && (
        <ShipReturnDialog record={record} token={accessToken} onClose={() => setDialog('')} onUnauthorized={logout} onConflict={() => void load(true)} onDone={afterAction} />
      )}
      {dialog === 'cancel' && (
        <CancelReturnDialog record={record} token={accessToken} onClose={() => setDialog('')} onUnauthorized={logout} onConflict={() => void load(true)} onDone={afterAction} />
      )}
    </div>
  );
}
