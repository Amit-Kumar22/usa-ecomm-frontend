'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import ShippingZoneFilters, {
  type ShippingStatusFilter,
} from '../../../../components/admin/shipping/ShippingZoneFilters';
import ShippingRatesTable from '../../../../components/admin/shipping/ShippingRatesTable';
import ShippingZoneFormModal from '../../../../components/admin/shipping/ShippingZoneFormModal';
import ShippingZoneDetailsDrawer from '../../../../components/admin/shipping/ShippingZoneDetailsDrawer';
import DeleteShippingZoneModal from '../../../../components/admin/shipping/DeleteShippingZoneModal';
import ShippingRatesModal from '../../../../components/admin/shipping/ShippingRatesModal';
import { useAuth } from '../../../../context/AuthContext';
import { useShippingZones } from '../../../../hooks/use-shipping-zones';
import { hasConfiguredRates } from '../../../../lib/shipping';
import type {
  ShippingServiceLevel,
  ShippingZone,
} from '../../../../types/shipping.types';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

interface RatesTarget {
  zone: ShippingZone;
  level: ShippingServiceLevel;
}

function ShippingRatesInner() {
  const { accessToken } = useAuth();
  const { zones, loading, error, refresh } = useShippingZones();

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<ShippingStatusFilter>('all');

  const [editTarget, setEditTarget] = useState<ShippingZone | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ShippingZone | null>(null);
  const [ratesTarget, setRatesTarget] = useState<RatesTarget | null>(null);
  const [detailRefreshKey, setDetailRefreshKey] = useState(0);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const filteredZones = useMemo(() => {
    const search = query.trim().toLowerCase();
    return [...zones]
      .filter((zone) => {
        if (search && !`${zone.name} ${zone.code}`.toLowerCase().includes(search)) return false;
        if (status === 'active') return zone.active;
        if (status === 'inactive') return !zone.active;
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [zones, query, status]);

  const summary = useMemo(() => ({
    total: zones.length,
    standard: zones.filter((zone) => hasConfiguredRates(zone, 'STANDARD')).length,
    express: zones.filter((zone) => hasConfiguredRates(zone, 'EXPRESS')).length,
    missing: zones.filter((zone) => !hasConfiguredRates(zone, 'STANDARD') && !hasConfiguredRates(zone, 'EXPRESS')).length,
  }), [zones]);

  const afterMutation = useCallback((message: string) => {
    showToast('success', message);
    refresh();
    setDetailRefreshKey((key) => key + 1);
  }, [refresh, showToast]);

  const summaryCards = [
    { label: 'Total Zones', value: summary.total, color: 'var(--green-dark)' },
    { label: 'Zones With Standard Rates', value: summary.standard, color: '#1d4ed8' },
    { label: 'Zones With Express Rates', value: summary.express, color: 'var(--saffron)' },
    { label: 'Zones Missing Both Rates', value: summary.missing, color: '#b42318' },
  ];

  return (
    <>
      <div className="shipping-page-head">
        <div>
          <h1 className="page-title">Shipping Rates</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Configure independent STANDARD and EXPRESS weight-based delivery pricing for every zone.
          </p>
        </div>
        <div className="shipping-page-actions">
          <button type="button" className="btn ghost small" onClick={refresh} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
          </button>
          <Link className="btn ghost small" href="/admin/shipping/zones">
            <ArrowLeft size={14} /> Shipping Zones
          </Link>
        </div>
      </div>

      <div className="kpi-grid shipping-kpis is-rates">
        {summaryCards.map((card) => (
          <div className="kpi-card" key={card.label}>
            <div className="kpi-label">{card.label}</div>
            <div className="kpi-value" style={{ color: card.color }}>
              {loading ? <span className="skeleton" style={{ width: 42, height: 23, verticalAlign: 'middle' }} /> : card.value}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="auth-error shipping-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
          <button type="button" className="btn ghost small" onClick={refresh}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      <div className="panel shipping-panel">
        <div className="panel-head">
          <h3>
            <SlidersHorizontal size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            Rate Configuration
          </h3>
          <span className="muted" style={{ fontSize: 13 }}>{zones.length} zone{zones.length === 1 ? '' : 's'}</span>
        </div>

        <ShippingZoneFilters
          query={query}
          onQueryChange={setQuery}
          status={status}
          onStatusChange={setStatus}
          onReset={() => {
            setQuery('');
            setStatus('all');
          }}
          loading={loading}
        />

        <ShippingRatesTable
          zones={filteredZones}
          loading={loading}
          onView={(zone) => setDetailsId(zone.publicId)}
          onManageRates={(zone, level) => setRatesTarget({ zone, level })}
        />
      </div>

      <ShippingZoneFormModal
        open={Boolean(editTarget)}
        mode="edit"
        zone={editTarget}
        token={accessToken}
        onClose={() => setEditTarget(null)}
        onSaved={(_zone, message) => afterMutation(message)}
      />

      <ShippingZoneDetailsDrawer
        zoneId={detailsId}
        refreshKey={detailRefreshKey}
        onClose={() => setDetailsId(null)}
        onEdit={(zone) => {
          setDetailsId(null);
          setEditTarget(zone);
        }}
        onDelete={(zone) => {
          setDetailsId(null);
          setDeleteTarget(zone);
        }}
        onManageRates={(zone, level) => {
          setDetailsId(null);
          setRatesTarget({ zone, level });
        }}
      />

      <DeleteShippingZoneModal
        zone={deleteTarget}
        token={accessToken}
        onClose={() => setDeleteTarget(null)}
        onDeleted={(message) => {
          setDeleteTarget(null);
          setDetailsId(null);
          afterMutation(message);
        }}
      />

      <ShippingRatesModal
        open={Boolean(ratesTarget)}
        zone={ratesTarget?.zone ?? null}
        initialServiceLevel={ratesTarget?.level ?? 'STANDARD'}
        token={accessToken}
        onClose={() => setRatesTarget(null)}
        onSaved={(message) => afterMutation(message)}
      />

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

export default function AdminShippingRatesPage() {
  return (
    <AdminLayout>
      <ShippingRatesInner />
    </AdminLayout>
  );
}
