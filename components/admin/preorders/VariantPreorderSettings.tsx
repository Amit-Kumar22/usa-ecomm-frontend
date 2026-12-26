'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';
import { adminPreorderService } from '../../../services/admin/admin-preorder.service';
import {
  PREORDER_LIMITS,
  adminPreorderError,
  buildPreorderRequest,
  formatPreorderDate,
  preorderFieldErrors,
  toPreorderForm,
  type PreorderFormErrors,
  type PreorderSettingsForm,
} from '../../../lib/admin-preorders';
import type { AdminPreorderVariant } from '../../../types/admin-preorder.types';

interface VariantPreorderSettingsProps {
  variantId: string;
  token: string | null;
  /** ADMIN / SUPER_ADMIN; everyone else sees the settings read-only. */
  canEdit: boolean;
  /** Settings already loaded (from the pre-order page); otherwise they are read from the API. */
  initial?: AdminPreorderVariant | null;
  /** Called with the saved variant (the PUT response). */
  onSaved?: (saved: AdminPreorderVariant) => void;
}

/**
 * The variant's pre-order settings (PUT /admin/preorders/variants/{id}). Used inside the product's
 * variant editor and on /admin/preorders, so there is one editor for both. Saves on its own button
 * because it is a separate endpoint from the variant itself.
 */
export default function VariantPreorderSettings({ variantId, token, canEdit, initial, onSaved }: VariantPreorderSettingsProps) {
  const [current, setCurrent] = useState<AdminPreorderVariant | null>(initial ?? null);
  const [loading, setLoading] = useState(!initial);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState<PreorderSettingsForm>(toPreorderForm(initial));
  const [errors, setErrors] = useState<PreorderFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const savingRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const list = await adminPreorderService.listVariants(token);
      const found = list.find((v) => v.variantId === variantId) ?? null;
      setCurrent(found);
      setForm(toPreorderForm(found));
    } catch (err) {
      setLoadError(adminPreorderError(err, 'view pre-order settings'));
    } finally {
      setLoading(false);
    }
  }, [token, variantId]);

  useEffect(() => {
    if (initial) {
      setCurrent(initial);
      setForm(toPreorderForm(initial));
      setLoading(false);
      return;
    }
    void load();
  }, [initial, load]);

  const set = <K extends keyof PreorderSettingsForm>(key: K, value: PreorderSettingsForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setMessage(null);
  };

  const save = async () => {
    if (!canEdit || savingRef.current) return;
    const { errors: found, payload } = buildPreorderRequest(form);
    if (!payload) { setErrors(found); return; }
    savingRef.current = true;
    setSaving(true);
    setMessage(null);
    try {
      const saved = await adminPreorderService.updateVariant(variantId, payload, token);
      const next = saved && typeof saved === 'object' && saved.variantId ? saved : { ...(current ?? { variantId }), ...payload };
      setCurrent(next);
      setForm(toPreorderForm(next));
      setMessage({ type: 'success', text: `Pre-order ${next.enabled ? 'enabled' : 'disabled'} and settings saved.` });
      onSaved?.(next);
    } catch (err) {
      setErrors(preorderFieldErrors(err));
      setMessage({ type: 'error', text: adminPreorderError(err, 'change pre-order settings') });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const dirty = JSON.stringify(form) !== JSON.stringify(toPreorderForm(current));
  const qty = Number(form.maxQuantity);
  const ordered = current?.ordered ?? 0;
  const lowering = Boolean(current) && Number.isFinite(qty) && form.maxQuantity.trim() !== '' && qty < ordered;
  const disabled = !canEdit || saving;

  if (loading) {
    return <div className="vp-state"><Loader2 size={14} className="spin" /> Loading pre-order settings…</div>;
  }
  if (loadError) {
    return (
      <div className="vp-state is-error" role="alert">
        <AlertCircle size={14} /> <span>{loadError}</span>
        <button type="button" className="btn ghost small" onClick={() => void load()}>Retry</button>
      </div>
    );
  }

  return (
    <div
      className="vp-settings"
      onKeyDown={(e) => {
        // Inside the variant form: Enter saves these settings, not the whole variant.
        if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
          e.preventDefault();
          if (canEdit && dirty) void save();
        }
      }}
    >
      <div className="vp-facts">
        <span className={`badge ${current?.enabled ? 'green' : 'gray'}`}>{current?.enabled ? 'Pre-order enabled' : current ? 'Pre-order disabled' : 'Not set up'}</span>
        {current && <span className={`badge ${current.outOfStock ? 'red' : 'blue'}`}>{current.outOfStock ? 'Out of stock' : 'Stock available'}</span>}
        {current && <span className="vp-fact">Ordered <b>{current.ordered ?? 0}</b></span>}
        {current && <span className="vp-fact">Remaining <b>{current.remaining ?? '—'}</b></span>}
      </div>
      <p className="vp-hint"><Info size={12} /> Customers can pre-order only while this variant has no stock, and only when enabled.</p>

      <label className="vp-toggle">
        <input type="checkbox" checked={form.enabled} onChange={(e) => set('enabled', e.target.checked)} disabled={disabled} />
        <span className="vp-switch" aria-hidden="true" />
        <span>Enable pre-order</span>
      </label>

      <div className="vp-grid">
        <label className="field">
          Expected shipping date
          <input type="date" value={form.shipsOn} onChange={(e) => set('shipsOn', e.target.value)} disabled={disabled} aria-invalid={Boolean(errors.shipsOn)} />
          {errors.shipsOn && <span className="field-error">{errors.shipsOn}</span>}
        </label>
        <label className="field">
          Maximum quantity *
          <input
            type="number"
            min={PREORDER_LIMITS.maxQuantityMin}
            max={PREORDER_LIMITS.maxQuantityMax}
            step={1}
            inputMode="numeric"
            value={form.maxQuantity}
            onChange={(e) => set('maxQuantity', e.target.value)}
            disabled={disabled}
            aria-invalid={Boolean(errors.maxQuantity)}
            placeholder="50"
          />
          {errors.maxQuantity && <span className="field-error">{errors.maxQuantity}</span>}
        </label>
        <label className="field vp-span">
          Customer note
          <textarea
            rows={2}
            value={form.note}
            onChange={(e) => set('note', e.target.value)}
            maxLength={PREORDER_LIMITS.noteMax + 20}
            disabled={disabled}
            aria-invalid={Boolean(errors.note)}
            placeholder="New harvest arrives in March"
          />
          <small className="vp-count">{form.note.trim().length}/{PREORDER_LIMITS.noteMax}</small>
          {errors.note && <span className="field-error">{errors.note}</span>}
        </label>
      </div>

      {lowering && (
        <p className="vp-hint is-warn"><Info size={12} /> {ordered} units are already pre-ordered. Lowering the maximum stops new pre-orders but does not cancel orders already placed.</p>
      )}
      {current?.shipsOn && <p className="vp-hint">Currently shown to customers: ships around {formatPreorderDate(current.shipsOn)}.</p>}

      {message && (
        <div className={`vp-message is-${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
          {message.type === 'success' ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />} {message.text}
        </div>
      )}

      {canEdit ? (
        <div className="vp-actions">
          <button type="button" className="btn ghost small" onClick={() => { setForm(toPreorderForm(current)); setErrors({}); setMessage(null); }} disabled={saving || !dirty}>Reset</button>
          <button type="button" className="btn primary small" onClick={() => void save()} disabled={saving || !dirty}>
            {saving ? <><Loader2 size={13} className="spin" /> Saving…</> : 'Save pre-order settings'}
          </button>
        </div>
      ) : (
        <p className="vp-hint">View only. Only ADMIN and SUPER_ADMIN can change pre-order settings.</p>
      )}
    </div>
  );
}
