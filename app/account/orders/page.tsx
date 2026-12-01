'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { accountService } from '../../../services/account.service';

interface Order { id: string | number; status?: string; total?: number; createdAt?: string; items?: unknown[]; [k: string]: unknown; }

const statusBadge = (s?: string) => {
  const v = (s || '').toLowerCase();
  const cls = v.includes('deliver') ? 'green' : v.includes('cancel') || v.includes('fail') ? 'red' : v.includes('ship') || v.includes('process') ? 'saffron' : '';
  return <span className={`badge ${cls}`}>{s || '—'}</span>;
};

export default function OrdersPage() {
  const { accessToken } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | number | null>(null);

  useEffect(() => {
    setLoading(true);
    accountService.orders(accessToken)
      .then((raw: any) => setOrders(raw?.data ?? raw ?? []))
      .catch(() => setError('Order API pending backend integration'))
      .finally(() => setLoading(false));
  }, [accessToken]);

  return (
    <div className="account-card">
      <h2>My Orders</h2>
      {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}
      {loading ? <p className="muted">Loading...</p> : orders.length === 0 ? (
        <div className="empty-state"><p>No orders yet.</p></div>
      ) : (
        <div className="data-list">
          {orders.map((o) => (
            <div key={o.id}>
              <div className="data-row" onClick={() => setOpen(open === o.id ? null : o.id)} style={{ cursor: 'pointer' }}>
                <div><b>Order #{o.id}</b><small>{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ''}</small></div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>{statusBadge(o.status)}<b>${Number(o.total || 0).toFixed(2)}</b></div>
              </div>
              {open === o.id && (
                <div className="panel" style={{ marginTop: 8 }}>
                  <p className="muted">Order details and tracking will appear here once the order API is connected.</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}