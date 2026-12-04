'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, Eye, Image as ImageIcon, Pencil, Trash2 } from 'lucide-react';
import type { AdminCollection } from '../../../types/collection.types';

interface CollectionTableProps {
  collections: AdminCollection[];
  loading: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (collection: AdminCollection) => void;
  onEdit: (collection: AdminCollection) => void;
  onDelete: (collection: AdminCollection) => void;
  onManageProducts: (collection: AdminCollection) => void;
}

export default function CollectionTable({
  collections,
  loading,
  page,
  size,
  totalElements,
  totalPages,
  onPageChange,
  onSizeChange,
  onView,
  onEdit,
  onDelete,
  onManageProducts,
}: CollectionTableProps) {
  const formatDate = (value?: string) => value ? new Date(value).toLocaleDateString() : '—';
  return (
    <>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Image</th>
              <th>Name</th>
              <th>Slug</th>
              <th>Products</th>
              <th>Description</th>
              <th>Show on Home</th>
              <th>Sort Order</th>
              <th>Status</th>
              <th>Created</th>
              <th>Updated</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={11} className="muted" style={{ textAlign: 'center', padding: '28px 12px' }}>
                  Loading collections...
                </td>
              </tr>
            ) : collections.length === 0 ? (
              <tr>
                <td colSpan={11} className="muted" style={{ textAlign: 'center', padding: '32px 12px' }}>
                  No collections match your current filters.
                </td>
              </tr>
            ) : (
              collections.map((collection) => (
                <tr key={collection.publicId}>
                  <td>
                    {collection.imageUrl ? (
                      <img className="thumb" src={collection.imageUrl} alt={collection.name} />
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
                    <div style={{ fontWeight: 600, color: 'var(--ink)' }}>{collection.name}</div>
                  </td>
                  <td>
                    <div style={{ fontSize: 12, color: 'var(--muted)', fontFamily: 'monospace' }}>
                      {collection.slug || '—'}
                    </div>
                  </td>
                  <td>{collection.productIds?.length ?? collection.products?.length ?? 0}</td>
                  <td style={{ maxWidth: 220 }}>
                    <div
                      style={{
                        fontSize: 13,
                        color: 'var(--muted)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {collection.description || '—'}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${collection.showOnHome ? 'green' : 'muted'}`}>
                      {collection.showOnHome ? 'Yes' : 'No'}
                    </span>
                  </td>
                  <td>{collection.sortOrder ?? 0}</td>
                  <td>
                    <span className={`badge ${collection.active === false ? 'red' : 'green'}`}>
                      {collection.active === false ? 'Inactive' : 'Active'}
                    </span>
                  </td>
                  <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{formatDate(collection.createdAt)}</td>
                  <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{formatDate(collection.updatedAt)}</td>
                  <td>
                    <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onView(collection)}
                        title="View details"
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onEdit(collection)}
                        title="Edit collection"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onManageProducts(collection)}
                        title="Manage products"
                      >
                        Products
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => onDelete(collection)}
                        title="Delete collection"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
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
