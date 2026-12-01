'use client';

import React, { useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { adminVariantService } from '../../../services/admin/admin-variant.service';
import type { AdminVariant, VariantRequest } from '../../../types/variant.types';

interface ProductVariantsProps {
  productId: string;
  variants: AdminVariant[];
  token: string | null;
  readOnly?: boolean;
  onUpdated: () => Promise<void> | void;
}

interface VariantFormState {
  name: string;
  sku: string;
  barcode: string;
  price: string;
  compareAtPrice: string;
  costPrice: string;
  netWeightG: string;
  shippingWeightG: string;
  lengthMm: string;
  widthMm: string;
  heightMm: string;
  maxQtyPerOrder: string;
  sortOrder: string;
  active: boolean;
}

const emptyForm: VariantFormState = {
  name: '',
  sku: '',
  barcode: '',
  price: '',
  compareAtPrice: '',
  costPrice: '',
  netWeightG: '',
  shippingWeightG: '',
  lengthMm: '',
  widthMm: '',
  heightMm: '',
  maxQtyPerOrder: '10',
  sortOrder: '0',
  active: true,
};

function toFormState(v: AdminVariant): VariantFormState {
  return {
    name: v.name ?? '',
    sku: v.sku ?? '',
    barcode: v.barcode ?? '',
    price: v.price?.amount ?? '',
    compareAtPrice: v.compareAtPrice?.amount ?? '',
    costPrice: v.costPrice?.amount ?? '',
    netWeightG: v.netWeightG != null ? String(v.netWeightG) : '',
    shippingWeightG: v.shippingWeightG != null ? String(v.shippingWeightG) : '',
    lengthMm: v.lengthMm != null ? String(v.lengthMm) : '',
    widthMm: v.widthMm != null ? String(v.widthMm) : '',
    heightMm: v.heightMm != null ? String(v.heightMm) : '',
    maxQtyPerOrder: v.maxQtyPerOrder != null ? String(v.maxQtyPerOrder) : '10',
    sortOrder: v.sortOrder != null ? String(v.sortOrder) : '0',
    active: v.active ?? true,
  };
}

export default function ProductVariants({
  productId,
  variants,
  token,
  readOnly = false,
  onUpdated,
}: ProductVariantsProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminVariant | null>(null);
  const [form, setForm] = useState<VariantFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<AdminVariant | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openAdd = () => {
    setEditing(null);
    setForm({ ...emptyForm, sortOrder: String(variants.length) });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (v: AdminVariant) => {
    setEditing(v);
    setForm(toFormState(v));
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    try {
      const payload: VariantRequest = {
        name: form.name.trim(),
        sku: form.sku.trim(),
        price: Number(form.price),
        netWeightG: Number(form.netWeightG),
        shippingWeightG: Number(form.shippingWeightG),
        sortOrder: form.sortOrder !== '' ? Number(form.sortOrder) : 0,
        active: form.active,
      };
      if (form.barcode.trim()) payload.barcode = form.barcode.trim();
      if (form.compareAtPrice !== '') payload.compareAtPrice = Number(form.compareAtPrice);
      if (form.costPrice !== '') payload.costPrice = Number(form.costPrice);
      if (form.lengthMm !== '') payload.lengthMm = Number(form.lengthMm);
      if (form.widthMm !== '') payload.widthMm = Number(form.widthMm);
      if (form.heightMm !== '') payload.heightMm = Number(form.heightMm);
      if (form.maxQtyPerOrder !== '') payload.maxQtyPerOrder = Number(form.maxQtyPerOrder);

      if (editing) {
        await adminVariantService.update(editing.publicId, payload, token);
      } else {
        await adminVariantService.create(productId, payload, token);
      }

      setModalOpen(false);
      await onUpdated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save variant');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    setError('');
    try {
      await adminVariantService.remove(confirmDelete.publicId, token);
      setConfirmDelete(null);
      await onUpdated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete variant');
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="panel-head" style={{ marginBottom: 12 }}>
        <div>
          <h4 style={{ margin: 0 }}>Pack Sizes & Variants ({variants.length})</h4>
          <small className="muted">At least one active variant is required to publish.</small>
        </div>
        {!readOnly && (
          <button type="button" className="btn primary small" onClick={openAdd}>
            <Plus size={14} /> Add Variant
          </button>
        )}
      </div>

      {error && !modalOpen && (
        <div className="auth-error" style={{ marginBottom: 12 }}>
          {error}
        </div>
      )}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Pack Size</th>
              <th>SKU</th>
              <th>Price (USD)</th>
              <th>Compare At</th>
              <th>Cost (INR)</th>
              <th>Net / Ship (g)</th>
              <th>Status</th>
              {!readOnly && <th className="text-right">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {variants.length === 0 ? (
              <tr>
                <td colSpan={readOnly ? 7 : 8} className="muted" style={{ textAlign: 'center', padding: 20 }}>
                  No variants added yet. Add pack sizes like 250 g, 500 g, or 1 kg.
                </td>
              </tr>
            ) : (
              variants.map((v) => (
                <tr key={v.publicId}>
                  <td style={{ fontWeight: 600 }}>{v.name}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{v.sku}</td>
                  <td>${Number(v.price?.amount ?? 0).toFixed(2)}</td>
                  <td className="muted">
                    {v.compareAtPrice?.amount ? `$${Number(v.compareAtPrice.amount).toFixed(2)}` : '—'}
                  </td>
                  <td className="muted">
                    {v.costPrice?.amount ? `₹${Number(v.costPrice.amount).toFixed(2)}` : '—'}
                  </td>
                  <td className="muted">
                    {v.netWeightG}g / {v.shippingWeightG}g
                  </td>
                  <td>
                    <span className={`badge ${v.active ? 'green' : 'red'}`}>
                      {v.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  {!readOnly && (
                    <td>
                      <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => openEdit(v)}
                          title="Edit variant"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => setConfirmDelete(v)}
                          title="Delete variant"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" style={{ zIndex: 110 }} onClick={() => !saving && setModalOpen(false)}>
          <form
            className="modal"
            style={{ maxWidth: 620 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSave}
          >
            <h3>{editing ? `Edit Variant: ${editing.name}` : 'Add Variant'}</h3>
            {error && (
              <div className="auth-error" style={{ marginBottom: 14 }}>
                {error}
              </div>
            )}
            <div className="modal-grid">
              <label className="field">
                Pack Name *
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. 500 g"
                  required
                />
              </label>
              <label className="field">
                SKU *
                <input
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  placeholder="e.g. THK-500G"
                  pattern="^[A-Za-z0-9][A-Za-z0-9-]{2,39}$"
                  title="3–40 alphanumeric characters or hyphens, starting with alphanumeric"
                  required
                />
              </label>
              <label className="field">
                Price (USD) *
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  placeholder="12.99"
                  required
                />
              </label>
              <label className="field">
                Compare At Price (USD)
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={form.compareAtPrice}
                  onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })}
                  placeholder="15.99"
                />
              </label>
              <label className="field">
                Cost Price (INR)
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.costPrice}
                  onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                  placeholder="180"
                />
              </label>
              <label className="field">
                Barcode
                <input
                  value={form.barcode}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                  placeholder="8901234567890"
                />
              </label>
              <label className="field">
                Net Weight (g) *
                <input
                  type="number"
                  min="1"
                  max="100000"
                  value={form.netWeightG}
                  onChange={(e) => setForm({ ...form, netWeightG: e.target.value })}
                  placeholder="500"
                  required
                />
              </label>
              <label className="field">
                Shipping Weight (g) *
                <input
                  type="number"
                  min="1"
                  max="100000"
                  value={form.shippingWeightG}
                  onChange={(e) => setForm({ ...form, shippingWeightG: e.target.value })}
                  placeholder="560"
                  required
                />
              </label>
              <label className="field">
                Length (mm)
                <input
                  type="number"
                  min="1"
                  max="2000"
                  value={form.lengthMm}
                  onChange={(e) => setForm({ ...form, lengthMm: e.target.value })}
                  placeholder="220"
                />
              </label>
              <label className="field">
                Width (mm)
                <input
                  type="number"
                  min="1"
                  max="2000"
                  value={form.widthMm}
                  onChange={(e) => setForm({ ...form, widthMm: e.target.value })}
                  placeholder="150"
                />
              </label>
              <label className="field">
                Height (mm)
                <input
                  type="number"
                  min="1"
                  max="2000"
                  value={form.heightMm}
                  onChange={(e) => setForm({ ...form, heightMm: e.target.value })}
                  placeholder="80"
                />
              </label>
              <label className="field">
                Max Qty Per Order
                <input
                  type="number"
                  min="1"
                  max="99"
                  value={form.maxQtyPerOrder}
                  onChange={(e) => setForm({ ...form, maxQtyPerOrder: e.target.value })}
                />
              </label>
              <label className="field">
                Sort Order
                <input
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                />
              </label>
              <label
                className="field"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'end', paddingBottom: 10 }}
              >
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                />
                Active (available for purchase)
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={() => setModalOpen(false)} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={saving}>
                {saving ? 'Saving...' : editing ? 'Update Variant' : 'Add Variant'}
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmDelete && (
        <div className="modal-backdrop" style={{ zIndex: 120 }} onClick={() => !deleting && setConfirmDelete(null)}>
          <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
            <h3>Delete variant?</h3>
            <p className="muted">
              Remove <strong>{confirmDelete.name}</strong> ({confirmDelete.sku})?
            </p>
            <div className="btn-row">
              <button type="button" className="btn ghost" onClick={() => setConfirmDelete(null)} disabled={deleting}>
                Cancel
              </button>
              <button
                type="button"
                className="btn"
                style={{ background: '#b42318', color: '#fff' }}
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
