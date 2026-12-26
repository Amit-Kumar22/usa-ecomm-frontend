'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Edit3, Info, Loader2, RefreshCw } from 'lucide-react';
import { adminReturnService } from '../../../services/admin/admin-return.service';
import {
  ADMIN_RETURN_LIMITS,
  adminReturnError,
  buildSettingsRequest,
  settingsToForm,
  type ReturnSettingsErrors,
  type ReturnSettingsForm,
} from '../../../lib/admin-returns';
import { formatCharge } from '../../../lib/currency';
import type { AdminReturnSettings, ReturnSettingsRequest } from '../../../types/admin-return.types';

interface ReturnSettingsPanelProps {
  token: string | null;
  onToast: (type: 'success' | 'error', message: string) => void;
}

const yesNo = (v?: boolean | null) => (v ? 'Yes' : 'No');

export default function ReturnSettingsPanel({ token, onToast }: ReturnSettingsPanelProps) {
  const [settings, setSettings] = useState<AdminReturnSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<ReturnSettingsForm | null>(null);
  const [errors, setErrors] = useState<ReturnSettingsErrors>({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDisable, setConfirmDisable] = useState<ReturnSettingsRequest | null>(null);
  const savingRef = useRef(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setLoadError('');
    try {
      setSettings(await adminReturnService.getAdminReturnSettings(token));
    } catch (err) {
      setLoadError(adminReturnError(err, 'The return settings could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  const startEdit = () => {
    if (!settings) return;
    setForm(settingsToForm(settings));
    setErrors({});
    setSaveError('');
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setForm(null);
    setErrors({});
    setSaveError('');
  };

  const set = <K extends keyof ReturnSettingsForm>(key: K, value: ReturnSettingsForm[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const save = async (payload: ReturnSettingsRequest) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError('');
    try {
      await adminReturnService.updateAdminReturnSettings(payload, token);
      setConfirmDisable(null);
      setEditing(false);
      setForm(null);
      onToast('success', 'Return settings saved. New return requests use them.');
      // Show what the API now stores.
      await load();
    } catch (err) {
      setConfirmDisable(null);
      setSaveError(adminReturnError(err, 'The settings could not be saved.'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form || savingRef.current) return;
    const { errors: nextErrors, payload } = buildSettingsRequest(form);
    setErrors(nextErrors);
    if (!payload) { setSaveError('Please fix the highlighted fields.'); return; }
    // Turning returns off hides Return Items for every customer: confirm first.
    if (settings?.enabled === true && payload.enabled === false) { setConfirmDisable(payload); return; }
    void save(payload);
  };

  if (loading && !settings) {
    return <div className="panel adm-ret-settings"><div className="muted combo-modal-state"><Loader2 size={16} className="spin" /> Loading return settings…</div></div>;
  }
  if (loadError && !settings) {
    return (
      <div className="panel adm-ret-settings">
        <div className="auth-error combo-page-error" role="alert">
          <span><AlertCircle size={14} /> {loadError}</span>
          <button type="button" className="btn ghost small" onClick={() => void load()}>Retry</button>
        </div>
      </div>
    );
  }
  if (!settings) return null;

  if (!editing || !form) {
    return (
      <div className="panel adm-ret-settings">
        <div className="panel-head">
          <h3>Return policy <span className={`badge ${settings.enabled ? 'green' : 'gray'}`}>{settings.enabled ? 'Returns on' : 'Returns off'}</span></h3>
          <div className="panel-actions">
            <button type="button" className="btn ghost small" onClick={() => void load()} disabled={loading}><RefreshCw size={13} className={loading ? 'spin' : undefined} /> Refresh</button>
            <button type="button" className="btn primary small" onClick={startEdit}><Edit3 size={13} /> Edit settings</button>
          </div>
        </div>
        <dl className="combo-details-grid adm-ret-settings-grid">
          <div><dt>Return window</dt><dd>{settings.windowDays ?? '—'} days after delivery</dd></div>
          <div><dt>Food returnable</dt><dd>{yesNo(settings.foodReturnable)}</dd></div>
          <div><dt>Clothing returnable</dt><dd>{yesNo(settings.apparelReturnable)}</dd></div>
          <div><dt>Customer pays return shipping</dt><dd>{yesNo(settings.customerPaysReturnShipping)}</dd></div>
          <div><dt>Return shipping fee</dt><dd>{settings.returnShippingFee ? formatCharge(settings.returnShippingFee) : '—'}</dd></div>
          <div><dt>Restocking fee</dt><dd>{Number(settings.restockingFeePercent) || 0}%</dd></div>
          <div><dt>Store credit allowed</dt><dd>{yesNo(settings.storeCreditAllowed)}</dd></div>
          <div className="adm-ret-wide"><dt>Instructions</dt><dd>{settings.instructions || <span className="muted">None</span>}</dd></div>
        </dl>
        <p className="combo-hint adm-ret-settings-hint"><Info size={12} /> Changes apply to new return requests; existing requests keep their fees.</p>
      </div>
    );
  }

  return (
    <div className="panel adm-ret-settings">
      <div className="panel-head"><h3>Edit return policy</h3></div>
      <form onSubmit={submit} noValidate className="adm-ret-settings-form">
        {saveError && <div className="auth-error combo-form-alert" role="alert">{saveError}</div>}
        <label className="combo-check adm-ret-toggle">
          <input type="checkbox" checked={form.enabled} onChange={(e) => set('enabled', e.target.checked)} disabled={saving} />
          <span><b>Returns enabled</b> <small>Customers can ask to return delivered items.</small></span>
        </label>
        <div className="combo-grid is-3">
          <label className="field">
            Return window (days) *
            <input inputMode="numeric" value={form.windowDays} onChange={(e) => set('windowDays', e.target.value.replace(/\D/g, '').slice(0, 3))} disabled={saving} aria-invalid={Boolean(errors.windowDays)} />
            {errors.windowDays && <span className="field-error">{errors.windowDays}</span>}
          </label>
          <label className="field">
            Return shipping fee (USD) *
            <span className="combo-affix"><span>$</span>
              <input inputMode="decimal" value={form.returnShippingFee} onChange={(e) => set('returnShippingFee', e.target.value.replace(/[^\d.]/g, '').slice(0, 10))} disabled={saving} aria-invalid={Boolean(errors.returnShippingFee)} />
            </span>
            {errors.returnShippingFee && <span className="field-error">{errors.returnShippingFee}</span>}
          </label>
          <label className="field">
            Restocking fee *
            <span className="combo-affix">
              <input inputMode="decimal" value={form.restockingFeePercent} onChange={(e) => set('restockingFeePercent', e.target.value.replace(/[^\d.]/g, '').slice(0, 6))} disabled={saving} aria-invalid={Boolean(errors.restockingFeePercent)} />
              <span>%</span>
            </span>
            {errors.restockingFeePercent && <span className="field-error">{errors.restockingFeePercent}</span>}
          </label>
        </div>
        <div className="adm-ret-checks">
          <label className="combo-check"><input type="checkbox" checked={form.foodReturnable} onChange={(e) => set('foodReturnable', e.target.checked)} disabled={saving} /><span>Food returnable</span></label>
          <label className="combo-check"><input type="checkbox" checked={form.apparelReturnable} onChange={(e) => set('apparelReturnable', e.target.checked)} disabled={saving} /><span>Clothing returnable</span></label>
          <label className="combo-check"><input type="checkbox" checked={form.customerPaysReturnShipping} onChange={(e) => set('customerPaysReturnShipping', e.target.checked)} disabled={saving} /><span>Customer pays return shipping <small>(the fee is taken off the refund when we send a label)</small></span></label>
          <label className="combo-check"><input type="checkbox" checked={form.storeCreditAllowed} onChange={(e) => set('storeCreditAllowed', e.target.checked)} disabled={saving} /><span>Store credit allowed <small>(customers can choose it instead of PayPal)</small></span></label>
        </div>
        <label className="field">
          Return instructions
          <textarea rows={3} value={form.instructions} maxLength={ADMIN_RETURN_LIMITS.instructionsMax} onChange={(e) => set('instructions', e.target.value)} disabled={saving} placeholder="Shown on the customer’s return page" aria-invalid={Boolean(errors.instructions)} />
          <span className="combo-hint">{form.instructions.length}/{ADMIN_RETURN_LIMITS.instructionsMax}</span>
          {errors.instructions && <span className="field-error">{errors.instructions}</span>}
        </label>
        <div className="adm-ret-settings-foot">
          <button type="button" className="btn ghost" onClick={cancelEdit} disabled={saving}>Cancel</button>
          <button type="submit" className="btn primary" disabled={saving}>{saving ? <><Loader2 size={14} className="spin" /> Saving…</> : 'Save changes'}</button>
        </div>
      </form>

      {confirmDisable && (
        <div className="modal-backdrop adm-ret-action-backdrop" onClick={() => !saving && setConfirmDisable(null)}>
          <div className="confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="adm-ret-disable-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="adm-ret-disable-title">Turn off returns?</h3>
            <p className="muted" style={{ marginBottom: 12 }}>Customers will no longer see “Return items” or be able to request new returns. Returns already requested continue as normal.</p>
            <div className="btn-row">
              <button type="button" className="btn ghost" onClick={() => setConfirmDisable(null)} disabled={saving}>Keep returns on</button>
              <button type="button" className="btn adm-ret-danger" onClick={() => void save(confirmDisable)} disabled={saving}>{saving ? 'Saving…' : 'Turn off returns'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
