'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  ClipboardList,
  Package,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import { usePurchaseOrderDetail } from '../../../hooks/use-admin-purchase-orders';
import { adminPurchaseOrderService } from '../../../services/admin/admin-purchase-order.service';
import {
  apiErrorMessage,
  canCancelPurchaseOrder,
  canSendPurchaseOrder,
  formatDateOnly,
} from '../../../lib/procurement';
import { formatDateTime, formatMoney } from '../../../lib/payments';
import PurchaseOrderStatusBadge from './PurchaseOrderStatusBadge';
import type { PurchaseOrder } from '../../../types/procurement.types';

interface PurchaseOrderDetailsDrawerProps {
  orderId: string | null;
  token: string | null;
  onClose: () => void;
  onChanged: (message: string, ok: boolean) => void;
}

function Field({ label, children, mono }: { label: string; children?: React.ReactNode; mono?: boolean }) {
  const empty = children === undefined || children === null || children === '';
  return (
    <div className="kv">
      <label>{label}</label>
      <div className={mono ? 'mono' : undefined}>{empty ? '—' : children}</div>
    </div>
  );
}

type ActionKind = 'send' | 'cancel';

export default function PurchaseOrderDetailsDrawer({
  orderId,
  token,
  onClose,
  onChanged,
}: PurchaseOrderDetailsDrawerProps) {
  const { order, loading, error, reload, setOrder } = usePurchaseOrderDetail(orderId);
  const [action, setAction] = useState<ActionKind | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (!orderId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [orderId, onClose]);

  if (!orderId) return null;

  function openAction(kind: ActionKind) {
    setAction(kind);
    setReason('');
    setActionError('');
  }

  function closeAction() {
    if (submitting) return;
    setAction(null);
    setReason('');
    setActionError('');
  }

  async function submitAction() {
    if (!action || submitting) return;
    if (action === 'cancel' && !reason.trim()) {
      setActionError('Please provide a cancellation reason.');
      return;
    }
    setSubmitting(true);
    setActionError('');
    try {
      let updated: PurchaseOrder;
      let message: string;
      if (action === 'send') {
        updated = await adminPurchaseOrderService.send(orderId!, token);
        message = 'Purchase order sent to the supplier.';
      } else {
        updated = await adminPurchaseOrderService.cancel(orderId!, reason.trim(), token);
        message = 'Purchase order cancelled.';
      }
      if (updated && typeof updated === 'object' && updated.publicId) {
        setOrder(updated);
      } else {
        reload();
      }
      setAction(null);
      setReason('');
      onChanged(message, true);
    } catch (cause) {
      setActionError(apiErrorMessage(cause, 'The action could not be completed.'));
    } finally {
      setSubmitting(false);
    }
  }

  const canSend = canSendPurchaseOrder(order);
  const canCancel = canCancelPurchaseOrder(order);
  const items = order?.items ?? [];
  const receipts = order?.receipts ?? [];

  const actionCopy = action === 'cancel'
    ? {
        title: 'Cancel purchase order',
        description: 'This will cancel the purchase order. A reason is required and is stored with the order.',
        confirm: 'Cancel order',
      }
    : {
        title: 'Send to supplier',
        description: 'This moves the purchase order from Draft to Sent. Goods can be received afterwards.',
        confirm: 'Send order',
      };

  return (
    <div className="payment-drawer-backdrop" onClick={onClose}>
      <aside
        className="payment-drawer"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Purchase order details"
      >
        <header className="payment-drawer-head">
          <div>
            <span className="payment-drawer-eyebrow">Purchase Order</span>
            <h2>{order?.poNumber || 'Purchase Order'}</h2>
            <div className="payment-drawer-tags">
              {order ? <PurchaseOrderStatusBadge status={order.status} /> : null}
              {order?.total ? (
                <span className="payment-drawer-amount">{formatMoney(order.total)}</span>
              ) : null}
            </div>
          </div>
          <button type="button" className="payment-drawer-close" onClick={onClose} aria-label="Close details">
            <X size={18} />
          </button>
        </header>

        <div className="payment-drawer-body">
          {loading && !order && <p className="muted">Loading purchase order…</p>}

          {error && (
            <div className="review-alert">
              <AlertTriangle size={18} />
              <div>
                <b>Unable to load purchase order</b>
                <span>{error}</span>
              </div>
            </div>
          )}

          {order && (
            <>
              {(canSend || canCancel) && (
                <section className="payment-section">
                  <h4><ClipboardList size={15} /> Actions</h4>
                  <div className="row-actions" style={{ gap: 8, flexWrap: 'wrap' }}>
                    {canSend && (
                      <button type="button" className="btn primary small" onClick={() => openAction('send')}>
                        <Send size={14} /> Send to supplier
                      </button>
                    )}
                    {canCancel && (
                      <button type="button" className="btn ghost small" onClick={() => openAction('cancel')}>
                        <Ban size={14} /> Cancel order
                      </button>
                    )}
                  </div>
                </section>
              )}

              <section className="payment-section">
                <h4>Order Summary</h4>
                <div className="payment-kv">
                  <Field label="Supplier">{order.supplierName || order.supplierId}</Field>
                  <Field label="Warehouse" mono>{order.warehouseCode || ''}</Field>
                  <Field label="Expected date">{formatDateOnly(order.expectedDate)}</Field>
                  <Field label="Total">{formatMoney(order.total)}</Field>
                  <Field label="Created">{formatDateTime(order.createdAt)}</Field>
                  <Field label="Last updated">{formatDateTime(order.updatedAt)}</Field>
                  <Field label="Sent at">{order.sentAt ? formatDateTime(order.sentAt) : ''}</Field>
                  <Field label="Cancelled at">{order.cancelledAt ? formatDateTime(order.cancelledAt) : ''}</Field>
                  <Field label="Cancel reason">{order.cancelReason || ''}</Field>
                </div>
              </section>

              <section className="payment-section">
                <h4><Package size={15} /> Items <span className="payment-count">{items.length}</span></h4>
                {items.length === 0 ? (
                  <p className="orders-muted-note">No line items on this purchase order.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>SKU</th>
                          <th className="text-right">Ordered</th>
                          <th className="text-right">Received</th>
                          <th className="text-right">Remaining</th>
                          <th className="text-right">Unit Cost</th>
                          <th className="text-right">Line Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item, index) => (
                          <tr key={item.publicId || `${item.sku || 'item'}-${index}`}>
                            <td>
                              <div style={{ fontWeight: 600 }}>{item.productName || '—'}</div>
                              {item.variantName ? (
                                <span className="muted" style={{ fontSize: 11 }}>{item.variantName}</span>
                              ) : null}
                            </td>
                            <td className="mono" style={{ fontSize: 12 }}>{item.sku || '—'}</td>
                            <td className="text-right">{item.qtyOrdered ?? '—'}</td>
                            <td className="text-right">{item.qtyReceived ?? '—'}</td>
                            <td className="text-right">{item.qtyRemaining ?? '—'}</td>
                            <td className="text-right">{formatMoney(item.unitCost)}</td>
                            <td className="text-right" style={{ fontWeight: 600 }}>{formatMoney(item.lineTotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="payment-section">
                <h4>Receipts <span className="payment-count">{receipts.length}</span></h4>
                {receipts.length === 0 ? (
                  <p className="orders-muted-note">No goods receipts recorded for this purchase order yet.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>GRN Number</th>
                          <th>Received At</th>
                        </tr>
                      </thead>
                      <tbody>
                        {receipts.map((receipt, index) => (
                          <tr key={receipt.publicId || `${receipt.grnNumber || 'grn'}-${index}`}>
                            <td style={{ fontWeight: 500 }}>{receipt.grnNumber || '—'}</td>
                            <td>{formatDateTime(receipt.receivedAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {order.notes ? (
                <section className="payment-section">
                  <h4>Notes</h4>
                  <p className="muted" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{order.notes}</p>
                </section>
              ) : null}
            </>
          )}
        </div>

        <footer className="payment-drawer-foot">
          <button type="button" className="btn ghost small" onClick={reload} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
          </button>
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
        </footer>
      </aside>

      {action && (
        <div
          className="modal-backdrop"
          onClick={(event) => { event.stopPropagation(); closeAction(); }}
          role="presentation"
        >
          <div
            className="modal"
            style={{ maxWidth: 480 }}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={actionCopy.title}
          >
            <div className="refund-modal-head">
              <div>
                <h3>{actionCopy.title}</h3>
                <p className="muted">{order?.poNumber}</p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={closeAction}
                disabled={submitting}
                aria-label="Close dialog"
                style={{ borderRadius: '50%', width: 32, height: 32, display: 'grid', placeItems: 'center' }}
              >
                <X size={16} />
              </button>
            </div>
            <p className="muted" style={{ marginTop: 0 }}>{actionCopy.description}</p>

            {action === 'cancel' && (
              <label className="field" style={{ marginBottom: 14 }}>
                <span>Cancellation reason *</span>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={reason}
                  onChange={(event) => { setReason(event.target.value); setActionError(''); }}
                  placeholder="Explain why this purchase order is being cancelled"
                  disabled={submitting}
                  style={{ resize: 'vertical', minHeight: 70 }}
                />
                <small className="field-hint">{reason.length}/500</small>
              </label>
            )}

            {actionError && <div className="auth-error" style={{ marginBottom: 14 }} role="alert">{actionError}</div>}

            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={closeAction} disabled={submitting}>
                Keep as is
              </button>
              <button
                type="button"
                className={`btn ${action === 'cancel' ? 'orders-cancel-button' : 'primary'}`}
                onClick={submitAction}
                disabled={submitting || (action === 'cancel' && !reason.trim())}
              >
                {submitting ? 'Working…' : actionCopy.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
