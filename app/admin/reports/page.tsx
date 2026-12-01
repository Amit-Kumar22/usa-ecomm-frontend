'use client';

import React from 'react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { adminService } from '../../../services/admin.service';
import { useAuth } from '../../../context/AuthContext';
import { useAdminList } from '../../../hooks/useAdminList';

function ReportsInner() {
  const { accessToken } = useAuth();
  const { rows, loading, error } = useAdminList(adminService.reports, accessToken);

  return (
    <>
      <h1 className="page-title">Reports</h1>
      <p className="page-sub">Sales, product, inventory, order and revenue reports.</p>
      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}
      <div className="panel">
        <div className="panel-head">
          <h3>Available reports</h3>
          <button className="btn ghost small" disabled title="Excel export requires a backend export endpoint">Export Excel</button>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Report</th><th>Value</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={2} className="muted">Loading...</td></tr> :
                rows.length === 0 ? <tr><td colSpan={2} className="muted">Reports API pending backend integration. Excel export will be enabled once an export endpoint is available.</td></tr> :
                rows.map((r: any, i) => (
                  <tr key={r.id ?? i}><td>{r.label ?? r.name ?? r.type ?? `Report ${i + 1}`}</td><td>{r.value ?? r.total ?? '—'}</td></tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export default function AdminReportsPage() {
  return <AdminLayout><ReportsInner /></AdminLayout>;
}