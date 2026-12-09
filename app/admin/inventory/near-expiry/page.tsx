'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import { useAuth } from '../../../../context/AuthContext';
import { nearExpiryService } from '../../../../services/inventory/near-expiry.service';
import type { InventoryBatch } from '../../../../types/inventory.types';

function NearExpiryInner() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<InventoryBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [days, setDays] = useState(30);
  const [debouncedDays, setDebouncedDays] = useState(30);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(50);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedDays(days);
      setPage(0);
    }, 400);
    return () => clearTimeout(t);
  }, [days]);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const res = await nearExpiryService.list(
        { days: debouncedDays, page, size },
        accessToken,
      );
      setRows(res?.content ?? []);
      setTotalElements(res?.totalElements ?? 0);
      setTotalPages(res?.totalPages ?? 0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load near-expiry batches');
    } finally {
      setLoading(false);
    }
  }, [accessToken, debouncedDays, page, size]);

  useEffect(() => {
    load();
  }, [load]);

  const critical = (b: InventoryBatch) => {
    const d = b.daysToExpiry ?? (b.expiryDate ? Math.ceil((new Date(b.expiryDate).getTime() - Date.now()) / 86400000) : 999);
    return d <= 7;
  };

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 className="page-title">Near Expiry</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Batches approaching expiry within the selected window.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Link href="/admin/inventory" className="btn ghost small">
            <ArrowLeft size={14} /> Back to Inventory
          </Link>
          <label style={{ fontSize: 13, fontWeight: 600 }}>Expiry window (days)</label>
          <input
            type="number"
            min="1"
            value={days}
            onChange={(e) => setDays(Number(e.target.value) || 1)}
            style={{ width: 80, border: '1px solid var(--line)', borderRadius: 8, padding: '6px 10px' }}
          />
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}
      {toast && <div className="auth-success" style={{ marginBottom: 16 }}>{toast}</div>}

      <div className="panel">
        <div className="panel-head">
          <h3>Near-Expiry Batches ({totalElements})</h3>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Batch No</th>
                <th>Warehouse</th>
                <th>Expiry Date</th>
                <th>Days Remaining</th>
                <th>Available Qty</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 28 }}>Loading near-expiry batches...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 32 }}>No batches approaching expiry.</td></tr>
              ) : (
                rows.map((b) => (
                  <tr key={b.publicId} style={critical(b) ? { background: '#fdecec' } : { background: '#fff7ed' }}>
                    <td style={{ fontWeight: 600 }}>{b.productName || '—'}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{b.sku || '—'}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{b.batchNo}</td>
                    <td>{b.warehouseCode || '—'}</td>
                    <td>{b.expiryDate ? new Date(b.expiryDate).toLocaleDateString() : '—'}</td>
                    <td>
                      <span className={`badge ${critical(b) ? 'red' : 'saffron'}`}>
                        {b.daysToExpiry ?? '—'}
                      </span>
                    </td>
                    <td>{b.qtyAvailable ?? 0}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--muted)' }}>
          <div>Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({totalElements} total)</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(0); }} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '6px 10px' }}>
              <option value={10}>10 / page</option>
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
            </select>
            <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => setPage(page - 1)}>Prev</button>
            <button type="button" className="btn ghost small" disabled={page + 1 >= totalPages || loading} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </div>
    </>
  );
}

export default function AdminNearExpiryPage() {
  return (
    <AdminLayout>
      <NearExpiryInner />
    </AdminLayout>
  );
}
