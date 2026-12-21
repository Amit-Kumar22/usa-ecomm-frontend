'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { adminCouponService } from '../../../services/admin/admin-coupon.service';
import type { AdminCoupon, CouponRequest, CouponType } from '../../../types/coupon.types';
import CouponProductPicker from './CouponProductPicker';
import CouponCategoryPicker from './CouponCategoryPicker';
import { moneyNumber } from '../../../lib/catalog';

interface CouponFormProps {
  open: boolean;
  mode: 'create' | 'edit' | 'view';
  couponId?: string | null;
  token: string | null;
  onClose: () => void;
  onSaved: (message?: string) => void;
}

function toLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toIso(val: string): string | null {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function defaultValidFrom(): string {
  return toLocalInput(new Date().toISOString());
}

function defaultValidTo(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return toLocalInput(d.toISOString());
}

function toNum(val: string): number | null {
  if (val === null || val === undefined) return null;
  const trimmed = String(val).trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isNaN(n) ? null : n;
}

export default function CouponForm({ open, mode: initialMode, couponId, token, onClose, onSaved }: CouponFormProps) {
  const [mode, setMode] = useState<'create' | 'edit' | 'view'>(initialMode);
  const [coupon, setCoupon] = useState<AdminCoupon | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<CouponType>('PERCENTAGE');
  const [percentOff, setPercentOff] = useState('10');
  const [amountOff, setAmountOff] = useState('0');
  const [maxDiscount, setMaxDiscount] = useState('15');
  const [minOrderValue, setMinOrderValue] = useState('');
  const [firstOrderOnly, setFirstOrderOnly] = useState(false);
  const [usageLimitTotal, setUsageLimitTotal] = useState('');
  const [usageLimitPerUser, setUsageLimitPerUser] = useState('');
  const [validFrom, setValidFrom] = useState('');
  const [validTo, setValidTo] = useState('');
  const [active, setActive] = useState(true);
  const [productIds, setProductIds] = useState<string[]>([]);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);

  const loadCoupon = async (id: string) => {
    setLoading(true);
    setError('');
    try {
      const data = await adminCouponService.get(id, token);
      setCoupon(data);
      setCode(data.code ?? '');
      setDescription(data.description ?? '');
      setType(data.type === 'FLAT' ? 'FLAT' : 'PERCENTAGE');
      setPercentOff(data.percentOff === null || data.percentOff === undefined ? '0' : String(data.percentOff));
      setAmountOff(moneyNumber(data.amountOff)?.toString() ?? '0');
      setMaxDiscount(moneyNumber(data.maxDiscount)?.toString() ?? '0');
      setMinOrderValue(moneyNumber(data.minOrderValue)?.toString() ?? '');
      setFirstOrderOnly(data.firstOrderOnly ?? false);
      setUsageLimitTotal(data.usageLimitTotal === null || data.usageLimitTotal === undefined ? '' : String(data.usageLimitTotal));
      setUsageLimitPerUser(data.usageLimitPerUser === null || data.usageLimitPerUser === undefined ? '' : String(data.usageLimitPerUser));
      setValidFrom(toLocalInput(data.validFrom));
      setValidTo(toLocalInput(data.validTo));
      setActive(data.active ?? true);
      setProductIds(Array.isArray(data.productIds) ? data.productIds : []);
      setCategoryIds(Array.isArray(data.categoryIds) ? data.categoryIds : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load coupon details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError('');
    setSuccess('');
    setCoupon(null);
    setSaving(false);

    if (initialMode === 'create') {
      setCode('');
      setDescription('');
      setType('PERCENTAGE');
      setPercentOff('10');
      setAmountOff('0');
      setMaxDiscount('15');
      setMinOrderValue('');
      setFirstOrderOnly(false);
      setUsageLimitTotal('');
      setUsageLimitPerUser('');
      setValidFrom(defaultValidFrom());
      setValidTo(defaultValidTo());
      setActive(true);
      setProductIds([]);
      setCategoryIds([]);
    } else if (couponId) {
      loadCoupon(couponId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode, couponId]);

  if (!open) return null;

  const isReadOnly = mode === 'view';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly || savingRef.current) return;

    const nextCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const errors: string[] = [];
    if (!nextCode) {
      errors.push('Coupon code is required.');
    } else if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(nextCode)) {
      errors.push('Coupon code must be 3-32 characters and start with a letter or number (letters, numbers, - and _ only).');
    }

    const pct = toNum(percentOff);
    const amt = toNum(amountOff);
    const maxD = toNum(maxDiscount);
    const minOrder = toNum(minOrderValue);
    const usageTotal = toNum(usageLimitTotal);
    const usagePerUser = toNum(usageLimitPerUser);

    if (type === 'PERCENTAGE') {
      if (pct === null || pct <= 0 || pct > 100) errors.push('Percentage off must be greater than 0 and within 100.');
      if (maxD === null || maxD <= 0) errors.push('Maximum discount must be a valid amount greater than 0.');
    }
    if (type === 'FLAT') {
      if (amt === null || amt <= 0) errors.push('Amount off must be greater than 0.');
    }
    if (minOrder !== null && minOrder < 0) errors.push('Minimum order value cannot be negative.');
    if (usageTotal !== null && usageTotal < 0) errors.push('Usage limit cannot be negative.');
    if (usagePerUser !== null && usagePerUser < 0) errors.push('Usage limit per user cannot be negative.');
    if (usagePerUser !== null && usageTotal !== null && usagePerUser > usageTotal) {
      errors.push('Usage limit per user cannot exceed the total usage limit.');
    }

    const fromIso = toIso(validFrom);
    const toIsoVal = toIso(validTo);
    if (!validFrom) errors.push('Valid from is required.');
    if (!validTo) errors.push('Valid to is required.');
    if (fromIso && toIsoVal) {
      if (new Date(toIsoVal).getTime() <= new Date(fromIso).getTime()) {
        errors.push('Valid to must be later than valid from.');
      }
    }
    if (toIsoVal && new Date(toIsoVal).getTime() <= Date.now()) {
      errors.push('Valid to must be in the future so the coupon can be used.');
    }

    if (errors.length > 0) {
      setError(errors.join(' '));
      return;
    }

    const payload: CouponRequest = {
      active,
      amountOff: type === 'FLAT' ? amt : null,
      categoryIds: categoryIds,
      code: nextCode,
      description: description.trim(),
      firstOrderOnly,
      maxDiscount: type === 'PERCENTAGE' ? maxD : null,
      minOrderValue: minOrder,
      percentOff: type === 'PERCENTAGE' ? pct : null,
      productIds,
      type,
      usageLimitPerUser: usagePerUser === null ? null : Math.floor(usagePerUser),
      usageLimitTotal: usageTotal === null ? null : Math.floor(usageTotal),
      validFrom: fromIso,
      validTo: toIsoVal,
    };

    savingRef.current = true;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      if (coupon?.publicId) {
        await adminCouponService.update(coupon.publicId, payload, token);
        setSuccess('Coupon updated successfully.');
        onSaved('Coupon updated successfully.');
      } else {
        await adminCouponService.create(payload, token);
        setSuccess('Coupon created successfully.');
        onSaved('Coupon created successfully.');
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save coupon');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => !saving && !loading && onClose()}>
      <div className="modal" style={{ maxWidth: 760 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>{mode === 'create' ? 'Add Coupon' : mode === 'view' ? 'Coupon Details' : `Edit: ${coupon?.code || 'Coupon'}`}</h3>
          <button data-modal-close type="button" className="icon-btn" onClick={onClose} disabled={saving} aria-label="Close" style={{ borderRadius: '50%', width: 32, height: 32, display: 'grid', placeItems: 'center' }}>
            <X size={16} />
          </button>
        </div>

        {mode === 'view' && coupon && (
          <div style={{ marginBottom: 12 }}>
            <button type="button" className="btn ghost small" onClick={() => setMode('edit')}>Edit</button>
          </div>
        )}

        {loading ? (
          <div className="muted" style={{ padding: 40, textAlign: 'center' }}>Loading coupon details...</div>
        ) : (
          <>
            {error && <div className="auth-error" style={{ marginBottom: 14 }}>{error}</div>}
            {success && <div className="auth-success" style={{ marginBottom: 14 }}>{success}</div>}

            <form id="coupon-crud-form" onSubmit={handleSave}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 12, color: 'var(--ink)' }}>Basic Information</div>
              <div className="modal-grid">
                <label className="field">
                  Coupon Code *
                  <input value={code} disabled={isReadOnly} maxLength={32} onChange={(e) => setCode(e.target.value)} placeholder="e.g. WELCOME10" />
                </label>
                <label className="field">
                  Description
                  <input value={description} disabled={isReadOnly} maxLength={255} onChange={(e) => setDescription(e.target.value)} placeholder="10% off your first order" />
                </label>
                <label className="field">
                  Coupon Type
                  <select value={type} disabled={isReadOnly} onChange={(e) => setType(e.target.value as CouponType)}>
                    <option value="PERCENTAGE">Percentage</option>
                    <option value="FLAT">Fixed Amount</option>
                  </select>
                </label>
                <label className="field">
                  Status
                  <select value={active ? 'true' : 'false'} disabled={isReadOnly} onChange={(e) => setActive(e.target.value === 'true')}>
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </select>
                </label>
              </div>

              <div style={{ fontSize: 13, fontWeight: 700, margin: '18px 0 12px', color: 'var(--ink)' }}>Discount Configuration</div>
              <div className="modal-grid">
                {type === 'PERCENTAGE' ? (
                  <>
                    <label className="field">
                      Percentage Off *
                      <input type="number" step="0.01" min="0.01" max="100" value={percentOff} disabled={isReadOnly} onChange={(e) => setPercentOff(e.target.value)} />
                    </label>
                    <label className="field">
                      Maximum Discount
                      <input type="number" step="0.01" min="0" value={maxDiscount} disabled={isReadOnly} onChange={(e) => setMaxDiscount(e.target.value)} />
                    </label>
                  </>
                ) : (
                  <label className="field">
                    Amount Off *
                    <input type="number" step="0.01" min="0.01" value={amountOff} disabled={isReadOnly} onChange={(e) => setAmountOff(e.target.value)} />
                  </label>
                )}
              </div>

              <div style={{ fontSize: 13, fontWeight: 700, margin: '18px 0 12px', color: 'var(--ink)' }}>Order Conditions</div>
              <div className="modal-grid">
                <label className="field">
                  Minimum Order Value
                  <input type="number" step="0.01" min="0" value={minOrderValue} disabled={isReadOnly} onChange={(e) => setMinOrderValue(e.target.value)} />
                </label>
                <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <input type="checkbox" checked={firstOrderOnly} disabled={isReadOnly} onChange={(e) => setFirstOrderOnly(e.target.checked)} style={{ width: 16, height: 16, accentColor: 'var(--green)' }} />
                  First Order Only
                </label>
              </div>

              <div style={{ fontSize: 13, fontWeight: 700, margin: '18px 0 12px', color: 'var(--ink)' }}>Usage Restrictions</div>
              <div className="modal-grid">
                <label className="field">
                  Total Usage Limit
                  <input type="number" min="0" value={usageLimitTotal} disabled={isReadOnly} onChange={(e) => setUsageLimitTotal(e.target.value)} />
                </label>
                <label className="field">
                  Usage Limit Per User
                  <input type="number" min="0" value={usageLimitPerUser} disabled={isReadOnly} onChange={(e) => setUsageLimitPerUser(e.target.value)} />
                </label>
              </div>

              <div style={{ fontSize: 13, fontWeight: 700, margin: '18px 0 12px', color: 'var(--ink)' }}>Validity Period</div>
              <div className="modal-grid">
                <label className="field">
                  Valid From *
                  <input type="datetime-local" value={validFrom} disabled={isReadOnly} onChange={(e) => setValidFrom(e.target.value)} />
                  <span className="field-hint">Coupon cannot be used before this time.</span>
                </label>
                <label className="field">
                  Valid To *
                  <input type="datetime-local" value={validTo} disabled={isReadOnly} onChange={(e) => setValidTo(e.target.value)} />
                  <span className="field-hint">Coupon cannot be used after this time.</span>
                </label>
              </div>

              <div style={{ fontSize: 13, fontWeight: 700, margin: '18px 0 12px', color: 'var(--ink)' }}>Restrictions</div>
              <CouponProductPicker token={token} selectedIds={productIds} onChange={setProductIds} />
              <CouponCategoryPicker token={token} selectedIds={categoryIds} onChange={setCategoryIds} />
            </form>
          </>
        )}

        <div style={{ padding: '14px 0 0', borderTop: '1px solid var(--line)', marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn ghost" onClick={onClose} disabled={saving || loading}>
            {isReadOnly ? 'Close' : 'Cancel'}
          </button>
          {!isReadOnly && (
            <button type="submit" form="coupon-crud-form" className="btn primary" disabled={saving || loading}>
              {saving ? 'Saving...' : coupon?.publicId ? 'Save Changes' : 'Create Coupon'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
