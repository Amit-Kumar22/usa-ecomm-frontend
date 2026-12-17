'use client';

import React from 'react';
import {
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Image as ImageIcon,
  Layers,
  Loader2,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { AdminProductSummary } from '../../../types/product.types';
import ProductStatusBadge from './ProductStatusBadge';

interface ProductTableProps {
  products: AdminProductSummary[];
  loading: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (product: AdminProductSummary) => void;
  onEdit: (product: AdminProductSummary) => void;
  onManageVariants: (product: AdminProductSummary) => void;
  onManageImages: (product: AdminProductSummary) => void;
  onPublish: (product: AdminProductSummary) => void;
  onArchive: (product: AdminProductSummary) => void;
  onMoveToDraft?: (product: AdminProductSummary) => void;
  onDelete: (product: AdminProductSummary) => void;
  actionLoadingId?: string | null;
}

function formatUpdatedAt(iso?: string) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function ProductTable({
  products,
  loading,
  page,
  size,
  totalElements,
  totalPages,
  onPageChange,
  onSizeChange,
  onView,
  onEdit,
  onManageVariants,
  onManageImages,
  onPublish,
  onArchive,
  onMoveToDraft,
  onDelete,
  actionLoadingId,
}: ProductTableProps) {
  return (
    <>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Image</th>
              <th>Product</th>
              <th>Type</th>
              <th>Slug</th>
              <th>Category</th>
              <th>Min Price</th>
              <th>Variants</th>
              <th>Status</th>
              <th>Last Updated</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={10} className="muted" style={{ textAlign: 'center', padding: '28px 12px' }}>
                  Loading products...
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={10} className="muted" style={{ textAlign: 'center', padding: '32px 12px' }}>
                  No products match your current filters.
                </td>
              </tr>
            ) : (
              products.map((p) => {
                const isBusy = actionLoadingId === p.publicId;
                return (
                  <tr key={p.publicId}>
                    <td>
                      {p.imageUrl ? (
                        <img className="thumb" src={p.imageUrl} alt={p.name} />
                      ) : (
                        <div
                          className="thumb"
                          style={{
                            background: 'var(--cream)',
                            border: '1px solid var(--line)',
                            display: 'grid',
                            placeItems: 'center',
                            color: 'var(--muted)',
                          }}
                        >
                          <ImageIcon size={16} />
                        </div>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="product-name-link"
                        onClick={() => onView(p)}
                        title="View details"
                      >
                        {p.name}
                      </button>
                    </td>
                    <td>
                      <span className="badge" style={{ fontSize: 11 }}>
                        {p.productType === 'APPAREL' ? 'Apparel' : 'Food'}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontSize: 12, color: 'var(--muted)', fontFamily: 'monospace' }}>
                        {p.slug}
                      </div>
                    </td>
                    <td>{p.categoryName || '—'}</td>
                    <td>
                      {p.minPrice?.amount ? (
                        <span style={{ fontWeight: 600 }}>
                          ${Number(p.minPrice.amount).toFixed(2)}{' '}
                          <small className="muted" style={{ fontWeight: 400 }}>
                            {p.minPrice.currency || 'USD'}
                          </small>
                        </span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>
                      <span className="badge">{p.variantCount ?? 0}</span>
                    </td>
                    <td>
                      <ProductStatusBadge status={p.status} />
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                      {formatUpdatedAt(p.updatedAt)}
                    </td>
                    <td>
                      <div className="row-actions product-row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onView(p)}
                          title="View details"
                          disabled={isBusy}
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onEdit(p)}
                          title="Edit product"
                          disabled={isBusy}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onManageVariants(p)}
                          title="Manage variants"
                          disabled={isBusy}
                        >
                          <Layers size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onManageImages(p)}
                          title="Manage images"
                          disabled={isBusy}
                        >
                          <ImageIcon size={14} />
                        </button>
                        {p.status !== 'ACTIVE' ? (
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ background: '#e8f5ee', color: 'var(--green-dark)' }}
                            onClick={() => onPublish(p)}
                            title="Publish product"
                            aria-label={`Publish ${p.name}`}
                            disabled={isBusy}
                          >
                            {isBusy ? <Loader2 size={14} className="spin" /> : <CheckCircle2 size={14} />}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ background: '#fdf0dc', color: '#9a6210' }}
                            onClick={() => onArchive(p)}
                            title="Archive product"
                            disabled={isBusy}
                          >
                            {isBusy ? <Loader2 size={14} className="spin" /> : <Archive size={14} />}
                          </button>
                        )}
                        {p.status === 'ARCHIVED' && onMoveToDraft && (
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => onMoveToDraft(p)}
                            title="Move back to draft"
                            aria-label={`Move ${p.name} back to draft`}
                            disabled={isBusy}
                          >
                            <RotateCcw size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => onDelete(p)}
                          title="Delete product"
                          disabled={isBusy}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginTop: 16,
          flexWrap: 'wrap',
          fontSize: 13,
          color: 'var(--muted)',
        }}
      >
        <div>
          Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({totalElements} total)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select
            value={size}
            onChange={(e) => onSizeChange(Number(e.target.value))}
            aria-label="Rows per page"
            style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '6px 10px' }}
          >
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </select>
          <button
            type="button"
            className="btn ghost small"
            disabled={page <= 0 || loading}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft size={14} /> Prev
          </button>
          <button
            type="button"
            className="btn ghost small"
            disabled={page + 1 >= totalPages || loading}
            onClick={() => onPageChange(page + 1)}
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </>
  );
}
