'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { adminCouponService } from '../../../services/admin/admin-coupon.service';
import type { AdminCoupon } from '../../../types/coupon.types';
import CouponFilters from '../../../components/admin/coupons/CouponFilters';
import CouponTable from '../../../components/admin/coupons/CouponTable';
import CouponForm from '../../../components/admin/coupons/CouponForm';
import CouponDetails from '../../../components/admin/coupons/CouponDetails';
import DeleteCouponDialog from '../../../components/admin/coupons/DeleteCouponDialog';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

function isUsageLimitReached(c: AdminCoupon): boolean {
  const total = c.usageLimitTotal;
  if (total === null || total === undefined || total <= 0) return false;
  return (c.timesUsed ?? 0) >= total;
}

export default function AdminCouponsPage() {
  return (
    <AdminLayout>
      <CouponsInner />
    </AdminLayout>
  );
}

function CouponsInner() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<AdminCoupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [sort, setSort] = useState('createdAt,DESC');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view'>('create');
  const [selectedCouponId, setSelectedCouponId] = useState<string | null>(null);

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsId, setDetailsId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminCoupon | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, 4500);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const loadCoupons = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const res = await adminCouponService.list(
        {
          q: debouncedQuery,
          active: statusFilter === 'active' ? true : statusFilter === 'inactive' ? false : undefined,
          page,
          size,
          sort,
        },
        accessToken,
      );
      const list: AdminCoupon[] = Array.isArray(res) ? res : Array.isArray(res?.content) ? res.content : [];
      setRows(list);
      setTotalElements(res?.totalElements ?? list.length);
      setTotalPages(Math.max(1, res?.totalPages ?? Math.ceil(list.length / size)));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load coupons');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [accessToken, debouncedQuery, statusFilter, page, size, sort]);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  const openModal = (mode: 'create' | 'edit' | 'view', couponId: string | null = null) => {
    setModalMode(mode);
    setSelectedCouponId(couponId);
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
      await adminCouponService.remove(deleteTarget.publicId, accessToken);
      const deletedCode = deleteTarget.code;
      setDeleteTarget(null);
      showToast('success', `"${deletedCode}" deleted.`);
      loadCoupons();
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete coupon');
    } finally {
      setDeleting(false);
    }
  };

  const safePage = Math.min(page, Math.max(0, totalPages - 1));
  const activeCount = rows.filter((c) => c.active).length;
  const inactiveCount = rows.filter((c) => !c.active).length;
  const usageLimitReached = rows.filter(isUsageLimitReached).length;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 className="page-title">Coupon Management</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Create, search and manage discount coupons for your store.</p>
        </div>
        <button type="button" className="btn primary" onClick={() => openModal('create', null)}>
          <Plus size={16} /> Add Coupon
        </button>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Coupons</div>
          <div className="kpi-value">{rows.length}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active Coupons</div>
          <div className="kpi-value green">{activeCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Inactive Coupons</div>
          <div className="kpi-value" style={{ color: 'var(--muted)' }}>{inactiveCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Usage Limit Reached</div>
          <div className="kpi-value saffron">{usageLimitReached}</div>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}
      {toast && <div className={`toast ${toast.type}`} role="status">{toast.message}</div>}

      <div className="panel">
        <div className="panel-head">
          <h3>Coupons ({totalElements})</h3>
          <CouponFilters
            query={query}
            onQueryChange={setQuery}
            status={statusFilter}
            onStatusChange={(val) => { setStatusFilter(val); setPage(0); }}
            sort={sort}
            onSortChange={(val) => { setSort(val); setPage(0); }}
            onReset={() => {
              setQuery('');
              setDebouncedQuery('');
              setStatusFilter('all');
              setSort('createdAt,DESC');
              setPage(0);
            }}
          />
        </div>

        <CouponTable
          coupons={rows}
          loading={loading}
          page={safePage}
          size={size}
          totalElements={totalElements}
          totalPages={totalPages}
          onPageChange={setPage}
          onSizeChange={(newSize) => { setSize(newSize); setPage(0); }}
          onView={(c) => openDetails(c.publicId)}
          onEdit={(c) => openModal('edit', c.publicId)}
          onDelete={(c) => { setDeleteError(''); setDeleteTarget(c); }}
        />
      </div>

      <CouponForm
        open={modalOpen}
        mode={modalMode}
        couponId={selectedCouponId}
        token={accessToken}
        onClose={() => setModalOpen(false)}
        onSaved={(message) => {
          showToast('success', message ?? 'Coupon saved.');
          // New coupons are listed first by default, so go back to page 1 (which reloads).
          if (modalMode === 'create' && page !== 0) setPage(0);
          else loadCoupons();
        }}
      />

      <CouponDetails
        open={detailsOpen}
        couponId={detailsId}
        token={accessToken}
        onClose={() => setDetailsOpen(false)}
        onEdit={(c) => { setDetailsOpen(false); openModal('edit', c.publicId); }}
      />

      <DeleteCouponDialog
        coupon={deleteTarget}
        deleting={deleting}
        error={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
