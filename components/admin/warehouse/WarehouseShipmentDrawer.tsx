'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Package,
  RefreshCw,
  Truck,
  X,
} from 'lucide-react';
import { formatDateTime } from '../../../lib/admin-orders';
import { safeTrackingUrl } from '../../../lib/orders';
import {
  formatDimensions,
  formatWeight,
  shipmentKindLabel,
  shipmentStatusLabel,
  shipmentStatusTone,
} from '../../../lib/warehouse';
import {
  useWarehouseOrderDetail,
  useWarehouseShipmentEvents,
} from '../../../hooks/use-warehouse';
import WarehouseGiftNotice from './WarehouseGiftNotice';
import WarehouseTrackingCard from './WarehouseTrackingCard';
import WarehouseDocumentsCard from './WarehouseDocumentsCard';
import WarehouseShippingCostCard from './WarehouseShippingCostCard';
import type { WarehouseOrder, WarehouseShipmentRow } from '../../../types/warehouse.types';

interface WarehouseShipmentDrawerProps {
  row: WarehouseShipmentRow | null;
  onClose: () => void;
  onChanged?: () => void;
}

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

const DOCUMENT_STATUSES = [
  'BOOKED',
  'SHIPPED',
  'IN_TRANSIT',
  'CUSTOMS_CLEARANCE',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURNED_TO_ORIGIN',
];

function Field({ label, children, mono }: { label: string; children?: React.ReactNode; mono?: boolean }) {
  const empty = children === undefined || children === null || children === '' || children === '—';
  return (
    <div className="kv">
      <label>{label}</label>
      <div className={mono ? 'mono' : undefined}>{empty ? '—' : children}</div>
    </div>
  );
}

export default function WarehouseShipmentDrawer({ row, onClose, onChanged }: WarehouseShipmentDrawerProps) {
  const orderId = row?.orderId ?? null;
  const {
    documents,
    documentsError,
    documentsLoading,
    error,
    loading,
    order,
    reload,
    setOrder,
  } = useWarehouseOrderDetail(orderId);
  const [eventsKey, setEventsKey] = useState(0);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentOrder = order?.orderId === row?.orderId ? order : null;
  const shipmentId = currentOrder
    ? currentOrder.shipment?.shipmentId ?? null
    : row?.shipment.shipmentId ?? null;
  const { events, loading: eventsLoading, unavailable: eventsUnavailable } = useWarehouseShipmentEvents(
    orderId,
    shipmentId,
    eventsKey,
  );

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  useEffect(() => {
    if (!row) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [row, onClose]);

  const handleUpdated = useCallback((updated: WarehouseOrder) => {
    setOrder(updated);
    setEventsKey((key) => key + 1);
    onChanged?.();
  }, [setOrder, onChanged]);

  if (!row) return null;

  const shipment = currentOrder ? currentOrder.shipment : row.shipment;
  const trackingUrl = safeTrackingUrl(shipment?.trackingUrl);
  const canCreateDocuments = Boolean(
    currentOrder && shipment && DOCUMENT_STATUSES.includes(shipment.status ?? ''),
  );
  return (
    <div className="payment-drawer-backdrop" onClick={onClose}>
      <aside
        className="payment-drawer"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Shipment details"
      >
        <header className="payment-drawer-head">
          <div>
            <span className="payment-drawer-eyebrow">Shipment {shipmentKindLabel(shipment?.kind)}</span>
            <h2>{shipment?.shipmentId || row.orderNumber || 'Shipment'}</h2>
            <div className="payment-drawer-tags">
              <span className={`badge ${shipmentStatusTone(shipment?.status)}`}>
                {shipmentStatusLabel(shipment?.status)}
              </span>
              <span className="badge gray">{row.orderNumber || row.orderId}</span>
            </div>
          </div>
          <button type="button" className="payment-drawer-close" onClick={onClose} aria-label="Close details">
            <X size={18} />
          </button>
        </header>

        <div className="payment-drawer-body">
          {error && !currentOrder && (
            <div className="auth-error" style={{ marginBottom: 12 }} role="alert">
              <AlertCircle size={15} /> {error}
            </div>
          )}

          {loading && !currentOrder ? (
            <div className="shipping-drawer-loading">
              <span className="skeleton" style={{ width: 180, height: 16 }} />
              <span className="skeleton" style={{ width: '100%', height: 120 }} />
            </div>
          ) : !shipment ? (
            <div className="warehouse-callout warning">
              This order no longer has an open shipment. Refresh the shipment list before taking action.
            </div>
          ) : (
            <>
              <WarehouseGiftNotice gift={currentOrder?.gift} />
              <section className="payment-section">
                <h4><Truck size={15} /> Shipment</h4>
                <div className="payment-kv">
                  <Field label="Shipment ID" mono>{shipment.shipmentId}</Field>
                  <Field label="Order Number">{currentOrder?.orderNumber || row.orderNumber}</Field>
                  <Field label="Order ID" mono>{currentOrder?.orderId || row.orderId}</Field>
                  <Field label="Order Date">{formatDateTime(currentOrder?.createdAt || currentOrder?.paidAt || row.paidAt)}</Field>
                  <Field label="Order Status">{currentOrder?.orderStatus || row.orderStatus}</Field>
                  <Field label="Service Level">{currentOrder?.serviceLevel || row.serviceLevel}</Field>
                  <Field label="Shipment Type">{shipmentKindLabel(shipment.kind)}</Field>
                  <Field label="Carrier">{shipment.carrier}</Field>
                  <Field label="Shipping Provider">{shipment.provider}</Field>
                  <Field label="Tracking Number" mono>{shipment.trackingNumber}</Field>
                  <Field label="Tracking URL">
                    {trackingUrl ? (
                      <a href={trackingUrl} target="_blank" rel="noopener noreferrer">
                        Open tracking <ExternalLink size={11} />
                      </a>
                    ) : shipment.trackingUrl || '—'}
                  </Field>
                  <Field label="Shipment Status">
                    <span className={`badge ${shipmentStatusTone(shipment.status)}`}>
                      {shipmentStatusLabel(shipment.status)}
                    </span>
                  </Field>
                  <Field label="Prior Notice Required">{shipment.priorNoticeRequired ? 'Yes' : 'No'}</Field>
                  <Field label="Prior Notice Number" mono>{shipment.priorNoticeNumber}</Field>
                  <Field label="Shipped At">{formatDateTime(shipment.shippedAt)}</Field>
                </div>
              </section>

              <section className="payment-section">
                <h4><Package size={15} /> Package</h4>
                <div className="payment-kv">
                  <Field label="Box">{shipment.boxName}</Field>
                  <Field label="Length">{shipment.lengthMm == null ? '—' : `${shipment.lengthMm} mm`}</Field>
                  <Field label="Width">{shipment.widthMm == null ? '—' : `${shipment.widthMm} mm`}</Field>
                  <Field label="Height">{shipment.heightMm == null ? '—' : `${shipment.heightMm} mm`}</Field>
                  <Field label="Dimensions">{formatDimensions(shipment)}</Field>
                  <Field label="Gross Weight">{formatWeight(shipment.grossWeightG)}</Field>
                  <Field label="Net Weight">{formatWeight(shipment.netWeightG)}</Field>
                </div>
              </section>

              <section className="payment-section">
                <h4><Package size={15} /> Shipping Address</h4>
                <div className="payment-kv">
                  <Field label="Full Name">{currentOrder?.shippingAddress?.fullName || row.shippingAddress?.fullName}</Field>
                  <Field label="Address Line 1">{currentOrder?.shippingAddress?.line1 || row.shippingAddress?.line1}</Field>
                  <Field label="Address Line 2">{currentOrder?.shippingAddress?.line2 || row.shippingAddress?.line2}</Field>
                  <Field label="City">{currentOrder?.shippingAddress?.city || row.shippingAddress?.city}</Field>
                  <Field label="State">{currentOrder?.shippingAddress?.state || row.shippingAddress?.state}</Field>
                  <Field label="ZIP">{currentOrder?.shippingAddress?.zip || row.shippingAddress?.zip}</Field>
                  <Field label="Country">{currentOrder?.shippingAddress?.country || row.shippingAddress?.country}</Field>
                  <Field label="Phone">{currentOrder?.shippingAddress?.phone || row.shippingAddress?.phone}</Field>
                </div>
              </section>

              <section className="payment-section">
                <h4><Package size={15} /> Product Picking</h4>
                <div className="table-wrap">
                  <table className="data-table warehouse-pick-table">
                    <thead><tr><th>Product</th><th>SKU</th><th>Variant</th><th>Barcode</th><th>Batch</th><th>Expiry</th><th>Required</th><th>Picked</th></tr></thead>
                    <tbody>{shipment.picks?.length ? shipment.picks.map((line, index) => (
                      <tr key={`${line.sku || line.barcode || 'pick'}-${line.batchNo || index}`}>
                        <td>{line.productName || '—'}</td><td>{line.sku || '—'}</td><td>{line.variantName || '—'}</td>
                        <td>{line.barcode || '—'}</td><td>{line.batchNo || '—'}</td><td>{line.expiryDate || '—'}</td>
                        <td>{line.required}</td><td>{line.picked}</td>
                      </tr>
                    )) : <tr><td colSpan={8} className="muted">No pick details returned for this shipment.</td></tr>}</tbody>
                  </table>
                </div>
              </section>

              {currentOrder && (
                <>
                  <WarehouseShippingCostCard order={currentOrder} notify={notify} onUpdated={handleUpdated} />
                  <WarehouseTrackingCard
                    order={currentOrder}
                    events={events}
                    eventsLoading={eventsLoading}
                    eventsUnavailable={eventsUnavailable}
                    notify={notify}
                    onUpdated={handleUpdated}
                    onTrackingAdded={() => setEventsKey((key) => key + 1)}
                  />
                </>
              )}
              <div style={{ marginTop: 14 }}>
                <WarehouseDocumentsCard
                  orderId={row.orderId}
                  documents={documents}
                  loading={documentsLoading}
                  error={documentsError}
                  canCreate={canCreateDocuments}
                  onRefresh={reload}
                  notify={notify}
                />
              </div>
            </>
          )}
        </div>

        <footer className="payment-drawer-foot">
          <button type="button" className="btn ghost" onClick={reload} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : undefined} /> Refresh
          </button>
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
        </footer>

        {toast && (
          <div className={`toast ${toast.type}`} role="status" style={{ position: 'fixed', bottom: 20, right: 20, zIndex: 120 }}>
            {toast.type === 'success'
              ? <CheckCircle2 size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
              : <AlertCircle size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />}
            {toast.message}
          </div>
        )}
      </aside>
    </div>
  );
}
