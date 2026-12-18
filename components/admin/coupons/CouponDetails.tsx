'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { adminCouponService } from '../../../services/admin/admin-coupon.service';
import type { AdminCoupon } from '../../../types/coupon.types';
import type { Money } from '../../../types/category.types';
import { formatMoney } from '../../../lib/catalog';

interface CouponDetailsProps {
  open: boolean;
  couponId: string | null;
  token: string | null;
  onClose: () => void;
  onEdit: (coupon: AdminCoupon) => void;
}

function fmtDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString();
}

function fmtMoney(val?: Money | null): string {
  if (val === null || val === undefined) return '—';
  return formatMoney(val);
}

function discountText(c: AdminCoupon): string {
  if (c.type === 'PERCENTAGE') {
    if (c.percentOff === null || c.percentOff === undefined) return '—';
    const max = c.maxDiscount === null || c.maxDiscount === undefined ? '' : ` (max ${fmtMoney(c.maxDiscount)})`;
    return `${Number(c.percentOff).toFixed(2)}% off${max}`;
  }
  if (c.amountOff === null || c.amountOff === undefined) return '—';
  return `${fmtMoney(c.amountOff)} off`;
}

export default function CouponDetails({ open, couponId, token, onClose, onEdit }: CouponDetailsProps) {
  const [coupon, setCoupon] = useState<AdminCoupon | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !couponId) return;
    setLoading(true);
    setError('');
    setCoupon(null);
    adminCouponService
      .get(couponId, token)
      .then(setCoupon)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Failed to load coupon'))
      .finally(() => setLoading(false));
  }, [open, couponId, token]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>Coupon Details</h3>
          <button data-modal-close type="button" className="icon-btn" onClick={onClose} aria-label="Close" style={{ borderRadius: '50%', width: 32, height: 32, display: 'grid', placeItems: 'center' }}>
            <X size={16} />
          </button>
        </div>

        {loading ? (
          <div className="muted" style={{ padding: 40, textAlign: 'center' }}>Loading...</div>
        ) : error ? (
          <div className="auth-error">{error}</div>
        ) : coupon ? (
          <div style={{ display: 'grid', gap: 10, fontSize: 13 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: 16, letterSpacing: 0.5 }}>{coupon.code || '—'}</span>
              <span className={`badge ${coupon.active ? 'green' : 'red'}`}>{coupon.active ? 'Active' : 'Inactive'}</span>
              <span className={`badge ${coupon.type === 'PERCENTAGE' ? 'saffron' : 'blue'}`}>{coupon.type === 'PERCENTAGE' ? 'Percentage' : 'Fixed Amount'}</span>
            </div>
            <div><b>Description:</b> {coupon.description || '—'}</div>
            <div><b>Discount:</b> {discountText(coupon)}</div>
            <div><b>Minimum Order Value:</b> {fmtMoney(coupon.minOrderValue)}</div>
            <div><b>Maximum Discount:</b> {fmtMoney(coupon.maxDiscount)}</div>
            <div><b>First Order Only:</b> {coupon.firstOrderOnly ? 'Yes' : 'No'}</div>
            <div><b>Total Usage Limit:</b> {coupon.usageLimitTotal === null || coupon.usageLimitTotal === undefined ? 'Unlimited' : coupon.usageLimitTotal}</div>
            <div><b>Usage Limit Per User:</b> {coupon.usageLimitPerUser === null || coupon.usageLimitPerUser === undefined ? 'Unlimited' : coupon.usageLimitPerUser}</div>
            <div><b>Times Used:</b> {coupon.timesUsed ?? 0}</div>
            <div><b>Valid From:</b> {fmtDate(coupon.validFrom)}</div>
            <div><b>Valid To:</b> {fmtDate(coupon.validTo)}</div>
            <div><b>Restricted Products:</b> {Array.isArray(coupon.productIds) && coupon.productIds.length > 0 ? coupon.productIds.length : 'All products'}</div>
            <div><b>Restricted Categories:</b> {Array.isArray(coupon.categoryIds) && coupon.categoryIds.length > 0 ? coupon.categoryIds.length : 'All categories'}</div>
            <div><b>Created:</b> {fmtDate(coupon.createdAt)}</div>
            <div><b>Updated:</b> {fmtDate(coupon.updatedAt)}</div>
          </div>
        ) : null}

        <div style={{ padding: '14px 0 0', borderTop: '1px solid var(--line)', marginTop: 16, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button data-modal-close type="button" className="btn ghost" onClick={onClose}>Close</button>
          {coupon && (
            <button type="button" className="btn primary" onClick={() => onEdit(coupon)}>Edit Coupon</button>
          )}
        </div>
      </div>
    </div>
  );
}
