'use client';

import React from 'react';
import {
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Edit3,
  Eye,
  Trash2,
} from 'lucide-react';
import {
  supplierActiveTone,
  supplierRatingLabel,
} from '../../../lib/procurement';
import { formatDateTime, shortId } from '../../../lib/payments';
import type {
  SortDirection,
  Supplier,
  SupplierSortField,
} from '../../../types/procurement.types';

const COLUMN_COUNT = 8;

interface SupplierTableProps {
  suppliers: Supplier[];
  loading: boolean;
  meta: { page: number; size: number; totalElements: number; totalPages: number };
  sortField: SupplierSortField;
  sortDirection: SortDirection;
  onSort: (field: SupplierSortField) => void;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (supplier: Supplier) => void;
  onEdit: (supplier: Supplier) => void;
  onDelete: (supplier: Supplier) => void;
}

function SortIndicator({ active, direction }: { active: boolean; direction: SortDirection }) {
  if (!active) return <ChevronDown size={13} style={{ opacity: 0.25 }} />;
  return direction === 'ASC' ? <ChevronUp size={13} /> : <ChevronDown size={13} />;
}

export default function SupplierTable({
  suppliers,
  loading,
  meta,
  sortField,
  sortDirection,
  onSort,
  onPageChange,
  onSizeChange,
  onView,
  onEdit,
  onDelete,
}: SupplierTableProps) {
  const sortableHeader = (field: SupplierSortField, label: string) => (
    <th key={field}>
      <button
        type="button"
        onClick={() => onSort(field)}
        aria-sort={sortField === field ? (sortDirection === 'ASC' ? 'ascending' : 'descending') : 'none'}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          background: 'none',
          border: 0,
          padding: 0,
          font: 'inherit',
          color: 'inherit',
          cursor: 'pointer',
        }}
      >
        {label}
        <SortIndicator active={sortField === field} direction={sortDirection} />
      </button>
    </th>
  );

  return (
    <>
      <div className="table-wrap">
        <table className="data-table payment-table">
          <thead>
            <tr>
              {sortableHeader('code', 'Code')}
              {sortableHeader('name', 'Supplier')}
              <th>Contact</th>
              <th>Location</th>
              {sortableHeader('rating', 'Rating')}
              <th>Status</th>
              {sortableHeader('createdAt', 'Created')}
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, row) => (
                <tr key={`skeleton-${row}`}>
                  {Array.from({ length: COLUMN_COUNT }).map((__, column) => (
                    <td key={column}>
                      <span className="skeleton" style={{ width: column === 1 ? 110 : 56, height: 11 }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : suppliers.length === 0 ? (
              <tr>
                <td colSpan={COLUMN_COUNT}>
                  <div className="payment-empty">
                    <span className="payment-empty-icon"><Building2 size={22} /></span>
                    <b>No suppliers found</b>
                    <span>Try a different search term or status filter.</span>
                  </div>
                </td>
              </tr>
            ) : (
              suppliers.map((supplier) => {
                const active = supplier.active !== false;
                return (
                  <tr key={supplier.publicId}>
                    <td>
                      <div className="mono" style={{ fontSize: 12, fontWeight: 600 }}>{supplier.code || '—'}</div>
                      <span className="mono" style={{ fontSize: 10, opacity: 0.6 }} title={supplier.publicId}>
                        {shortId(supplier.publicId, 10)}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{supplier.name || '—'}</div>
                      {supplier.contactPerson ? (
                        <span className="muted" style={{ fontSize: 11 }}>{supplier.contactPerson}</span>
                      ) : null}
                    </td>
                    <td>
                      <div style={{ fontSize: 12 }}>{supplier.email || '—'}</div>
                      <span className="muted" style={{ fontSize: 11 }}>{supplier.phone || '—'}</span>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      {[supplier.city, supplier.state].filter(Boolean).join(', ') || supplier.district || '—'}
                    </td>
                    <td>{supplierRatingLabel(supplier.rating)}</td>
                    <td>
                      <span className={`badge ${supplierActiveTone(active)}`}>{active ? 'Active' : 'Inactive'}</span>
                      {supplier.fssaiExpiringSoon ? (
                        <span className="badge saffron" style={{ marginLeft: 6 }} title="FSSAI licence lapses within 30 days or has lapsed">
                          FSSAI soon
                        </span>
                      ) : null}
                    </td>
                    <td style={{ fontSize: 12 }}>{formatDateTime(supplier.createdAt)}</td>
                    <td>
                      <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onView(supplier)}
                          title="View supplier details"
                          aria-label="View supplier details"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onEdit(supplier)}
                          title="Edit supplier"
                          aria-label="Edit supplier"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => onDelete(supplier)}
                          title="Delete supplier"
                          aria-label="Delete supplier"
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

      <div className="payment-pagination">
        <div>
          Showing page <b>{meta.totalPages === 0 ? 0 : meta.page + 1}</b> of <b>{meta.totalPages}</b>{' '}
          ({meta.totalElements} total supplier{meta.totalElements === 1 ? '' : 's'})
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select
            value={meta.size || 20}
            onChange={(event) => onSizeChange(Number(event.target.value))}
            aria-label="Rows per page"
          >
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>
          <button
            type="button"
            className="btn ghost small"
            disabled={meta.page <= 0 || loading}
            onClick={() => onPageChange(meta.page - 1)}
          >
            <ChevronLeft size={14} /> Prev
          </button>
          <button
            type="button"
            className="btn ghost small"
            disabled={meta.page + 1 >= meta.totalPages || loading}
            onClick={() => onPageChange(meta.page + 1)}
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </>
  );
}
