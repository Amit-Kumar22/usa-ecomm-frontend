'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import AdminLayout from '../../../../../components/admin/AdminLayout';
import WarehouseOrderOverview from '../../../../../components/admin/warehouse/WarehouseOrderOverview';
import WarehousePickingCard from '../../../../../components/admin/warehouse/WarehousePickingCard';
import WarehousePackingCard from '../../../../../components/admin/warehouse/WarehousePackingCard';
import WarehousePriorNoticeCard from '../../../../../components/admin/warehouse/WarehousePriorNoticeCard';
import WarehouseBookingCard from '../../../../../components/admin/warehouse/WarehouseBookingCard';
import WarehouseDocumentsCard from '../../../../../components/admin/warehouse/WarehouseDocumentsCard';
import WarehouseTrackingCard from '../../../../../components/admin/warehouse/WarehouseTrackingCard';
import WarehouseShipCard from '../../../../../components/admin/warehouse/WarehouseShipCard';
import WarehouseShippingCostCard from '../../../../../components/admin/warehouse/WarehouseShippingCostCard';
import { useWarehouseOrderDetail, useWarehouseShipmentEvents } from '../../../../../hooks/use-warehouse';
import type { WarehouseOrder } from '../../../../../types/warehouse.types';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

const PACKING_STATUSES = ['READY', 'PICKING', 'PACKED'];
const BOOKING_STATUSES = ['PACKED', 'BOOKED'];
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

function WarehouseOrderInner({ orderId }: { orderId: string }) {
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
  const [eventsRefreshKey, setEventsRefreshKey] = useState(0);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { events, loading: eventsLoading, unavailable: eventsUnavailable } = useWarehouseShipmentEvents(
    orderId,
    order?.shipment?.shipmentId,
    eventsRefreshKey,
  );

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const handleUpdated = useCallback((updated: WarehouseOrder) => {
    setOrder(updated);
    setEventsRefreshKey((key) => key + 1);
  }, [setOrder]);

  const shipment = order?.shipment;
  const shipmentStatus = shipment?.status ?? '';
  const showPacking = Boolean(shipment && PACKING_STATUSES.includes(shipmentStatus));
  const showBooking = Boolean(shipment && BOOKING_STATUSES.includes(shipmentStatus));
  const canCreateDocuments = Boolean(shipment && DOCUMENT_STATUSES.includes(shipmentStatus));

  return (
    <>
      <div className="warehouse-page-head">
        <div>
          <Link href="/admin/warehouse/orders" className="warehouse-back-link">
            <ArrowLeft size={14} /> Fulfillment queue
          </Link>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Pick, pack, book and dispatch this order using the live warehouse workflow.
          </p>
        </div>
        <button type="button" className="btn ghost small" onClick={reload} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
        </button>
      </div>

      {error && (
        <div className="auth-error" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }} role="alert">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {loading && !order ? (
        <div className="panel warehouse-loading-panel">
          <Loader2 size={20} className="spin" /> Loading fulfillment order…
        </div>
      ) : !order ? (
        <div className="panel warehouse-loading-panel">Fulfillment order not found.</div>
      ) : (
        <>
          <WarehouseOrderOverview order={order} />

          <div className="warehouse-workflow">
            <div className="warehouse-workflow-main">
              <WarehousePickingCard order={order} notify={notify} onUpdated={handleUpdated} />
              {showPacking && (
                <WarehousePackingCard order={order} notify={notify} onUpdated={handleUpdated} />
              )}
            </div>

            <div className="warehouse-workflow-side">
              {shipment?.priorNoticeRequired && (
                <WarehousePriorNoticeCard order={order} notify={notify} onUpdated={handleUpdated} />
              )}
              {showBooking && (
                <WarehouseBookingCard order={order} notify={notify} onUpdated={handleUpdated} />
              )}
              {shipment && (
                <WarehouseDocumentsCard
                  orderId={order.orderId}
                  documents={documents}
                  loading={documentsLoading}
                  error={documentsError}
                  canCreate={canCreateDocuments}
                  onRefresh={reload}
                  notify={notify}
                />
              )}
              {shipment && (
                <WarehouseShippingCostCard
                  order={order}
                  notify={notify}
                  onUpdated={handleUpdated}
                />
              )}
              {shipment && (
                <WarehouseTrackingCard
                  order={order}
                  events={events}
                  eventsLoading={eventsLoading}
                  eventsUnavailable={eventsUnavailable}
                  notify={notify}
                  onUpdated={handleUpdated}
                  onTrackingAdded={() => setEventsRefreshKey((key) => key + 1)}
                />
              )}
              <WarehouseShipCard
                order={order}
                documentsCount={documents.length}
                notify={notify}
                onUpdated={handleUpdated}
              />
            </div>
          </div>
        </>
      )}

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.type === 'success'
            ? <CheckCircle2 size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            : <AlertCircle size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />}
          {toast.message}
        </div>
      )}
    </>
  );
}

export default function WarehouseOrderPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = Array.isArray(params.orderId) ? params.orderId[0] : params.orderId;

  return (
    <AdminLayout requireWarehouse>
      <WarehouseOrderInner orderId={orderId} />
    </AdminLayout>
  );
}
