'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CircleDollarSign,
  ClipboardList,
  Clock3,
  Globe,
  Package,
  RefreshCw,
  ShoppingCart,
  TicketCheck,
  TrendingUp,
  Users,
  ChevronDown,
} from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import DashboardKpiCard, { type DashboardKpi } from '../../../components/admin/dashboard/DashboardKpiCard';
import {
  DashboardOrderReports,
  DashboardTopProducts,
} from '../../../components/admin/dashboard/DashboardReports';
import DateRangePopup, { formatRangeDay } from '../../../components/admin/dashboard/DateRangePopup';
import styles from '../../../components/admin/dashboard/AdminDashboard.module.css';
import { useAuth } from '../../../context/AuthContext';
import { formatMoney } from '../../../lib/payments';
import { getAdminDashboard } from '../../../services/admin/admin-dashboard.service';
import type {
  AdminDashboardRange,
  AdminDashboardResponse,
} from '../../../types/admin-dashboard.types';

const rangeOptions: { value: AdminDashboardRange; label: string }[] = [
  { value: 'TODAY', label: 'Today' },
  { value: 'LAST_7_DAYS', label: 'Last 7 days' },
  { value: 'LAST_30_DAYS', label: 'Last 30 days' },
  { value: 'THIS_MONTH', label: 'This month' },
  { value: 'LAST_MONTH', label: 'Last month' },
  { value: 'CUSTOM', label: 'Custom range' },
];

function dashboardErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'status' in error) {
    const status = error.status;
    if (status === 401) return 'Your admin session has expired. Sign in again to continue.';
    if (status === 403) return 'Access denied. This dashboard is available to ADMIN and SUPER_ADMIN users.';
    if (status === 400) {
      return error instanceof Error
        ? error.message
        : 'The selected date range is invalid. Check the dates and try again.';
    }
  }
  return error instanceof Error ? error.message : 'Unable to load dashboard data. Please try again.';
}

function generatedTime(value: string, timeZone: string): string {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone,
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function DashboardSkeleton() {
  return (
    <div aria-label="Loading dashboard" aria-busy="true">
      <div className={styles.loadingGrid}>
        {Array.from({ length: 4 }, (_, index) => (
          <span className={`skeleton ${styles.loadingCard}`} key={index} />
        ))}
      </div>
      <div className={styles.loadingGrid}>
        {Array.from({ length: 6 }, (_, index) => (
          <span className={`skeleton ${styles.loadingCard}`} key={index} />
        ))}
      </div>
      <div className={styles.loadingGrid}>
        {Array.from({ length: 3 }, (_, index) => (
          <span className={`skeleton ${styles.loadingCard}`} key={index} />
        ))}
      </div>
      <div className={styles.reportGrid}>
        <span className={`skeleton ${styles.loadingPanel}`} />
        <span className={`skeleton ${styles.loadingPanel}`} />
      </div>
      <span className={`skeleton ${styles.loadingPanel}`} />
    </div>
  );
}

function MetricSection({
  title,
  metrics,
}: {
  title: string;
  metrics: DashboardKpi[];
}) {
  return (
    <section className={styles.metricSection} aria-label={title}>
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>{title}</h2>
        <span className={styles.sectionRule} aria-hidden="true" />
      </div>
      <div className={styles.kpiGrid}>
        {metrics.map((metric) => <DashboardKpiCard key={metric.label} metric={metric} />)}
      </div>
    </section>
  );
}

function DashboardInner() {
  const { accessToken } = useAuth();
  const [range, setRange] = useState<AdminDashboardRange>('LAST_7_DAYS');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState<AdminDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  // The range is chosen in a popup on this page; nothing changes until Apply.
  const [rangePopupOpen, setRangePopupOpen] = useState(false);
  const rangeTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closeRangePopup = useCallback(() => {
    setRangePopupOpen(false);
    window.setTimeout(() => rangeTriggerRef.current?.focus(), 0);
  }, []);
  const applyRange = (nextRange: AdminDashboardRange, nextFrom: string, nextTo: string) => {
    if (nextRange === 'CUSTOM') {
      setFrom(nextFrom);
      setTo(nextTo);
    }
    setRange(nextRange);
    setRangePopupOpen(false);
    window.setTimeout(() => rangeTriggerRef.current?.focus(), 0);
  };
  const rangeLabel = range === 'CUSTOM' && from && to
    ? `${formatRangeDay(from)} – ${formatRangeDay(to)}`
    : rangeOptions.find((option) => option.value === range)?.label ?? 'Select range';

  const customRangeError = useMemo(() => {
    if (range !== 'CUSTOM') return '';
    if (!from || !to) return 'Select both a start date and an end date.';
    if (from > to) return 'The start date must be on or before the end date.';
    return '';
  }, [range, from, to]);

  useEffect(() => {
    if (customRangeError) {
      setData(null);
      setError(customRangeError);
      setLoading(false);
      return;
    }
    if (!accessToken) {
      setData(null);
      setError('Your admin session is unavailable. Sign in again to continue.');
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setData(null);
    setLoading(true);
    setError('');

    getAdminDashboard(
      { range, ...(range === 'CUSTOM' ? { from, to } : {}) },
      accessToken,
      controller.signal,
    )
      .then((response) => {
        if (active) setData(response);
      })
      .catch((requestError: unknown) => {
        if (active) setError(dashboardErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, customRangeError, from, range, refreshKey, to]);

  const financialMetrics: DashboardKpi[] = data ? [
    { label: 'Total revenue', value: formatMoney(data.revenue), icon: <CircleDollarSign size={16} />, tone: 'green' },
    { label: 'Net revenue', value: formatMoney(data.netRevenue), icon: <TrendingUp size={16} />, tone: 'green' },
    { label: 'Refunds', value: formatMoney(data.refunds), icon: <TicketCheck size={16} />, tone: 'saffron' },
    { label: 'Average order value', value: formatMoney(data.averageOrderValue), icon: <ShoppingCart size={16} />, tone: 'blue' },
  ] : [];

  const orderMetrics: DashboardKpi[] = data ? [
    { label: 'Total orders', value: data.orders.toLocaleString(), icon: <ShoppingCart size={16} />, tone: 'green' },
    { label: 'Conversion rate', value: `${data.conversion.ratePercent}%`, detail: `${data.conversion.paid.toLocaleString()} paid / ${data.conversion.placed.toLocaleString()} placed`, icon: <TrendingUp size={16} />, tone: 'blue' },
    { label: 'Paid orders', value: data.conversion.paid.toLocaleString(), icon: <ClipboardList size={16} />, tone: 'green' },
    { label: 'Placed orders', value: data.conversion.placed.toLocaleString(), icon: <ClipboardList size={16} />, tone: 'saffron' },
    { label: 'New customers', value: data.newCustomers.toLocaleString(), icon: <Users size={16} />, tone: 'blue' },
    { label: 'Pending issue reports', value: data.pendingIssueReports.toLocaleString(), icon: <Clock3 size={16} />, tone: 'red' },
  ] : [];

  const stockMetrics: DashboardKpi[] = data ? [
    { label: 'Low stock products', value: data.stock.lowStock.toLocaleString(), icon: <Package size={16} />, tone: 'saffron' },
    { label: 'Near expiry products', value: data.stock.nearExpiry.toLocaleString(), icon: <Package size={16} />, tone: 'red' },
    { label: 'Near expiry window', value: `${data.stock.nearExpiryDays.toLocaleString()} days`, icon: <Clock3 size={16} />, tone: 'blue' },
  ] : [];

  return (
    <>
      <div className={styles.pageHead}>
        <div className={styles.pageHeadCopy}>
          <h1 className="page-title">Dashboard</h1>
          <p className={`page-sub ${styles.pageSub}`}>Business overview for the selected reporting period.</p>
        </div>
        <div className={styles.toolbar}>
          <div className={styles.filterField}>
            <span id="dashboard-range-label">Date range</span>
            <button
              ref={rangeTriggerRef}
              type="button"
              className={styles.rangeTrigger}
              onClick={() => setRangePopupOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={rangePopupOpen}
              aria-labelledby="dashboard-range-label dashboard-range-value"
            >
              <CalendarDays size={14} aria-hidden="true" />
              <span id="dashboard-range-value">{rangeLabel}</span>
              <ChevronDown size={14} aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            className={`btn ghost small ${styles.refreshButton}`}
            onClick={() => setRefreshKey((key) => key + 1)}
            disabled={loading || Boolean(customRangeError)}
          >
            <RefreshCw size={14} className={loading ? 'spin' : undefined} />
            Refresh
          </button>
        </div>
      </div>

      <DateRangePopup
        open={rangePopupOpen}
        options={rangeOptions}
        range={range}
        from={from}
        to={to}
        onApply={applyRange}
        onClose={closeRangePopup}
      />

      {data && (
        <div className={styles.periodLine} aria-live="polite">
          <span className={styles.periodChip}><CalendarDays size={12} aria-hidden="true" /> Period: <strong>{data.from} – {data.to}</strong></span>
          <span className={styles.periodChip}><Globe size={12} aria-hidden="true" /> Timezone: <strong>{data.timeZone}</strong></span>
          <span className={styles.periodChip}><Clock3 size={12} aria-hidden="true" /> Updated: <strong>{generatedTime(data.generatedAt, data.timeZone)}</strong></span>
        </div>
      )}

      {loading && <DashboardSkeleton />}

      {!loading && error && !customRangeError && (
        <div className={`panel ${styles.errorPanel}`} role="alert">
          <p className={styles.errorMessage}><AlertCircle size={15} /> {error}</p>
          {error.startsWith('Your admin session') ? (
            <a className="btn ghost small" href="/login">Sign in</a>
          ) : (
            <button
              type="button"
              className="btn ghost small"
              onClick={() => setRefreshKey((key) => key + 1)}
              disabled={Boolean(customRangeError)}
            >
              <RefreshCw size={14} /> Retry
            </button>
          )}
        </div>
      )}

      {!loading && data && (
        <>
          <MetricSection title="Revenue & financials" metrics={financialMetrics} />
          <MetricSection title="Orders & conversion" metrics={orderMetrics} />
          <MetricSection title="Stock overview" metrics={stockMetrics} />
          <DashboardOrderReports status={data.ordersByStatus} state={data.ordersByState} />
          <DashboardTopProducts products={data.topProducts} />
        </>
      )}
    </>
  );
}

export default function AdminDashboardPage() {
  return <AdminLayout><DashboardInner /></AdminLayout>;
}
