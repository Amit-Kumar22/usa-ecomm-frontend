'use client';

import React from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import AdminRowActions from '../AdminRowActions';
import { formatHsCode, formatTaxRate } from '../../../lib/duties';
import { classificationForRate } from '../../../lib/hs-classifications';
import type { DutyRate } from '../../../types/duties.types';

interface DutyRatesTableProps {
  rates: DutyRate[];
  total: number;
  loading: boolean;
  onEdit: (rate: DutyRate) => void;
  onDelete: (rate: DutyRate) => void;
  onAdd: () => void;
}

function formatDateTimeSafe(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString();
}

export default function DutyRatesTable({ rates, total, loading, onEdit, onDelete, onAdd }: DutyRatesTableProps) {
  return (
    <div className="table-wrap">
      <table className="data-table duties-rates-table">
        <thead>
          <tr>
            <th>HS Code</th>
            <th>Duty Rate (%)</th>
            <th>Description</th>
            <th>Last Updated</th>
            <th className="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: 4 }).map((_, row) => (
              <tr key={`duty-skeleton-${row}`}>
                {Array.from({ length: 5 }).map((__, column) => (
                  <td key={column}><span className="skeleton" style={{ width: column === 2 ? 160 : 70, height: 11 }} /></td>
                ))}
              </tr>
            ))
          ) : rates.length === 0 ? (
            <tr>
              <td colSpan={5}>
                <div className="payment-empty">
                  <b>{total === 0 ? 'No duty rates configured' : 'No rates match your search'}</b>
                  <span>
                    {total === 0
                      ? 'Add a rate for each HS code your products use; checkout is blocked for products without one.'
                      : 'Try another HS code or description.'}
                  </span>
                  {total === 0 && (
                    <button type="button" className="btn primary small" onClick={onAdd}>
                      <Plus size={14} /> Add Duty Rate
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ) : (
            rates.map((rate) => (
              <tr key={rate.publicId}>
                <td><span className="mono" title={rate.hsCode}>{formatHsCode(rate.hsCode)}</span></td>
                <td><b>{formatTaxRate(rate.ratePercent)}%</b></td>
                <td>
                  {classificationForRate(rate) && <span className="badge green" style={{ marginRight: 6 }}>Classification</span>}
                  {rate.description || <span className="muted">—</span>}
                </td>
                <td>{formatDateTimeSafe(rate.updatedAt)}</td>
                <td>
                  <AdminRowActions
                    menuLabel={`More actions for HS ${rate.hsCode}`}
                    items={[
                      { label: 'Edit rate', icon: <Edit3 size={14} />, onClick: () => onEdit(rate) },
                      { label: 'Delete rate', icon: <Trash2 size={14} />, onClick: () => onDelete(rate), danger: true },
                    ]}
                  />
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
