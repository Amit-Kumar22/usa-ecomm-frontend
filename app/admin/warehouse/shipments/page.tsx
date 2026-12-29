'use client';

import React, { useCallback, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Filter, LayoutDashboard, RefreshCw, RotateCcw, Search, Truck } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import WarehouseShipmentsTable from '../../../../components/admin/warehouse/WarehouseShipmentsTable';
import WarehouseShipmentDrawer from '../../../../components/admin/warehouse/WarehouseShipmentDrawer';
import { useWarehouseShipments } from '../../../../hooks/use-warehouse';
import { SHIPMENT_STATUS_OPTIONS, shipmentStatusLabel } from '../../../../lib/warehouse';
import { EMPTY_SHIPMENT_FILTERS } from '../../../../types/warehouse.types';
import type { ShipmentFilters, WarehouseShipmentPage, WarehouseShipmentRow } from '../../../../types/warehouse.types';

function WarehouseShipmentsInner() {
  const [draft, setDraft] = useState<ShipmentFilters>({ ...EMPTY_SHIPMENT_FILTERS });
  const [applied, setApplied] = useState<ShipmentFilters>({ ...EMPTY_SHIPMENT_FILTERS });
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [selected, setSelected] = useState<WarehouseShipmentRow | null>(null);
  const list = useWarehouseShipments(page, size, applied);

  const applyFilters = useCallback(() => {
    setPage(0);
    setApplied({ ...draft });
  }, [draft]);

  const clearFilters = useCallback(() => {
    setDraft({ ...EMPTY_SHIPMENT_FILTERS });
    setApplied({ ...EMPTY_SHIPMENT_FILTERS });
    setPage(0);
  }, []);

  const changeSize = useCallback((nextSize: number) => {
    setSize(nextSize);
    setPage(0);
  }, []);

  const openRow = useCallback((row: WarehouseShipmentPage['content'][number]) => {
    setSelected(row);
  }, []);

  return (
    <>
      <div className="warehouse-page-head">
        <div>
          <h1 className="page-title">Shipments</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Every order&apos;s currently-open parcel — original and replacement shipments, tracking and documents.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Link href="/admin/warehouse" className="btn ghost small">
            <LayoutDashboard size={14} /> Dashboard
          </Link>
          <Link href="/admin/warehouse/orders" className="btn ghost small">
            <Truck size={14} /> Fulfillment Queue
          </Link>
          <button type="button" className="btn ghost small" onClick={list.refresh} disabled={list.loading}>
            <RefreshCw size={14} className={list.loading ? 'spin' : undefined} /> Refresh
          </button>
        </div>
      </div>

      {list.error && (
        <div className="auth-error" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }} role="alert">
          <AlertCircle size={16} /> {list.error}
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <h3><Truck size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Open Parcels</h3>
          <span className="muted" style={{ fontSize: 13 }}>{list.loading && !list.data.totalElements ? 'Loading…' : list.error ? '' : `${list.data.totalElements} total`}</span>
        </div>

        <form
          className="warehouse-filters"
          onSubmit={(event) => {
            event.preventDefault();
            applyFilters();
          }}
        >
          <label className="warehouse-filter-search">
            <span>Search</span>
            <div>
              <Search size={14} />
              <input
                type="search"
                value={draft.search}
                onChange={(event) => setDraft({ ...draft, search: event.target.value })}
                placeholder="Order, shipment, tracking or carrier"
                maxLength={64}
              />
            </div>
          </label>

          <label className="warehouse-filter-field">
            <span>Shipment type</span>
            <select
              value={draft.kind}
              onChange={(event) => setDraft({ ...draft, kind: event.target.value })}
            >
              <option value="">All types</option>
              <option value="ORIGINAL">Original</option>
              <option value="RESHIP">Replacement</option>
            </select>
          </label>

          <label className="warehouse-filter-field">
            <span>Shipment status</span>
            <select
              value={draft.status}
              onChange={(event) => setDraft({ ...draft, status: event.target.value })}
            >
              <option value="">All statuses</option>
              {SHIPMENT_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>{shipmentStatusLabel(status)}</option>
              ))}
            </select>
          </label>

          <div className="warehouse-filter-actions">
            <button type="submit" className="btn primary small" disabled={list.loading}>
              <Filter size={14} /> Apply
            </button>
            <button type="button" className="btn ghost small" onClick={clearFilters} disabled={list.loading}>
              <RotateCcw size={14} /> Clear
            </button>
          </div>
        </form>

        <WarehouseShipmentsTable
          data={list.data}
          loading={list.loading}
          error={list.error}
          onPageChange={setPage}
          onSizeChange={changeSize}
          onOpen={openRow}
        />
      </div>

      <WarehouseShipmentDrawer
        row={selected}
        onClose={() => setSelected(null)}
        onChanged={list.refresh}
      />
    </>
  );
}

export default function WarehouseShipmentsPage() {
  return (
    <AdminLayout>
      <WarehouseShipmentsInner />
    </AdminLayout>
  );
}
