'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Plus, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import CatalogSwitcher from '../../../components/admin/products/CatalogSwitcher';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { adminCollectionService } from '../../../services/admin/admin-collection.service';
import type { AdminCollection } from '../../../types/collection.types';
import CollectionFilters from '../../../components/admin/collections/CollectionFilters';
import CollectionTable from '../../../components/admin/collections/CollectionTable';
import CollectionForm from '../../../components/admin/collections/CollectionForm';
import DeleteCollectionDialog from '../../../components/admin/collections/DeleteCollectionDialog';
import CollectionProductManager from '../../../components/admin/collections/CollectionProductManager';

function CollectionsInner() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<AdminCollection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [showOnHomeFilter, setShowOnHomeFilter] = useState<'all' | 'yes' | 'no'>('all');
  const [sortBy, setSortBy] = useState<'sortOrder' | 'name' | 'createdAt'>('sortOrder');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view'>('create');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminCollection | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const [productManagerOpen, setProductManagerOpen] = useState(false);
  const [productManagerCollection, setProductManagerCollection] = useState<AdminCollection | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const loadCollections = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const raw: unknown = await adminCollectionService.list(accessToken);
      const list: AdminCollection[] = Array.isArray(raw)
        ? raw
        : Array.isArray((raw as { content?: AdminCollection[] })?.content)
          ? ((raw as { content: AdminCollection[] }).content)
          : [];
      setRows(list);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load collections');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadCollections();
  }, [loadCollections]);

  const filtered = rows
    .filter((collection) => {
      const q = debouncedQuery.trim().toLowerCase();
      const qOk =
        !q ||
        collection.name?.toLowerCase().includes(q) ||
        collection.slug?.toLowerCase().includes(q) ||
        collection.description?.toLowerCase().includes(q);
      const statusOk =
        statusFilter === 'all' ||
        (statusFilter === 'active' && collection.active !== false) ||
        (statusFilter === 'inactive' && collection.active === false);
      const homeOk =
        showOnHomeFilter === 'all' ||
        (showOnHomeFilter === 'yes' && collection.showOnHome) ||
        (showOnHomeFilter === 'no' && !collection.showOnHome);
      return qOk && statusOk && homeOk;
    })
    .sort((a, b) => {
      let result = 0;
      if (sortBy === 'name') result = (a.name ?? '').localeCompare(b.name ?? '');
      else if (sortBy === 'createdAt') result = String(a.createdAt ?? '').localeCompare(String(b.createdAt ?? ''));
      else result = (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
      return sortDirection === 'asc' ? result : -result;
    });

  const totalElements = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / size));
  const safePage = Math.min(page, Math.max(0, totalPages - 1));
  const paged = filtered.slice(safePage * size, safePage * size + size);

  const openModal = (mode: 'create' | 'edit' | 'view', collectionId: string | null = null) => {
    setModalMode(mode);
    setSelectedCollectionId(collectionId);
    setModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminCollectionService.remove(deleteTarget.publicId, accessToken);
      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      showToast(`"${deletedName}" deleted.`);
      loadCollections();
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete collection');
    } finally {
      setDeleting(false);
    }
  };

  const total = rows.length;
  const activeCount = rows.filter((collection) => collection.active !== false).length;
  const inactiveCount = rows.filter((collection) => collection.active === false).length;
  const homeCount = rows.filter((collection) => collection.showOnHome).length;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <Link href="/admin/products" className="admin-back-link" aria-label="Back to Products">
            <ArrowLeft size={14} aria-hidden="true" /> Back
          </Link>
          <h1 className="page-title">Catalog Collections</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Manage catalog collections, product membership, ordering, and publishing state.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <CatalogSwitcher active="collections" />
          <button type="button" className="btn ghost" onClick={loadCollections} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : undefined} /> Refresh
          </button>
          <button type="button" className="btn primary" onClick={() => openModal('create', null)}>
            <Plus size={16} /> Add Collection
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Collections</div>
          <div className="kpi-value">{total}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active Collections</div>
          <div className="kpi-value green">{activeCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Inactive Collections</div>
          <div className="kpi-value" style={{ color: 'var(--muted)' }}>{inactiveCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Show on Home</div>
          <div className="kpi-value">{homeCount}</div>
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
          <h3>Catalog Collections ({totalElements})</h3>
          <CollectionFilters
            query={query}
            onQueryChange={setQuery}
            status={statusFilter}
            onStatusChange={(val) => {
              setStatusFilter(val);
              setPage(0);
            }}
            showOnHome={showOnHomeFilter}
            onShowOnHomeChange={(val) => {
              setShowOnHomeFilter(val);
              setPage(0);
            }}
            sortBy={sortBy}
            onSortByChange={(val) => {
              setSortBy(val);
              setPage(0);
            }}
            sortDirection={sortDirection}
            onSortDirectionChange={(val) => {
              setSortDirection(val);
              setPage(0);
            }}
            onReset={() => {
              setQuery('');
              setDebouncedQuery('');
              setStatusFilter('all');
              setShowOnHomeFilter('all');
              setSortBy('sortOrder');
              setSortDirection('asc');
              setPage(0);
            }}
          />
        </div>

        <CollectionTable
          collections={paged}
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
          onView={(collection) => openModal('view', collection.publicId)}
          onEdit={(collection) => openModal('edit', collection.publicId)}
          onDelete={(collection) => {
            setDeleteError('');
            setDeleteTarget(collection);
          }}
          onManageProducts={(collection) => {
            setProductManagerCollection(collection);
            setProductManagerOpen(true);
          }}
        />
      </div>

      <CollectionForm
        open={modalOpen}
        mode={modalMode}
        collectionId={selectedCollectionId}
        token={accessToken}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          loadCollections();
        }}
      />

      <DeleteCollectionDialog
        collection={deleteTarget}
        deleting={deleting}
        error={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <CollectionProductManager
        open={productManagerOpen}
        collection={productManagerOpen ? productManagerCollection : null}
        token={accessToken}
        onClose={() => setProductManagerOpen(false)}
        onSaved={() => {
          setProductManagerOpen(false);
          loadCollections();
        }}
      />
    </>
  );
}

export default function AdminCollectionsPage() {
  return (
    <AdminLayout>
      <CollectionsInner />
    </AdminLayout>
  );
}
