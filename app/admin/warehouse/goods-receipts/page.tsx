'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Plus, RefreshCw, Trash2 } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import { useAuth } from '../../../../context/AuthContext';
import { createWarehouseGoodsReceipt, getWarehousePurchaseOrderById, getWarehousePurchaseOrders, refreshWarehouseStockForSkus } from '../../../../services/warehouse.service';
import type { PurchaseOrder } from '../../../../types/procurement.types';
import type { WarehouseGoodsReceipt, WarehouseGoodsReceiptLineRequest } from '../../../../types/warehouse.types';

type ReceiptLineForm = WarehouseGoodsReceiptLineRequest & { key: number };

function emptyLine(key: number): ReceiptLineForm {
  return { key, batchNo: '', expiryDate: '', manufacturingDate: '', purchaseOrderItemId: '', quantity: 1 };
}

function GoodsReceiptsInner() {
  const { accessToken } = useAuth();
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [purchaseOrderId, setPurchaseOrderId] = useState('');
  const [order, setOrder] = useState<PurchaseOrder | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [lines, setLines] = useState<ReceiptLineForm[]>([emptyLine(0)]);
  const [nextKey, setNextKey] = useState(1);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<WarehouseGoodsReceipt | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadOrders = useCallback(async () => {
    if (!accessToken) {
      setOrders([]);
      setOrdersLoading(false);
      setOrdersError('Please sign in again to create a goods receipt.');
      return;
    }
    setOrdersLoading(true);
    setOrdersError('');
    try {
      const result = await getWarehousePurchaseOrders({ page: 0, size: 100 }, accessToken);
      setOrders(result.content);
    } catch (cause: unknown) {
      setOrdersError(cause instanceof Error ? cause.message : 'Failed to load purchase orders.');
    } finally {
      setOrdersLoading(false);
    }
  }, [accessToken]);

  useEffect(() => { void loadOrders(); }, [loadOrders, refreshKey]);

  useEffect(() => {
    if (!purchaseOrderId || !accessToken) {
      setOrder(null);
      setDetailError('');
      setDetailLoading(false);
      return;
    }
    const controller = new AbortController();
    let active = true;
    setDetailLoading(true);
    setDetailError('');
    setOrder(null);
    getWarehousePurchaseOrderById(purchaseOrderId, accessToken, controller.signal)
      .then((result) => { if (active) setOrder(result); })
      .catch((cause: unknown) => {
        if (active && !controller.signal.aborted) {
          setDetailError(cause instanceof Error ? cause.message : 'Failed to load purchase order items.');
        }
      })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [purchaseOrderId, accessToken]);

  const availableItems = useMemo(
    () => (order?.items ?? []).filter((item) => Boolean(item.publicId) && (item.qtyRemaining == null || item.qtyRemaining > 0)),
    [order],
  );
  const availableOrders = useMemo(
    () => orders.filter((candidate) => ['SENT', 'PARTIALLY_RECEIVED'].includes(candidate.status)),
    [orders],
  );
  const canSubmit = Boolean(
    purchaseOrderId
    && order
    && !detailLoading
    && lines.length > 0
    && lines.every((line) => (
      line.batchNo.trim()
      && line.purchaseOrderItemId
      && line.manufacturingDate
      && line.expiryDate
      && Number.isInteger(line.quantity)
      && line.quantity > 0
      && new Date(line.expiryDate) > new Date(line.manufacturingDate)
    )),
  ) && (() => {
    const quantitiesByItem = new Map<string, number>();
    lines.forEach((line) => quantitiesByItem.set(
      line.purchaseOrderItemId,
      (quantitiesByItem.get(line.purchaseOrderItemId) ?? 0) + line.quantity,
    ));
    return Array.from(quantitiesByItem.entries()).every(([itemId, quantity]) => {
      const remaining = order?.items?.find((item) => item.publicId === itemId)?.qtyRemaining;
      return remaining == null || quantity <= remaining;
    });
  })();

  const updateLine = (key: number, patch: Partial<ReceiptLineForm>) => {
    setLines((current) => current.map((line) => line.key === key ? { ...line, ...patch } : line));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!canSubmit || !accessToken) {
      setError('Complete every receipt line with a valid quantity and purchase order item.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        purchaseOrderId,
        notes: notes.trim(),
        lines: lines.map(({ key: _key, ...line }) => ({
          ...line,
          batchNo: line.batchNo.trim(),
        })),
      };
      const result = await createWarehouseGoodsReceipt(payload, accessToken);
      setReceipt(result);
      setLines([emptyLine(nextKey)]);
      setNextKey((key) => key + 1);
      setNotes('');
      setRefreshKey((key) => key + 1);
      const receivedSkus = lines.map((line) => (
        order?.items?.find((item) => item.publicId === line.purchaseOrderItemId)?.sku || ''
      ));
      let stockRefreshError = '';
      try {
        await refreshWarehouseStockForSkus(receivedSkus, accessToken);
      } catch (refreshError: unknown) {
        stockRefreshError = refreshError instanceof Error ? refreshError.message : 'stock refresh failed';
      }
      window.dispatchEvent(new Event('warehouse:inventory-changed'));
      try {
        const updated = await getWarehousePurchaseOrderById(purchaseOrderId, accessToken);
        setOrder(updated);
      } catch (refreshError: unknown) {
        setError(`Goods receipt was created, but the purchase order could not be refreshed: ${refreshError instanceof Error ? refreshError.message : 'refresh failed'}`);
      }
      if (stockRefreshError) {
        setError((current) => `${current ? `${current} ` : ''}Goods receipt was created, but stock could not be refreshed: ${stockRefreshError}`);
      }
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Failed to create goods receipt.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="warehouse-page-head">
        <div>
          <h1 className="page-title">Goods Receipts</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Receive purchase order items into separate QC-pending batches.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link className="btn ghost small" href="/admin/warehouse">Dashboard</Link>
          <button type="button" className="btn ghost small" onClick={() => setRefreshKey((key) => key + 1)} disabled={ordersLoading}>
            <RefreshCw size={14} className={ordersLoading ? 'spin' : undefined} /> Refresh orders
          </button>
        </div>
      </div>

      {(ordersError || error) && <div className="auth-error" role="alert" style={{ marginBottom: 14 }}><AlertCircle size={16} /> {error || ordersError}</div>}
      {receipt && (
        <div className="auth-success" role="status" style={{ marginBottom: 14 }}>
          Goods receipt created{receipt.grnNumber ? `: ${receipt.grnNumber}` : ''}.
          {receipt.publicId ? ` Receipt ID: ${receipt.publicId}.` : ''}
          {receipt.receivedAt ? ` Received: ${new Date(receipt.receivedAt).toLocaleString()}.` : ''}
        </div>
      )}

      <form className="panel" onSubmit={submit}>
        <div className="panel-head"><h3>New Goods Receipt</h3></div>
        <label className="field">
          Purchase Order *
          <select
            required
            value={purchaseOrderId}
            onChange={(event) => {
              setPurchaseOrderId(event.target.value);
              setReceipt(null);
              setError('');
              setLines([emptyLine(nextKey)]);
              setNextKey((key) => key + 1);
            }}
            disabled={ordersLoading || submitting}
          >
            <option value="">{ordersLoading ? 'Loading purchase orders…' : 'Select a purchase order'}</option>
            {availableOrders.map((candidate) => (
              <option key={candidate.publicId} value={candidate.publicId}>
                {candidate.poNumber} · {candidate.supplierName || candidate.supplier?.name || candidate.supplierId} · {candidate.status}
              </option>
            ))}
            {availableOrders.length === 0 && !ordersLoading && <option value="" disabled>No purchase orders are ready to receive</option>}
          </select>
        </label>

        {detailError && <div className="auth-error" role="alert" style={{ margin: '12px 0' }}>{detailError}</div>}
        {detailLoading && <p className="muted">Loading purchase order items…</p>}
        {order && (
          <div className="warehouse-receipt-order-summary">
            <strong>{order.poNumber}</strong>
            <span>Supplier: {order.supplierName || order.supplier?.name || order.supplierId}</span>
            <span>Status: {order.status}</span>
            <span>Warehouse: {order.warehouseCode || '—'}</span>
          </div>
        )}

        {order && lines.map((line, index) => {
          const selectedItem = order.items?.find((item) => item.publicId === line.purchaseOrderItemId);
          const overRemaining = selectedItem?.qtyRemaining != null && line.quantity > selectedItem.qtyRemaining;
          return (
            <fieldset className="warehouse-receipt-line" key={line.key}>
              <legend>Receipt line {index + 1}</legend>
              <div className="warehouse-receipt-fields">
                <label className="field">Purchase order item *
                  <select required value={line.purchaseOrderItemId} onChange={(event) => updateLine(line.key, { purchaseOrderItemId: event.target.value })} disabled={submitting}>
                    <option value="">Select item</option>
                    {availableItems.map((item) => (
                      <option key={item.publicId} value={item.publicId}>
                        {item.productName || 'Product'} · {item.sku || 'No SKU'} · remaining {item.qtyRemaining ?? '—'}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">Batch number *
                  <input required value={line.batchNo} onChange={(event) => updateLine(line.key, { batchNo: event.target.value })} maxLength={100} disabled={submitting} />
                </label>
                <label className="field">Quantity received *
                  <input type="number" min="1" step="1" required value={line.quantity} onChange={(event) => updateLine(line.key, { quantity: Number(event.target.value) })} disabled={submitting} />
                </label>
                <label className="field">Manufacturing date *
                  <input type="date" required value={line.manufacturingDate} onChange={(event) => updateLine(line.key, { manufacturingDate: event.target.value })} disabled={submitting} />
                </label>
                <label className="field">Expiry date *
                  <input type="date" required min={line.manufacturingDate || undefined} value={line.expiryDate} onChange={(event) => updateLine(line.key, { expiryDate: event.target.value })} disabled={submitting} />
                </label>
              </div>
              {overRemaining && <p className="auth-error" style={{ margin: '8px 0 0' }}>Quantity exceeds the remaining ordered quantity ({selectedItem?.qtyRemaining}).</p>}
              <button type="button" className="btn ghost small" onClick={() => setLines((current) => current.filter((entry) => entry.key !== line.key))} disabled={submitting || lines.length === 1}>
                <Trash2 size={14} /> Remove line
              </button>
            </fieldset>
          );
        })}

        {order && (
          <>
            <button type="button" className="btn ghost small" onClick={() => {
              setLines((current) => [...current, emptyLine(nextKey)]);
              setNextKey((key) => key + 1);
            }} disabled={submitting || availableItems.length === 0}>
              <Plus size={14} /> Add receipt line
            </button>
            {availableItems.length === 0 && <p className="muted">No remaining purchase order items are available to receive.</p>}
          </>
        )}

        <label className="field" style={{ marginTop: 16 }}>Notes
          <textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1000} disabled={submitting} />
        </label>
        <div className="modal-actions">
          <button type="submit" className="btn primary" disabled={!canSubmit || submitting || detailLoading}>
            {submitting ? 'Submitting…' : 'Create goods receipt'}
          </button>
        </div>
        <p className="warehouse-note">Every submitted line creates a QC-pending batch. It is not sellable until QC passes.</p>
      </form>
    </>
  );
}

export default function WarehouseGoodsReceiptsPage() {
  return <AdminLayout requireWarehouse><GoodsReceiptsInner /></AdminLayout>;
}
