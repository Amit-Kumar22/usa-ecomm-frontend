'use client';

import React from 'react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { adminService } from '../../../services/admin.service';
import { useAuth } from '../../../context/AuthContext';
import { useAdminList } from '../../../hooks/useAdminList';

function SuppliersInner() {
  const { accessToken } = useAuth();
  const { rows, loading, error } = useAdminList(adminService.suppliers, accessToken);

  return (
    <>
      <h1 className="page-title">Suppliers</h1>
      <p className="page-sub">Supplier and purchasing directory.</p>
      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}
      <div className="panel">
        <div className="panel-head"><h3>All suppliers ({rows.length})</h3></div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Email</th><th>Phone</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={3} className="muted">Loading...</td></tr> :
                rows.length === 0 ? <tr><td colSpan={3} className="muted">Supplier API pending backend integration.</td></tr> :
                rows.map((s: any, i) => (
                  <tr key={s.id ?? i}><td>{s.name ?? '—'}</td><td>{s.email ?? '—'}</td><td>{s.phone ?? '—'}</td></tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export default function AdminSuppliersPage() {
  return <AdminLayout><SuppliersInner /></AdminLayout>;
}