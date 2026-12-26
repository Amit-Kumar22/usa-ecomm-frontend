'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Info, Loader2, Trash2, X } from 'lucide-react';
import MediaUploader from '../media/MediaUploader';
import ComboVariantPicker from './ComboVariantPicker';
import { adminComboService } from '../../../services/admin/admin-combo.service';
import {
  COMBO_DISCOUNT_TYPES,
  COMBO_LIMITS,
  EMPTY_COMBO_FORM,
  buildComboRequest,
  comboErrorMessage,
  comboToForm,
  slugifyComboName,
  type ComboFormErrors,
  type ComboFormItem,
  type ComboFormValues,
} from '../../../lib/admin-combos';
import type { Combo } from '../../../types/combo.types';

interface ComboFormProps {
  open: boolean;
  /** null creates a combo; an id edits that combo (loaded fresh from GET by id). */
  comboId: string | null;
  token: string | null;
  onClose: () => void;
  onSaved: (combo: Combo, mode: 'create' | 'edit') => void;
}

/** Field messages from a 400 response's fieldErrors, keyed by request field. */
function serverFieldErrors(err: unknown): ComboFormErrors {
  const data = (err as { data?: unknown } | null)?.data;
  const list = data && typeof data === 'object' ? (data as { fieldErrors?: unknown }).fieldErrors : undefined;
  const errors: ComboFormErrors = {};
  if (!Array.isArray(list)) return errors;
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const field = String((raw as { field?: unknown }).field ?? '');
    const message = String((raw as { message?: unknown }).message ?? '').trim();
    if (!message) continue;
    const text = `${message.charAt(0).toUpperCase()}${message.slice(1)}`;
    if (field === 'name' || field === 'slug' || field === 'description' || field === 'imageUrl' || field === 'sortOrder' || field === 'validFrom' || field === 'validTo') {
      errors[field] = errors[field] || text;
    } else if (field === 'percentOff' || field === 'amountOff' || field === 'discountType') {
      errors.discount = errors.discount || text;
    } else if (field.startsWith('items')) {
      errors.items = errors.items || text;
    }
  }
  return errors;
}

export default function ComboForm({ open, comboId, token, onClose, onSaved }: ComboFormProps) {
  const mode: 'create' | 'edit' = comboId ? 'edit' : 'create';
  const [values, setValues] = useState<ComboFormValues>(EMPTY_COMBO_FORM);
  const [errors, setErrors] = useState<ComboFormErrors>({});
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [uploadAssetId, setUploadAssetId] = useState<string | null>(null);
  const slugTouchedRef = useRef(false);
  const loadSeq = useRef(0);

  const load = async (id: string) => {
    const seq = ++loadSeq.current;
    setLoading(true);
    setLoadError('');
    try {
      const combo = await adminComboService.getComboById(id, token);
      if (seq !== loadSeq.current) return;
      setValues(comboToForm(combo));
      slugTouchedRef.current = true;
    } catch (err: unknown) {
      if (seq === loadSeq.current) setLoadError(comboErrorMessage(err, 'Could not load this combo.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    loadSeq.current += 1;
    setErrors({});
    setSaveError('');
    setLoadError('');
    setUploadAssetId(null);
    if (comboId) {
      setValues(EMPTY_COMBO_FORM);
      void load(comboId);
    } else {
      setValues(EMPTY_COMBO_FORM);
      slugTouchedRef.current = false;
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, comboId]);

  if (!open) return null;

  const set = <K extends keyof ComboFormValues>(key: K, value: ComboFormValues[K]) => {
    setValues((prev) => {
      const next = { ...prev, [key]: value };
      // The slug follows the name until the admin edits it.
      if (key === 'name' && !slugTouchedRef.current) next.slug = slugifyComboName(String(value));
      return next;
    });
    setErrors((prev) => ({ ...prev, [key === 'percentOff' || key === 'amountOff' || key === 'discountType' ? 'discount' : key]: undefined }));
  };

  const addItem = (item: ComboFormItem) => {
    setValues((prev) => (
      prev.items.some((existing) => existing.variantId === item.variantId) || prev.items.length >= COMBO_LIMITS.itemsMax
        ? prev
        : { ...prev, items: [...prev.items, item] }
    ));
    setErrors((prev) => ({ ...prev, items: undefined, itemQty: undefined }));
  };

  const updateQty = (variantId: string, quantity: string) => {
    setValues((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.variantId === variantId ? { ...item, quantity: quantity.replace(/\D/g, '').slice(0, 2) } : item)),
    }));
    setErrors((prev) => ({ ...prev, items: undefined, itemQty: undefined }));
  };

  const removeItem = (variantId: string) => {
    setValues((prev) => ({ ...prev, items: prev.items.filter((item) => item.variantId !== variantId) }));
    setErrors((prev) => ({ ...prev, items: undefined, itemQty: undefined }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current || loading) return;
    setSaveError('');
    const { errors: nextErrors, payload } = buildComboRequest(values);
    setErrors(nextErrors);
    if (!payload) {
      setSaveError('Please fix the highlighted fields.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      const saved = comboId
        ? await adminComboService.updateCombo(comboId, payload, token)
        : await adminComboService.createCombo(payload, token);
      onSaved(saved, mode);
      onClose();
    } catch (err: unknown) {
      const fieldErrors = serverFieldErrors(err);
      if ((err as { status?: unknown })?.status === 409) fieldErrors.slug = 'This slug is already used. Choose another.';
      if (Object.keys(fieldErrors).length > 0) setErrors((prev) => ({ ...prev, ...fieldErrors }));
      setSaveError(comboErrorMessage(err, mode === 'edit' ? 'Could not update the combo.' : 'Could not create the combo.'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const busy = saving || loading;
  const totalUnits = values.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  return (
    <div className="modal-backdrop combo-modal-backdrop" onClick={() => !saving && onClose()}>
      <div className="modal combo-form-modal" role="dialog" aria-modal="true" aria-labelledby="combo-form-title" onClick={(event) => event.stopPropagation()}>
        <div className="combo-modal-head">
          <h3 id="combo-form-title">{mode === 'create' ? 'Create Buy-Together Deal' : `Edit: ${values.name || 'Combo'}`}</h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} disabled={saving} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="combo-modal-body">
          {loading ? (
            <div className="muted combo-modal-state"><Loader2 size={16} className="spin" /> Loading combo…</div>
          ) : loadError ? (
            <div className="combo-modal-state">
              <div className="auth-error">{loadError}</div>
              {comboId && <button type="button" className="btn ghost small" onClick={() => void load(comboId)}>Retry</button>}
            </div>
          ) : (
            <form id="combo-crud-form" onSubmit={handleSubmit} noValidate>
              {saveError && <div className="auth-error combo-form-alert" role="alert">{saveError}</div>}
              {mode === 'edit' && (
                <p className="combo-form-info"><Info size={13} /> Orders already placed keep the discount they had.</p>
              )}

              <fieldset className="combo-fieldset">
                <legend>Basic information</legend>
                <div className="combo-grid">
                  <label className="field">
                    Combo name *
                    <input value={values.name} maxLength={COMBO_LIMITS.nameMax} onChange={(e) => set('name', e.target.value)} disabled={busy} aria-invalid={Boolean(errors.name)} placeholder="Chhath Puja Combo" />
                    {errors.name && <span className="field-error">{errors.name}</span>}
                  </label>
                  <label className="field">
                    Slug *
                    <input
                      value={values.slug}
                      maxLength={COMBO_LIMITS.slugMax}
                      onChange={(e) => { slugTouchedRef.current = true; set('slug', e.target.value.toLowerCase()); }}
                      disabled={busy}
                      aria-invalid={Boolean(errors.slug)}
                      placeholder="chhath-puja-combo"
                    />
                    {errors.slug && <span className="field-error">{errors.slug}</span>}
                  </label>
                  <label className="field span-2">
                    Description
                    <textarea rows={2} value={values.description} maxLength={COMBO_LIMITS.descriptionMax} onChange={(e) => set('description', e.target.value)} disabled={busy} />
                    {errors.description && <span className="field-error">{errors.description}</span>}
                  </label>
                  <div className="field span-2">
                    <span>Combo image</span>
                    <div className="combo-image-row">
                      {values.imageUrl ? <img src={values.imageUrl} alt="" className="combo-image-preview" /> : <span className="combo-image-preview is-empty">No image</span>}
                      <div className="combo-image-inputs">
                        <input
                          value={values.imageUrl}
                          maxLength={COMBO_LIMITS.imageUrlMax}
                          onChange={(e) => {
                            // Typing replaces the uploaded image's URL, so it is validated as typed.
                            set('imageUrl', e.target.value);
                            set('imageAssetId', null);
                          }}
                          placeholder="https://… (or upload below)"
                          disabled={busy}
                          aria-label="Image URL"
                          aria-invalid={Boolean(errors.imageUrl)}
                        />
                        <MediaUploader
                          token={token}
                          value={uploadAssetId}
                          disabled={busy}
                          maxSizeMB={5}
                          onChange={(id, asset) => {
                            // Called once the upload is READY (or with null when removed).
                            setUploadAssetId(id);
                            if (id && asset?.url) {
                              set('imageUrl', asset.url);
                              set('imageAssetId', id);
                            } else if (!id && values.imageAssetId) {
                              // Upload removed: drop the URL it had filled in.
                              set('imageUrl', '');
                              set('imageAssetId', null);
                            }
                          }}
                        />
                      </div>
                    </div>
                    {errors.imageUrl && <span className="field-error">{errors.imageUrl}</span>}
                  </div>
                  <label className="combo-check span-2">
                    <input type="checkbox" checked={values.active} onChange={(e) => set('active', e.target.checked)} disabled={busy} />
                    <span>Active <small>(applies to carts once active and within its dates)</small></span>
                  </label>
                </div>
              </fieldset>

              <fieldset className="combo-fieldset">
                <legend>Products &amp; variants</legend>
                <p className="combo-hint">1–{COMBO_LIMITS.itemsMax} different variants, 1–{COMBO_LIMITS.qtyMax} units each; one set needs at least {COMBO_LIMITS.unitsPerSetMin} units in total.</p>
                {values.items.length > 0 ? (
                  <div className="combo-items">
                    {values.items.map((item) => (
                      <div key={item.variantId} className="combo-item-row">
                        {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span className="combo-thumb-empty" aria-hidden="true" />}
                        <span className="combo-item-name">
                          <b>{item.productName || 'Product'}</b>
                          <small>{[item.variantName, item.sku].filter(Boolean).join(' · ') || item.variantId}</small>
                        </span>
                        <label className="combo-item-qty">
                          <span>Qty</span>
                          <input
                            inputMode="numeric"
                            value={item.quantity}
                            onChange={(e) => updateQty(item.variantId, e.target.value)}
                            disabled={busy}
                            aria-label={`Quantity of ${item.productName || 'item'} ${item.variantName || ''}`}
                            aria-invalid={Boolean(errors.itemQty?.[item.variantId])}
                          />
                        </label>
                        <button type="button" className="icon-btn combo-item-remove" onClick={() => removeItem(item.variantId)} disabled={busy} aria-label={`Remove ${item.productName || 'item'}`}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                    <p className="combo-hint">{values.items.length} variant{values.items.length === 1 ? '' : 's'} · {totalUnits} unit{totalUnits === 1 ? '' : 's'} per set</p>
                  </div>
                ) : (
                  <p className="combo-hint is-empty">No variants added yet.</p>
                )}
                {errors.items && <span className="field-error">{errors.items}</span>}
                <ComboVariantPicker token={token} selected={values.items} maxItems={COMBO_LIMITS.itemsMax} disabled={busy} onAdd={addItem} />
              </fieldset>

              <fieldset className="combo-fieldset">
                <legend>Discount</legend>
                <div className="combo-grid">
                  <label className="field">
                    Discount type *
                    <select value={values.discountType} onChange={(e) => set('discountType', e.target.value as ComboFormValues['discountType'])} disabled={busy}>
                      {COMBO_DISCOUNT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </label>
                  {values.discountType === 'PERCENTAGE' ? (
                    <label className="field">
                      Percentage off *
                      <span className="combo-affix">
                        <input inputMode="decimal" value={values.percentOff} onChange={(e) => set('percentOff', e.target.value)} disabled={busy} aria-invalid={Boolean(errors.discount)} placeholder="15" />
                        <span>%</span>
                      </span>
                    </label>
                  ) : (
                    <label className="field">
                      Amount off each set *
                      <span className="combo-affix">
                        <span>$</span>
                        <input inputMode="decimal" value={values.amountOff} onChange={(e) => set('amountOff', e.target.value)} disabled={busy} aria-invalid={Boolean(errors.discount)} placeholder="5.00" />
                      </span>
                    </label>
                  )}
                  {errors.discount && <span className="field-error span-2">{errors.discount}</span>}
                  <p className="combo-hint span-2">
                    {values.discountType === 'PERCENTAGE'
                      ? 'Percent off the set’s selling price (0.01–99.99).'
                      : 'US dollars off each complete set.'} The store calculates the combo price.
                  </p>
                </div>
              </fieldset>

              <fieldset className="combo-fieldset">
                <legend>Additional settings</legend>
                <div className="combo-grid is-3">
                  <label className="field">
                    Sort order
                    <input inputMode="numeric" value={values.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} disabled={busy} aria-invalid={Boolean(errors.sortOrder)} />
                    {errors.sortOrder && <span className="field-error">{errors.sortOrder}</span>}
                  </label>
                  <label className="field">
                    Valid from
                    <input type="datetime-local" value={values.validFrom} onChange={(e) => set('validFrom', e.target.value)} disabled={busy} aria-invalid={Boolean(errors.validFrom)} />
                    {errors.validFrom && <span className="field-error">{errors.validFrom}</span>}
                  </label>
                  <label className="field">
                    Valid to
                    <input type="datetime-local" value={values.validTo} onChange={(e) => set('validTo', e.target.value)} disabled={busy} aria-invalid={Boolean(errors.validTo)} />
                    {errors.validTo && <span className="field-error">{errors.validTo}</span>}
                  </label>
                  <p className="combo-hint span-3">Lower sort order shows first. Dates are optional and in your local time; the end is exclusive.</p>
                </div>
              </fieldset>
            </form>
          )}
        </div>

        <div className="combo-modal-foot">
          <button type="button" className="btn ghost" onClick={onClose} disabled={saving}>Cancel</button>
          {!loadError && (
            <button type="submit" form="combo-crud-form" className="btn primary" disabled={busy}>
              {saving ? <><Loader2 size={14} className="spin" /> Saving…</> : mode === 'edit' ? 'Save Changes' : 'Create Combo'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
