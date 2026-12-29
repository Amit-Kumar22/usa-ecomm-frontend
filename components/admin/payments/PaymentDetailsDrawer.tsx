'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, CreditCard, History, Package, ReceiptText, Undo2, X } from 'lucide-react';
import type { AdminPayment } from '../../../types/payment.types';
import { reviewReasonLabel } from '../../../lib/admin-orders';
import {
  formatDateTime,
  formatMoney,
  getRefundEligibility,
  humanizeStatus,
  moneyMinor,
  orderPaymentStatusTone,
  orderStatusTone,
  paymentStatusTone,
  refundStatusTone,
  remainingRefundableMinor,
} from '../../../lib/payments';
import StaffName from '../StaffName';

interface PaymentDetailsDrawerProps {
  payment: AdminPayment | null;
  onClose: () => void;
  onRefund: (payment: AdminPayment) => void;
}

function Field({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="kv">
      <label>{label}</label>
      <div className={mono ? 'mono' : undefined}>{children || '—'}</div>
    </div>
  );
}

function Badge({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export default function PaymentDetailsDrawer({ payment, onClose, onRefund }: PaymentDetailsDrawerProps) {
  useEffect(() => {
    if (!payment) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [payment, onClose]);

  if (!payment) return null;

  const eligibility = getRefundEligibility(payment);
  const refunds = Array.isArray(payment.refunds) ? payment.refunds : [];
  const currency = payment.amount?.currency || payment.capturedAmount?.currency || '—';
  const remaining = remainingRefundableMinor(payment);
  const refunded = moneyMinor(payment.refundedAmount);
  const captured = moneyMinor(payment.capturedAmount ?? payment.amount);
  const progress = captured > 0 ? Math.min(100, Math.round((refunded / captured) * 100)) : 0;

  return (
    <div className="payment-drawer-backdrop" onClick={onClose}>
      <aside className="payment-drawer" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Payment details">
        <header className="payment-drawer-head">
          <div>
            <span className="payment-drawer-eyebrow">Payment Details</span>
            <h2>{payment.orderNumber || 'Payment'}</h2>
            <div className="payment-drawer-tags">
              <Badge tone={paymentStatusTone(payment.status)}>{humanizeStatus(payment.status)}</Badge>
              <Badge tone={orderPaymentStatusTone(payment.orderPaymentStatus)}>{humanizeStatus(payment.orderPaymentStatus)}</Badge>
              <Badge tone={orderStatusTone(payment.orderStatus)}>{humanizeStatus(payment.orderStatus)}</Badge>
              <span className="payment-drawer-amount">{formatMoney(payment.capturedAmount ?? payment.amount)}</span>
            </div>
          </div>
          <button type="button" className="payment-drawer-close" onClick={onClose} aria-label="Close details">
            <X size={18} />
          </button>
        </header>

        <div className="payment-drawer-body">
          {payment.orderReviewReason && (
            <div className="review-alert">
              <AlertTriangle size={18} />
              <div>
                <b>Order requires review</b>
                <span>{reviewReasonLabel(payment.orderReviewReason)}</span>
              </div>
            </div>
          )}

          <div className="refund-progress">
            <div className="refund-progress-head">
              <span>Refunded {formatMoney(payment.refundedAmount)} of {formatMoney(payment.capturedAmount ?? payment.amount)}</span>
              <b>{progress}%</b>
            </div>
            <div className="refund-progress-bar"><span style={{ width: `${progress}%` }} /></div>
            <small>Remaining refundable: <b>{formatMoney({ amount: (remaining / 100).toFixed(2), amountMinor: remaining, currency })}</b></small>
          </div>

          <section className="payment-section">
            <h4><CreditCard size={15} /> Payment Information</h4>
            <div className="payment-kv">
              <Field label="Payment ID" mono>{payment.publicId}</Field>
              <Field label="Order Number">{payment.orderNumber}</Field>
              <Field label="Payment Amount">{formatMoney(payment.amount)}</Field>
              <Field label="Captured Amount">{formatMoney(payment.capturedAmount)}</Field>
              <Field label="Refunded Amount">{formatMoney(payment.refundedAmount)}</Field>
              <Field label="Currency">{currency}</Field>
              <Field label="Payment Status"><Badge tone={paymentStatusTone(payment.status)}>{humanizeStatus(payment.status)}</Badge></Field>
              <Field label="Platform">{payment.platform || '—'}</Field>
            </div>
          </section>

          <section className="payment-section">
            <h4><ReceiptText size={15} /> PayPal Information</h4>
            <div className="payment-kv">
              <Field label="PayPal Order ID" mono>{payment.paypalOrderId}</Field>
              <Field label="PayPal Capture ID" mono>{payment.paypalCaptureId}</Field>
              <Field label="Payer ID" mono>{payment.payerId}</Field>
              <Field label="Payer Email">{payment.payerEmail}</Field>
            </div>
          </section>

          <section className="payment-section">
            <h4><Package size={15} /> Order Information</h4>
            <div className="payment-kv">
              <Field label="Order ID" mono>{payment.orderId}</Field>
              <Field label="Order Number">{payment.orderNumber}</Field>
              <Field label="Order Payment Status"><Badge tone={orderPaymentStatusTone(payment.orderPaymentStatus)}>{humanizeStatus(payment.orderPaymentStatus)}</Badge></Field>
              <Field label="Order Status"><Badge tone={orderStatusTone(payment.orderStatus)}>{humanizeStatus(payment.orderStatus)}</Badge></Field>
              <Field label="Order Review Reason">{payment.orderReviewReason ? reviewReasonLabel(payment.orderReviewReason) : 'None'}</Field>
              <Field label="Settles Order">{payment.settlesOrder === true ? 'Yes' : payment.settlesOrder === false ? 'No' : '—'}</Field>
            </div>
          </section>

          <section className="payment-section">
            <h4><History size={15} /> Transaction Information</h4>
            <div className="payment-kv">
              <Field label="Created At">{formatDateTime(payment.createdAt)}</Field>
              <Field label="Updated At">{formatDateTime(payment.updatedAt)}</Field>
              <Field label="Captured At">{formatDateTime(payment.capturedAt)}</Field>
              <Field label="Reversed At">{formatDateTime(payment.reversedAt)}</Field>
              <Field label="Failure Reason">{payment.failureReason || '—'}</Field>
            </div>
          </section>

          <section className="payment-section">
            <h4><History size={15} /> Refund History <span className="payment-count">{refunds.length}</span></h4>
            {refunds.length === 0 ? (
              <div className="payment-empty small">
                <b>No refunds yet</b>
                <span>Refunds processed for this payment will appear here.</span>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table payment-refund-table">
                  <thead>
                    <tr>
                      <th>Refund ID</th>
                      <th>PayPal Refund ID</th>
                      <th>Payment ID</th>
                      <th>Refund Amount</th>
                      <th>Currency</th>
                      <th>Refund Reason</th>
                      <th>Requested By</th>
                      <th>Refund Status</th>
                      <th>Created At</th>
                      <th>Failure Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {refunds.map((r) => (
                      <tr key={r.publicId}>
                        <td><span className="mono" title={r.publicId}>{r.publicId}</span></td>
                        <td><span className="mono" title={r.paypalRefundId || undefined}>{r.paypalRefundId || '—'}</span></td>
                        <td><span className="mono" title={r.paymentId || undefined}>{r.paymentId || '—'}</span></td>
                        <td style={{ fontWeight: 600 }}>{formatMoney(r.amount)}</td>
                        <td>{r.amount?.currency || currency}</td>
                        <td style={{ maxWidth: 180 }}>{r.reason || '—'}</td>
                        <td><StaffName id={r.requestedBy} showDetail /></td>
                        <td><Badge tone={refundStatusTone(r.status)}>{humanizeStatus(r.status)}</Badge></td>
                        <td style={{ fontSize: 12 }}>{formatDateTime(r.createdAt)}</td>
                        <td style={{ maxWidth: 180 }}>{r.failureReason || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <footer className="payment-drawer-foot">
          {!eligibility.eligible && <span className="payment-drawer-note">{eligibility.reason}</span>}
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
          {eligibility.eligible && (
            <button type="button" className="btn primary" onClick={() => onRefund(payment)}>
              <Undo2 size={15} /> Refund Payment
            </button>
          )}
        </footer>
      </aside>
    </div>
  );
}
