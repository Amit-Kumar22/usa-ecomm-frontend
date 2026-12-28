'use client';

import React, { useRef, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import VariantPreorderSettings from '../preorders/VariantPreorderSettings';
import { Edit3, Loader2, Plus, Power, Trash2 } from 'lucide-react';
import { adminVariantService } from '../../../services/admin/admin-variant.service';
import { toAdminError, type AdminErrorInfo } from '../../../lib/admin-api-errors';
import type { ProductType } from '../../../types/product.types';
import type { AdminVariant, VariantRequest } from '../../../types/variant.types';
import AdminErrorAlert from './AdminErrorAlert';
import AdminRowActions from '../AdminRowActions';
import type { ProductDraftVariant } from '../../../types/product-ai-draft.types';
import aiStyles from './AiProductDraft.module.css';

interface ProductVariantsProps {
  productId: string;
  productType: ProductType;
  variants: AdminVariant[];
  token: string | null;
  readOnly?: boolean;
  onUpdated: () => Promise<void> | void;
  onNotify?: (message: string) => void;
  /** From "Fill with AI": pre-fills the add form. Never contains prices. */
  suggestions?: ProductDraftVariant[];
  weightsEstimated?: boolean;
}

interface VariantFormState {
  name: string;
  size: string;
  sku: string;
  colour: string;
  colourHex: string;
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

// Patterns copied from the VariantRequest schema in the backend OpenAPI spec.
const SKU_PATTERN = '^[A-Za-z0-9][A-Za-z0-9\\-]{2,39}$';
const BARCODE_PATTERN = '^[0-9A-Za-z\\-]{6,32}$';
const SIZE_PATTERN = '^[A-Za-z0-9][A-Za-z0-9 .\\/\\-]{0,19}$';
const HEX_PATTERN = '^#[0-9A-Fa-f]{6}$';

const emptyForm: VariantFormState = {
  name: '',
  size: '',
  sku: '',
  colour: '',
  colourHex: '',
  barcode: '',
  price: '',
  compareAtPrice: '',
  costPrice: '',
  netWeightG: '',
  shippingWeightG: '',
  lengthMm: '',
  widthMm: '',
  heightMm: '',
  maxQtyPerOrder: '',
  sortOrder: '0',
  active: true,
};

const numStr = (v?: number | null) => (v === null || v === undefined ? '' : String(v));

function toFormState(v: AdminVariant): VariantFormState {
  return {
    name: v.name ?? '',
    size: v.size ?? '',
    sku: v.sku ?? '',
    colour: v.colour ?? '',
    colourHex: v.colourHex ?? '',
    barcode: v.barcode ?? '',
    price: v.price?.amount ?? '',
    compareAtPrice: v.compareAtPrice?.amount ?? '',
    costPrice: v.costPrice?.amount ?? '',
    netWeightG: numStr(v.netWeightG),
    shippingWeightG: numStr(v.shippingWeightG),
    lengthMm: numStr(v.lengthMm),
    widthMm: numStr(v.widthMm),
    heightMm: numStr(v.heightMm),
    maxQtyPerOrder: numStr(v.maxQtyPerOrder),
    sortOrder: numStr(v.sortOrder ?? 0),
    active: v.active ?? true,
  };
}

const variantKey = (v: { name?: string | null; size?: string | null; colour?: string | null }, isApparel: boolean) =>
  (isApparel ? [v.size, v.colour] : [v.name]).map((part) => (part ?? '').toLowerCase().replace(/\s+/g, '')).join('|');

const MEASURES = ['netWeightG', 'shippingWeightG', 'lengthMm', 'widthMm', 'heightMm'] as const;

/** The AI's values for the form; what it does not suggest (SKU, prices) is left as it is. */
function fromSuggestion(s: ProductDraftVariant): Partial<VariantFormState> {
  return {
    name: s.name ?? '',
    size: s.size ?? '',
    colour: s.colour ?? '',
    colourHex: s.colourHex ?? '',
    ...Object.fromEntries(MEASURES.map((key) => [key, numStr(s[key])])),
  };
}

/** Builds the exact VariantRequest body. `previous` is set when updating. */
function buildVariantPayload(
  form: VariantFormState,
  productType: ProductType,
  previous: AdminVariant | null,
): VariantRequest {
  const isApparel = productType === 'APPAREL';
  const payload: VariantRequest = {
    sku: form.sku.trim(),
    price: Number(form.price),
    netWeightG: Number(form.netWeightG),
    shippingWeightG: Number(form.shippingWeightG),
    sortOrder: form.sortOrder !== '' ? Number(form.sortOrder) : 0,
    active: form.active,
  };
  if (form.name.trim()) payload.name = form.name.trim();
  if (form.barcode.trim()) payload.barcode = form.barcode.trim();
  if (form.compareAtPrice !== '') payload.compareAtPrice = Number(form.compareAtPrice);
  if (form.costPrice !== '') payload.costPrice = Number(form.costPrice);
  if (form.lengthMm !== '') payload.lengthMm = Number(form.lengthMm);
  if (form.widthMm !== '') payload.widthMm = Number(form.widthMm);
  if (form.heightMm !== '') payload.heightMm = Number(form.heightMm);
  if (form.maxQtyPerOrder !== '') payload.maxQtyPerOrder = Number(form.maxQtyPerOrder);

  if (isApparel) {
    payload.size = form.size.trim();
    // Colour fields: omitted = keep current value, "" = clear (per the API contract).
    if (form.colour.trim()) payload.colour = form.colour.trim();
    else if (previous?.colour) payload.colour = '';
    if (form.colourHex.trim()) payload.colourHex = form.colourHex.trim().toUpperCase();
    else if (previous?.colourHex) payload.colourHex = '';
  }
  return payload;
}

function money(amount?: string | null, symbol = '$') {
  if (amount === null || amount === undefined || amount === '') return '—';
  const n = Number(amount);
  return Number.isFinite(n) ? `${symbol}${n.toFixed(2)}` : '—';
}

function dims(v: AdminVariant) {
  if (!v.lengthMm && !v.widthMm && !v.heightMm) return '—';
  return `${v.lengthMm ?? '–'}×${v.widthMm ?? '–'}×${v.heightMm ?? '–'}`;
}

export default function ProductVariants({
  productId,
  productType,
  variants,
  token,
  readOnly = false,
  onUpdated,
  onNotify,
  suggestions = [],
  weightsEstimated = false,
}: ProductVariantsProps) {
  const isApparel = productType === 'APPAREL';
  const { isAdmin } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminVariant | null>(null);
  const [form, setForm] = useState<VariantFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<AdminErrorInfo | null>(null);
  const [listError, setListError] = useState<AdminErrorInfo | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminVariant | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const busyRef = useRef(false);

  const sorted = [...variants].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const set = <K extends keyof VariantFormState>(key: K, value: VariantFormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  // Suggestions that are not variants yet. The first one fills the add form; the admin can switch.
  const existing = new Set(variants.map((v) => variantKey(v, isApparel)));
  const openSuggestions = suggestions.filter((s) => !existing.has(variantKey(s, isApparel)));
  const [suggestion, setSuggestion] = useState<ProductDraftVariant | null>(null);
  const isGuess = (key: (typeof MEASURES)[number]) => weightsEstimated && !editing && Boolean(suggestion?.[key]) && form[key] === String(suggestion?.[key]);
  const guessClass = (key: (typeof MEASURES)[number]) => (isGuess(key) ? `field ${aiStyles.estimate}` : 'field');

  const pickSuggestion = (next: ProductDraftVariant) => {
    setSuggestion(next);
    setForm((prev) => ({ ...prev, ...fromSuggestion(next) }));
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ ...emptyForm, sortOrder: String(variants.length), ...(openSuggestions[0] ? fromSuggestion(openSuggestions[0]) : {}) });
    setSuggestion(openSuggestions[0] ?? null);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (v: AdminVariant) => {
    setEditing(v);
    setForm(toFormState(v));
    setFormError(null);
    setModalOpen(true);
  };

  const validate = (): string | null => {
    if (!isApparel && !form.name.trim()) return 'Pack name is required for food variants.';
    if (isApparel && !form.size.trim()) return 'Size is required for clothing variants.';
    const price = Number(form.price);
    if (!(price >= 0.01)) return 'Price must be at least $0.01.';
    if (form.compareAtPrice !== '' && Number(form.compareAtPrice) < price) {
      return 'Compare-at price (the "was" price) cannot be lower than the selling price. Leave it empty if there is no discount.';
    }
    if (Number(form.shippingWeightG) < Number(form.netWeightG)) {
      return 'Shipping weight is the packed weight, so it cannot be less than the net weight.';
    }
    return null;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyRef.current) return;
    const problem = validate();
    if (problem) {
      setFormError({ message: problem, details: [] });
      return;
    }
    busyRef.current = true;
    setSaving(true);
    setFormError(null);
    try {
      const payload = buildVariantPayload(form, productType, editing);
      if (editing) {
        await adminVariantService.update(editing.publicId, payload, token);
        onNotify?.(`Variant "${payload.name || payload.size || payload.sku}" updated.`);
      } else {
        await adminVariantService.create(productId, payload, token);
        onNotify?.(`Variant "${payload.name || payload.size || payload.sku}" added.`);
      }
      setModalOpen(false);
      await onUpdated();
    } catch (err: unknown) {
      setFormError(toAdminError(err, 'Failed to save variant.', 'Variant'));
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  };

  const handleToggleActive = async (v: AdminVariant) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setTogglingId(v.publicId);
    setListError(null);
    try {
      const payload = buildVariantPayload({ ...toFormState(v), active: !v.active }, productType, v);
      await adminVariantService.update(v.publicId, payload, token);
      onNotify?.(`Variant "${v.name || v.sku}" is now ${v.active ? 'inactive' : 'active'}.`);
      await onUpdated();
    } catch (err: unknown) {
      setListError(toAdminError(err, 'Failed to change variant status.', 'Variant'));
    } finally {
      busyRef.current = false;
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete || busyRef.current) return;
    busyRef.current = true;
    setDeleting(true);
    setListError(null);
    try {
      await adminVariantService.remove(confirmDelete.publicId, token);
      onNotify?.(`Variant "${confirmDelete.name || confirmDelete.sku}" deleted.`);
      setConfirmDelete(null);
      await onUpdated();
    } catch (err: unknown) {
      setListError(toAdminError(err, 'Failed to delete variant.', 'Variant'));
      setConfirmDelete(null);
    } finally {
      busyRef.current = false;
      setDeleting(false);
    }
  };

  const activeCount = variants.filter((v) => v.active).length;
  const colSpan = (isApparel ? 10 : 9) - (readOnly ? 1 : 0);

  return (
    <div className="product-variants">
      <div className="panel-head" style={{ marginBottom: 12 }}>
        <div>
          <h4 style={{ margin: 0 }}>{isApparel ? 'Sizes & Variants' : 'Pack Sizes & Variants'} ({variants.length})</h4>
          <small className="muted">
            {activeCount} active · At least one active variant is required to publish.
          </small>
        </div>
        {!readOnly && (
          <button type="button" className="btn primary small" onClick={openAdd}>
            <Plus size={14} /> Add Variant
          </button>
        )}
      </div>

      <AdminErrorAlert error={listError} />

      <div className="table-wrap">
        <table className="data-table product-variants-table">
          <thead>
            <tr>
              <th>{isApparel ? 'Variant' : 'Pack'}</th>
              <th>SKU</th>
              {isApparel && <th>Size / Colour</th>}
              <th>Price (USD)</th>
              <th>Compare at</th>
              <th>Cost (INR)</th>
              <th>Net / Ship (g)</th>
              <th>L×W×H (mm)</th>
              <th>Status</th>
              {!readOnly && <th className="text-right">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="muted" style={{ textAlign: 'center', padding: 20 }}>
                  {isApparel
                    ? 'No variants yet. Add one per size (and colour).'
                    : 'No variants yet. Add pack sizes like 250 g, 500 g or 1 kg.'}
                </td>
              </tr>
            ) : (
              sorted.map((v) => {
                const busy = togglingId === v.publicId;
                return (
                  <tr key={v.publicId} className={v.active ? undefined : 'is-inactive'}>
                    <td style={{ fontWeight: 600 }}>
                      {v.name || '—'}
                      {v.maxQtyPerOrder ? (
                        <small className="muted" style={{ display: 'block', fontWeight: 400 }}>
                          Max {v.maxQtyPerOrder}/order
                        </small>
                      ) : null}
                    </td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>
                      {v.sku}
                      {v.barcode && <small className="muted" style={{ display: 'block' }}>{v.barcode}</small>}
                    </td>
                    {isApparel && (
                      <td style={{ fontSize: 12 }}>
                        {v.size || '—'}
                        {v.colour && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'var(--muted)' }}>
                            <span className="variant-swatch" style={{ background: v.colourHex || 'transparent' }} />
                            {v.colour}
                          </span>
                        )}
                      </td>
                    )}
                    <td style={{ fontWeight: 600 }}>{money(v.price?.amount)}</td>
                    <td className="muted">{money(v.compareAtPrice?.amount)}</td>
                    <td className="muted">{money(v.costPrice?.amount, '₹')}</td>
                    <td className="muted">{v.netWeightG} / {v.shippingWeightG}</td>
                    <td className="muted">{dims(v)}</td>
                    <td>
                      <span className={`badge ${v.active ? 'green' : 'red'}`}>{v.active ? 'Active' : 'Inactive'}</span>
                    </td>
                    {!readOnly && (
                      <td>
                        <AdminRowActions
                          menuLabel={`More actions for ${v.sku}`}
                          items={[
                            {
                              label: v.active ? 'Deactivate variant' : 'Activate variant',
                              icon: busy ? <Loader2 size={14} className="spin" /> : <Power size={14} />,
                              onClick: () => handleToggleActive(v),
                              disabled: busy || deleting,
                            },
                            { label: 'Edit variant', icon: <Edit3 size={14} />, onClick: () => openEdit(v), disabled: busy },
                            { label: 'Delete variant', icon: <Trash2 size={14} />, onClick: () => setConfirmDelete(v), danger: true, disabled: busy },
                          ]}
                        />
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" style={{ zIndex: 110 }} onClick={() => !saving && setModalOpen(false)}>
          <form
            className="modal product-variant-modal"
            style={{ maxWidth: 640 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSave}
            noValidate={false}
          >
            <h3>{editing ? `Edit variant: ${editing.name || editing.sku}` : 'Add variant'}</h3>
            <AdminErrorAlert error={formError} />

            {!editing && openSuggestions.length > 0 && (
              <div className={aiStyles.suggestions} role="group" aria-label="AI suggested variants">
                <span>✨ AI suggestions:</span>
                {openSuggestions.map((s, index) => (
                  <button key={index} type="button" aria-pressed={s === suggestion} onClick={() => pickSuggestion(s)} disabled={saving}>
                    {[s.name, s.size, s.colour].filter(Boolean).filter((part, i, all) => all.indexOf(part) === i).join(' · ') || `Variant ${index + 1}`}
                  </button>
                ))}
              </div>
            )}

            <div className="product-form-section-title">Identity</div>
            <div className="modal-grid">
              <label className="field">
                {isApparel ? 'Variant name' : 'Pack name *'}
                <input
                  value={form.name}
                  onChange={(e) => set('name', e.target.value)}
                  placeholder={isApparel ? 'Defaults to size + colour' : 'e.g. 500 g'}
                  maxLength={80}
                  required={!isApparel}
                />
              </label>
              <label className="field">
                SKU *
                <input
                  value={form.sku}
                  onChange={(e) => set('sku', e.target.value)}
                  placeholder="e.g. THK-500G"
                  pattern={SKU_PATTERN}
                  title="3–40 letters, digits or hyphens, starting with a letter or digit"
                  required
                />
              </label>
              <label className="field">
                Barcode
                <input
                  value={form.barcode}
                  onChange={(e) => set('barcode', e.target.value)}
                  placeholder="8901234567890"
                  pattern={BARCODE_PATTERN}
                  title="6–32 letters, digits or hyphens"
                />
              </label>
              <label className="field">
                Sort order
                <input type="number" step="1" value={form.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} />
              </label>
              {isApparel && (
                <>
                  <label className="field">
                    Size *
                    <input
                      value={form.size}
                      onChange={(e) => set('size', e.target.value)}
                      placeholder="e.g. S, M, XL or 32"
                      maxLength={20}
                      pattern={SIZE_PATTERN}
                      title="Up to 20 characters: letters, digits, spaces, . / -"
                      required
                    />
                  </label>
                  <label className="field">
                    Colour
                    <input value={form.colour} onChange={(e) => set('colour', e.target.value)} placeholder="e.g. Maroon" maxLength={40} />
                  </label>
                  <label className="field">
                    Colour hex
                    <span className="hex-input">
                      <input
                        type="color"
                        aria-label="Pick colour"
                        value={/^#[0-9A-Fa-f]{6}$/.test(form.colourHex) ? form.colourHex : '#000000'}
                        onChange={(e) => set('colourHex', e.target.value.toUpperCase())}
                      />
                      <input
                        value={form.colourHex}
                        onChange={(e) => set('colourHex', e.target.value)}
                        placeholder="#7A1F2B"
                        pattern={HEX_PATTERN}
                        title="6-digit hex colour, e.g. #7A1F2B"
                      />
                    </span>
                  </label>
                </>
              )}
            </div>

            <div className="product-form-section-title">Pricing</div>
            <div className="modal-grid">
              <label className="field">
                Price (USD) *
                <input type="number" step="0.01" min="0.01" value={form.price} onChange={(e) => set('price', e.target.value)} placeholder="12.99" required />
              </label>
              <label className="field">
                Compare-at price (USD)
                <input type="number" step="0.01" min="0.01" value={form.compareAtPrice} onChange={(e) => set('compareAtPrice', e.target.value)} placeholder="15.99" />
              </label>
              <label className="field">
                Cost price (INR, internal)
                <input type="number" step="0.01" min="0" value={form.costPrice} onChange={(e) => set('costPrice', e.target.value)} placeholder="180" />
              </label>
              <label className="field">
                Max quantity per order
                <input type="number" step="1" min="1" value={form.maxQtyPerOrder} onChange={(e) => set('maxQtyPerOrder', e.target.value)} placeholder="No limit" />
              </label>
            </div>

            <div className="product-form-section-title">Weight &amp; dimensions</div>
            {MEASURES.some(isGuess) && <p className={aiStyles.weightNote} role="note">Andaaza hai, parcel tol ke check karein</p>}
            <div className="modal-grid product-variant-dims">
              <label className={guessClass('netWeightG')}>
                Net weight (g) *
                <input type="number" step="1" min="1" value={form.netWeightG} onChange={(e) => set('netWeightG', e.target.value)} placeholder="500" required />
              </label>
              <label className={guessClass('shippingWeightG')}>
                Shipping weight (g) *
                <input type="number" step="1" min="1" value={form.shippingWeightG} onChange={(e) => set('shippingWeightG', e.target.value)} placeholder="560" required />
              </label>
              <label className={guessClass('lengthMm')}>
                Length (mm)
                <input type="number" step="1" min="1" value={form.lengthMm} onChange={(e) => set('lengthMm', e.target.value)} placeholder="220" />
              </label>
              <label className={guessClass('widthMm')}>
                Width (mm)
                <input type="number" step="1" min="1" value={form.widthMm} onChange={(e) => set('widthMm', e.target.value)} placeholder="150" />
              </label>
              <label className={guessClass('heightMm')}>
                Height (mm)
                <input type="number" step="1" min="1" value={form.heightMm} onChange={(e) => set('heightMm', e.target.value)} placeholder="80" />
              </label>
            </div>

            <label className="field product-inline-check">
              <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} />
              Active (available for purchase)
            </label>

            {editing && (
              <section className="vp-section" aria-label="Pre-order settings">
                <div className="product-form-section-title">Pre-order settings</div>
                <VariantPreorderSettings
                  variantId={editing.publicId}
                  token={token}
                  canEdit={!readOnly && isAdmin}
                  onSaved={(saved) => onNotify?.(`Pre-order for "${editing.name || editing.sku}" ${saved.enabled ? 'enabled' : 'disabled'}.`)}
                />
              </section>
            )}

            <div className="modal-actions">
              <button data-modal-close type="button" className="btn ghost" onClick={() => setModalOpen(false)} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={saving}>
                {saving ? <><Loader2 size={14} className="spin" /> Saving...</> : editing ? 'Update variant' : 'Add variant'}
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmDelete && (
        <div className="modal-backdrop" style={{ zIndex: 120 }} onClick={() => !deleting && setConfirmDelete(null)}>
          <div className="confirm-box" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>Delete variant?</h3>
            <p className="muted">
              Remove <strong>{confirmDelete.name || confirmDelete.size}</strong> ({confirmDelete.sku}) from this product?
              {confirmDelete.active && variants.filter((v) => v.active).length === 1 && (
                <> This is the only active variant — an ACTIVE product needs at least one.</>
              )}
            </p>
            <div className="btn-row">
              <button data-modal-close type="button" className="btn ghost" onClick={() => setConfirmDelete(null)} disabled={deleting}>
                Cancel
              </button>
              <button
                type="button"
                className="btn"
                style={{ background: '#b42318', color: '#fff' }}
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete variant'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
