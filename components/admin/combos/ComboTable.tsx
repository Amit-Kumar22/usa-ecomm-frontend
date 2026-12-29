'use client';

import React from 'react';
import PageSummary from '../PageSummary';
import { ChevronLeft, ChevronRight, Edit3, ImageOff, Trash2 } from 'lucide-react';
import AdminRowActions from '../AdminRowActions';
import type { Combo } from '../../../types/combo.types';
import { comboDiscountLabel, formatComboDate, money } from '../../../lib/admin-combos';
import ComboStatusBadges from './ComboStatusBadges';

interface ComboTableProps {
  combos: Combo[];
  loading: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (combo: Combo) => void;
  onEdit: (combo: Combo) => void;
  onDelete: (combo: Combo) => void;
}

const COLUMNS = 14;

export default function ComboTable({
  combos, loading, page, size, totalElements, totalPages,
  onPageChange, onSizeChange, onView, onEdit, onDelete,
}: ComboTableProps) {
  return (
    <>
      <div className="table-wrap">
        <table className="data-table combo-table">
          <thead>
            <tr>
              <th>Image</th>
              <th>Name</th>
              <th>Slug</th>
              <th>Products</th>
              <th>Regular Price</th>
              <th>Combo Price</th>
              <th>Discount</th>
              <th>Savings</th>
              <th>Availability</th>
              <th>Status</th>
              <th>Valid From</th>
              <th>Valid To</th>
              <th>Sort</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={COLUMNS} className="muted combo-table-state">Loading buy-together deals…</td></tr>
            ) : combos.length === 0 ? (
              <tr><td colSpan={COLUMNS} className="muted combo-table-state">No buy-together deals match your current filters.</td></tr>
            ) : (
              combos.map((c) => {
                const units = c.items.reduce((sum, item) => sum + (item.quantity || 0), 0);
                const names = c.items.map((item) => `${item.productName || 'Product'}${item.variantName ? ` (${item.variantName})` : ''} ×${item.quantity}`);
                return (
                  <tr key={c.comboId}>
                    <td>
                      {c.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.imageUrl} alt="" className="combo-thumb" />
                      ) : (
                        <span className="combo-thumb combo-thumb-empty"><ImageOff size={14} /></span>
                      )}
                    </td>
                    <td><div className="combo-table-name">{c.name}</div></td>
                    <td className="combo-table-slug">{c.slug || '—'}</td>
                    <td title={names.join('\n')}>
                      <div>{c.items.length} variant{c.items.length === 1 ? '' : 's'}</div>
                      <div className="muted combo-table-small">{units} units / set</div>
                    </td>
                    <td className="combo-nowrap">{money(c.regularPrice)}</td>
                    <td className="combo-nowrap combo-strong">{money(c.comboPrice)}</td>
                    <td className="combo-nowrap">{comboDiscountLabel(c)}</td>
                    <td className="combo-nowrap combo-saving">{money(c.saving)}</td>
                    <td><ComboStatusBadges combo={c} only="available" /></td>
                    <td><ComboStatusBadges combo={c} only="active" /></td>
                    <td className="combo-table-small">{formatComboDate(c.validFrom)}</td>
                    <td className="combo-table-small">{formatComboDate(c.validTo)}</td>
                    <td>{c.sortOrder ?? 0}</td>
                    <td>
                      <AdminRowActions
                        view={{ onClick: () => onView(c), title: 'View details' }}
                        menuLabel={`More actions for ${c.name}`}
                        items={[
                          { label: 'Edit combo', icon: <Edit3 size={14} />, onClick: () => onEdit(c) },
                          { label: 'Delete combo', icon: <Trash2 size={14} />, onClick: () => onDelete(c), danger: true },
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
