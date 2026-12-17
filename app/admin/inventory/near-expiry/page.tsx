'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import { useAuth } from '../../../../context/AuthContext';
import { formatMoney } from '../../../../lib/payments';
import {
  daysToExpiryTone,
  formatDaysToExpiry,
  formatExpiryDate,
  formatQty,
  inventoryErrorMessage,
  qcTone,
} from '../../../../lib/inventory-batches';
import { nearExpiryService } from '../../../../services/inventory/near-expiry.service';
import type { InventoryBatch } from '../../../../types/inventory.types';

const MAX_DAYS = 365; // API limit for `days`

function NearExpiryInner() {
  const { accessToken, logout } = useAuth();
  const [rows, setRows] = useState<InventoryBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  // Empty = let the server use its configured window (the `days` param is omitted).
  const [daysInput, setDaysInput] = useState('');
  const [days, setDays] = useState<number | undefined>(undefined);
  const [daysError, setDaysError] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(50);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      const raw = daysInput.trim();
      if (!raw) {
        setDaysError('');
        if (days !== undefined) { setDays(undefined); setPage(0); }
        return;
      }
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 1 || n > MAX_DAYS) {
        setDaysError(`Enter a whole number of days from 1 to ${MAX_DAYS}.`);
        return;
      }
      setDaysError('');
      if (n !== days) { setDays(n); setPage(0); }
    }, 400);
    return () => clearTimeout(t);
  }, [daysInput, days]);

  const requestId = useRef(0);
  const load = useCallback(async () => {
    const id = ++requestId.current;
    if (!accessToken) {
      setLoading(false);
      setRows([]);
      setError('Your session has expired. Please sign in again.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await nearExpiryService.list({ days, page, size }, accessToken);
      if (id !== requestId.current) return;
      const content = Array.isArray(res?.content) ? res.content : [];
      const pages = res?.totalPages ?? 0;
      if (content.length === 0 && page > 0 && page >= pages) {
        setPage(Math.max(0, pages - 1));
        return;
      }
      setRows(content);
      setTotalElements(res?.totalElements ?? content.length);
      setTotalPages(pages);
    } catch (err: unknown) {
      if (id !== requestId.current) return;
      const { message, unauthenticated } = inventoryErrorMessage(err, 'near-expiry batches');
      setRows([]);
      setTotalElements(0);
      setTotalPages(0);
      setError(message);
      if (unauthenticated) logout();
    } finally {
      if (id === requestId.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, days, page, size, reloadKey, logout]);

  useEffect(() => {
    load();
  }, [load]);

  const critical = (b: InventoryBatch) => typeof b.daysToExpiry === 'number' && b.daysToExpiry <= 7;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 className="page-title">Near Expiry</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Batches approaching expiry within the selected window.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Link href="/admin/inventory" className="btn ghost small">
            <ArrowLeft size={14} /> Back to Inventory
          </Link>
          <button type="button" className="btn ghost small" onClick={() => setReloadKey((k) => k + 1)} disabled={loading}>
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="auth-error" role="alert" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span>{error}</span>
          <button type="button" className="btn ghost small" onClick={() => setReloadKey((k) => k + 1)} disabled={loading}>Try again</button>
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <h3>Near-Expiry Batches ({totalElements.toLocaleString()})</h3>
        </div>
        <div className="batch-filters" role="search" aria-label="Near-expiry window">
          <label className="batch-filter">
            <span>Expiring within (days)</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_DAYS}
              step={1}
              placeholder="Default"
              value={daysInput}
              onChange={(e) => setDaysInput(e.target.value)}
              aria-label="Expiring within days"
              aria-invalid={Boolean(daysError)}
            />
          </label>
          <p className="batch-filter-hint">
            {daysError
              ? <span className="batch-filter-error" role="alert">{daysError}</span>
              : days === undefined
                ? 'Using the server’s default window. Active batches with stock only.'
                : `Active batches with stock expiring within ${days} day${days === 1 ? '' : 's'}.`}
          </p>
          {daysInput && (
            <button type="button" className="btn ghost small batch-filter-clear" onClick={() => setDaysInput('')}>
              Use default
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product / Variant</th>
                <th>SKU</th>
                <th>Batch No</th>
                <th>Warehouse</th>
                <th>Expiry Date</th>
                <th>Days to expiry</th>
                <th className="text-right" title="Available (good stock incl. reserved)">Avail</th>
                <th className="text-right">Reserved</th>
                <th className="text-right" title="Free = available − reserved">Free</th>
                <th className="text-right">Unit cost</th>
                <th>QC</th>
                <th>Sellable</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={12} className="muted" style={{ textAlign: 'center', padding: 28 }}>Loading near-expiry batches...</td></tr>
              ) : error ? (
                <tr><td colSpan={12} className="muted" style={{ textAlign: 'center', padding: 32 }}>Near-expiry batches could not be loaded.</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={12} className="muted" style={{ textAlign: 'center', padding: 32 }}>No active batches with stock expire in this window.</td></tr>
              ) : (
                rows.map((b) => (
                  <tr key={b.publicId} className="batch-row" style={critical(b) ? { background: '#fdecec' } : { background: '#fff7ed' }}>
                    <td className="batch-product">
                      <b>{b.productName || '—'}</b>
                      {b.variantName && <small>{b.variantName}</small>}
                    </td>
                    <td className="batch-mono">{b.sku || '—'}</td>
                    <td className="batch-mono">{b.batchNo || '—'}</td>
                    <td>{b.warehouseCode || '—'}</td>
                    <td className={`batch-nowrap${b.expiryDate ? '' : ' muted'}`}>{formatExpiryDate(b.expiryDate)}</td>
                    <td><span className={`badge ${daysToExpiryTone(b.daysToExpiry)}`}>{formatDaysToExpiry(b.daysToExpiry)}</span></td>
                    <td className="text-right">{formatQty(b.qtyAvailable)}</td>
                    <td className="text-right">{formatQty(b.qtyReserved)}</td>
                    <td className="text-right"><b>{formatQty(b.qtyFree)}</b></td>
                    <td className="text-right batch-nowrap">{formatMoney(b.unitCost)}</td>
                    <td><span className={`badge ${qcTone(b.qcStatus)}`}>{b.qcStatus || '—'}</span></td>
                    <td>
                      {b.sellable === undefined || b.sellable === null
                        ? <span className="muted">—</span>
                        : <span className={`badge ${b.sellable ? 'green' : 'saffron'}`}>{b.sellable ? 'Sellable' : 'Not sellable'}</span>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--muted)' }}>
          <div>Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({totalElements.toLocaleString()} total)</div>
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
