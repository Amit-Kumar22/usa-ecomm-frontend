'use client';

import React, { useRef, useState } from 'react';
import { Info, Loader2, Trash2, X } from 'lucide-react';
import MediaUploader from '../media/MediaUploader';
import { adminSubscriptionService } from '../../../services/admin/admin-subscription.service';
import {
  EMPTY_PLAN_FORM,
  SUBSCRIPTION_LIMITS as L,
  adminSubscriptionError,
  buildPlanRequest,
  isValidQuantity,
  planServerErrors,
  planToForm,
  type PlanFormErrors,
  type PlanFormItem,
  type PlanFormValues,
} from '../../../lib/admin-subscriptions';
import { intervalLabel } from '../../../lib/subscriptions';
import type { AdminSubscriptionPlan } from '../../../types/admin-subscription.types';
import PlanItemPicker from './PlanItemPicker';
import { useVariantImages, type VariantLookup } from './useVariantInfo';

interface Props {
  /** Null creates a plan. */
  plan: AdminSubscriptionPlan | null;
  token: string | null;
  variants: VariantLookup;
  onClose: () => void;
  onSaved: (message: string) => void;
  /** No clear answer from the server, or the plan is gone: the list must be read again. */
  onStale: () => void;
  onAuthError: (err: unknown) => boolean;
}

export default function PlanFormModal({ plan, token, variants, onClose, onSaved, onStale, onAuthError }: Props) {
  const [values, setValues] = useState<PlanFormValues>(() => (plan ? planToForm(plan) : EMPTY_PLAN_FORM));
  const [errors, setErrors] = useState<PlanFormErrors>({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [uploadId, setUploadId] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  // Saved items carry only an id: their names and images come from the admin catalog.
  const items = values.items.map((item) => {
    const info = item.productName ? null : variants.get(item.variantId);
    return { ...item, ...(info ?? {}), pending: !item.productName && info === undefined };
  });
  const images = useVariantImages(items.filter((item) => item.imageUrl === undefined), token);

  const set = <K extends keyof PlanFormValues>(key: K, value: PlanFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };
  const setItems = (change: (current: PlanFormItem[]) => PlanFormItem[]) => {
    setValues((prev) => ({ ...prev, items: change(prev.items) }));
    setErrors((prev) => ({ ...prev, items: undefined }));
  };
  const addItem = (item: PlanFormItem) => setItems((current) => (current.some((x) => x.variantId === item.variantId) || current.length >= L.itemsMax ? current : [...current, item]));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current) return;
    setSaveError('');
    const { errors: found, payload } = buildPlanRequest(values, plan?.imageUrl ?? '');
    setErrors(found);
    const fail = (message: string) => { setSaveError(message); bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' }); };
    if (!payload) { fail('Please fix the highlighted fields.'); return; }
    savingRef.current = true;
    setSaving(true);
    try {
      if (plan) await adminSubscriptionService.updateSubscriptionPlan(plan.planId, payload, token);
      else await adminSubscriptionService.createSubscriptionPlan(payload, token);
      onSaved(plan ? `“${payload.name}” was saved. Changes apply to the next boxes.` : `“${payload.name}” was created.`);
    } catch (err) {
      if (onAuthError(err)) return;
      setErrors(planServerErrors(err));
      fail(adminSubscriptionError(err, plan ? 'updatePlan' : 'createPlan'));
      const status = (err as { status?: number } | null)?.status;
      if (status === undefined || status >= 500 || status === 404) onStale();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const error = (key: keyof PlanFormErrors) => errors[key] && <span className="field-error">{errors[key]}</span>;
  const interval = Number(values.intervalDays) >= L.intervalMin ? intervalLabel(Number(values.intervalDays)) : '';

  return (
    <div className="modal-backdrop combo-modal-backdrop">
      <div className="modal combo-form-modal adm-sub-modal" role="dialog" aria-modal="true" aria-labelledby="adm-sub-form-title">
        <div className="combo-modal-head">
          <h3 id="adm-sub-form-title">{plan ? 'Edit Subscription Plan' : 'Create Subscription Plan'}</h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} disabled={saving} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="combo-modal-body" ref={bodyRef}>
          <form id="adm-sub-form" onSubmit={submit} noValidate>
            {saveError && <div className="auth-error combo-form-alert" role="alert">{saveError}</div>}
            {plan && <p className="combo-form-info"><Info size={13} /> Changes apply to the next boxes, not to boxes already prepared.</p>}
            <div className="combo-grid">
              <label className="field span-2">Plan Name *
                <input value={values.name} maxLength={L.nameMax} onChange={(e) => set('name', e.target.value)} disabled={saving} aria-invalid={Boolean(errors.name)} />
                {error('name')}
              </label>
              <label className="field span-2">Description
                <textarea rows={2} value={values.description} maxLength={L.descriptionMax} onChange={(e) => set('description', e.target.value)} disabled={saving} aria-invalid={Boolean(errors.description)} />
                {error('description')}
              </label>
              <label className="field">Subscription Interval (Days) *
                <span className="combo-affix">
                  <input inputMode="numeric" value={values.intervalDays} onChange={(e) => set('intervalDays', e.target.value.replace(/\D/g, '').slice(0, 3))} disabled={saving} aria-invalid={Boolean(errors.intervalDays)} />
                  <span>days</span>
                </span>
                {error('intervalDays') || <small className="adm-sub-note">{interval || `${L.intervalMin} to ${L.intervalMax} days`}</small>}
              </label>
              <label className="field">Discount Percentage *
                <span className="combo-affix">
                  <input inputMode="decimal" value={values.discountPercent} onChange={(e) => set('discountPercent', e.target.value.replace(/[^\d.]/g, '').slice(0, 5))} disabled={saving} aria-invalid={Boolean(errors.discountPercent)} />
                  <span>%</span>
                </span>
                {error('discountPercent') || <small className="adm-sub-note">0 to {L.discountMax}. 0 means no discount.</small>}
              </label>
              <div className="field span-2">
                <label htmlFor="adm-sub-image">Image URL</label>
                <div className="combo-image-row">
                  {values.imageUrl ? <img src={values.imageUrl} alt="" className="combo-image-preview adm-sub-image" /> : <span className="combo-image-preview is-empty adm-sub-image">No image</span>}
                  <div className="combo-image-inputs">
                    <input id="adm-sub-image" value={values.imageUrl} maxLength={L.imageUrlMax} onChange={(e) => set('imageUrl', e.target.value)} placeholder="https://…" disabled={saving} aria-invalid={Boolean(errors.imageUrl)} />
                    <details className="adm-sub-upload">
                      <summary>Upload an image instead</summary>
                      <MediaUploader
                      token={token}
                      value={uploadId}
                      disabled={saving}
                      onChange={(id, asset) => {
                        if (id && asset?.url) set('imageUrl', asset.url);
                        else if (!id && uploadId) set('imageUrl', '');
                        setUploadId(id);
                      }}
                    />
                    </details>
                  </div>
                </div>
                {error('imageUrl')}
              </div>
              <label className="adm-sub-switch span-2">
                <input type="checkbox" role="switch" checked={values.active} onChange={(e) => set('active', e.target.checked)} disabled={saving} />
                <span>Active<small>{plan?.active && !values.active ? 'Its subscriptions will be paused when their next box is due.' : 'Shown on the website and open to new subscribers.'}</small></span>
              </label>
            </div>

            <h4 className="adm-sub-subhead">Products in each box * <span>{items.length}/{L.itemsMax}</span></h4>
            {errors.items && <span className="field-error" role="alert">{errors.items}</span>}
            {items.length === 0 ? <p className="combo-hint is-empty">No products added yet. Search below to add one.</p> : (
              <table className="data-table adm-sub-items">
                <thead><tr><th>Product</th><th>Variant</th><th>Quantity</th><th><span className="adm-sub-sr">Action</span></th></tr></thead>
                <tbody>
                  {items.map((item) => {
                    const image = item.imageUrl ?? images[item.variantId];
                    const name = item.productName || 'Unknown product';
                    return (
                      <tr key={item.variantId}>
                        <td>
                          <div className="combo-item-cell">
                            {image ? <img src={image} alt="" className="combo-thumb" /> : <span className="combo-thumb combo-thumb-empty" aria-hidden="true" />}
                            {item.pending ? <span className="skeleton adm-ret-skel" /> : <span>{name}</span>}
                          </div>
                        </td>
                        <td>{item.pending ? <span className="skeleton adm-ret-skel" /> : item.variantName || <span className="adm-sub-id" title={item.variantId}>{item.variantId}</span>}</td>
                        <td><input inputMode="numeric" value={item.quantity} onChange={(e) => { const quantity = e.target.value.replace(/\D/g, '').slice(0, 2); setItems((current) => current.map((x) => (x.variantId === item.variantId ? { ...x, quantity } : x))); }} disabled={saving} aria-label={`Quantity of ${name} ${item.variantName ?? ''}`} aria-invalid={!isValidQuantity(item.quantity)} /></td>
                        <td><button type="button" className="icon-btn combo-item-remove" onClick={() => setItems((current) => current.filter((x) => x.variantId !== item.variantId))} disabled={saving} aria-label={`Remove ${name}`} title="Remove"><Trash2 size={14} /></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            <PlanItemPicker token={token} selected={values.items} disabled={saving} onAdd={addItem} />
          </form>
        </div>
        <div className="combo-modal-foot">
          <button type="button" className="btn ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" form="adm-sub-form" className="btn primary" disabled={saving}>{saving ? <><Loader2 size={14} className="spin" /> Saving…</> : plan ? 'Save Changes' : 'Create Plan'}</button>
        </div>
      </div>
    </div>
  );
}
