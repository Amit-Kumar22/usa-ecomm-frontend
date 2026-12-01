'use client';

import React, { useState } from 'react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { adminService } from '../../../services/admin.service';
import { useAuth } from '../../../context/AuthContext';
import { useAdminList } from '../../../hooks/useAdminList';

const STATUSES = ['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'];

function OrdersInner() {
  const { accessToken } = useAuth();
  const { rows, loading, error, reload } = useAdminList(adminService.orders, accessToken);
  const [query, setQuery] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<string | number | null>(null);

  const updateStatus = async (id: string | number, status: string) => {
    setBusy(id); setMsg('');
    try { await adminService.updateOrderStatus(id, status, accessToken); setMsg(`Order #${id} updated`); reload(); }
    catch (err: any) { setMsg(err?.message || 'Update failed'); }
    finally { setBusy(null); }
  };

  const filtered = rows.filter((o: any) => `${o.id} ${o.customerName ?? o.customerEmail ?? ''}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <>
      <h1 className="page-title">Orders</h1>
      <p className="page-sub">Track and manage order fulfilment.</p>
      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}
      {msg && <div className="auth-success" style={{ marginBottom: 16 }}>{msg}</div>}
      <div className="panel">
        <div className="panel-head">
          <h3>All orders ({rows.length})</h3>
          <div className="panel-actions"><input placeholder="Search order / customer..." value={query} onChange={(e) => setQuery(e.target.value)} /><button className="btn ghost small" onClick={reload}>Refresh</button></div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Date</th><th>Status</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={5} className="muted">Loading...</td></tr> :
                filtered.length === 0 ? <tr><td colSpan={5} className="muted">No orders.</td></tr> :
                filtered.map((o: any, i) => (
                  <tr key={o.id ?? i}>
                    <td>#{o.id ?? i}</td><td>{o.customerName ?? o.customerEmail ?? '—'}</td>
                    <td>${Number(o.total ?? 0).toFixed(2)}</td>
                    <td>{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : '—'}</td>
                    <td>
                      <select className="status-select" value={o.status ?? 'PENDING'} disabled={busy === o.id} onChange={(e) => updateStatus(o.id, e.target.value)}>
                        {STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export default function AdminOrdersPage() {
  return <AdminLayout><OrdersInner /></AdminLayout>;
}