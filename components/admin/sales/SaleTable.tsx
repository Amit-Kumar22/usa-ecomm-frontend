'use client';

import React from 'react';
import PageSummary from '../PageSummary';
import { ChevronLeft, ChevronRight, Edit3, ExternalLink, OctagonX } from 'lucide-react';
import AdminRowActions from '../AdminRowActions';
import type { Sale } from '../../../types/sale.types';
import { formatSaleDateTime, percentOffLabel, saleHref } from '../../../lib/sales';
import { saleActions } from '../../../lib/admin-sales';
import SaleStatusBadge from './SaleStatusBadge';

interface SaleTableProps {
  sales: Sale[];
  loading: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (sale: Sale) => void;
  onEdit: (sale: Sale) => void;
  onStop: (sale: Sale) => void;
}

const COLUMNS = 9;

export default function SaleTable({
  sales, loading, page, size, totalElements, totalPages,
  onPageChange, onSizeChange, onView, onEdit, onStop,
}: SaleTableProps) {
  return (
    <>
      <div className="table-wrap">
        <table className="data-table combo-table sale-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Slug</th>
              <th>Discount</th>
              <th>Products</th>
              <th>Discounted variants</th>
              <th>Starts</th>
              <th>Ends</th>
              <th>Status</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={COLUMNS} className="muted combo-table-state">Loading sales…</td></tr>
            ) : sales.length === 0 ? (
              <tr><td colSpan={COLUMNS} className="muted combo-table-state">No sales match this filter.</td></tr>
            ) : (
              sales.map((s) => {
                const actions = saleActions(s);
                const products = s.products ?? [];
                const live = String(s.status).toUpperCase() === 'SCHEDULED' || String(s.status).toUpperCase() === 'RUNNING';
                return (
                  <tr key={s.saleId}>
                    <td><div className="combo-table-name">{s.name}</div></td>
                    <td className="combo-table-slug">{s.slug || '—'}</td>
                    <td className="combo-nowrap combo-strong">{percentOffLabel(s.percentOff) || '—'}</td>
                    <td title={products.map((p) => p.name || p.slug).filter(Boolean).join('\n')}>{products.length}</td>
                    <td>{s.discountedVariants ?? '—'}</td>
                    <td className="combo-table-small">{formatSaleDateTime(s.startsAt)}</td>
                    <td className="combo-table-small">{formatSaleDateTime(s.endsAt)}</td>
                    <td><SaleStatusBadge status={s.status} /></td>
                    <td>
                      <AdminRowActions
                        view={{ onClick: () => onView(s), title: 'View details' }}
                        menuLabel={`More actions for ${s.name}`}
                        items={[
                          { label: 'Edit sale', icon: <Edit3 size={14} />, onClick: () => onEdit(s), hidden: !actions.edit },
                          { label: 'Open storefront page', icon: <ExternalLink size={14} />, onClick: () => window.open(saleHref(s.slug), '_blank', 'noopener'), hidden: !live || !s.slug },
                          {
                            label: String(s.status).toUpperCase() === 'RUNNING' ? 'End sale now' : 'Cancel sale',
                            icon: <OctagonX size={14} />,
                            onClick: () => onStop(s),
                            danger: true,
                            hidden: !actions.stop,
                          },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="combo-pager">
        <div>
          <PageSummary loading={loading} total={totalElements}>Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({totalElements} total)</PageSummary>
        </div>
        <div className="combo-pager-controls">
          <select value={size} onChange={(e) => onSizeChange(Number(e.target.value))} aria-label="Rows per page">
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </select>
          <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => onPageChange(page - 1)}>
            <ChevronLeft size={14} /> Prev
          </button>
          <button type="button" className="btn ghost small" disabled={page + 1 >= totalPages || loading} onClick={() => onPageChange(page + 1)}>
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </>
  );
}
