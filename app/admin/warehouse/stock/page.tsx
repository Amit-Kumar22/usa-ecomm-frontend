'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, RefreshCw, Search } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import { useAuth } from '../../../../context/AuthContext';
import { formatDateTime, formatMoney } from '../../../../lib/payments';
import { formatDateOnly } from '../../../../lib/procurement';
import { errorStatus } from '../../../../lib/warehouse';
import { getWarehouseStock } from '../../../../services/warehouse.service';
import type { WarehouseStockBatch, WarehouseStockLookup } from '../../../../types/warehouse.types';

function shown(value: unknown): string {
  return value === undefined || value === null || value === '' ? '—' : String(value);
}

function expirySortValue(batch: WarehouseStockBatch): number {
  if (!batch.expiryDate) return Number.POSITIVE_INFINITY;
  const timestamp = Date.parse(batch.expiryDate);
  return Number.isNaN(timestamp) ? Number.POSITIVE_INFINITY : timestamp;
}

function badgeTone(value?: string | boolean | number | null): string {
  if (value === 'PASSED' || value === 'ACTIVE' || value === 'IN_STOCK' || value === true) return 'green';
  if (value === 'FAILED' || value === 'EXPIRED' || value === 'OUT_OF_STOCK' || value === false) return 'red';
  if (value === 'PENDING' || value === 'LOW_STOCK') return 'saffron';
  return 'gray';
}

function sellableTone(sellable?: boolean): string {
  if (sellable === true) return 'green';
  if (sellable === false) return 'red';
  return 'gray';
}

function sellableLabel(batch: WarehouseStockBatch): string {
  if (batch.sellable === true) return 'SELLABLE';
  if (batch.sellable === false) return 'NOT SELLABLE';
  return '—';
}

function WarehouseStockInner() {
  const { accessToken, logout } = useAuth();
  const [kind, setKind] = useState<'sku' | 'barcode'>('sku');
  const [query, setQuery] = useState('');
  const [applied, setApplied] = useState<{ sku?: string; barcode?: string } | null>(null);
  const [lookup, setLookup] = useState<WarehouseStockLookup | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    if (!applied) return;
    if (!accessToken) {
      setError('Please sign in again to view warehouse stock.');
      setLookup(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await getWarehouseStock(applied, accessToken);
      setLookup(result);
      if (!result.summary && result.batches.length === 0) {
        setError('No stock details were returned for that lookup.');
      }
    } catch (cause: unknown) {
      setLookup(null);
      const status = errorStatus(cause);
      if (status === 401) {
        setError('Your session has expired. Please sign in again.');
        logout();
      } else if (status === 403) {
        setError('Access denied. Viewing warehouse stock requires WAREHOUSE_STAFF, ADMIN or SUPER_ADMIN.');
      } else if (status === 404) {
        setError(`No warehouse stock was found for this ${applied.sku ? 'SKU' : 'barcode'}. Check the value and try again.`);
      } else {
        setError(cause instanceof Error ? cause.message : 'Failed to load warehouse stock.');
      }
    } finally {
      setLoading(false);
    }
  }, [accessToken, applied, logout]);

  useEffect(() => { void load(); }, [load, refreshKey]);

  useEffect(() => {
    const refresh = () => setRefreshKey((key) => key + 1);
    window.addEventListener('warehouse:inventory-changed', refresh);
    return () => window.removeEventListener('warehouse:inventory-changed', refresh);
  }, []);

  const search = (event: React.FormEvent) => {
    event.preventDefault();
    const value = query.trim();
    if (!value) {
      setError('Enter an SKU or barcode to search.');
      setLookup(null);
      setApplied(null);
      return;
    }
    setError('');
    setLookup(null);
    setApplied(kind === 'sku' ? { sku: value } : { barcode: value });
  };

  const summary = lookup?.summary ?? null;
  const batches = useMemo(() => (
    (lookup?.batches ?? [])
      .map((batch, index) => ({ batch, index }))
      .sort((left, right) => (
        expirySortValue(left.batch) - expirySortValue(right.batch) || left.index - right.index
      ))
      .map(({ batch }) => batch)
  ), [lookup?.batches]);

  return (
    <>
      <div className="warehouse-page-head">
        <div>
          <h1 className="page-title">Warehouse Stock</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Product stock totals and every batch sorted by FEFO; batches without expiry dates are listed last.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link className="btn ghost small" href="/admin/warehouse">Dashboard</Link>
          <button type="button" className="btn ghost small" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading || !applied}>
            <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
          </button>
        </div>
      </div>

      <form className="panel warehouse-stock-search" onSubmit={search}>
        <label className="field">Search by
          <select value={kind} onChange={(event) => setKind(event.target.value as 'sku' | 'barcode')}>
            <option value="sku">SKU</option>
            <option value="barcode">Barcode</option>
          </select>
        </label>
        <label className="field">SKU or barcode
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={kind === 'sku' ? 'Enter SKU' : 'Scan or enter barcode'} required />
        </label>
        <button type="submit" className="btn primary" disabled={loading}><Search size={16} /> Search</button>
      </form>

      {!loading && !error && !applied && (
        <div className="panel warehouse-empty-copy">Enter an SKU or barcode to load the latest warehouse stock and its batches.</div>
      )}
      {error && <div className="auth-error" role="alert" style={{ margin: '14px 0' }}><AlertCircle size={16} /> {error}</div>}
      {loading && <div className="panel warehouse-loading">Loading stock details…</div>}

      {!loading && lookup && (summary || batches.length > 0) && (
        <section className="panel warehouse-stock-result">
          <div className="panel-head">
            <div>
              <h3>{summary?.productName || batches[0]?.productName || 'Product stock'}</h3>
              <span className="muted">
                {summary?.sku || batches[0]?.sku || '—'}
                {summary?.variantName || batches[0]?.variantName ? ` · ${summary?.variantName || batches[0]?.variantName}` : ''}
                {summary?.variantId || batches[0]?.variantId ? ` · Variant ID ${summary?.variantId || batches[0]?.variantId}` : ''}
                {lookup.barcode ? ` · ${lookup.barcode}` : ''}
              </span>
            </div>
            {summary?.stockStatus && <span className={`badge ${badgeTone(summary.stockStatus)}`}>{summary.stockStatus}</span>}
          </div>

          {summary && (
            <div className="warehouse-stock-cards">
              {[
                ['On Hand', summary.onHand],
                ['Sellable', summary.sellable],
                ['Reserved', summary.reserved],
                ['Damaged', summary.damaged],
                ['Stock Status', summary.stockStatus],
                ['Next Expiry Date', formatDateOnly(summary.nextExpiry)],
                ['Low Stock Threshold', summary.lowStockThreshold],
              ].map(([label, value]) => (
                <div className="warehouse-stock-card" key={String(label)}>
                  <small>{label}</small>
                  <strong>{shown(value)}</strong>
                </div>
              ))}
            </div>
          )}

          <div className="panel-head" style={{ marginTop: 16 }}>
            <h3>Batch Details</h3>
            <span className="muted">{batches.length} batches · FEFO order</span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr>
                <th>Batch Number</th><th>Batch ID</th><th>Product</th><th>SKU</th><th>Variant</th><th>Variant ID</th>
                <th>Created</th><th>Manufactured</th><th>Expires</th><th>Days to Expiry</th><th>Received</th><th>Available</th>
                <th>Free</th><th>Reserved</th><th>Damaged</th><th>QC</th><th>QC Checked</th><th>QC Notes</th>
                <th>Sellable</th><th>Batch Status</th><th>Warehouse</th><th>Unit Cost</th>
              </tr></thead>
              <tbody>
                {batches.length === 0 ? (
                  <tr><td colSpan={22} className="muted" style={{ textAlign: 'center', padding: 28 }}>No batches were returned.</td></tr>
                ) : (
                  batches.map((batch: WarehouseStockBatch, batchIndex) => (
                    <tr key={batch.publicId || `${batch.batchNo ?? 'batch'}-${batchIndex}`}>
                      <td style={{ fontFamily: 'monospace' }}>{shown(batch.batchNo)}</td>
                      <td style={{ fontFamily: 'monospace' }}>{shown(batch.publicId)}</td>
                      <td>{shown(batch.productName || summary?.productName)}</td>
                      <td style={{ fontFamily: 'monospace' }}>{shown(batch.sku || summary?.sku)}</td>
                      <td>{shown(batch.variantName || summary?.variantName)}</td>
                      <td style={{ fontFamily: 'monospace' }}>{shown(batch.variantId || summary?.variantId)}</td>
                      <td>{formatDateTime(batch.createdAt)}</td>
                      <td>{formatDateOnly(batch.manufacturingDate)}</td>
                      <td>{formatDateOnly(batch.expiryDate)}</td>
                      <td>{batch.expiryDate ? shown(batch.daysToExpiry) : '—'}</td>
                      <td>{shown(batch.qtyReceived)}</td>
                      <td>{shown(batch.qtyAvailable)}</td>
                      <td>{shown(batch.qtyFree)}</td>
                      <td>{shown(batch.qtyReserved)}</td>
                      <td>{shown(batch.qtyDamaged)}</td>
                      <td><span className={`badge ${badgeTone(batch.qcStatus)}`}>{shown(batch.qcStatus)}</span></td>
                      <td>{formatDateTime(batch.qcCheckedAt)}</td>
                      <td title={batch.qcNotes || undefined}>{shown(batch.qcNotes)}</td>
                      <td><span className={`badge ${sellableTone(batch.sellable)}`}>{sellableLabel(batch)}</span></td>
                      <td><span className={`badge ${badgeTone(batch.status)}`}>{shown(batch.status)}</span></td>
                      <td>{shown(batch.warehouseCode)}</td>
                      <td>{formatMoney(batch.unitCost)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

export default function WarehouseStockPage() {
  return <AdminLayout requireWarehouse><WarehouseStockInner /></AdminLayout>;
}
