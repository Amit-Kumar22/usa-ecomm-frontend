'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, RefreshCw, Search, X } from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { adminComboService } from '../../../services/admin/admin-combo.service';
import type { Combo } from '../../../types/combo.types';
import { COMBO_SORT_OPTIONS, DEFAULT_COMBO_SORT, comboErrorMessage } from '../../../lib/admin-combos';
import ComboTable from '../../../components/admin/combos/ComboTable';
import ComboForm from '../../../components/admin/combos/ComboForm';
import ComboDetails from '../../../components/admin/combos/ComboDetails';
import DeleteComboDialog from '../../../components/admin/combos/DeleteComboDialog';

type ActiveFilter = 'all' | 'active' | 'inactive';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

export default function AdminCombosPage() {
  return (
    <AdminLayout>
      <CombosInner />
    </AdminLayout>
  );
}

function CombosInner() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<Combo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>('all');
  const [sort, setSort] = useState(DEFAULT_COMBO_SORT);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [formComboId, setFormComboId] = useState<string | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Combo | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((type: ToastState['type'], message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, 4500);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const loadCombos = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const res = await adminComboService.getCombos(
        {
          q: debouncedQuery,
          active: activeFilter === 'active' ? true : activeFilter === 'inactive' ? false : undefined,
          page,
          size,
          sort,
        },
        accessToken,
      );
      const list = Array.isArray(res?.content) ? res.content : [];
      setRows(list);
      setTotalElements(res?.totalElements ?? list.length);
      setTotalPages(Math.max(1, res?.totalPages ?? 1));
    } catch (err) {
      setError(comboErrorMessage(err, 'Failed to load buy-together deals.'));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [accessToken, debouncedQuery, activeFilter, page, size, sort]);

  useEffect(() => {
    void loadCombos();
  }, [loadCombos]);

  // A page past the end (e.g. after deleting the last row of the last page) steps back.
  useEffect(() => {
    if (!loading && page > 0 && page >= totalPages) setPage(totalPages - 1);
  }, [loading, page, totalPages]);

  const openForm = (comboId: string | null) => {
    setFormComboId(comboId);
    setFormOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminComboService.deleteCombo(deleteTarget.comboId, accessToken);
      const name = deleteTarget.name;
      setDeleteTarget(null);
      showToast('success', `"${name}" deleted.`);
      void loadCombos();
    } catch (err) {
      const status = (err as { status?: number } | null)?.status;
      if (status === 404) {
        // Already gone: close the dialog and refresh so the row disappears.
        setDeleteTarget(null);
        showToast('error', comboErrorMessage(err, 'Combo not found.'));
        void loadCombos();
      } else {
        setDeleteError(comboErrorMessage(err, 'Failed to delete combo.'));
      }
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = Boolean(query.trim() || activeFilter !== 'all' || sort !== DEFAULT_COMBO_SORT);

  return (
    <>
      <div className="combo-page-head">
        <div>
          <h1 className="page-title">Buy-Together Deals</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Bundle product variants and give customers a discount when they buy the set.</p>
        </div>
        <div className="combo-page-actions">
          <button type="button" className="btn ghost" onClick={() => void loadCombos()} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : undefined} /> Refresh
          </button>
          <button type="button" className="btn primary" onClick={() => openForm(null)}>
            <Plus size={16} /> Create Combo
          </button>
        </div>
      </div>

      {error && (
        <div className="auth-error combo-page-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn ghost small" onClick={() => void loadCombos()}>Retry</button>
        </div>
      )}
      {toast && <div className={`toast ${toast.type}`} role="status">{toast.message}</div>}

      <div className="panel">
        <div className="panel-head">
          <h3>Combos ({totalElements})</h3>
          <div className="panel-actions combo-filters">
            <div className="combo-search">
              <Search size={14} />
              <input
                placeholder="Search name or slug..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search combos"
              />
            </div>
            <select value={activeFilter} onChange={(e) => { setActiveFilter(e.target.value as ActiveFilter); setPage(0); }} aria-label="Filter by status">
              <option value="all">All combos</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(0); }} aria-label="Sort combos">
              {COMBO_SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            {hasFilters && (
              <button
                type="button"
                className="btn ghost small"
                onClick={() => { setQuery(''); setDebouncedQuery(''); setActiveFilter('all'); setSort(DEFAULT_COMBO_SORT); setPage(0); }}
              >
                <X size={14} /> Clear
              </button>
            )}
          </div>
        </div>

        <ComboTable
          combos={rows}
          loading={loading}
          page={Math.min(page, Math.max(0, totalPages - 1))}
          size={size}
          totalElements={totalElements}
          totalPages={totalPages}
          onPageChange={setPage}
          onSizeChange={(n) => { setSize(n); setPage(0); }}
          onView={(c) => setDetailsId(c.comboId)}
          onEdit={(c) => openForm(c.comboId)}
          onDelete={(c) => { setDeleteError(''); setDeleteTarget(c); }}
        />
      </div>

      <ComboForm
        open={formOpen}
        comboId={formComboId}
        token={accessToken}
        onClose={() => setFormOpen(false)}
        onSaved={(combo, mode) => {
          showToast('success', mode === 'create' ? `"${combo.name}" created.` : `"${combo.name}" updated.`);
          void loadCombos();
        }}
      />

      <ComboDetails
        open={detailsId !== null}
        comboId={detailsId}
        token={accessToken}
        onClose={() => setDetailsId(null)}
        onEdit={(c) => { setDetailsId(null); openForm(c.comboId); }}
      />

      <DeleteComboDialog
        combo={deleteTarget}
        deleting={deleting}
        error={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
