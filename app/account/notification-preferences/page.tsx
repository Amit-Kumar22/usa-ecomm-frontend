'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Loader2, Lock, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { accountService } from '../../../services/account.service';
import { errorMessage, errorStatus } from '../../../lib/notifications';
import type {
  NotificationPreferences,
  NotificationPreferencesRequest,
} from '../../../types/customer-profile.types';

type EditableField = keyof NotificationPreferencesRequest;

interface Toast {
  type: 'success' | 'error';
  message: string;
}

/** Every field of the PUT body, taken from the last saved state with one change applied. */
function buildRequest(saved: NotificationPreferences, field: EditableField, value: boolean): NotificationPreferencesRequest {
  return {
    marketingEmails: Boolean(saved.marketingEmails),
    pushMarketing: Boolean(saved.pushMarketing),
    pushOrderUpdates: Boolean(saved.pushOrderUpdates),
    smsOrderUpdates: Boolean(saved.smsOrderUpdates),
    [field]: value,
  };
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

const SUCCESS_MESSAGES: Record<EditableField, [string, string]> = {
  marketingEmails: ['Marketing emails turned on.', 'Marketing emails turned off.'],
  smsOrderUpdates: ['Order text messages turned on.', 'Order text messages turned off.'],
  pushOrderUpdates: ['App order updates turned on.', 'App order updates turned off.'],
  pushMarketing: ['App offers turned on.', 'App offers turned off.'],
};

function AlwaysOn() {
  return (
    <span className="badge green notif-pref-always">
      <Lock size={11} aria-hidden="true" /> Always enabled
    </span>
  );
}

interface ToggleRowProps {
  title: string;
  description: React.ReactNode;
  checked: boolean;
  disabled: boolean;
  saving: boolean;
  onChange: (value: boolean) => void;
}

function ToggleRow({ title, description, checked, disabled, saving, onChange }: ToggleRowProps) {
  return (
    <div className="notif-pref-row">
      <div className="notif-pref-copy">
        <b>{title}</b>
        <span className="muted small">{description}</span>
      </div>
      <div className="notif-pref-control">
        {saving && <Loader2 size={14} className="spin" aria-label="Saving" />}
        <span className={`notif-pref-state ${checked ? 'is-on' : ''}`}>{checked ? 'On' : 'Off'}</span>
        <label className="toggle">
          <input
            type="checkbox"
            role="switch"
            aria-checked={checked}
            aria-label={title}
            checked={checked}
            disabled={disabled}
            onChange={(event) => onChange(event.target.checked)}
          />
          <span className="toggle-slider" />
        </label>
      </div>
    </div>
  );
}

export default function NotificationPreferencesPage() {
  const { accessToken, logout, syncMarketingConsent } = useAuth();
  const [saved, setSaved] = useState<NotificationPreferences | null>(null);
  // What the switches show: the saved state, or a pending change while it saves.
  const [shown, setShown] = useState<NotificationPreferences | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingField, setSavingField] = useState<EditableField | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const savingRef = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((next: Toast) => {
    setToast(next);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const applySaved = useCallback((prefs: NotificationPreferences) => {
    setSaved(prefs);
    setShown(prefs);
    // Marketing emails and marketing consent are one backend setting: mirror it for Profile/Privacy.
    if (typeof prefs.marketingEmails === 'boolean') syncMarketingConsent(prefs.marketingEmails);
  }, [syncMarketingConsent]);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setLoadError('');
    try {
      applySaved(await accountService.notificationPreferences(accessToken));
    } catch (error: unknown) {
      if (errorStatus(error) === 401) {
        logout();
        return;
      }
      setLoadError(errorMessage(error, 'Could not load your notification preferences.'));
    } finally {
      setLoading(false);
    }
  }, [accessToken, applySaved, logout]);

  useEffect(() => {
    void load();
  }, [load]);

  const change = async (field: EditableField, value: boolean) => {
    if (!saved || !accessToken || savingRef.current) return;
    const payload = buildRequest(saved, field, value);
    savingRef.current = true;
    setSavingField(field);
    setShown({ ...saved, [field]: value });
    try {
      const response = await accountService.updateNotificationPreferences(payload, accessToken);
      // Use what the server stored; re-read if the PUT answered without a body.
      const latest = response && typeof response === 'object' && 'marketingEmails' in response
        ? response
        : await accountService.notificationPreferences(accessToken);
      applySaved(latest);
      const confirmed = Boolean(latest[field]);
      if (confirmed === value) {
        showToast({ type: 'success', message: SUCCESS_MESSAGES[field][value ? 0 : 1] });
      } else {
        showToast({ type: 'error', message: 'The change was not accepted. Your saved preference is shown.' });
      }
    } catch (error: unknown) {
      // Put the switch back to the last saved state.
      setShown(saved);
      const status = errorStatus(error);
      if (status === 401) {
        showToast({ type: 'error', message: 'Your session has expired. Please sign in again.' });
        logout();
      } else if (status === 400 && field === 'smsOrderUpdates') {
        showToast({ type: 'error', message: errorMessage(error, 'Add a phone number to your profile to get order texts.') });
      } else {
        showToast({
          type: 'error',
          message: errorStatus(error) === undefined && error instanceof TypeError
            ? 'Could not reach the server. Check your connection and try again.'
            : errorMessage(error, 'Your preference could not be saved. Please try again.'),
        });
      }
    } finally {
      savingRef.current = false;
      setSavingField(null);
    }
  };

  const busy = savingField !== null;
  const consentUpdated = formatDateTime(saved?.marketingConsentUpdatedAt);

  return (
    <section className="account-card privacy-page notif-pref-page">
      <div className="privacy-head">
        <p className="eyebrow">Account settings</p>
        <h1>Notification Preferences</h1>
        <p className="muted">Choose which messages you get from us. Changes are saved to your account straight away.</p>
      </div>

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{toast.message}</span>
        </div>
      )}

      {loading && !shown ? (
        <p className="muted notif-pref-loading" role="status">
          <Loader2 size={15} className="spin" /> Loading your preferences...
        </p>
      ) : loadError && !shown ? (
        <div className="notif-pref-error" role="alert">
          <AlertCircle size={16} />
          <span>{loadError}</span>
          <button type="button" className="btn ghost small" onClick={() => void load()}>
            <RefreshCw size={13} /> Try again
          </button>
        </div>
      ) : shown ? (
        <>
          <div className="privacy-section">
            <h2>Order notifications</h2>
            <div className="notif-pref-row">
              <div className="notif-pref-copy">
                <b>Order emails</b>
                <span className="muted small">
                  Order confirmation, payment confirmation, shipping, delivery and other order status updates.
                </span>
              </div>
              <AlwaysOn />
            </div>
            {shown.smsAvailable && (
              <ToggleRow
                title="Order text messages"
                description="Shipping and delivery texts to the phone number on your profile. Message and data rates may apply; reply STOP to stop."
                checked={Boolean(shown.smsOrderUpdates)}
                disabled={busy}
                saving={savingField === 'smsOrderUpdates'}
                onChange={(value) => void change('smsOrderUpdates', value)}
              />
            )}
            {shown.pushAvailable && (
              <ToggleRow
                title="App order updates"
                description="Order updates on the phone app."
                checked={Boolean(shown.pushOrderUpdates)}
                disabled={busy}
                saving={savingField === 'pushOrderUpdates'}
                onChange={(value) => void change('pushOrderUpdates', value)}
              />
            )}
          </div>

          <div className="privacy-section">
            <h2>Account notifications</h2>
            <div className="notif-pref-row">
              <div className="notif-pref-copy">
                <b>Account emails</b>
                <span className="muted small">Important account updates and security notices, such as sign-in and password changes.</span>
              </div>
              <AlwaysOn />
            </div>
          </div>

          <div className="privacy-section">
            <h2>Marketing notifications</h2>
            <ToggleRow
              title="Marketing emails"
              description="Offers, special discounts, promotional campaigns and cart reminders. You can turn this off at any time."
              checked={Boolean(shown.marketingEmails)}
              disabled={busy}
              saving={savingField === 'marketingEmails'}
              onChange={(value) => void change('marketingEmails', value)}
            />
            {shown.pushAvailable && (
              <ToggleRow
                title="App offers"
                description="Offers and reminders on the phone app."
                checked={Boolean(shown.pushMarketing)}
                disabled={busy}
                saving={savingField === 'pushMarketing'}
                onChange={(value) => void change('pushMarketing', value)}
              />
            )}
            <p className="muted consent-note">
              This is the same marketing consent shown in <Link href="/account/privacy" className="accent-link">Privacy settings</Link>.
              {consentUpdated ? ` Last changed ${consentUpdated}.` : ''}
            </p>
          </div>
        </>
      ) : null}
    </section>
  );
}
