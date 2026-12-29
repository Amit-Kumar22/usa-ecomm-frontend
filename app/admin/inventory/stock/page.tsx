'use client';

import React, { useCallback, useEffect, useState } from 'react';
import PageSummary from '../../../../components/admin/PageSummary';
import { Download, Edit3, Search } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import AdminRowActions from '../../../../components/admin/AdminRowActions';
import { useAuth } from '../../../../context/AuthContext';
import { stockService } from '../../../../services/inventory/stock.service';
import type { InventoryStockItem } from '../../../../types/inventory.types';

function StockOverviewInner() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<InventoryStockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [thresholdTarget, setThresholdTarget] = useState<InventoryStockItem | null>(null);
  const [thresholdValue, setThresholdValue] = useState('');
  const [savingThreshold, setSavingThreshold] = useState(false);
  const [thresholdError, setThresholdError] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const res = await stockService.list(
        { q: debouncedQuery, lowStock: lowStockOnly, page, size },
        accessToken,
      );
      setRows(res?.content ?? []);
      setTotalElements(res?.totalElements ?? 0);
      setTotalPages(res?.totalPages ?? 0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load stock');
    } finally {
      setLoading(false);
    }
  }, [accessToken, debouncedQuery, lowStockOnly, page, size]);

  useEffect(() => {
    load();
  }, [load]);

  const openThreshold = (item: InventoryStockItem) => {
    setThresholdTarget(item);
    setThresholdValue(item.lowStockThreshold !== undefined ? String(item.lowStockThreshold) : '');
    setThresholdError('');
  };

  const saveThreshold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!thresholdTarget || savingThreshold) return;
    const val = Number(thresholdValue);
    if (!Number.isFinite(val) || val < 0) {
      setThresholdError('Threshold must be a non-negative number.');
      return;
    }
    setSavingThreshold(true);
    setThresholdError('');
    try {
      await stockService.updateThreshold(thresholdTarget.variantId, { lowStockThreshold: val }, accessToken);
      setThresholdTarget(null);
      showToast('Low-stock threshold updated.');
      load();
    } catch (err: unknown) {
      setThresholdError(err instanceof Error ? err.message : 'Failed to update threshold');
    } finally {
      setSavingThreshold(false);
    }
  };

  const handleExport = async () => {
    try {
      const blob = await stockService.exportStock(accessToken);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'stock-export.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Stock exported.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const statusBadge = (status: string) => {
    const s = status || '';
    const cls = s === 'OUT_OF_STOCK' ? 'red' : s === 'LOW_STOCK' ? 'saffron' : 'green';
    return <span className={`badge ${cls}`}>{s || '—'}</span>;
  };

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 className="page-title">Stock Overview</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>On-hand, reserved, sellable, and damaged stock by variant.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn primary" onClick={handleExport}>
            <Download size={16} /> Export Stock
          </button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}
      {toast && <div className="auth-success" style={{ marginBottom: 16 }}>{toast}</div>}

      <div className="panel">
        <div className="panel-head">
          <h3>Stock ({totalElements})</h3>
          <div className="panel-actions" style={{ gap: 8 }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, color: 'var(--muted)' }} />
              <input
                placeholder="Search product or SKU..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{ paddingLeft: 30, minWidth: 210 }}
              />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => {
                  setLowStockOnly(e.target.checked);
                  setPage(0);
                }}
              />
              Low stock only
            </label>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Variant</th>
                <th>On Hand</th>
                <th>Reserved</th>
                <th>Sellable</th>
                <th>Damaged</th>
                <th>Threshold</th>
                <th>Next Expiry</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={11} className="muted" style={{ textAlign: 'center', padding: 28 }}>Loading stock...</td></tr>
              ) : error && rows.length === 0 ? (
                <tr><td colSpan={11} className="muted" style={{ textAlign: 'center', padding: 32 }}>Stock could not be loaded.</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={11} className="muted" style={{ textAlign: 'center', padding: 32 }}>No stock records.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.variantId}>
                    <td style={{ fontWeight: 600 }}>{r.productName}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{r.sku}</td>
                    <td>{r.variantName || '—'}</td>
                    <td>{r.onHand}</td>
                    <td>{r.reserved}</td>
                    <td>{r.sellable}</td>
                    <td>{r.damaged}</td>
                    <td>{r.lowStockThreshold ?? '—'}</td>
                    <td>{r.nextExpiry ? new Date(r.nextExpiry).toLocaleDateString() : '—'}</td>
                    <td>{statusBadge(r.stockStatus)}</td>
                    <td>
                      <AdminRowActions
                        menuLabel={`More actions for ${r.productName || r.sku || 'stock item'}`}
                        items={[
                          { label: 'Edit threshold', icon: <Edit3 size={14} />, onClick: () => openThreshold(r) },
                        ]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--muted)' }}>
          <div><PageSummary loading={loading} total={totalElements} error={error}>Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({totalElements} total)</PageSummary></div>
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

      {thresholdTarget && (
        <div className="modal-backdrop" onClick={() => !savingThreshold && setThresholdTarget(null)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={saveThreshold} style={{ maxWidth: 420 }}>
            <h3>Edit Low-Stock Threshold</h3>
            <p className="muted" style={{ marginBottom: 12 }}>{thresholdTarget.productName} ({thresholdTarget.sku})</p>
            {thresholdError && <div className="auth-error" style={{ marginBottom: 12 }}>{thresholdError}</div>}
            <label className="field">
              Low Stock Threshold
              <input
                type="number"
                min="0"
                value={thresholdValue}
                onChange={(e) => setThresholdValue(e.target.value)}
                required
              />
            </label>
            <div className="modal-actions">
              <button data-modal-close type="button" className="btn ghost" onClick={() => setThresholdTarget(null)} disabled={savingThreshold}>Cancel</button>
              <button type="submit" className="btn primary" disabled={savingThreshold}>{savingThreshold ? 'Saving...' : 'Save'}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

export default function AdminStockOverviewPage() {
  return (
    <AdminLayout>
      <StockOverviewInner />
    </AdminLayout>
  );
}
