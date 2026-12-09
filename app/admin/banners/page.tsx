'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import Link from 'next/link';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { adminBannerService } from '../../../services/admin/admin-banner.service';
import type { AdminBanner } from '../../../types/banner.types';
import BannerFilters from '../../../components/admin/banners/BannerFilters';
import BannerTable from '../../../components/admin/banners/BannerTable';
import BannerForm from '../../../components/admin/banners/BannerForm';
import BannerDetails from '../../../components/admin/banners/BannerDetails';
import DeleteBannerDialog from '../../../components/admin/banners/DeleteBannerDialog';

function liveStatusOf(b: AdminBanner): 'live' | 'scheduled' | 'expired' | 'inactive' {
  if (b.active === false) return 'inactive';
  if (b.live === true) return 'live';
  const now = Date.now();
  if (b.startsAt && new Date(b.startsAt).getTime() > now) return 'scheduled';
  if (b.endsAt && new Date(b.endsAt).getTime() < now) return 'expired';
  return 'live';
}

function BannersInner() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<AdminBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [liveFilter, setLiveFilter] = useState<'all' | 'live' | 'scheduled' | 'expired'>('all');
  const [placementFilter, setPlacementFilter] = useState('all');
  const [sort, setSort] = useState('sortOrder');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view'>('create');
  const [selectedBannerId, setSelectedBannerId] = useState<string | null>(null);

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsId, setDetailsId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminBanner | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const loadBanners = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const raw: any = await adminBannerService.list(accessToken);
      const list: AdminBanner[] = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.content)
          ? raw.content
          : Array.isArray(raw?.data)
            ? raw.data
            : [];
      setRows(list);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load banners');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadBanners();
  }, [loadBanners]);

  const placements = Array.from(new Set(rows.map((b) => b.placement).filter(Boolean))) as string[];

  const filtered = rows
    .filter((b) => {
      const q = debouncedQuery.trim().toLowerCase();
      const qOk = !q || (b.title || '').toLowerCase().includes(q);
      const statusOk =
        statusFilter === 'all' ||
        (statusFilter === 'active' && b.active !== false) ||
        (statusFilter === 'inactive' && b.active === false);
      const ls = liveStatusOf(b);
      const liveOk = liveFilter === 'all' || ls === liveFilter;
      const placementOk = placementFilter === 'all' || b.placement === placementFilter;
      return qOk && statusOk && liveOk && placementOk;
    })
    .sort((a, b) => {
      if (sort === 'title') return (a.title || '').localeCompare(b.title || '');
      if (sort === 'createdAt') return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    });

  const totalElements = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / size));
  const safePage = Math.min(page, Math.max(0, totalPages - 1));
  const paged = filtered.slice(safePage * size, safePage * size + size);

  const openModal = (mode: 'create' | 'edit' | 'view', bannerId: string | null = null) => {
    setModalMode(mode);
    setSelectedBannerId(bannerId);
    setModalOpen(true);
  };

  const openDetails = (id: string) => {
    setDetailsId(id);
    setDetailsOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminBannerService.remove(deleteTarget.publicId, accessToken);
      const deletedTitle = deleteTarget.title;
      setDeleteTarget(null);
      showToast(`"${deletedTitle}" deleted.`);
      loadBanners();
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete banner');
    } finally {
      setDeleting(false);
    }
  };

  const total = rows.length;
  const activeCount = rows.filter((b) => b.active !== false).length;
  const liveCount = rows.filter((b) => b.live === true).length;
  const scheduledCount = rows.filter((b) => liveStatusOf(b) === 'scheduled').length;
  const expiredCount = rows.filter((b) => liveStatusOf(b) === 'expired').length;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 className="page-title">Banner Management</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Manage promotional banners, placements, links and schedules.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href="/admin/products" className="btn ghost">
            <ArrowLeft size={16} /> Back to Products
          </Link>
          <button type="button" className="btn primary" onClick={() => openModal('create', null)}>
            <Plus size={16} /> Add Banner
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Banners</div>
          <div className="kpi-value">{total}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active Banners</div>
          <div className="kpi-value green">{activeCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Live Banners</div>
          <div className="kpi-value" style={{ color: 'var(--green)' }}>{liveCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Scheduled Banners</div>
          <div className="kpi-value saffron">{scheduledCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Expired Banners</div>
          <div className="kpi-value" style={{ color: 'var(--muted)' }}>{expiredCount}</div>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}
      {toast && <div className="auth-success" style={{ marginBottom: 16 }}>{toast}</div>}

      <div className="panel">
        <div className="panel-head">
          <h3>Catalog Banners ({totalElements})</h3>
          <BannerFilters
            query={query}
            onQueryChange={setQuery}
            status={statusFilter}
            onStatusChange={(val) => { setStatusFilter(val); setPage(0); }}
            liveStatus={liveFilter}
            onLiveStatusChange={(val) => { setLiveFilter(val); setPage(0); }}
            placement={placementFilter}
            onPlacementChange={(val) => { setPlacementFilter(val); setPage(0); }}
            placements={placements}
            sort={sort}
            onSortChange={(val) => { setSort(val); setPage(0); }}
            onReset={() => {
              setQuery('');
              setDebouncedQuery('');
              setStatusFilter('all');
              setLiveFilter('all');
              setPlacementFilter('all');
              setSort('sortOrder');
              setPage(0);
            }}
            totalCount={total}
            filteredCount={totalElements}
          />
        </div>

        <BannerTable
          banners={paged}
          loading={loading}
          page={safePage}
          size={size}
          totalElements={totalElements}
          totalPages={totalPages}
          onPageChange={setPage}
          onSizeChange={(newSize) => { setSize(newSize); setPage(0); }}
          onView={(b) => openDetails(b.publicId)}
          onEdit={(b) => openModal('edit', b.publicId)}
          onDelete={(b) => { setDeleteError(''); setDeleteTarget(b); }}
        />
      </div>

      <BannerForm
        open={modalOpen}
        mode={modalMode}
        bannerId={selectedBannerId}
        token={accessToken}
        onClose={() => setModalOpen(false)}
        onSaved={() => { loadBanners(); }}
      />

      <BannerDetails
        open={detailsOpen}
        bannerId={detailsId}
        token={accessToken}
        onClose={() => setDetailsOpen(false)}
      />

      <DeleteBannerDialog
        banner={deleteTarget}
        deleting={deleting}
        error={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}

export default function AdminBannersPage() {
  return (
    <AdminLayout>
      <BannersInner />
    </AdminLayout>
  );
}
