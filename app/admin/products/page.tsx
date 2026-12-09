'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Loader2, Plus, Upload } from 'lucide-react';
import Link from 'next/link';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { adminProductService } from '../../../services/admin/admin-product.service';
import { adminCategoryService } from '../../../services/admin/admin-category.service';
import { adminCollectionService } from '../../../services/admin/admin-collection.service';
import { adminBannerService } from '../../../services/admin/admin-banner.service';
import type { AdminCategory } from '../../../types/category.types';
import type { AdminProductSummary, ProductStatus } from '../../../types/product.types';
import type { CsvImportReport } from '../../../types/product-csv.types';
import {
  describeCsvError,
  downloadBlob,
  ensureUtf8Bom,
  productCsvFilename,
} from '../../../lib/product-csv';
import ProductFilters from '../../../components/admin/products/ProductFilters';
import ProductTable from '../../../components/admin/products/ProductTable';
import ProductForm, { type ProductModalTab } from '../../../components/admin/products/ProductForm';
import DeleteProductDialog from '../../../components/admin/products/DeleteProductDialog';
import ImportCsvDialog from '../../../components/admin/products/ImportCsvDialog';

function ProductsInner() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<AdminProductSummary[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [catalogCounts, setCatalogCounts] = useState({
    categories: 0,
    collections: 0,
    banners: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Server-side query state
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProductStatus | ''>('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sort, setSort] = useState('updatedAt,DESC');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view'>('create');
  const [modalTab, setModalTab] = useState<ProductModalTab>('basic');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  // Delete & status action state
  const [deleteTarget, setDeleteTarget] = useState<AdminProductSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // CSV import / export state
  const [exporting, setExporting] = useState(false);
  const exportingRef = useRef(false);
  const [importOpen, setImportOpen] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  // Load categories once
  useEffect(() => {
    if (!accessToken) return;
    adminCategoryService
      .list(accessToken)
      .then((list) => {
        const categoryList = Array.isArray(list) ? list : [];
        setCategories(categoryList);
        setCatalogCounts((current) => ({ ...current, categories: categoryList.length }));
      })
      .catch(() => {
        /* ignore category fetch error here; product table still works */
      });
    Promise.all([
      adminCollectionService.list(accessToken).catch(() => []),
      adminBannerService.list(accessToken).catch(() => []),
    ]).then(([collections, banners]) => {
      setCatalogCounts((current) => ({
        ...current,
        collections: Array.isArray(collections) ? collections.length : 0,
        banners: Array.isArray(banners) ? banners.length : 0,
      }));
    });
  }, [accessToken]);

  const loadProducts = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const res = await adminProductService.list(
        {
          q: debouncedQuery,
          status: statusFilter,
          categoryId: categoryFilter,
          page,
          size,
          sort,
        },
        accessToken,
      );
      setRows(res?.content ?? []);
      setTotalElements(res?.totalElements ?? 0);
      setTotalPages(res?.totalPages ?? 0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [accessToken, debouncedQuery, statusFilter, categoryFilter, page, size, sort]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const refreshAll = () => {
    loadProducts();
  };

  const openModal = (
    mode: 'create' | 'edit' | 'view',
    productId: string | null = null,
    tab: ProductModalTab = 'basic',
  ) => {
    setModalMode(mode);
    setSelectedProductId(productId);
    setModalTab(tab);
    setModalOpen(true);
  };

  const handleStatusUpdate = async (p: AdminProductSummary, targetStatus: ProductStatus) => {
    setActionLoadingId(p.publicId);
    setError('');
    try {
      await adminProductService.updateStatus(p.publicId, targetStatus, accessToken);
      showToast(
        targetStatus === 'ACTIVE'
          ? `"${p.name}" published to the storefront.`
          : `"${p.name}" archived.`,
      );
      refreshAll();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : `Failed to change status for "${p.name}".`,
      );
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminProductService.remove(deleteTarget.publicId, accessToken);
      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      showToast(`"${deletedName}" deleted.`);
      refreshAll();
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete product');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = async () => {
    if (exportingRef.current) return;
    if (!accessToken) {
      setError('Not authenticated. Please log in again.');
      return;
    }
    exportingRef.current = true;
    setExporting(true);
    setError('');
    try {
      const blob = await adminProductService.exportCsv(accessToken);
      const csvBlob = await ensureUtf8Bom(blob);
      downloadBlob(csvBlob, productCsvFilename());
      showToast('Products CSV exported successfully (one row per variant).');
    } catch (err: unknown) {
      setError(describeCsvError(err, 'Failed to export products CSV.'));
    } finally {
      exportingRef.current = false;
      setExporting(false);
    }
  };

  const handleImported = (report: CsvImportReport) => {
    setError('');
    refreshAll();
    showToast(
      `Import complete: ${report.productsCreated} product(s) created, ${report.productsUpdated} updated.`,
    );
  };

  return (
    <>
      <div className="catalog-page-head">
        <h1 className="page-title">Products</h1>
        <div className="panel-actions csv-page-actions">
          <button
            type="button"
            className="btn ghost"
            onClick={() => setImportOpen(true)}
            disabled={exporting}
          >
            <Upload size={16} /> Import CSV
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={handleExportCsv}
            disabled={exporting}
          >
            {exporting ? <Loader2 size={16} className="spin" /> : <Download size={16} />}
            {exporting ? 'Exporting...' : 'Export'}
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => openModal('create', null, 'basic')}
          >
            <Plus size={16} /> New product
          </button>
        </div>
      </div>

      <nav className="catalog-tabs" aria-label="Catalog sections">
        <Link href="/admin/categories" className="catalog-tab">
          Categories <span>({catalogCounts.categories})</span>
        </Link>
        <Link href="/admin/collections" className="catalog-tab">
          Collections <span>({catalogCounts.collections})</span>
        </Link>
        <Link href="/admin/banners" className="catalog-tab">
          Home banners <span>({catalogCounts.banners})</span>
        </Link>
      </nav>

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

      <div className="panel catalog-products-panel">
        <div className="panel-head catalog-products-filters">
          <ProductFilters
            query={query}
            onQueryChange={setQuery}
            status={statusFilter}
            onStatusChange={(val) => {
              setStatusFilter(val);
              setPage(0);
            }}
            categoryId={categoryFilter}
            onCategoryChange={(val) => {
              setCategoryFilter(val);
              setPage(0);
            }}
            sort={sort}
            onSortChange={(val) => {
              setSort(val);
              setPage(0);
            }}
            categories={categories}
            onReset={() => {
              setQuery('');
              setDebouncedQuery('');
              setStatusFilter('');
              setCategoryFilter('');
              setSort('updatedAt,DESC');
              setPage(0);
            }}
          />
        </div>

        <ProductTable
          products={rows}
          loading={loading}
          page={page}
          size={size}
          totalElements={totalElements}
          totalPages={totalPages}
          onPageChange={setPage}
          onSizeChange={(newSize) => {
            setSize(newSize);
            setPage(0);
          }}
          onView={(p) => openModal('view', p.publicId, 'basic')}
          onEdit={(p) => openModal('edit', p.publicId, 'basic')}
          onManageVariants={(p) => openModal('edit', p.publicId, 'variants')}
          onManageImages={(p) => openModal('edit', p.publicId, 'images')}
          onPublish={(p) => handleStatusUpdate(p, 'ACTIVE')}
          onArchive={(p) => handleStatusUpdate(p, 'ARCHIVED')}
          onDelete={(p) => {
            setDeleteError('');
            setDeleteTarget(p);
          }}
          actionLoadingId={actionLoadingId}
        />
      </div>

      <ProductForm
        open={modalOpen}
        mode={modalMode}
        initialTab={modalTab}
        productId={selectedProductId}
        categories={categories}
        token={accessToken}
        onClose={() => setModalOpen(false)}
        onSaved={refreshAll}
      />

      <DeleteProductDialog
        product={deleteTarget}
        deleting={deleting}
        error={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <ImportCsvDialog
        open={importOpen}
        token={accessToken}
        onClose={() => setImportOpen(false)}
        onImported={handleImported}
      />
    </>
  );
}

export default function AdminProductsPage() {
  return (
    <AdminLayout>
      <ProductsInner />
    </AdminLayout>
  );
}
