'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Edit3, Info, Loader2, RefreshCw } from 'lucide-react';
import { adminRewardsService } from '../../../services/admin/admin-rewards.service';
import {
  adminRewardsError,
  buildRewardsSettingsRequest,
  featuresTurnedOff,
  formatPoints,
  settingsToForm,
  type RewardsSettingsErrors,
  type RewardsSettingsForm,
} from '../../../lib/admin-rewards';
import { formatCharge } from '../../../lib/currency';
import { formatReturnDate } from '../../../lib/returns';
import StaffName from '../StaffName';
import type { RewardsSettingsRequest, RewardsSettingsView } from '../../../types/admin-rewards.types';

interface Props {
  token: string | null;
  canEdit: boolean;
  onToast: (type: 'success' | 'error', message: string) => void;
}

const onOff = (v?: boolean | null) => <span className={`badge ${v ? 'green' : 'gray'}`}>{v ? 'On' : 'Off'}</span>;

export default function RewardsSettingsPanel({ token, canEdit, onToast }: Props) {
  const [settings, setSettings] = useState<RewardsSettingsView | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState<RewardsSettingsForm | null>(null);
  const [errors, setErrors] = useState<RewardsSettingsErrors>({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<{ payload: RewardsSettingsRequest; off: string[] } | null>(null);
  const savingRef = useRef(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setLoadError('');
    try {
      setSettings(await adminRewardsService.getAdminRewardsSettings(token));
    } catch (err) {
      setLoadError(adminRewardsError(err, 'The rewards settings could not be loaded.', 'settings'));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  const set = <K extends keyof RewardsSettingsForm>(key: K, value: RewardsSettingsForm[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setSaveError('');
  };

  const save = async (payload: RewardsSettingsRequest) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError('');
    try {
      const saved = await adminRewardsService.updateAdminRewardsSettings(payload, token);
      // Shown until the GET below answers, so a failed reload never leaves the old rules on screen.
      if (saved && typeof saved.pointsEnabled === 'boolean') setSettings(saved);
      setConfirm(null);
      setForm(null);
      onToast('success', 'Rewards settings saved. They apply to new checkouts.');
      await load();
    } catch (err) {
      setConfirm(null);
      setSaveError(adminRewardsError(err, 'The settings could not be saved.', 'settings'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form || !settings || savingRef.current) return;
    const { errors: nextErrors, payload } = buildRewardsSettingsRequest(form);
    setErrors(nextErrors);
    if (!payload) { setSaveError('Please fix the highlighted fields.'); return; }
    const off = featuresTurnedOff(settings, payload);
    if (off.length > 0) { setConfirm({ payload, off }); return; }
    void save(payload);
  };

  if (loading && !settings) {
    return (
      <div className="panel adm-rw-panel" aria-busy="true" aria-label="Loading rewards settings">
        <div className="panel-head"><h3>Rewards settings</h3></div>
        <div className="adm-rw-groups">
          {[0, 1, 2, 3].map((i) => (
            <section key={i}><dl>{[0, 1, 2].map((j) => <span key={j} className="skeleton adm-ret-skel" />)}</dl></section>
          ))}
        </div>
      </div>
    );
  }
  if (loadError && !settings) {
    return (
      <div className="panel adm-rw-panel">
        <div className="auth-error combo-page-error" role="alert">
          <span><AlertCircle size={14} /> {loadError}</span>
          <button type="button" className="btn ghost small" onClick={() => void load()}>Retry</button>
        </div>
      </div>
    );
  }
  if (!settings) return null;

  const expiry = settings.expireAfterInactiveDays;

  if (!form) {
    return (
      <div className="panel adm-rw-panel">
        <div className="panel-head">
          <h3>Rewards settings</h3>
          <div className="panel-actions">
            <button type="button" className="btn ghost small" onClick={() => void load()} disabled={loading}><RefreshCw size={13} className={loading ? 'spin' : undefined} /> Refresh</button>
            {canEdit && <button type="button" className="btn primary small" onClick={() => { setForm(settingsToForm(settings)); setErrors({}); setSaveError(''); }}><Edit3 size={13} /> Edit settings</button>}
          </div>
        </div>
        {loadError && <div className="auth-error combo-page-error" role="alert"><span><AlertCircle size={14} /> {loadError} The values below may be out of date.</span></div>}
        <div className="adm-rw-groups">
          <section>
            <h4>Loyalty points {onOff(settings.pointsEnabled)}</h4>
            <dl>
              <div><dt>Earn per $1</dt><dd>{formatPoints(settings.earnPointsPerDollar)}</dd></div>
              <div><dt>Points worth $1</dt><dd>{formatPoints(settings.redeemPointsPerDollar)}</dd></div>
              <div><dt>Minimum to redeem</dt><dd>{formatPoints(settings.minRedeemPoints)}</dd></div>
              <div><dt>Max of order paid by points</dt><dd>{settings.maxRedeemPercent ?? '—'}%</dd></div>
              <div><dt>Expire after inactivity</dt><dd>{expiry ? `${expiry} days` : 'Never'}</dd></div>
            </dl>
          </section>
          <section>
            <h4>Store credit {onOff(settings.storeCreditEnabled)}</h4>
            <dl><div><dt>Customers can pay with store credit</dt><dd>{settings.storeCreditEnabled ? 'Yes' : 'No'}</dd></div></dl>
          </section>
          <section>
            <h4>Referral program {onOff(settings.referralEnabled)}</h4>
            <dl>
              <div><dt>Referrer reward</dt><dd>{formatPoints(settings.referrerRewardPoints)}</dd></div>
              <div><dt>Friend reward</dt><dd>{formatPoints(settings.refereeRewardPoints)}</dd></div>
              <div><dt>Friend’s minimum first order</dt><dd>{settings.referralMinOrder ? formatCharge(settings.referralMinOrder) : '—'}</dd></div>
            </dl>
          </section>
          <section>
            <h4>Refunds</h4>
            <dl><div><dt>Give back points &amp; credit on full refund</dt><dd>{settings.restoreOnFullRefund ? 'Yes' : 'No'}</dd></div></dl>
          </section>
        </div>
        <p className="combo-hint adm-rw-foot-note">
          <Info size={12} /> Last updated {formatReturnDate(settings.updatedAt, true) || '—'}{settings.updatedBy ? <> by <StaffName id={settings.updatedBy} /></> : ''}. Changes apply to new checkouts.
          {!canEdit && ' View only: only ADMIN and SUPER_ADMIN can change these.'}
        </p>
      </div>
    );
  }

  const field = (key: keyof RewardsSettingsForm, label: string, opts: { suffix?: string; prefix?: string; decimal?: boolean; disabled?: boolean } = {}) => (
    <label className="field">
      {label}
      <span className={opts.prefix || opts.suffix ? 'combo-affix' : undefined}>
        {opts.prefix && <span>{opts.prefix}</span>}
        <input
          inputMode={opts.decimal ? 'decimal' : 'numeric'}
          value={String(form[key])}
          onChange={(e) => set(key, (opts.decimal ? e.target.value.replace(/[^\d.]/g, '') : e.target.value.replace(/\D/g, '')).slice(0, 9) as never)}
          disabled={saving || opts.disabled}
          aria-invalid={Boolean(errors[key])}
        />
        {opts.suffix && <span>{opts.suffix}</span>}
      </span>
      {errors[key] && <span className="field-error">{errors[key]}</span>}
    </label>
  );

  return (
    <div className="panel adm-rw-panel">
      <div className="panel-head"><h3>Edit rewards settings</h3></div>
      <form className="adm-rw-form" onSubmit={submit} noValidate>
        {saveError && <div className="auth-error combo-form-alert" role="alert">{saveError}</div>}

        <fieldset className="combo-fieldset">
          <legend>Loyalty points</legend>
          <label className="combo-check adm-rw-toggle"><input type="checkbox" checked={form.pointsEnabled} onChange={(e) => set('pointsEnabled', e.target.checked)} disabled={saving} /><span>Points enabled</span></label>
          <div className="combo-grid is-3">
            {field('earnPointsPerDollar', 'Earn per $1 (0–1000)', { suffix: 'pts' })}
            {field('redeemPointsPerDollar', 'Points worth $1', { suffix: 'pts' })}
            {field('minRedeemPoints', 'Minimum to redeem', { suffix: 'pts' })}
            {field('maxRedeemPercent', 'Max of order paid (0–100)', { suffix: '%' })}
            <div className="field">
              <span>Points expiry</span>
              <div className="adm-rw-expiry">
                <label className="combo-check"><input type="radio" name="rw-expire" checked={form.neverExpire} onChange={() => set('neverExpire', true)} disabled={saving} /> <span>Never expire</span></label>
                <label className="combo-check"><input type="radio" name="rw-expire" checked={!form.neverExpire} onChange={() => set('neverExpire', false)} disabled={saving} /> <span>After inactive days</span></label>
              </div>
            </div>
            {!form.neverExpire && field('expireAfterInactiveDays', 'Inactive days before expiry', { suffix: 'days' })}
          </div>
        </fieldset>

        <fieldset className="combo-fieldset">
          <legend>Store credit &amp; refunds</legend>
          <label className="combo-check adm-rw-toggle"><input type="checkbox" checked={form.storeCreditEnabled} onChange={(e) => set('storeCreditEnabled', e.target.checked)} disabled={saving} /><span>Store credit enabled</span></label>
          <label className="combo-check adm-rw-toggle"><input type="checkbox" checked={form.restoreOnFullRefund} onChange={(e) => set('restoreOnFullRefund', e.target.checked)} disabled={saving} /><span>Give back points and store credit used on a fully refunded order</span></label>
        </fieldset>

        <fieldset className="combo-fieldset">
          <legend>Referral program</legend>
          <label className="combo-check adm-rw-toggle"><input type="checkbox" checked={form.referralEnabled} onChange={(e) => set('referralEnabled', e.target.checked)} disabled={saving} /><span>Referrals enabled</span></label>
          <div className="combo-grid is-3">
            {field('referrerRewardPoints', 'Referrer reward', { suffix: 'pts' })}
            {field('refereeRewardPoints', 'Friend reward', { suffix: 'pts' })}
            {field('referralMinOrder', 'Friend’s minimum first order (USD)', { prefix: '$', decimal: true })}
          </div>
        </fieldset>

        <p className="combo-hint"><Info size={12} /> Changes apply to new checkouts. Existing orders and history are not recalculated.</p>
        <div className="adm-rw-form-foot">
          <button type="button" className="btn ghost" onClick={() => { setForm(null); setErrors({}); setSaveError(''); }} disabled={saving}>Cancel</button>
          <button type="submit" className="btn primary" disabled={saving}>{saving ? <><Loader2 size={14} className="spin" /> Saving…</> : 'Save changes'}</button>
        </div>
      </form>

      {confirm && (
        <div className="modal-backdrop adm-ret-action-backdrop" onClick={() => !saving && setConfirm(null)}>
          <div className="confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="adm-rw-off-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="adm-rw-off-title">Turn off {confirm.off.join(', ').replace(/, ([^,]*)$/, ' and $1')}?</h3>
            <p className="muted" style={{ marginBottom: 12 }}>
              Customers will no longer be able to use {confirm.off.join(', ').replace(/, ([^,]*)$/, ' or $1')} at new checkouts.
            </p>
            <div className="btn-row">
              <button type="button" className="btn ghost" onClick={() => setConfirm(null)} disabled={saving}>Go back</button>
              <button type="button" className="btn adm-ret-danger" onClick={() => void save(confirm.payload)} disabled={saving}>{saving ? 'Saving…' : 'Turn off and save'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
