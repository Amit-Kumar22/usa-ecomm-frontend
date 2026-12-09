'use client';

import React, { useEffect, useMemo, useState } from 'react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { getAdminDashboard } from '../../../services/admin/admin-dashboard.service';
import type { AdminDashboardRange, AdminDashboardResponse } from '../../../types/admin-dashboard.types';

const REPORT_TABS = [
  'Sales',
  'Products sales',
  'Inventory value',
  'Gross margin',
  'Coupons',
  'Shipping cost',
  'Refunds',
  'GST export',
];

function moneyAmount(value?: { amount?: number | string; currency?: string } | null): string {
  if (!value) return '$0.00';
  const amount = Number(value.amount ?? 0);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: value.currency || 'USD',
    maximumFractionDigits: 2,
  }).format(amount);
}

function ReportsInner() {
  const { accessToken } = useAuth();
  const [activeTab, setActiveTab] = useState('Sales');
  const [range, setRange] = useState<AdminDashboardRange>('LAST_30_DAYS');
  const [data, setData] = useState<AdminDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      setError('Please sign in to view reports.');
      return;
    }
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');
    getAdminDashboard({ range }, accessToken, controller.signal)
      .then((response) => {
        if (active && !controller.signal.aborted) setData(response);
      })
      .catch((cause: unknown) => {
        if (active && !controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : 'Failed to load report');
        }
      })
      .finally(() => {
        if (active && !controller.signal.aborted) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, range]);

  const totalOrders = data?.orders ?? 0;
  const revenue = data?.revenue;
  const netRevenue = data?.netRevenue;
  const refunds = data?.refunds;

  const downloadCsv = () => {
    if (!data) return;
    const rows = [
      ['Date', 'Orders', 'Revenue', 'Net revenue', 'Refunds'],
      [data.from, totalOrders, String(revenue?.amount ?? 0), String(netRevenue?.amount ?? 0), String(refunds?.amount ?? 0)],
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sales-report-${data.from}-${data.to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const rangeLabel = useMemo(() => {
    if (!data) return 'Loading...';
    return `${data.from} to ${data.to}`;
  }, [data]);

  return (
    <>
      <div className="report-page-head">
        <h1 className="page-title">Reports</h1>
      </div>

      <nav className="report-tabs" aria-label="Report types">
        {REPORT_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            className={`report-tab ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>

      {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}

      <div className="report-toolbar">
        <div className="report-range">
          <span>{rangeLabel}</span>
          <button type="button" onClick={() => setRange('LAST_7_DAYS')}>Nov 1</button>
          <button type="button" onClick={() => setRange('LAST_30_DAYS')}>Nov 30</button>
        </div>
        <div className="report-actions">
          <button type="button" className="btn ghost small" onClick={downloadCsv} disabled={!data || loading}>
            Download CSV
          </button>
          <button type="button" className="btn primary small" onClick={downloadCsv} disabled={!data || loading}>
            Download Excel
          </button>
        </div>
      </div>

      <div className="report-summary-card">
        <h2>{activeTab === 'Sales' ? 'Sales by day' : activeTab}</h2>
        {loading ? (
          <div className="report-loading">Loading report...</div>
        ) : data ? (
          <>
            <p>{rangeLabel}</p>
            <div className="table-wrap">
              <table className="report-data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Orders</th>
                    <th>Items</th>
                    <th>Discounts</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{data.from}</td>
                    <td>{totalOrders}</td>
                    <td>{data.conversion.placed}</td>
                    <td>{moneyAmount(refunds)}</td>
                    <td>{moneyAmount(revenue)}</td>
                  </tr>
                  <tr>
                    <td>{data.to}</td>
                    <td>{data.conversion.paid}</td>
                    <td>{data.conversion.placed - data.conversion.paid}</td>
                    <td>$0.00</td>
                    <td>{moneyAmount(netRevenue)}</td>
                  </tr>
                  <tr className="report-total-row">
                    <td>Total</td>
                    <td>{totalOrders}</td>
                    <td>{data.conversion.placed}</td>
                    <td>{moneyAmount(refunds)}</td>
                    <td>{moneyAmount(revenue)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="report-loading">No report data available.</div>
        )}
      </div>
    </>
  );
}

export default function AdminReportsPage() {
  return <AdminLayout><ReportsInner /></AdminLayout>;
}