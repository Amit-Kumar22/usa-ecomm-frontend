'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, CheckCircle2, RefreshCw, Wallet } from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { adminPaymentService } from '../../../services/admin/admin-payment.service';
import type { AdminPayment, PaymentSearchParams, PaymentSummaryCounts } from '../../../types/payment.types';
import { toIsoEnd, toIsoStart } from '../../../lib/payments';
import PaymentFilters, { EMPTY_PAYMENT_FILTERS, type PaymentFilterValues } from '../../../components/admin/payments/PaymentFilters';
import PaymentTable from '../../../components/admin/payments/PaymentTable';
import PaymentDetailsDrawer from '../../../components/admin/payments/PaymentDetailsDrawer';
import RefundModal from '../../../components/admin/payments/RefundModal';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

const EMPTY_META = { page: 0, size: 20, totalElements: 0, totalPages: 0 };
const EMPTY_SUMMARY: PaymentSummaryCounts = { total: 0, captured: 0, pending: 0, failed: 0, refunded: 0 };

function PaymentsInner() {
  const { accessToken } = useAuth();

  const [rows, setRows] = useState<AdminPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [meta, setMeta] = useState(EMPTY_META);

  const [draft, setDraft] = useState<PaymentFilterValues>({ ...EMPTY_PAYMENT_FILTERS });
  const [applied, setApplied] = useState<PaymentFilterValues>({ ...EMPTY_PAYMENT_FILTERS });
  const [sortField, setSortField] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [reloadKey, setReloadKey] = useState(0);

  const [summary, setSummary] = useState<PaymentSummaryCounts>(EMPTY_SUMMARY);
  const [summaryLoading, setSummaryLoading] = useState(true);

  const [selected, setSelected] = useState<AdminPayment | null>(null);
  const [refundTarget, setRefundTarget] = useState<AdminPayment | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');

    const params: PaymentSearchParams = {
      status: applied.status || undefined,
      from: toIsoStart(applied.from),
      to: toIsoEnd(applied.to),
      orderNumber: applied.orderNumber || undefined,
      paypalId: applied.paypalId || undefined,
      page,
      size,
      sort: [`${sortField},${sortOrder}`],
    };

    adminPaymentService
      .search(params, accessToken)
      .then((res) => {
        if (!active) return;
        const content = Array.isArray(res?.content) ? res.content : [];
        setRows(content);
        setMeta({
          page: typeof res?.page === 'number' ? res.page : page,
          size: typeof res?.size === 'number' ? res.size : size,
          totalElements: res?.totalElements ?? 0,
          totalPages: res?.totalPages ?? 0,
        });
        setSelected((prev) => (prev ? content.find((p) => p.publicId === prev.publicId) ?? prev : prev));
      })
      .catch((err: unknown) => {
        if (!active) return;
        setRows([]);
        setMeta({ ...EMPTY_META, size, page });
        setError(err instanceof Error ? err.message : 'Failed to load payments.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken, applied, page, size, sortField, sortOrder, reloadKey]);

  useEffect(() => {
    if (!accessToken) {
      setSummaryLoading(false);
      return;
    }
    let active = true;
    setSummaryLoading(true);
    const base: PaymentSearchParams = { page: 0, size: 1, sort: ['createdAt,DESC'] };

    Promise.all([
      adminPaymentService.search(base, accessToken),
      adminPaymentService.search({ ...base, status: 'CAPTURED' }, accessToken),
      adminPaymentService.search({ ...base, status: 'PENDING' }, accessToken),
      adminPaymentService.search({ ...base, status: 'FAILED' }, accessToken),
      adminPaymentService.search({ ...base, status: 'REFUNDED' }, accessToken),
      adminPaymentService.search({ ...base, status: 'PARTIALLY_REFUNDED' }, accessToken),
    ])
      .then(([all, captured, pending, failed, refunded, partial]) => {
        if (!active) return;
        setSummary({
          total: all?.totalElements ?? 0,
          captured: captured?.totalElements ?? 0,
          pending: pending?.totalElements ?? 0,
          failed: failed?.totalElements ?? 0,
          refunded: (refunded?.totalElements ?? 0) + (partial?.totalElements ?? 0),
        });
      })
      .catch(() => {
        /* summary is non-critical; leave existing counts */
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken, reloadKey]);

  const applyFilters = () => {
    setPage(0);
    setApplied({ ...draft });
  };

  const clearFilters = () => {
    setDraft({ ...EMPTY_PAYMENT_FILTERS });
    setApplied({ ...EMPTY_PAYMENT_FILTERS });
    setSortField('createdAt');
    setSortOrder('DESC');
    setPage(0);
  };

  const refreshPayment = async (payment: AdminPayment) => {
    if (!accessToken) return;
    try {
      const res = await adminPaymentService.search(
        {
          orderNumber: payment.orderNumber || undefined,
          page: 0,
          size: 100,
          sort: ['createdAt,DESC'],
        },
        accessToken,
      );
      const updated = (res?.content ?? []).find((p) => p.publicId === payment.publicId);
      if (updated) setSelected(updated);
    } catch {
      /* ignore — listing reload will still refresh the table */
    }
  };

  const handleRefundResult = (message: string, ok: boolean) => {
    const target = refundTarget;
    setRefundTarget(null);
    showToast(ok ? 'success' : 'error', message);
    reload();
    if (target && selected && selected.publicId === target.publicId) {
      refreshPayment(target);
    }
  };

  const summaryCards = [
    { label: 'Total Payments', value: summary.total, color: 'var(--green-dark)' },
    { label: 'Captured', value: summary.captured, color: 'var(--green)' },
    { label: 'Pending', value: summary.pending, color: 'var(--saffron)' },
    { label: 'Failed', value: summary.failed, color: '#b42318' },
    { label: 'Refunded', value: summary.refunded, color: '#1d4ed8' },
  ];

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 className="page-title">Payments</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Track payment captures, review flagged orders and process refunds.</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <Link href="/admin/orders" className="btn ghost small">
            <ArrowLeft size={14} /> Back to Orders
          </Link>
          <button type="button" className="btn ghost small" onClick={reload} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
          </button>
        </div>
      </div>

      <div className="kpi-grid payment-kpis">
        {summaryCards.map((card) => (
          <div className="kpi-card" key={card.label}>
            <div className="kpi-label">{card.label}</div>
            <div className="kpi-value" style={{ color: card.color }}>
              {summaryLoading ? <span className="skeleton" style={{ width: 46, height: 24, verticalAlign: 'middle' }} /> : card.value}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="auth-error" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertCircle size={16} /> {error}
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <h3><Wallet size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Payment Records</h3>
          <span className="muted" style={{ fontSize: 13 }}>{meta.totalElements} total</span>
        </div>

        <PaymentFilters
          values={draft}
          onChange={setDraft}
          onApply={applyFilters}
          onClear={clearFilters}
          loading={loading}
          sortField={sortField}
          sortOrder={sortOrder}
          onSortFieldChange={(field) => { setSortField(field); setPage(0); }}
          onSortOrderChange={(order) => { setSortOrder(order); setPage(0); }}
        />

        <PaymentTable
          payments={rows}
          loading={loading}
          page={meta.page}
          size={meta.size}
          totalElements={meta.totalElements}
          totalPages={meta.totalPages}
          onPageChange={setPage}
          onSizeChange={(newSize) => { setSize(newSize); setPage(0); }}
          onView={(p) => setSelected(p)}
          onRefund={(p) => setRefundTarget(p)}
        />
      </div>

      <PaymentDetailsDrawer
        payment={selected}
        onClose={() => setSelected(null)}
        onRefund={(p) => setRefundTarget(p)}
      />

      <RefundModal
        payment={refundTarget}
        token={accessToken}
        onClose={() => setRefundTarget(null)}
        onResult={handleRefundResult}
      />

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.type === 'success' ? <CheckCircle2 size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} /> : <AlertCircle size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />}
          {toast.message}
        </div>
      )}
    </>
  );
}

export default function AdminPaymentsPage() {
  return (
    <AdminLayout>
      <PaymentsInner />
    </AdminLayout>
  );
}
