'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Loader2, Plus, Upload } from 'lucide-react';
import CatalogSwitcher from '../../../components/admin/products/CatalogSwitcher';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { adminProductService } from '../../../services/admin/admin-product.service';
import { adminCategoryService } from '../../../services/admin/admin-category.service';
import { adminCollectionService } from '../../../services/admin/admin-collection.service';
import { adminProductAiDraftService } from '../../../services/admin/admin-product-ai-draft.service';
import type { AdminCategory } from '../../../types/category.types';
import type { AdminProductSummary, ProductStatus } from '../../../types/product.types';
import type { ProductDraftStatus } from '../../../types/product-ai-draft.types';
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
import AdminErrorAlert from '../../../components/admin/products/AdminErrorAlert';
import { toAdminError, type AdminErrorInfo } from '../../../lib/admin-api-errors';

function ProductsInner() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<AdminProductSummary[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState('');
  const [catalogCounts, setCatalogCounts] = useState({
    categories: 0,
    collections: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setErrorInfo] = useState<AdminErrorInfo | null>(null);
  const [errorProduct, setErrorProduct] = useState<AdminProductSummary | null>(null);
  const [toast, setToast] = useState('');
  const setError = (message: string) => {
    setErrorInfo(message ? { message, details: [] } : null);
    setErrorProduct(null);
  };
  const busyRef = useRef(false);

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
  const [archiveTarget, setArchiveTarget] = useState<AdminProductSummary | null>(null);

  // The AI buttons are shown only when the backend reports AI drafting as enabled.
  const [aiDraftStatus, setAiDraftStatus] = useState<ProductDraftStatus | null>(null);

  // CSV import / export state
  const [exporting, setExporting] = useState(false);
  const exportingRef = useRef(false);
  const [importOpen, setImportOpen] = useState(false);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 4000);
  };
  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  // Check AI draft availability once per page load (hidden while loading or on error).
  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    adminProductAiDraftService
      .status(accessToken, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setAiDraftStatus(res ?? null);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setAiDraftStatus(null);
        // Not fatal: the product form still works without AI.
        console.warn('AI product drafts unavailable:', cause instanceof Error ? cause.message : cause);
      });
    return () => controller.abort();
  }, [accessToken]);

  // Load categories once
  useEffect(() => {
    if (!accessToken) {
      setCategoriesLoading(false);
      return;
    }
    let active = true;
    setCategoriesLoading(true);
    setCategoriesError('');
    adminCategoryService
      .list(accessToken)
      .then((list) => {
        if (!active) return;
        setCategories(list);
        setCatalogCounts((current) => ({ ...current, categories: list.length }));
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setCategories([]);
        setCategoriesError(toAdminError(cause, 'Failed to load categories.', 'Category').message);
      })
      .finally(() => {
        if (active) setCategoriesLoading(false);
      });
    adminCollectionService
      .list(accessToken)
      .catch(() => [])
      .then((collections) => {
        setCatalogCounts((current) => ({
          ...current,
          collections: Array.isArray(collections) ? collections.length : 0,
        }));
      });
    return () => {
      active = false;
    };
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
      const content = res?.content ?? [];
      const pages = res?.totalPages ?? 0;
      // e.g. after deleting the last product on the last page: step back instead of showing an empty page.
      if (content.length === 0 && page > 0 && page >= pages) {
        setPage(Math.max(0, pages - 1));
        return;
      }
      setRows(content);
      setTotalElements(res?.totalElements ?? 0);
      setTotalPages(pages);
    } catch (err: unknown) {
      setRows([]);
      setErrorInfo(toAdminError(err, 'Failed to load products.', 'Product'));
      setErrorProduct(null);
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

  const handleProductSaved = (createdMessage?: string) => {
    if (createdMessage) showToast(createdMessage);
    // New products are listed first by default, so go back to page 1 (which reloads).
    if (createdMessage && page !== 0) setPage(0);
    else refreshAll();
  };

  const openModal = (
    mode: 'create' | 'edit' | 'view',
    productId: string | null = null,
    tab: ProductModalTab = 'basic',
  ) => {
    setError('');
    setModalMode(mode);
    setSelectedProductId(productId);
    setModalTab(tab);
    setModalOpen(true);
  };

  const handleStatusUpdate = async (p: AdminProductSummary, targetStatus: ProductStatus) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setActionLoadingId(p.publicId);
    setError('');
    try {
      await adminProductService.updateStatus(p.publicId, targetStatus, accessToken);
      showToast(
        targetStatus === 'ACTIVE'
          ? `"${p.name}" published to the storefront.`
          : targetStatus === 'ARCHIVED'
            ? `"${p.name}" archived.`
            : `"${p.name}" moved back to Draft.`,
      );
      refreshAll();
    } catch (err: unknown) {
      const info = toAdminError(err, `Failed to change status for "${p.name}".`, 'Product');
      setErrorInfo(
        info.code === 'PRODUCT_NOT_PUBLISHABLE'
          ? { ...info, message: `"${p.name}" cannot be published yet. Complete the following:` }
          : info,
      );
      // Offer a shortcut to fix publish problems in the editor.
      setErrorProduct(info.code === 'PRODUCT_NOT_PUBLISHABLE' ? p : null);
      if (info.status === 404) refreshAll();
    } finally {
      busyRef.current = false;
      setActionLoadingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || busyRef.current) return;
    busyRef.current = true;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminProductService.remove(deleteTarget.publicId, accessToken);
      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      showToast(`"${deletedName}" deleted.`);
      refreshAll();
    } catch (err: unknown) {
      const info = toAdminError(err, 'Failed to delete product.', 'Product');
      setDeleteError([info.message, ...info.details].join(' '));
      if (info.status === 404) refreshAll();
    } finally {
      busyRef.current = false;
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
      `Import complete: ${report.productsCreated} product(s) created, ${report.productsUpdated} updated; ${report.variantsCreated} variant(s) created, ${report.variantsUpdated} updated.`,
    );
  };

  return (
    <>
      <div className="catalog-page-head">
        <h1 className="page-title">Products</h1>
      </div>

      <div className="catalog-toolbar">
        <div className="catalog-toolbar-actions">
          <button
            type="button"
            className="btn ghost"
            onClick={() => setImportOpen(true)}
            disabled={exporting}
          >
            <Upload size={15} /> Import CSV
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => openModal('create', null, 'basic')}
          >
            <Plus size={15} /> Add New Product
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={handleExportCsv}
            disabled={exporting}
          >
            {exporting ? <Loader2 size={15} className="spin" /> : <Download size={15} />}
            {exporting ? 'Exporting...' : 'Export'}
          </button>
        </div>
        <CatalogSwitcher counts={catalogCounts} />
      </div>

      <AdminErrorAlert
        error={error}
        style={{ marginBottom: 16 }}
        action={errorProduct && (
          <button
            type="button"
            className="btn ghost small"
            onClick={() => {
              const target = errorProduct;
              setError('');
              openModal('edit', target.publicId, 'basic');
            }}
          >
            Open “{errorProduct.name}” to fix
          </button>
        )}
      />

      {toast && (
        <div className="auth-success" role="status" style={{ marginBottom: 16 }}>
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
          onMoveToDraft={(p) => handleStatusUpdate(p, 'DRAFT')}
          onEdit={(p) => openModal('edit', p.publicId, 'basic')}
          onManageVariants={(p) => openModal('edit', p.publicId, 'variants')}
          onManageImages={(p) => openModal('edit', p.publicId, 'images')}
          onPublish={(p) => handleStatusUpdate(p, 'ACTIVE')}
          onArchive={(p) => setArchiveTarget(p)}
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
        categoriesLoading={categoriesLoading}
        categoriesError={categoriesError}
        token={accessToken}
        aiDraftStatus={aiDraftStatus}
        onClose={() => setModalOpen(false)}
        onSaved={handleProductSaved}
      />

      {archiveTarget && (
        <div className="modal-backdrop" onClick={() => setArchiveTarget(null)}>
          <div className="confirm-box" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>Archive product?</h3>
            <p className="muted">
              “{archiveTarget.name}” will be hidden from the storefront. You can publish it again later.
            </p>
            <div className="btn-row">
              <button data-modal-close type="button" className="btn ghost" onClick={() => setArchiveTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn dark"
                onClick={() => {
                  const target = archiveTarget;
                  setArchiveTarget(null);
                  void handleStatusUpdate(target, 'ARCHIVED');
                }}
              >
                Archive
              </button>
            </div>
          </div>
        </div>
      )}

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
