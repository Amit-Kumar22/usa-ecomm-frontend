'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Info, Loader2, X } from 'lucide-react';
import MediaUploader from '../media/MediaUploader';
import CouponProductPicker from '../coupons/CouponProductPicker';
import CouponCategoryPicker from '../coupons/CouponCategoryPicker';
import { adminSaleService } from '../../../services/admin/admin-sale.service';
import {
  EMPTY_SALE_FORM,
  SALE_LIMITS,
  adminSaleError,
  buildSaleRequest,
  saleFieldErrors,
  saleToForm,
  slugifySaleName,
  type SaleFormErrors,
  type SaleFormValues,
} from '../../../lib/admin-sales';
import { saleActions } from '../../../lib/admin-sales';
import type { Sale } from '../../../types/sale.types';
import { useBodyScrollLock } from '../../../hooks/use-body-scroll-lock';

interface SaleFormProps {
  open: boolean;
  /** null creates a sale; an id edits it (loaded fresh, and only while still scheduled). */
  saleId: string | null;
  token: string | null;
  onClose: () => void;
  onSaved: (sale: Sale, mode: 'create' | 'edit') => void;
  /** Called when the API says the sale is gone or already started, so the list can refresh. */
  onStale?: () => void;
}

export default function SaleForm({ open, saleId, token, onClose, onSaved, onStale }: SaleFormProps) {
  const mode: 'create' | 'edit' = saleId ? 'edit' : 'create';
  const [values, setValues] = useState<SaleFormValues>(EMPTY_SALE_FORM);
  const [original, setOriginal] = useState<Sale | null>(null);
  const [errors, setErrors] = useState<SaleFormErrors>({});
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [uploadAssetId, setUploadAssetId] = useState<string | null>(null);
  const [bannerFromUpload, setBannerFromUpload] = useState(false);
  const slugTouchedRef = useRef(false);
  const loadSeq = useRef(0);
  useBodyScrollLock(open);

  const load = async (id: string) => {
    const seq = ++loadSeq.current;
    setLoading(true);
    setLoadError('');
    try {
      const sale = await adminSaleService.getAdminSaleById(id, token);
      if (seq !== loadSeq.current) return;
      if (!saleActions(sale).edit) {
        setLoadError('This sale has already started or finished, so it can no longer be edited.');
        onStale?.();
        return;
      }
      setOriginal(sale);
      setValues(saleToForm(sale));
      slugTouchedRef.current = true;
    } catch (err: unknown) {
      if (seq !== loadSeq.current) return;
      setLoadError(adminSaleError(err, 'Could not load this sale.'));
      if ((err as { status?: unknown })?.status === 404) onStale?.();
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
    setBannerFromUpload(false);
    setOriginal(null);
    setValues(EMPTY_SALE_FORM);
    if (saleId) {
      void load(saleId);
    } else {
      slugTouchedRef.current = false;
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, saleId]);

  if (!open) return null;

  const set = <K extends keyof SaleFormValues>(key: K, value: SaleFormValues[K]) => {
    setValues((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'name' && !slugTouchedRef.current) next.slug = slugifySaleName(String(value));
      return next;
    });
    const errorKey = key === 'productIds' || key === 'categoryIds' ? 'targets' : key;
    setErrors((prev) => ({ ...prev, [errorKey]: undefined }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current || loading) return;
    setSaveError('');
    const { errors: nextErrors, payload } = buildSaleRequest(values);
    setErrors(nextErrors);
    if (!payload) {
      setSaveError('Please fix the highlighted fields.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      const saved = saleId
        ? await adminSaleService.updateAdminSale(saleId, payload, token)
        : await adminSaleService.createAdminSale(payload, token);
      onSaved(saved, mode);
      onClose();
    } catch (err: unknown) {
      const status = (err as { status?: unknown })?.status;
      const fieldErrors = saleFieldErrors(err);
      const message = adminSaleError(err, mode === 'edit' ? 'Could not update the sale.' : 'Could not create the sale.', 'save');
      // 409 on create is a taken slug; on edit it can also mean the sale has started meanwhile.
      if (status === 409 && (mode === 'create' || /slug/i.test(message))) fieldErrors.slug = 'This slug is already used. Choose another.';
      if (status === 409 && mode === 'edit' && !fieldErrors.slug) onStale?.();
      if (status === 404) onStale?.();
      if (Object.keys(fieldErrors).length > 0) setErrors((prev) => ({ ...prev, ...fieldErrors }));
      setSaveError(message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const busy = saving || loading;
  const originalNames = new Map((original?.products ?? []).map((p) => [p.productId, p.name || p.slug || p.productId]));
  const keptOriginal = values.productIds.filter((id) => originalNames.has(id)).length;

  return (
    <div className="modal-backdrop combo-modal-backdrop" onClick={() => !saving && onClose()}>
      <div className="modal combo-form-modal sale-form-modal" role="dialog" aria-modal="true" aria-labelledby="sale-form-title" onClick={(event) => event.stopPropagation()}>
        <div className="combo-modal-head">
          <h3 id="sale-form-title">{mode === 'create' ? 'Schedule a Sale' : `Edit: ${values.name || 'Sale'}`}</h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} disabled={saving} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="combo-modal-body">
          {loading ? (
            <div className="muted combo-modal-state"><Loader2 size={16} className="spin" /> Loading sale…</div>
          ) : loadError ? (
            <div className="combo-modal-state">
              <div className="auth-error">{loadError}</div>
              {saleId && <button type="button" className="btn ghost small" onClick={() => void load(saleId)}>Retry</button>}
            </div>
          ) : (
            <form id="sale-crud-form" onSubmit={handleSubmit} noValidate>
              {saveError && <div className="auth-error combo-form-alert" role="alert">{saveError}</div>}
              <p className="combo-form-info">
                <Info size={13} /> {mode === 'edit'
                  ? 'A sale can be edited only until it starts. Saving replaces its products and dates.'
                  : 'Prices drop automatically when the sale starts and go back when it ends. A product already in a running sale keeps that sale’s price.'}
              </p>

              <fieldset className="combo-fieldset">
                <legend>Sale details</legend>
                <div className="combo-grid">
                  <label className="field">
                    Sale name *
                    <input value={values.name} maxLength={SALE_LIMITS.nameMax} onChange={(e) => set('name', e.target.value)} disabled={busy} aria-invalid={Boolean(errors.name)} placeholder="Chhath Flash Sale" />
                    {errors.name && <span className="field-error">{errors.name}</span>}
                  </label>
                  <label className="field">
                    Slug
                    <input
                      value={values.slug}
                      maxLength={SALE_LIMITS.slugMax}
                      onChange={(e) => { slugTouchedRef.current = true; set('slug', e.target.value.toLowerCase()); }}
                      disabled={busy}
                      aria-invalid={Boolean(errors.slug)}
                      placeholder="Made from the name when empty"
                    />
                    {errors.slug && <span className="field-error">{errors.slug}</span>}
                  </label>
                  <label className="field span-2">
                    Description
                    <textarea rows={2} value={values.description} maxLength={SALE_LIMITS.descriptionMax} onChange={(e) => set('description', e.target.value)} disabled={busy} aria-invalid={Boolean(errors.description)} />
                    <span className="combo-hint">{values.description.length}/{SALE_LIMITS.descriptionMax}</span>
                    {errors.description && <span className="field-error">{errors.description}</span>}
                  </label>
                  <div className="field span-2">
                    <span>Banner image</span>
                    <div className="combo-image-row">
                      {values.bannerUrl
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={values.bannerUrl} alt="" className="combo-image-preview sale-banner-preview" />
                        : <span className="combo-image-preview sale-banner-preview is-empty">No banner</span>}
                      <div className="combo-image-inputs">
                        <input
                          value={values.bannerUrl}
                          maxLength={SALE_LIMITS.bannerUrlMax}
                          onChange={(e) => { set('bannerUrl', e.target.value); setBannerFromUpload(false); }}
                          placeholder="https://… (or upload below)"
                          disabled={busy}
                          aria-label="Banner URL"
                          aria-invalid={Boolean(errors.bannerUrl)}
                        />
                        <MediaUploader
                          token={token}
                          value={uploadAssetId}
                          disabled={busy}
                          maxSizeMB={5}
                          onChange={(id, asset) => {
                            setUploadAssetId(id);
                            if (id && asset?.url) {
                              set('bannerUrl', asset.url);
                              setBannerFromUpload(true);
                            } else if (!id && bannerFromUpload) {
                              set('bannerUrl', '');
                              setBannerFromUpload(false);
                            }
                          }}
                        />
                      </div>
                    </div>
                    {errors.bannerUrl && <span className="field-error">{errors.bannerUrl}</span>}
                  </div>
                </div>
              </fieldset>

              <fieldset className="combo-fieldset">
                <legend>Discount &amp; schedule</legend>
                <div className="combo-grid is-3">
                  <label className="field">
                    Percentage off *
                    <span className="combo-affix">
                      <input inputMode="decimal" value={values.percentOff} onChange={(e) => set('percentOff', e.target.value)} disabled={busy} aria-invalid={Boolean(errors.percentOff)} placeholder="15" />
                      <span>%</span>
                    </span>
                    {errors.percentOff && <span className="field-error">{errors.percentOff}</span>}
                  </label>
                  <label className="field">
                    Starts at *
                    <input type="datetime-local" value={values.startsAt} onChange={(e) => set('startsAt', e.target.value)} disabled={busy} aria-invalid={Boolean(errors.startsAt)} />
                    {errors.startsAt && <span className="field-error">{errors.startsAt}</span>}
                  </label>
                  <label className="field">
                    Ends at *
                    <input type="datetime-local" value={values.endsAt} onChange={(e) => set('endsAt', e.target.value)} disabled={busy} aria-invalid={Boolean(errors.endsAt)} />
                    {errors.endsAt && <span className="field-error">{errors.endsAt}</span>}
                  </label>
                  <p className="combo-hint span-3">{SALE_LIMITS.percentMin}–{SALE_LIMITS.percentMax}% off every variant’s price. Times are in your local time zone.</p>
                </div>
              </fieldset>

              <fieldset className="combo-fieldset">
                <legend>Products in the sale</legend>
                <p className="combo-hint">
                  Pick products, categories or both (up to {SALE_LIMITS.productsMax} products and {SALE_LIMITS.categoriesMax} categories).
                  A category adds its active products when the sale is saved.
                </p>
                {mode === 'edit' && originalNames.size > 0 && (
                  <div className="sale-form-current">
                    <b>Currently in this sale ({keptOriginal} of {originalNames.size} kept)</b>
                    <div className="sale-form-chips">
                      {Array.from(originalNames.entries()).map(([id, name]) => {
                        const kept = values.productIds.includes(id);
                        return (
                          <button
                            key={id}
                            type="button"
                            className={`badge sale-form-chip${kept ? '' : ' is-removed'}`}
                            onClick={() => set('productIds', kept ? values.productIds.filter((x) => x !== id) : [...values.productIds, id])}
                            disabled={busy}
                            aria-pressed={kept}
                            title={kept ? 'Remove from the sale' : 'Add back'}
                          >
                            {name} {kept ? <X size={11} /> : '+'}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="combo-grid">
                  <CouponProductPicker token={token} selectedIds={values.productIds} onChange={(ids) => set('productIds', ids)} />
                  <CouponCategoryPicker token={token} selectedIds={values.categoryIds} onChange={(ids) => set('categoryIds', ids)} />
                </div>
                <p className="combo-hint">
                  {values.productIds.length} product{values.productIds.length === 1 ? '' : 's'} and {values.categoryIds.length} categor{values.categoryIds.length === 1 ? 'y' : 'ies'} selected.
                </p>
                {errors.targets && <span className="field-error">{errors.targets}</span>}
              </fieldset>
            </form>
          )}
        </div>

        <div className="combo-modal-foot">
          <button type="button" className="btn ghost" onClick={onClose} disabled={saving}>Cancel</button>
          {!loadError && (
            <button type="submit" form="sale-crud-form" className="btn primary" disabled={busy}>
              {saving ? <><Loader2 size={14} className="spin" /> Saving…</> : mode === 'edit' ? 'Save Changes' : 'Schedule Sale'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
