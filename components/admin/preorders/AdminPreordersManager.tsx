'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Eye, Info, Loader2, PackageCheck, Pencil, RefreshCw, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { errorStatus } from '../../../lib/issues';
import { adminPreorderService } from '../../../services/admin/admin-preorder.service';
import { PREORDER_ORDER_STATUSES, adminPreorderError, formatPreorderDate, preorderOrderTone } from '../../../lib/admin-preorders';
import type { AdminPreorderVariant } from '../../../types/admin-preorder.types';
import type { PreorderHold, PreorderHoldStatus } from '../../../types/admin-orders.types';
import VariantPreorderSettings from './VariantPreorderSettings';

type Tab = 'variants' | 'orders';
type Load<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; message: string };

export default function AdminPreordersManager() {
  const { accessToken, isAdmin, logout } = useAuth();
  // ADMIN / SUPER_ADMIN manage; SUPPORT (and other staff) only view. The backend still checks every call.
  const canManage = isAdmin;
  const [tab, setTab] = useState<Tab>('variants');
  const [variants, setVariants] = useState<Load<AdminPreorderVariant[]>>({ status: 'loading' });
  const [orders, setOrders] = useState<Load<PreorderHold[]>>({ status: 'loading' });
  const [orderStatus, setOrderStatus] = useState<PreorderHoldStatus>('CONFIRMED');
  const [variantsKey, setVariantsKey] = useState(0);
  const [ordersKey, setOrdersKey] = useState(0);
  const [editing, setEditing] = useState<AdminPreorderVariant | null>(null);
  const [allocateOpen, setAllocateOpen] = useState(false);
  const [allocating, setAllocating] = useState(false);
  const [allocateError, setAllocateError] = useState('');
  const allocatingRef = useRef(false);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ type, message });
    toastTimer.current = setTimeout(() => { setToast(null); toastTimer.current = null; }, 5000);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const handleAuth = useCallback((err: unknown) => {
    if (errorStatus(err) === 401) logout();
  }, [logout]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    setVariants((prev) => (prev.status === 'ready' ? prev : { status: 'loading' }));
    adminPreorderService.listVariants(accessToken)
      .then((data) => { if (active) setVariants({ status: 'ready', data }); })
      .catch((err) => {
        if (!active) return;
        handleAuth(err);
        setVariants({ status: 'error', message: adminPreorderError(err, 'view pre-order variants') });
      });
    return () => { active = false; };
  }, [accessToken, variantsKey, handleAuth]);

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    setOrders({ status: 'loading' });
    adminPreorderService.listOrders(orderStatus, accessToken, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setOrders({ status: 'ready', data }); })
      .catch((err) => {
        if (controller.signal.aborted) return;
        handleAuth(err);
        setOrders({ status: 'error', message: adminPreorderError(err, 'view pre-order orders') });
      });
    return () => controller.abort();
  }, [accessToken, orderStatus, ordersKey, handleAuth]);

  const refreshAll = () => { setVariantsKey((k) => k + 1); setOrdersKey((k) => k + 1); };

  const allocate = async () => {
    if (!canManage || allocatingRef.current || !accessToken) return;
    allocatingRef.current = true;
    setAllocating(true);
    setAllocateError('');
    try {
      const res = await adminPreorderService.allocate(accessToken);
      const count = typeof res?.ordersAllocated === 'number' ? res.ordersAllocated : 0;
      setAllocateOpen(false);
      showToast('success', count > 0
        ? `Stock allocation completed successfully. ${count} order${count === 1 ? '' : 's'} received stock.`
        : 'Stock allocation completed. No waiting order could be filled with the stock available.');
      // Statuses are read again from the server, never changed here.
      refreshAll();
    } catch (err) {
      handleAuth(err);
      setAllocateError(adminPreorderError(err, 'allocate stock'));
    } finally {
      allocatingRef.current = false;
      setAllocating(false);
    }
  };

  useEffect(() => {
    if (!allocateOpen && !editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (allocateOpen && !allocatingRef.current) setAllocateOpen(false);
      else if (editing) setEditing(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [allocateOpen, editing]);

  const variantRows = variants.status === 'ready' ? variants.data : [];
  const enabledCount = variantRows.filter((v) => v.enabled).length;
  const liveCount = variantRows.filter((v) => v.enabled && v.outOfStock && (v.remaining ?? 0) > 0).length;
  const statusInfo = PREORDER_ORDER_STATUSES.find((s) => s.value === orderStatus);

  return (
    <>
      <div className="issues-page-head apo-head">
        <div>
          <h1 className="page-title">Pre-orders</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Variant pre-order settings, pre-ordered units and stock allocation.</p>
        </div>
        <div className="apo-head-actions">
          <button type="button" className="btn ghost small" onClick={refreshAll}>
            <RefreshCw size={13} /> Refresh
          </button>
          {canManage && (
            <button type="button" className="btn primary small" onClick={() => { setAllocateError(''); setAllocateOpen(true); }} disabled={allocating}>
              <PackageCheck size={14} /> Abhi Stock Do · Allocate Available Stock
            </button>
          )}
        </div>
      </div>

      <p className="apo-info"><Info size={13} /> Paid pre-orders are automatically allocated every 15 minutes when stock is received. You can also allocate available stock manually.</p>
      {!canManage && (
        <div className="apo-readonly" role="note"><Eye size={13} /> View only: only ADMIN and SUPER_ADMIN can change settings or allocate stock.</div>
      )}

      <div className="apo-tabs" role="tablist" aria-label="Pre-order sections">
        <button type="button" role="tab" aria-selected={tab === 'variants'} className={tab === 'variants' ? 'is-active' : ''} onClick={() => setTab('variants')}>
          Pre-order variants{variants.status === 'ready' ? ` (${variants.data.length})` : ''}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'orders'} className={tab === 'orders' ? 'is-active' : ''} onClick={() => setTab('orders')}>
          Pre-order orders{orders.status === 'ready' ? ` (${orders.data.length})` : ''}
        </button>
      </div>

      {tab === 'variants' ? (
        <div className="panel apo-panel" role="tabpanel">
          {variants.status === 'ready' && variants.data.length > 0 && (
            <p className="apo-summary">{enabledCount} enabled · {liveCount} open for pre-order now (enabled, out of stock, units left)</p>
          )}
          {variants.status === 'error' ? (
            <div className="auth-error apo-error" role="alert">
              <AlertCircle size={14} /> <span>{variants.message}</span>
              <button type="button" className="btn ghost small" onClick={() => setVariantsKey((k) => k + 1)}>Retry</button>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table apo-table">
                <thead>
                  <tr>
                    <th>Product</th><th>Variant</th><th>SKU</th><th>Pre-order</th><th>Stock</th>
                    <th>Ships on</th><th>Max qty</th><th>Ordered</th><th>Remaining</th><th>Note</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {variants.status === 'loading' ? (
                    Array.from({ length: 4 }, (_, i) => (
                      <tr key={i} className="apo-skeleton" aria-hidden="true">
                        {Array.from({ length: 11 }, (__, c) => <td key={c}><span className="skeleton" style={{ display: 'block', height: 11, width: '70%' }} /></td>)}
                      </tr>
                    ))
                  ) : variants.data.length === 0 ? (
                    <tr className="apo-empty"><td colSpan={11}>No variants have pre-order settings yet. Turn pre-order on from a product’s variant editor.</td></tr>
                  ) : variants.data.map((v) => (
                    <tr key={v.variantId}>
                      <td data-label="Product" className="apo-strong">{v.productName || '—'}</td>
                      <td data-label="Variant">{v.variantName || '—'}</td>
                      <td data-label="SKU" className="mono">{v.sku || '—'}</td>
                      <td data-label="Pre-order"><span className={`badge ${v.enabled ? 'green' : 'gray'}`}>{v.enabled ? 'Enabled' : 'Disabled'}</span></td>
                      <td data-label="Stock"><span className={`badge ${v.outOfStock ? 'red' : 'blue'}`}>{v.outOfStock ? 'Out of Stock' : 'Stock Available'}</span></td>
                      <td data-label="Ships on" className="apo-nowrap">{formatPreorderDate(v.shipsOn) || '—'}</td>
                      <td data-label="Max qty">{v.maxQuantity ?? '—'}</td>
                      <td data-label="Ordered">{v.ordered ?? 0}</td>
                      <td data-label="Remaining" className="apo-strong">{v.remaining ?? '—'}</td>
                      <td data-label="Note" className="apo-note">{v.note || <span className="muted">—</span>}</td>
                      <td className="apo-actions">
                        <button type="button" className="btn ghost small" onClick={() => setEditing(v)}>
                          {canManage ? <><Pencil size={12} /> Edit</> : <><Eye size={12} /> View</>}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="panel apo-panel" role="tabpanel">
          <div className="apo-filter-row">
            <label className="apo-filter">
              <span>Status</span>
              <select value={orderStatus} onChange={(e) => setOrderStatus(e.target.value as PreorderHoldStatus)}>
                {PREORDER_ORDER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label} — {s.meaning}</option>)}
              </select>
            </label>
            <span className="apo-summary">Oldest first, up to 500{statusInfo ? ` · ${statusInfo.meaning}` : ''}</span>
          </div>
          {orders.status === 'error' ? (
            <div className="auth-error apo-error" role="alert">
              <AlertCircle size={14} /> <span>{orders.message}</span>
              <button type="button" className="btn ghost small" onClick={() => setOrdersKey((k) => k + 1)}>Retry</button>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table apo-table">
                <thead>
                  <tr>
                    <th>Order</th><th>Product</th><th>Variant</th><th>SKU</th><th>Qty</th>
                    <th>Ordered on</th><th>Expected shipping</th><th>Allocated</th><th>Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.status === 'loading' ? (
                    Array.from({ length: 4 }, (_, i) => (
                      <tr key={i} className="apo-skeleton" aria-hidden="true">
                        {Array.from({ length: 10 }, (__, c) => <td key={c}><span className="skeleton" style={{ display: 'block', height: 11, width: '70%' }} /></td>)}
                      </tr>
                    ))
                  ) : orders.data.length === 0 ? (
                    <tr className="apo-empty"><td colSpan={10}>No {statusInfo?.label.toLowerCase() ?? ''} pre-orders.</td></tr>
                  ) : orders.data.map((o, i) => (
                    <tr key={`${o.orderId}-${o.variantId}-${i}`}>
                      <td data-label="Order" className="apo-strong mono">{o.orderNumber || '—'}</td>
                      <td data-label="Product">{o.productName || '—'}</td>
                      <td data-label="Variant">{o.variantName || '—'}</td>
                      <td data-label="SKU" className="mono">{o.sku || '—'}</td>
                      <td data-label="Qty">{o.quantity ?? '—'}</td>
                      <td data-label="Ordered on" className="apo-nowrap">{formatPreorderDate(o.createdAt, true) || '—'}</td>
                      <td data-label="Expected shipping" className="apo-nowrap">{formatPreorderDate(o.shipsOn) || '—'}</td>
                      <td data-label="Allocated" className="apo-nowrap">{formatPreorderDate(o.allocatedAt, true) || '—'}</td>
                      <td data-label="Status"><span className={`badge ${preorderOrderTone(o.status)}`}>{o.status}</span></td>
                      <td className="apo-actions">
                        {o.orderId ? (
                          <Link className="btn ghost small" href={`/admin/orders/${encodeURIComponent(o.orderId)}`}><Eye size={12} /> View order</Link>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {editing && (
        <div className="modal-backdrop admin-review-modal-backdrop" onClick={() => setEditing(null)}>
          <div className="modal apo-modal" role="dialog" aria-modal="true" aria-labelledby="apo-edit-title" onClick={(e) => e.stopPropagation()}>
            <header className="admin-review-modal-head">
              <div>
                <h2 id="apo-edit-title">{editing.productName || 'Variant'}{editing.variantName ? ` · ${editing.variantName}` : ''}</h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => setEditing(null)} aria-label="Close dialog"><X size={15} /></button>
            </header>
            {editing.sku && <p className="apo-modal-sub mono">SKU {editing.sku}</p>}
            <VariantPreorderSettings
              variantId={editing.variantId}
              token={accessToken}
              canEdit={canManage}
              initial={editing}
              onSaved={(saved) => {
                showToast('success', `Pre-order for ${saved.productName || editing.productName || 'the variant'} ${saved.enabled ? 'enabled' : 'disabled'}.`);
                setEditing(null);
                setVariantsKey((k) => k + 1);
              }}
            />
          </div>
        </div>
      )}

      {allocateOpen && canManage && (
        <div className="modal-backdrop admin-review-modal-backdrop" onClick={() => !allocating && setAllocateOpen(false)}>
          <div className="confirm-box apo-confirm" role="alertdialog" aria-modal="true" aria-labelledby="apo-allocate-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="apo-allocate-title">Allocate available stock now?</h3>
            <ul className="apo-confirm-list">
              <li>Stock already received is given to <b>paid</b> pre-orders that are waiting (CONFIRMED).</li>
              <li>Orders are processed <b>oldest first</b>.</li>
              <li>An order gets <b>all</b> its units or keeps waiting — never part of them.</li>
            </ul>
            {allocateError && <div className="auth-error admin-review-modal-error" role="alert"><AlertCircle size={14} /> {allocateError}</div>}
            <div className="btn-row">
              <button data-modal-close type="button" className="btn ghost small" onClick={() => setAllocateOpen(false)} disabled={allocating}>Cancel</button>
              <button type="button" className="btn primary small" onClick={() => void allocate()} disabled={allocating}>
                {allocating ? <><Loader2 size={14} className="spin" /> Allocating…</> : 'Allocate stock'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`toast ${toast.type} admin-review-toast`} role="status">
          {toast.type === 'success'
            ? <CheckCircle2 size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            : <AlertCircle size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />}
          {toast.message}
        </div>
      )}
    </>
  );
}
