'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, RefreshCw, Search } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import { useAuth } from '../../../../context/AuthContext';
import { getWarehouseStock } from '../../../../services/warehouse.service';
import type { WarehouseStockBatch, WarehouseStockLookupResult, WarehouseStockSummary } from '../../../../types/warehouse.types';

function isSummary(value: unknown): value is WarehouseStockSummary {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function summariesFromResult(result: WarehouseStockLookupResult): WarehouseStockSummary[] {
  if (Array.isArray(result)) return result;
  if ('content' in result && Array.isArray(result.content)) return result.content;
  return isSummary(result) ? [result] : [];
}

function shown(value: unknown): string {
  return value === undefined || value === null || value === '' ? '—' : String(value);
}

function dateLabel(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function badgeTone(value?: string | boolean | number): string {
  if (value === 'PASSED' || value === 'ACTIVE' || value === 'SELLABLE' || value === true) return 'green';
  if (value === 'FAILED' || value === 'EXPIRED' || value === false) return 'red';
  if (value === 'PENDING' || value === 'NOT_SELLABLE') return 'saffron';
  return 'gray';
}

function WarehouseStockInner() {
  const { accessToken } = useAuth();
  const [kind, setKind] = useState<'sku' | 'barcode'>('sku');
  const [query, setQuery] = useState('');
  const [applied, setApplied] = useState<{ sku?: string; barcode?: string } | null>(null);
  const [rows, setRows] = useState<WarehouseStockSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    if (!applied) return;
    if (!accessToken) {
      setError('Please sign in again to view warehouse stock.');
      setRows([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await getWarehouseStock(applied, accessToken);
      setRows(summariesFromResult(result));
      if (summariesFromResult(result).length === 0) setError('No stock details were returned for that lookup.');
    } catch (cause: unknown) {
      setRows([]);
      const status = cause && typeof cause === 'object' && 'status' in cause
        ? Number((cause as { status?: unknown }).status)
        : undefined;
      if (status === 404) {
        setError(`No warehouse stock was found for this ${applied.sku ? 'SKU' : 'barcode'}. Check the value and try again.`);
      } else {
        setError(cause instanceof Error ? cause.message : 'Failed to load warehouse stock.');
      }
    } finally {
      setLoading(false);
    }
  }, [accessToken, applied]);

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
      setRows([]);
      setApplied(null);
      return;
    }
    setError('');
    setApplied(kind === 'sku' ? { sku: value } : { barcode: value });
  };

  return (
    <>
      <div className="warehouse-page-head">
        <div>
          <h1 className="page-title">Warehouse Stock</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Product stock and backend-ordered FEFO batches.</p>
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
      {!loading && rows.map((stock, stockIndex) => {
        const totalOnHand = stock.totalOnHand ?? stock.onHand;
        const totalSellable = stock.totalSellable ?? stock.sellable;
        const reserved = stock.reservedStock ?? stock.reserved;
        const damaged = stock.damagedStock ?? stock.damaged;
        const batches = stock.batches ?? [];
        return (
          <section className="panel warehouse-stock-result" key={`${stock.variantId || stock.sku || stock.barcode || 'stock'}-${stockIndex}`}>
            <div className="panel-head">
              <div><h3>{stock.productName || 'Product stock'}</h3><span className="muted">{stock.sku || '—'}{stock.variantName ? ` · ${stock.variantName}` : ''}{stock.barcode ? ` · ${stock.barcode}` : ''}</span></div>
              <span className={`badge ${badgeTone(stock.stockStatus)}`}>{shown(stock.stockStatus)}</span>
            </div>
            <div className="warehouse-stock-cards">
              {[
                ['Total On Hand', totalOnHand],
                ['Total Sellable', totalSellable],
                ['Reserved Stock', reserved],
                ['Damaged Stock', damaged],
                ['Stock Status', stock.stockStatus],
                ['Next Expiry Date', dateLabel(stock.nextExpiry)],
                ['Low Stock Threshold', stock.lowStockThreshold],
              ].map(([label, value]) => <div className="warehouse-stock-card" key={String(label)}><small>{label}</small><strong>{shown(value)}</strong></div>)}
            </div>
            <div className="panel-head" style={{ marginTop: 16 }}><h3>Batch Details</h3><span className="muted">{batches.length} batches</span></div>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr>
                  <th>Batch Number</th><th>Product</th><th>SKU</th><th>Variant</th><th>Manufactured</th><th>Expires</th>
                  <th>Days to Expiry</th><th>Received</th><th>Available</th><th>Free</th><th>Reserved</th><th>Damaged</th>
                  <th>QC</th><th>Sellable</th><th>Batch Status</th><th>Warehouse</th><th>Unit Cost</th>
                </tr></thead>
                <tbody>
                  {batches.length === 0 ? <tr><td colSpan={17} className="muted" style={{ textAlign: 'center', padding: 28 }}>No batches were returned.</td></tr>
                    : batches.map((batch: WarehouseStockBatch, batchIndex) => {
                      const sellableLabel = batch.sellableStatus
                        || (typeof batch.sellable === 'boolean'
                          ? batch.sellable ? 'SELLABLE' : 'NOT SELLABLE'
                          : batch.qcStatus === 'PASSED' ? 'SELLABLE' : 'NOT SELLABLE');
                      return <tr key={batch.publicId || batch.batchId || `${batch.batchNo}-${batchIndex}`}>
                        <td style={{ fontFamily: 'monospace' }}>{shown(batch.batchNo)}</td>
                        <td>{batch.productName || stock.productName || '—'}</td>
                        <td style={{ fontFamily: 'monospace' }}>{batch.sku || stock.sku || '—'}</td>
                        <td>{batch.variantName || stock.variantName || '—'}</td>
                        <td>{dateLabel(batch.manufacturingDate)}</td><td>{dateLabel(batch.expiryDate)}</td>
                        <td>{shown(batch.daysToExpiry)}</td><td>{shown(batch.qtyReceived)}</td><td>{shown(batch.qtyAvailable)}</td>
                        <td>{shown(batch.qtyFree)}</td><td>{shown(batch.qtyReserved)}</td><td>{shown(batch.qtyDamaged)}</td>
                        <td><span className={`badge ${badgeTone(batch.qcStatus)}`}>{shown(batch.qcStatus)}</span></td>
                        <td><span className={`badge ${badgeTone(sellableLabel)}`}>{shown(sellableLabel)}</span></td>
                        <td><span className={`badge ${badgeTone(batch.status)}`}>{shown(batch.status)}</span></td>
                        <td>{shown(batch.warehouseCode)}</td><td>{shown(batch.unitCost)}</td>
                      </tr>;
                    })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </>
  );
}

export default function WarehouseStockPage() {
  return <AdminLayout requireWarehouse><WarehouseStockInner /></AdminLayout>;
}
