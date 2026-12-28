'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { adminSubscriptionService } from '../../../services/admin/admin-subscription.service';
import {
  SUBSCRIPTION_LIMITS,
  adminSubscriptionError,
  buildSettingsRequest,
  settingsToForm,
  type SubscriptionSettingsErrors,
  type SubscriptionSettingsForm,
} from '../../../lib/admin-subscriptions';
import type { AdminSubscriptionSettings } from '../../../types/admin-subscription.types';
import SubscriptionConfirm from './SubscriptionConfirm';

interface Props {
  canEdit: boolean;
  token: string | null;
  settings: AdminSubscriptionSettings | null;
  loading: boolean;
  loadError: string;
  onReload: () => Promise<void>;
  onSaved: (settings: AdminSubscriptionSettings) => void;
  onToast: (type: 'success' | 'error', message: string) => void;
  onAuthError: (err: unknown) => boolean;
}

export default function SubscriptionSettingsCard({ canEdit, token, settings, loading, loadError, onReload, onSaved, onToast, onAuthError }: Props) {
  const [form, setForm] = useState<SubscriptionSettingsForm | null>(null);
  const [errors, setErrors] = useState<SubscriptionSettingsErrors>({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState<AdminSubscriptionSettings | null>(null);
  const savingRef = useRef(false);

  // The fields always start from what the backend holds.
  useEffect(() => { if (settings) setForm(settingsToForm(settings)); }, [settings]);

  const set = <K extends keyof SubscriptionSettingsForm>(key: K, value: SubscriptionSettingsForm[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setSaveError('');
  };

  const save = async (payload: AdminSubscriptionSettings) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError('');
    try {
      const saved = await adminSubscriptionService.updateSubscriptionSettings(payload, token);
      if (saved && typeof saved.enabled === 'boolean') onSaved(saved);
      onToast('success', payload.enabled ? 'Subscription settings saved. Subscriptions are on.' : 'Subscription settings saved. Subscriptions are off.');
      await onReload();
    } catch (err) {
      if (onAuthError(err)) return;
      const message = adminSubscriptionError(err, 'saveSettings');
      setSaveError(message);
      onToast('error', message);
    } finally {
      savingRef.current = false;
      setSaving(false);
      setConfirming(null);
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canEdit || !form || !settings || savingRef.current) return;
    const { errors: found, payload } = buildSettingsRequest(form);
    setErrors(found);
    if (!payload) return;
    if (settings.enabled && !payload.enabled) setConfirming(payload);
    else void save(payload);
  };

  const saved = settings ? settingsToForm(settings) : null;
  const dirty = Boolean(form && saved && (form.enabled !== saved.enabled || form.maxActivePerCustomer !== saved.maxActivePerCustomer || form.payWithinDays !== saved.payWithinDays));

  const number = (key: 'maxActivePerCustomer' | 'payWithinDays', label: string, unit: string, max: number) => (
    <label className="field">
      {label}
      <span className="combo-affix">
        <input inputMode="numeric" value={form?.[key] ?? ''} onChange={(e) => set(key, e.target.value.replace(/\D/g, '').slice(0, 3))} disabled={saving || !canEdit} aria-invalid={Boolean(errors[key])} />
        <span>{unit}</span>
      </span>
      {errors[key] ? <span className="field-error" role="alert">{errors[key]}</span> : <small>1 to {max}</small>}
    </label>
  );

  return (
    <section className="panel adm-sub-panel" aria-busy={loading}>
      <div className="panel-head">
        <h3>Subscription Settings {settings && <span className={`badge ${settings.enabled ? 'green' : 'red'}`}>{settings.enabled ? 'Enabled' : 'Disabled'}</span>}</h3>
      </div>
      {loadError && (
        <div className="auth-error combo-page-error adm-gc-inset" role="alert">
          <span><AlertCircle size={14} /> {loadError}{settings ? ' The values below may be out of date.' : ''}</span>
          <button type="button" className="btn ghost small" onClick={() => void onReload()} disabled={loading}>Retry</button>
        </div>
      )}
      {!settings || !form ? (
        !loadError && <div className="adm-sub-settings" aria-label="Loading settings">{[0, 1, 2].map((i) => <span key={i} className="skeleton adm-sub-field-skel" />)}</div>
      ) : (
        <form onSubmit={submit} noValidate>
          {!settings.enabled && <p className="adm-gc-status is-problem adm-sub-off" role="note"><AlertCircle size={15} aria-hidden="true" /><span><b>Subscriptions are off.</b> Customers cannot subscribe and no boxes are prepared.</span></p>}
          <div className="adm-sub-settings">
            <label className="adm-sub-switch">
              <input type="checkbox" role="switch" checked={form.enabled} onChange={(e) => set('enabled', e.target.checked)} disabled={saving || !canEdit} />
              <span>Enable Subscriptions<small>New subscribers and new boxes</small></span>
            </label>
            {number('maxActivePerCustomer', 'Maximum Active Subscriptions Per Customer', 'plans', SUBSCRIPTION_LIMITS.maxActiveMax)}
            {number('payWithinDays', 'Pay Within Days', 'days', SUBSCRIPTION_LIMITS.payWithinMax)}
            {canEdit && <button type="submit" className="btn primary" disabled={saving || loading || !dirty}>{saving ? <><Loader2 size={14} className="spin" /> Saving…</> : 'Save Settings'}</button>}
          </div>
          <p className="combo-hint adm-sub-hint">Pay Within Days is how long a box’s coupon works after the box is prepared.</p>
          {saveError && <div className="auth-error adm-gc-inset" role="alert">{saveError}</div>}
        </form>
      )}
      {confirming && (
        <SubscriptionConfirm title="Turn subscriptions off?" confirmLabel="Turn off" busyLabel="Turning off…" danger busy={saving} onCancel={() => setConfirming(null)} onConfirm={() => void save(confirming)}>
          Customers will not be able to start a subscription, and no new boxes will be prepared until you turn it on again.
        </SubscriptionConfirm>
      )}
    </section>
  );
}
