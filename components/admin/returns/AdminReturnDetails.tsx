'use client';

import React from 'react';
import Link from 'next/link';
import { Check, CheckCircle2, ClipboardCheck, Download, FileUp, Loader2, PackageCheck, Wallet, X, XCircle } from 'lucide-react';
import { adminReturnActions, returnLineName } from '../../../lib/admin-returns';
import { formatReturnDate, hasAmount, reasonLabel, refundMethodLabel, returnStatusInfo, returnTracker, shortReturnId } from '../../../lib/returns';
import { formatCharge } from '../../../lib/currency';
import type { AdminOrder } from '../../../types/admin-orders.types';
import type { AdminReturn } from '../../../types/admin-return.types';
import { useBodyScrollLock } from '../../../hooks/use-body-scroll-lock';
import StaffName from '../StaffName';

export type AdminReturnModalKind = 'approve' | 'reject' | 'receive' | 'label' | 'refund';

interface AdminReturnDetailsProps {
  record: AdminReturn | null;
  order: AdminOrder | null | undefined;
  /** ADMIN / SUPER_ADMIN: may refund and adjust stock. */
  canManage: boolean;
  loading: boolean;
  error: string;
  notice: string;
  downloading: boolean;
  labelError: string;
  onRetry: () => void;
  onClose: () => void;
  onAction: (kind: AdminReturnModalKind) => void;
  onDownload: () => void;
}

const money = (m?: Parameters<typeof formatCharge>[0]) => (m ? formatCharge(m) || '—' : '—');

export default function AdminReturnDetails({ record, order, canManage, loading, error, notice, downloading, labelError, onRetry, onClose, onAction, onDownload }: AdminReturnDetailsProps) {
  useBodyScrollLock(true);
  const status = record ? returnStatusInfo(record.status) : null;
  const statusKey = String(record?.status || '').toUpperCase();
  const actions = record ? adminReturnActions(record) : null;
  const steps = record ? returnTracker(record) : [];

  return (
    <div className="modal-backdrop combo-modal-backdrop" onClick={onClose}>
      <div className="modal combo-form-modal combo-details-modal adm-ret-details" role="dialog" aria-modal="true" aria-labelledby="adm-ret-details-title" onClick={(e) => e.stopPropagation()}>
        <div className="combo-modal-head">
          <h3 id="adm-ret-details-title">
            Return {record ? shortReturnId(record.returnId) : ''}
            {status && <span className={`badge ${status.tone}`}>{status.label}</span>}
          </h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>

        <div className="combo-modal-body">
          {loading && !record ? (
            <div className="muted combo-modal-state"><Loader2 size={16} className="spin" /> Loading return…</div>
          ) : error && !record ? (
            <div className="combo-modal-state">
              <div className="auth-error">{error}</div>
              <button type="button" className="btn ghost small" onClick={onRetry}>Retry</button>
            </div>
          ) : record ? (
            <>
              {notice && <div className="toast success adm-ret-inline-toast" role="status"><CheckCircle2 size={14} /> {notice}</div>}
              {error && <div className="auth-error combo-form-alert" role="alert">{error}</div>}

              <ol className={`returns-tracker adm-ret-tracker${statusKey === 'REJECTED' || statusKey === 'CANCELLED' ? ' is-stopped' : ''}`} aria-label="Return progress">
                {steps.map((step) => (
                  <li key={step.key} className={`is-${step.state}`} aria-current={step.state === 'current' ? 'step' : undefined}>
                    <span className="returns-tracker-dot" aria-hidden="true">
                      {step.state === 'done' ? <Check size={12} /> : step.state === 'stopped' ? <X size={12} /> : null}
                    </span>
                    <span className="returns-tracker-text">
                      <b>{step.state === 'stopped' ? (statusKey === 'REJECTED' ? 'Rejected' : 'Cancelled') : step.label}</b>
                      {step.state === 'done' && step.at && <small>{formatReturnDate(step.at, true)}</small>}
                    </span>
                  </li>
                ))}
              </ol>

              <dl className="combo-details-grid">
                <div><dt>Return ID</dt><dd className="adm-ret-mono" title={record.returnId}>{record.returnId}</dd></div>
                <div>
                  <dt>Order</dt>
                  <dd>{record.orderId ? <Link href={`/admin/orders/${encodeURIComponent(record.orderId)}`} target="_blank">{record.orderNumber || record.orderId}</Link> : record.orderNumber || '—'}</dd>
                </div>
                <div><dt>Order ID</dt><dd className="adm-ret-mono">{record.orderId || '—'}</dd></div>
                <div>
                  <dt>Customer</dt>
                  <dd>{order === undefined ? 'Loading…' : order ? <>{order.customerName || '—'}{order.customerEmail && <small className="adm-ret-block">{order.customerEmail}</small>}</> : '—'}</dd>
                </div>
                <div><dt>Reason</dt><dd>{reasonLabel(record.reason) || '—'}</dd></div>
                <div><dt>Refund method</dt><dd>{refundMethodLabel(record.refundMethod) || '—'}</dd></div>
                {record.comment && <div className="adm-ret-wide"><dt>Customer comment</dt><dd className="adm-ret-pre">{record.comment}</dd></div>}
                {record.staffNote && <div className="adm-ret-wide"><dt>Staff note (shown to customer)</dt><dd className="adm-ret-pre">{record.staffNote}{record.decidedBy && <small className="adm-ret-block">by <StaffName id={record.decidedBy} /></small>}</dd></div>}
              </dl>

              <h4 className="combo-details-subhead">Returned products</h4>
              <div className="table-wrap">
                <table className="data-table combo-items-table">
                  <thead><tr><th>Product</th><th>Variant</th><th>SKU</th><th>Qty</th></tr></thead>
                  <tbody>
                    {(record.items ?? []).length === 0 ? (
                      <tr><td colSpan={4} className="muted">No items listed.</td></tr>
                    ) : (record.items ?? []).map((line, i) => {
                      const info = returnLineName(order, line.variantId);
                      return (
                        <tr key={`${line.variantId || 'i'}-${i}`}>
                          <td>{info.name}</td>
                          <td>{info.variant || '—'}</td>
                          <td className="adm-ret-mono">{info.sku || '—'}</td>
                          <td>{line.quantity ?? '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <h4 className="combo-details-subhead">Refund &amp; shipping</h4>
              <dl className="combo-details-grid">
                <div><dt>Items value</dt><dd>{money(record.itemsValue)}</dd></div>
                <div><dt>Return shipping fee</dt><dd>{money(record.returnShippingFee)}</dd></div>
                <div><dt>Restocking fee</dt><dd>{money(record.restockingFee)}</dd></div>
                <div><dt>Expected refund</dt><dd className="combo-strong">{money(record.expectedRefund)}</dd></div>
                <div><dt>Refunded</dt><dd className="combo-saving">{hasAmount(record.refunded) ? money(record.refunded) : '—'}</dd></div>
                <div><dt>Label</dt><dd>{record.hasLabel ? 'Uploaded' : 'None'}</dd></div>
                <div><dt>Return carrier</dt><dd>{record.returnCarrier || '—'}</dd></div>
                <div><dt>Tracking number</dt><dd className="adm-ret-mono">{record.returnTracking || '—'}</dd></div>
                <div><dt>Created</dt><dd>{formatReturnDate(record.createdAt, true) || '—'}</dd></div>
                <div><dt>Approved</dt><dd>{formatReturnDate(record.approvedAt, true) || '—'}</dd></div>
                <div><dt>Customer shipped</dt><dd>{formatReturnDate(record.customerShippedAt, true) || '—'}</dd></div>
                <div><dt>Received</dt><dd>{formatReturnDate(record.receivedAt, true) || '—'}</dd></div>
                <div><dt>Refunded at</dt><dd>{formatReturnDate(record.refundedAt, true) || '—'}</dd></div>
              </dl>
              {labelError && <div className="auth-error combo-form-alert" role="alert">{labelError}</div>}
              {actions?.receive && (
                <p className="combo-hint">Receiving does not change stock. {canManage && <>If the items can be sold again, use <Link href="/admin/inventory/adjustments">Stock adjustments</Link>.</>}</p>
              )}
            </>
          ) : null}
        </div>

        <div className="combo-modal-foot adm-ret-details-foot">
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
          {record && actions && (
            <>
              {actions.downloadLabel && (
                <button type="button" className="btn ghost" onClick={onDownload} disabled={downloading}>
                  {downloading ? <Loader2 size={14} className="spin" /> : <Download size={14} />} Download label
                </button>
              )}
              {actions.uploadLabel && <button type="button" className="btn ghost" onClick={() => onAction('label')}><FileUp size={14} /> {record.hasLabel ? 'Replace label' : 'Upload label'}</button>}
              {actions.reject && <button type="button" className="btn ghost adm-ret-danger-text" onClick={() => onAction('reject')}><XCircle size={14} /> Reject</button>}
              {actions.approve && <button type="button" className="btn primary" onClick={() => onAction('approve')}><ClipboardCheck size={14} /> Approve</button>}
              {actions.receive && <button type="button" className="btn primary" onClick={() => onAction('receive')}><PackageCheck size={14} /> Mark received</button>}
              {actions.refund && !canManage && <span className="muted">An administrator processes the refund.</span>}
              {actions.refund && canManage && <button type="button" className="btn primary" onClick={() => onAction('refund')}><Wallet size={14} /> Process refund</button>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
