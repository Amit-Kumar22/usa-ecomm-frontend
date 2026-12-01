'use client';

import React, { useState } from 'react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { adminService } from '../../../services/admin.service';
import { useAuth } from '../../../context/AuthContext';
import { useAdminList } from '../../../hooks/useAdminList';

function CustomersInner() {
  const { accessToken } = useAuth();
  const { rows, loading, error } = useAdminList(adminService.customers, accessToken);
  const [query, setQuery] = useState('');

  const filtered = rows.filter((c: any) => `${c.fullName ?? ''} ${c.email ?? ''} ${c.phone ?? ''}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <>
      <h1 className="page-title">Customers</h1>
      <p className="page-sub">View and search registered customers.</p>
      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}
      <div className="panel">
        <div className="panel-head">
          <h3>All customers ({rows.length})</h3>
          <div className="panel-actions"><input placeholder="Search name / email / phone..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th><th>Orders</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={5} className="muted">Loading...</td></tr> :
                filtered.length === 0 ? <tr><td colSpan={5} className="muted">No customers.</td></tr> :
                filtered.map((c: any, i) => (
                  <tr key={c.id ?? i}>
                    <td>{c.fullName ?? c.name ?? '—'}</td><td>{c.email ?? '—'}</td><td>{c.phone ?? '—'}</td>
                    <td>{c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '—'}</td><td>{c.orderCount ?? c.orders ?? '—'}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export default function AdminCustomersPage() {
  return <AdminLayout><CustomersInner /></AdminLayout>;
}