'use client';

import React from 'react';
import PageSummary from '../PageSummary';
import { AlertTriangle, ChevronLeft, ChevronRight, Undo2, Wallet } from 'lucide-react';
import AdminRowActions from '../AdminRowActions';
import type { AdminPayment } from '../../../types/payment.types';
import { reviewReasonLabel } from '../../../lib/admin-orders';
import {
  formatDateShort,
  formatDateTime,
  formatMoney,
  getRefundEligibility,
  humanizeStatus,
  orderPaymentStatusTone,
  orderStatusTone,
  paymentStatusTone,
  shortId,
} from '../../../lib/payments';

const COLUMN_COUNT = 19;

interface PaymentTableProps {
  payments: AdminPayment[];
  loading: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (payment: AdminPayment) => void;
  onRefund: (payment: AdminPayment) => void;
}

function Badge({ tone, children, title }: { tone: string; children: React.ReactNode; title?: string }) {
  return <span className={`badge ${tone}`} title={title}>{children}</span>;
}

function Mono({ value }: { value?: string | null }) {
  if (!value) return <span className="muted">—</span>;
  return <span className="mono" title={value}>{value}</span>;
}

export default function PaymentTable({
  payments,
  loading,
  page,
  size,
  totalElements,
  totalPages,
  onPageChange,
  onSizeChange,
  onView,
  onRefund,
}: PaymentTableProps) {
  return (
    <>
      <div className="table-wrap">
        <table className="data-table payment-table">
          <thead>
            <tr>
              <th>Payment ID</th>
              <th>Order Number</th>
              <th>Order ID</th>
              <th>Payer Email</th>
              <th>Payment Amount</th>
              <th>Captured Amount</th>
              <th>Refunded Amount</th>
              <th>Currency</th>
              <th>Payment Status</th>
              <th>Order Payment Status</th>
              <th>Order Status</th>
              <th>Platform</th>
              <th>PayPal Order ID</th>
              <th>PayPal Capture ID</th>
              <th>Captured At</th>
              <th>Created At</th>
              <th>Updated At</th>
              <th>Order Review Reason</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, r) => (
                <tr key={`sk-${r}`}>
                  {Array.from({ length: COLUMN_COUNT }).map((__, c) => (
                    <td key={c}>
                      <span className="skeleton" style={{ width: c === 0 ? 70 : 48, height: 11 }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : payments.length === 0 ? (
              <tr>
                <td colSpan={COLUMN_COUNT}>
                  <div className="payment-empty">
                    <span className="payment-empty-icon"><Wallet size={22} /></span>
                    <b>No payments found</b>
                    <span>Try adjusting your filters or date range.</span>
                  </div>
                </td>
              </tr>
            ) : (
              payments.map((p) => {
                const eligibility = getRefundEligibility(p);
                const currency = p.amount?.currency || p.capturedAmount?.currency || '—';
                return (
                  <tr key={p.publicId}>
                    <td><Mono value={shortId(p.publicId, 12)} /></td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.orderNumber || '—'}</div>
                    </td>
                    <td><Mono value={shortId(p.orderId, 12)} /></td>
                    <td>
                      <span style={{ fontSize: 12 }} title={p.payerEmail || undefined}>{p.payerEmail || '—'}</span>
                    </td>
                    <td className="payment-amount">{formatMoney(p.amount)}</td>
                    <td className="payment-amount">{formatMoney(p.capturedAmount)}</td>
                    <td className="payment-amount">{formatMoney(p.refundedAmount)}</td>
                    <td><span className="badge gray">{currency}</span></td>
                    <td>
                      <Badge tone={paymentStatusTone(p.status)}>{humanizeStatus(p.status)}</Badge>
                    </td>
                    <td>
                      <Badge tone={orderPaymentStatusTone(p.orderPaymentStatus)}>{humanizeStatus(p.orderPaymentStatus)}</Badge>
                    </td>
                    <td>
                      <Badge tone={orderStatusTone(p.orderStatus)}>{humanizeStatus(p.orderStatus)}</Badge>
                    </td>
                    <td><span className="badge blue">{p.platform || '—'}</span></td>
                    <td><Mono value={p.paypalOrderId ? shortId(p.paypalOrderId, 14) : null} /></td>
                    <td><Mono value={p.paypalCaptureId ? shortId(p.paypalCaptureId, 14) : null} /></td>
                    <td style={{ fontSize: 11 }}>{formatDateShort(p.capturedAt)}</td>
                    <td style={{ fontSize: 11 }}>{formatDateTime(p.createdAt)}</td>
                    <td style={{ fontSize: 11 }}>{formatDateTime(p.updatedAt)}</td>
                    <td>
                      {p.orderReviewReason ? (
                        <span className="review-pill" title={p.orderReviewReason}>
                          <AlertTriangle size={12} /> {reviewReasonLabel(p.orderReviewReason)}
                        </span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>
                      <AdminRowActions
                        view={{ onClick: () => onView(p), title: 'View payment details', ariaLabel: 'View payment details' }}
                        menuLabel="More actions for this payment"
                        items={[
                          { label: 'Refund payment', icon: <Undo2 size={14} />, onClick: () => onRefund(p), hidden: !eligibility.eligible },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="payment-pagination">
        <div>
          <PageSummary loading={loading} total={totalElements}>Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({totalElements} total payment{totalElements === 1 ? '' : 's'})</PageSummary>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select value={size} onChange={(e) => onSizeChange(Number(e.target.value))} aria-label="Rows per page">
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>
          <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => onPageChange(page - 1)}>
            <ChevronLeft size={14} /> Prev
          </button>
          <button type="button" className="btn ghost small" disabled={page + 1 >= totalPages || loading} onClick={() => onPageChange(page + 1)}>
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </>
  );
}
