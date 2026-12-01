'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, Edit3, Eye, Image as ImageIcon, Trash2 } from 'lucide-react';
import type { AdminCategory } from '../../../types/category.types';

interface CategoryTableProps {
  categories: AdminCategory[];
  allCategories: AdminCategory[];
  loading: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (category: AdminCategory) => void;
  onEdit: (category: AdminCategory) => void;
  onDelete: (category: AdminCategory) => void;
}

export default function CategoryTable({
  categories,
  allCategories,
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
}: CategoryTableProps) {
  const parentName = (parentId?: string | null) => {
    if (!parentId) return '—';
    return allCategories.find((c) => c.publicId === parentId)?.name ?? parentId;
  };

  return (
    <>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Image</th>
              <th>Name</th>
              <th>Slug</th>
              <th>Description</th>
              <th>Parent Category</th>
              <th>Sort Order</th>
              <th>Status</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="muted" style={{ textAlign: 'center', padding: '28px 12px' }}>
                  Loading categories...
                </td>
              </tr>
            ) : categories.length === 0 ? (
              <tr>
                <td colSpan={8} className="muted" style={{ textAlign: 'center', padding: '32px 12px' }}>
                  No categories match your current filters.
                </td>
              </tr>
            ) : (
              categories.map((c) => (
                <tr key={c.publicId}>
                  <td>
                    {c.imageUrl ? (
                      <img className="thumb" src={c.imageUrl} alt={c.name} />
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
                    <div style={{ fontWeight: 600, color: 'var(--ink)' }}>{c.name}</div>
                  </td>
                  <td>
                    <div style={{ fontSize: 12, color: 'var(--muted)', fontFamily: 'monospace' }}>
                      {c.slug || '—'}
                    </div>
                  </td>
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
                      {c.description || '—'}
                    </div>
                  </td>
                  <td>{parentName(c.parentId)}</td>
                  <td>{c.sortOrder ?? 0}</td>
                  <td>
                    <span className={`badge ${c.active === false ? 'red' : 'green'}`}>
                      {c.active === false ? 'Inactive' : 'Active'}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onView(c)}
                        title="View details"
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onEdit(c)}
                        title="Edit category"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => onDelete(c)}
                        title="Delete category"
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
