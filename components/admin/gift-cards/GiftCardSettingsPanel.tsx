'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Edit3, Info, Loader2, Plus, RefreshCw, X } from 'lucide-react';
import { adminGiftCardService } from '../../../services/admin/admin-gift-card.service';
import {
  GIFT_CARD_LIMITS,
  adminGiftCardError,
  buildGiftCardSettingsRequest,
  giftCardSettingsToForm,
  parseUsd,
  type GiftCardSettingsErrors,
  type GiftCardSettingsForm,
} from '../../../lib/admin-gift-cards';
import { formatCharge, formatCurrencyAmount } from '../../../lib/currency';
import type { AdminGiftCardSettings } from '../../../types/admin-gift-card.types';

interface Props {
  token: string | null;
  canEdit: boolean;
  settings: AdminGiftCardSettings | null;
  loading: boolean;
  loadError: string;
  onReload: () => Promise<void>;
  onSaved: (settings: AdminGiftCardSettings) => void;
  onToast: (type: 'success' | 'error', message: string) => void;
  onAuthError: (err: unknown) => boolean;
}

const onOff = (on: boolean) => <span className={`badge ${on ? 'green' : 'gray'}`}>{on ? 'On' : 'Off'}</span>;

export default function GiftCardSettingsPanel({ token, canEdit, settings, loading, loadError, onReload, onSaved, onToast, onAuthError }: Props) {
  const [form, setForm] = useState<GiftCardSettingsForm | null>(null);
  const [errors, setErrors] = useState<GiftCardSettingsErrors>({});
  const [presetInput, setPresetInput] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const set = <K extends keyof GiftCardSettingsForm>(key: K, value: GiftCardSettingsForm[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setSaveError('');
  };

  const closeForm = () => { setForm(null); setErrors({}); setSaveError(''); setPresetInput(''); };

  /** Presets with the typed amount added, or null when it is not valid. */
  const withTyped = (current: GiftCardSettingsForm): string[] | null => {
    if (!presetInput.trim()) return current.presets;
    const value = parseUsd(presetInput);
    const problem = value === null || value < 1 ? 'Enter an amount of $1 or more.'
      : current.presets.some((p) => parseUsd(p) === value) ? 'This amount is already a preset.'
        : current.presets.length >= GIFT_CARD_LIMITS.presetsMax ? `Use at most ${GIFT_CARD_LIMITS.presetsMax} preset amounts.` : '';
    if (problem) { setErrors((prev) => ({ ...prev, presets: problem })); return null; }
    return [...current.presets, String(value)].sort((a, b) => Number(a) - Number(b));
  };

  const addPreset = () => {
    if (!form || !presetInput.trim()) return;
    const next = withTyped(form);
    if (next) { set('presets', next); setPresetInput(''); }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form || savingRef.current) return;
    // An amount typed but not added yet is included rather than silently dropped.
    const presets = withTyped(form);
    if (!presets) return;
    const values = { ...form, presets };
    setForm(values);
    setPresetInput('');
    const { errors: found, payload } = buildGiftCardSettingsRequest(values);
    setErrors(found);
    if (!payload) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError('');
    try {
      const saved = await adminGiftCardService.updateGiftCardSettings(payload, token);
      if (saved && typeof saved.purchaseEnabled === 'boolean') onSaved(saved);
      closeForm();
      onToast('success', 'Gift card settings saved. The website uses them from now on.');
      await onReload();
    } catch (err) {
      if (!onAuthError(err)) setSaveError(adminGiftCardError(err, 'saveSettings'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (!settings) {
    return (
      <div className="panel adm-rw-panel" aria-busy={loading}>
        <div className="panel-head"><h3>Gift card settings</h3></div>
        {loadError ? (
          <div className="auth-error combo-page-error adm-gc-inset" role="alert">
            <span><AlertCircle size={14} /> {loadError}</span>
            <button type="button" className="btn ghost small" onClick={() => void onReload()} disabled={loading}>Retry</button>
          </div>
        ) : (
          <div className="adm-rw-groups">{[0, 1].map((i) => <section key={i}><dl>{[0, 1, 2].map((j) => <span key={j} className="skeleton adm-ret-skel" />)}</dl></section>)}</div>
        )}
      </div>
    );
  }

  const redeemRow = (
    <>
      {onOff(settings.redeemEnabled === true)}
      <span className="combo-hint">Follows store credit in <Link href="/admin/rewards">Rewards settings</Link>. It cannot be changed here.</span>
    </>
  );

  if (!form) {
    const presets = settings.presetAmounts ?? [];
    return (
      <div className="panel adm-rw-panel">
        <div className="panel-head">
          <h3>Gift card settings</h3>
          <div className="panel-actions">
            <button type="button" className="btn ghost small" onClick={() => void onReload()} disabled={loading}><RefreshCw size={13} className={loading ? 'spin' : undefined} /> Refresh</button>
            {canEdit && <button type="button" className="btn primary small" onClick={() => setForm(giftCardSettingsToForm(settings))} disabled={loading}><Edit3 size={13} /> Edit settings</button>}
          </div>
        </div>
        {loadError && <div className="auth-error combo-page-error adm-gc-inset" role="alert"><span><AlertCircle size={14} /> {loadError} The values below may be out of date.</span></div>}
        <div className="adm-rw-groups">
          <section>
            <h4>Buying on the website {onOff(settings.purchaseEnabled === true)}</h4>
            <dl>
              <div><dt>Minimum amount</dt><dd>{formatCharge(settings.minAmount) || '—'}</dd></div>
              <div><dt>Maximum amount</dt><dd>{formatCharge(settings.maxAmount) || '—'}</dd></div>
              <div><dt>Preset amounts</dt><dd>{presets.length ? presets.map((p) => formatCharge(p)).join(', ') : 'None'}</dd></div>
              <div><dt>Validity</dt><dd>{settings.validityDays ? `${settings.validityDays} days` : 'Never expires'}</dd></div>
            </dl>
          </section>
          <section>
            <h4>Redeeming</h4>
            <div className="adm-gc-redeem">{redeemRow}</div>
          </section>
        </div>
      </div>
    );
  }

  const money = (key: 'minAmount' | 'maxAmount', label: string) => (
    <label className="field">
      {label}
      <span className="combo-affix">
        <span>$</span>
        <input inputMode="decimal" value={form[key]} onChange={(e) => set(key, e.target.value.replace(/[^\d.]/g, '').slice(0, 9))} disabled={saving} aria-invalid={Boolean(errors[key])} />
      </span>
      {errors[key] && <span className="field-error">{errors[key]}</span>}
    </label>
  );

  return (
    <div className="panel adm-rw-panel">
      <div className="panel-head"><h3>Edit gift card settings</h3></div>
      <form className="adm-rw-form" onSubmit={submit} noValidate>
        {saveError && <div className="auth-error combo-form-alert" role="alert">{saveError}</div>}
        <label className="combo-check adm-gc-toggle">
          <input type="checkbox" role="switch" checked={form.purchaseEnabled} onChange={(e) => set('purchaseEnabled', e.target.checked)} disabled={saving} />
          <span>Customers can buy gift cards on the website</span>
        </label>
        <div className="combo-grid is-3">
          {money('minAmount', 'Minimum amount (USD)')}
          {money('maxAmount', 'Maximum amount (USD)')}
          <div className="field">
            <label htmlFor="adm-gc-validity">Validity</label>
            <span className="combo-affix">
              <input id="adm-gc-validity" inputMode="numeric" value={form.neverExpires ? '' : form.validityDays} placeholder={form.neverExpires ? 'Never expires' : '365'} onChange={(e) => set('validityDays', e.target.value.replace(/\D/g, '').slice(0, 5))} disabled={saving || form.neverExpires} aria-invalid={Boolean(errors.validityDays)} />
              <span>days</span>
            </span>
            <label className="combo-check adm-gc-never"><input type="checkbox" checked={form.neverExpires} onChange={(e) => { set('neverExpires', e.target.checked); setErrors((prev) => ({ ...prev, validityDays: undefined })); }} disabled={saving} /> <span>Never expires</span></label>
            {errors.validityDays && <span className="field-error">{errors.validityDays}</span>}
          </div>
        </div>
        <div className="field">
          <label htmlFor="adm-gc-preset">Preset amounts ({form.presets.length}/{GIFT_CARD_LIMITS.presetsMax})</label>
          <div className="adm-gc-presets">
            {form.presets.map((p) => (
              <span key={p} className="adm-gc-chip">
                {formatCurrencyAmount(Number(p), 'USD')}
                <button type="button" onClick={() => set('presets', form.presets.filter((x) => x !== p))} disabled={saving} aria-label={`Remove ${formatCurrencyAmount(Number(p), 'USD')}`}><X size={12} /></button>
              </span>
            ))}
            {form.presets.length < GIFT_CARD_LIMITS.presetsMax && (
              <span className="adm-gc-preset-add">
                <input
                  id="adm-gc-preset"
                  inputMode="decimal"
                  value={presetInput}
                  placeholder="Add amount"
                  onChange={(e) => { setPresetInput(e.target.value.replace(/[^\d.]/g, '').slice(0, 9)); setErrors((prev) => ({ ...prev, presets: undefined })); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addPreset(); } }}
                  disabled={saving}
                  aria-invalid={Boolean(errors.presets)}
                />
                <button type="button" className="btn ghost small" onClick={addPreset} disabled={saving || !presetInput.trim()}><Plus size={13} /> Add</button>
              </span>
            )}
          </div>
          {errors.presets && <span className="field-error" role="alert">{errors.presets}</span>}
        </div>
        <div className="adm-gc-redeem"><b>Redeeming</b> {redeemRow}</div>
        <p className="combo-hint"><Info size={12} /> New validity applies to cards created after saving.</p>
        <div className="adm-rw-form-foot">
          <button type="button" className="btn ghost" onClick={closeForm} disabled={saving}>Cancel</button>
          <button type="submit" className="btn primary" disabled={saving}>{saving ? <><Loader2 size={14} className="spin" /> Saving…</> : 'Save changes'}</button>
        </div>
      </form>
    </div>
  );
}
