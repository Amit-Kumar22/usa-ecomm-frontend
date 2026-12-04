'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, Edit3, Eye, Trash2 } from 'lucide-react';
import type { AdminCoupon } from '../../../types/coupon.types';
import { formatMoney } from '../../../lib/catalog';

interface CouponTableProps {
  coupons: AdminCoupon[];
  loading: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (coupon: AdminCoupon) => void;
  onEdit: (coupon: AdminCoupon) => void;
  onDelete: (coupon: AdminCoupon) => void;
}

function formatDateTimeSafe(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString();
}

function statusOf(c: AdminCoupon): { label: string; className: string } {
  if (!c.active) return { label: 'Inactive', className: 'red' };
  const now = Date.now();
  const from = c.validFrom ? new Date(c.validFrom).getTime() : NaN;
  if (!Number.isNaN(from) && from > now) return { label: 'Scheduled', className: 'saffron' };
  const to = c.validTo ? new Date(c.validTo).getTime() : NaN;
  if (!Number.isNaN(to) && to <= now) return { label: 'Expired', className: 'red' };
  if (
    c.usageLimitTotal !== null &&
    c.usageLimitTotal !== undefined &&
    (c.timesUsed ?? 0) >= c.usageLimitTotal
  ) {
    return { label: 'Exhausted', className: 'red' };
  }
  return { label: 'Active', className: 'green' };
}

function discountLabel(c: AdminCoupon): string {
  if (c.type === 'PERCENTAGE') {
    const percentOff = c.percentOff;
    const maxDiscount = c.maxDiscount;
    if (percentOff === null || percentOff === undefined) return '—';
    const maxText = maxDiscount === null || maxDiscount === undefined ? '' : ` (max ${formatMoney(maxDiscount)})`;
    return `${Number(percentOff).toFixed(2)}%${maxText}`;
  }
  const amountOff = c.amountOff;
  if (amountOff === null || amountOff === undefined) return '—';
  return formatMoney(amountOff);
}

export default function CouponTable({
  coupons,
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
}: CouponTableProps) {
  return (
    <>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Coupon Code</th>
              <th>Discount Type</th>
              <th>Discount Value</th>
              <th>Min Order Value</th>
              <th>Max Discount</th>
              <th>Usage Limit</th>
              <th>Times Used</th>
              <th>Valid From</th>
              <th>Valid To</th>
              <th>Status</th>
              <th>Created</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={12} className="muted" style={{ textAlign: 'center', padding: '28px 12px' }}>
                  Loading coupons...
                </td>
              </tr>
            ) : coupons.length === 0 ? (
              <tr>
                <td colSpan={12} className="muted" style={{ textAlign: 'center', padding: '32px 12px' }}>
                  No coupons match your current filters.
                </td>
              </tr>
            ) : (
              coupons.map((c) => {
                const status = statusOf(c);
                return (
                <tr key={c.publicId}>
                  <td>
                    <div style={{ fontWeight: 700, color: 'var(--ink)', fontFamily: 'monospace', letterSpacing: 0.5 }}>
                      {c.code || '—'}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${c.type === 'PERCENTAGE' ? 'saffron' : 'blue'}`}>{c.type === 'PERCENTAGE' ? 'Percentage' : 'Fixed Amount'}</span>
                  </td>
                  <td style={{ fontWeight: 600 }}>{discountLabel(c)}</td>
                  <td>{c.minOrderValue === null || c.minOrderValue === undefined ? '—' : formatMoney(c.minOrderValue)}</td>
                  <td>{c.maxDiscount === null || c.maxDiscount === undefined ? '—' : formatMoney(c.maxDiscount)}</td>
                  <td>{c.usageLimitTotal === null || c.usageLimitTotal === undefined ? '—' : c.usageLimitTotal}</td>
                  <td>{c.timesUsed ?? 0}</td>
                  <td style={{ fontSize: 12 }}>{formatDateTimeSafe(c.validFrom)}</td>
                  <td style={{ fontSize: 12 }}>{formatDateTimeSafe(c.validTo)}</td>
                  <td>
                    <span className={`badge ${status.className}`}>{status.label}</span>
                  </td>
                  <td style={{ fontSize: 12, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{formatDateTimeSafe(c.createdAt)}</td>
                  <td>
                    <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                      <button type="button" className="icon-btn" onClick={() => onView(c)} title="View details">
                        <Eye size={14} />
                      </button>
                      <button type="button" className="icon-btn" onClick={() => onEdit(c)} title="Edit coupon">
                        <Edit3 size={14} />
                      </button>
                      <button type="button" className="icon-btn danger" onClick={() => onDelete(c)} title="Delete coupon">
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

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--muted)' }}>
        <div>
          Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({totalElements} total)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select value={size} onChange={(e) => onSizeChange(Number(e.target.value))} aria-label="Rows per page" style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '6px 10px' }}>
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
