'use client';

import React, { useCallback, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, LayoutDashboard, RefreshCw, Warehouse } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import WarehouseFilters from '../../../../components/admin/warehouse/WarehouseFilters';
import WarehouseQueueTable from '../../../../components/admin/warehouse/WarehouseQueueTable';
import { useWarehouseOrders } from '../../../../hooks/use-warehouse';
import { EMPTY_WAREHOUSE_FILTERS } from '../../../../types/warehouse.types';
import type { WarehouseFilters as WarehouseFilterValues } from '../../../../types/warehouse.types';

function WarehouseQueueInner() {
  const [draft, setDraft] = useState<WarehouseFilterValues>({ ...EMPTY_WAREHOUSE_FILTERS });
  const [applied, setApplied] = useState<WarehouseFilterValues>({ ...EMPTY_WAREHOUSE_FILTERS });
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const list = useWarehouseOrders(page, size, applied);

  const applyFilters = useCallback(() => {
    setPage(0);
    setApplied({ ...draft });
  }, [draft]);

  const clearFilters = useCallback(() => {
    setDraft({ ...EMPTY_WAREHOUSE_FILTERS });
    setApplied({ ...EMPTY_WAREHOUSE_FILTERS });
    setPage(0);
  }, []);

  const changeSize = useCallback((nextSize: number) => {
    setSize(nextSize);
    setPage(0);
  }, []);

  return (
    <>
      <div className="warehouse-page-head">
        <div>
          <h1 className="page-title">Fulfillment Queue</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Oldest paid orders first. Open an order to pick, pack, book, document and ship it.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Link href="/admin/warehouse" className="btn ghost small">
            <LayoutDashboard size={14} /> Dashboard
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
          <h3><Warehouse size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Orders to Fulfill</h3>
          <span className="muted" style={{ fontSize: 13 }}>{list.loading && !list.data.totalElements ? 'Loading…' : list.error ? '' : `${list.data.totalElements} total`}</span>
        </div>

        <WarehouseFilters
          values={draft}
          onChange={setDraft}
          onApply={applyFilters}
          onClear={clearFilters}
          loading={list.loading}
        />

        <WarehouseQueueTable
          data={list.data}
          loading={list.loading}
          error={list.error}
          onPageChange={setPage}
          onSizeChange={changeSize}
        />
      </div>
    </>
  );
}

export default function WarehouseQueuePage() {
  return (
    <AdminLayout>
      <WarehouseQueueInner />
    </AdminLayout>
  );
}
