'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import Link from 'next/link';
import CatalogSwitcher from '../../../components/admin/products/CatalogSwitcher';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { adminCategoryService } from '../../../services/admin/admin-category.service';
import type { AdminCategory } from '../../../types/category.types';
import CategoryFilters from '../../../components/admin/categories/CategoryFilters';
import CategoryTable from '../../../components/admin/categories/CategoryTable';
import CategoryForm from '../../../components/admin/categories/CategoryForm';
import DeleteCategoryDialog from '../../../components/admin/categories/DeleteCategoryDialog';

function CategoriesInner() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view'>('create');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminCategory | null>(null);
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

  const loadCategories = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const raw: any = await adminCategoryService.list(accessToken);
      const list: AdminCategory[] = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.content)
          ? raw.content
          : Array.isArray(raw?.data)
            ? raw.data
            : [];
      setRows(list);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load categories');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const filtered = rows
    .filter((c) => {
      const q = debouncedQuery.trim().toLowerCase();
      const qOk =
        !q ||
        c.name?.toLowerCase().includes(q) ||
        c.slug?.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q);
      const statusOk =
        statusFilter === 'all' ||
        (statusFilter === 'active' && c.active !== false) ||
        (statusFilter === 'inactive' && c.active === false);
      return qOk && statusOk;
    })
    .sort((a, b) => {
      const so = (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
      if (so !== 0) return so;
      return (a.name ?? '').localeCompare(b.name ?? '');
    });

  const totalElements = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / size));
  const safePage = Math.min(page, Math.max(0, totalPages - 1));
  const paged = filtered.slice(safePage * size, safePage * size + size);

  const openModal = (mode: 'create' | 'edit' | 'view', categoryId: string | null = null) => {
    setModalMode(mode);
    setSelectedCategoryId(categoryId);
    setModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminCategoryService.remove(deleteTarget.publicId, accessToken);
      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      showToast(`"${deletedName}" deleted.`);
      loadCategories();
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete category');
    } finally {
      setDeleting(false);
    }
  };

  const total = rows.length;
  const activeCount = rows.filter((c) => c.active !== false).length;
  const inactiveCount = rows.filter((c) => c.active === false).length;

  return (
    <>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: 18,
        }}
      >
        <div>
          <Link href="/admin/products" className="admin-back-link" aria-label="Back to Products">
            <ArrowLeft size={14} aria-hidden="true" /> Back
          </Link>
          <h1 className="page-title">Catalog Categories</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Manage catalog categories, hierarchy, ordering, and publishing state.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <CatalogSwitcher active="categories" />
          <button
            type="button"
            className="btn primary"
            onClick={() => openModal('create', null)}
          >
            <Plus size={16} /> Add Category
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Categories</div>
          <div className="kpi-value">{total}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active Categories</div>
          <div className="kpi-value green">{activeCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Inactive Categories</div>
          <div className="kpi-value" style={{ color: 'var(--muted)' }}>{inactiveCount}</div>
        </div>
      </div>

      {error && (
        <div className="auth-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {toast && (
        <div className="auth-success" style={{ marginBottom: 16 }}>
          {toast}
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <h3>Catalog Categories ({totalElements})</h3>
          <CategoryFilters
            query={query}
            onQueryChange={setQuery}
            status={statusFilter}
            onStatusChange={(val) => {
              setStatusFilter(val);
              setPage(0);
            }}
            onReset={() => {
              setQuery('');
              setDebouncedQuery('');
              setStatusFilter('all');
              setPage(0);
            }}
          />
        </div>

        <CategoryTable
          categories={paged}
          allCategories={rows}
          loading={loading}
          page={safePage}
          size={size}
          totalElements={totalElements}
          totalPages={totalPages}
          onPageChange={setPage}
          onSizeChange={(newSize) => {
            setSize(newSize);
            setPage(0);
          }}
          onView={(c) => openModal('view', c.publicId)}
          onEdit={(c) => openModal('edit', c.publicId)}
          onDelete={(c) => {
            setDeleteError('');
            setDeleteTarget(c);
          }}
        />
      </div>

      <CategoryForm
        open={modalOpen}
        mode={modalMode}
        categoryId={selectedCategoryId}
        categories={rows}
        token={accessToken}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          loadCategories();
        }}
      />

      <DeleteCategoryDialog
        category={deleteTarget}
        deleting={deleting}
        error={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}

export default function AdminCategoriesPage() {
  return (
    <AdminLayout>
      <CategoriesInner />
    </AdminLayout>
  );
}
