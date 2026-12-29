'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, Lock, LogIn, PlugZap, RefreshCw, XCircle } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { adminSettingsService } from '../../../services/admin/admin-settings.service';
import type {
  AddressVerificationSettings as Settings,
  AddressVerificationTestResult,
} from '../../../types/address-verification.types';
import StaffName from '../StaffName';
import ToggleSwitch from '../duties/ToggleSwitch';
import { formatCmsDate, getApiMessage, getApiStatus, useCmsToast, useLoginRedirect } from '../pages/cmsShared';
import styles from './StoreSettingsForm.module.css';

/** The two services the backend can be configured with. */
const PROVIDERS = [
  { value: 'USPS', label: 'USPS' },
  { value: 'SMARTY', label: 'SMARTY' },
] as const;

const PROVIDER_SELECT_ID = 'address-verification-provider';
const DELIVERABLE_ID = 'address-verification-require-deliverable';

/** The backend sends "USPS" or "Smarty"; the dropdown uses upper case. */
function normalizeProvider(value?: string | null): string {
  return (value ?? '').trim().toUpperCase();
}

function describeError(err: unknown, fallback: string): string {
  const status = getApiStatus(err);
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'Access denied. Your account does not have permission to manage address verification settings.';
  if (status === undefined && err instanceof TypeError) {
    return 'Could not reach the server. Check your connection and try again.';
  }
  return getApiMessage(err, fallback);
}

type Failure = { message: string; status?: number };
type TestState =
  | { kind: 'ok'; message: string }
  | { kind: 'failed'; message: string }
  | null;

export default function AddressVerificationSettings() {
  const { accessToken } = useAuth();
  const toLogin = useLoginRedirect();
  const { showToast, toastNode } = useCmsToast();

  const [settings, setSettings] = useState<Settings | null>(null);
  const [requireDeliverable, setRequireDeliverable] = useState(false);
  const [provider, setProvider] = useState('');
  const [loadFailure, setLoadFailure] = useState<Failure | null>(null);
  const [saveFailure, setSaveFailure] = useState<Failure | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [testing, setTesting] = useState(false);
  const testingRef = useRef(false);
  const [testResult, setTestResult] = useState<TestState>(null);
  const loadIdRef = useRef(0);

  const applySettings = useCallback((next: Settings) => {
    setSettings(next);
    setRequireDeliverable(next.requireDeliverable === true);
    setProvider(normalizeProvider(next.provider));
  }, []);

  const loadSettings = useCallback(async () => {
    const loadId = ++loadIdRef.current;
    setLoadFailure(null);
    try {
      const data = await adminSettingsService.getAddressVerificationSettings(accessToken);
      if (loadId === loadIdRef.current) applySettings(data ?? {});
    } catch (err: unknown) {
      if (loadId !== loadIdRef.current) return;
      const status = getApiStatus(err);
      setLoadFailure({ status, message: describeError(err, 'Could not load the address verification settings.') });
      if (status === 401) toLogin();
    }
  }, [accessToken, applySettings, toLogin]);

  useEffect(() => {
    void loadSettings();
    return () => { loadIdRef.current += 1; };
  }, [loadSettings]);

  const savedProvider = normalizeProvider(settings?.provider);
  const providerChanged = provider !== savedProvider;
  const deliverableChanged = settings ? requireDeliverable !== (settings.requireDeliverable === true) : false;
  // The check must stay on: if the server ever reports it off, saving turns it back on.
  const enabledOff = settings ? settings.enabled !== true : false;
  const forbidden = saveFailure?.status === 403;

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current || !settings || forbidden) return;
    savingRef.current = true;
    setSaving(true);
    setSaveFailure(null);
    try {
      // Always both fields, and `enabled` is never false. No provider field: the API has none.
      const saved = await adminSettingsService.updateAddressVerificationSettings(
        { enabled: true, requireDeliverable },
        accessToken,
      );
      // The save succeeded, so a failed re-read must not be reported as a failed save.
      const latest = await adminSettingsService.getAddressVerificationSettings(accessToken).catch(() => saved);
      applySettings(latest ?? saved ?? {});
      showToast('success', providerChanged
        ? 'Require deliverable address saved. The provider was not changed: the settings API cannot save a provider.'
        : 'Address verification settings saved.');
    } catch (err: unknown) {
      const status = getApiStatus(err);
      setSaveFailure({ status, message: describeError(err, 'Could not save the address verification settings. Please try again.') });
      showToast('error', 'Address verification settings were not saved.');
      if (status === 401) toLogin();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (testingRef.current) return;
    testingRef.current = true;
    setTesting(true);
    setTestResult(null);
    try {
      const result: AddressVerificationTestResult | null = await adminSettingsService.testAddressVerification(accessToken);
      const message = typeof result?.message === 'string' ? result.message.trim() : '';
      setTestResult(result?.ok === true
        ? { kind: 'ok', message: message || 'The provider answered the test lookup.' }
        : { kind: 'failed', message: message || 'The provider did not answer the test lookup.' });
    } catch (err: unknown) {
      const status = getApiStatus(err);
      setTestResult({ kind: 'failed', message: describeError(err, 'The connection test could not be run. Please try again.') });
      if (status === 401) toLogin();
    } finally {
      testingRef.current = false;
      setTesting(false);
    }
  };

  const failureNode = (failure: Failure | null, retry?: () => void) => failure && (
    <div className={`settings-note settings-note-error ${styles.notice}`} role="alert">
      <AlertCircle size={15} />
      <span>{failure.message}</span>
      {failure.status === 401 && (
        <button type="button" className="btn ghost small" onClick={toLogin}>
          <LogIn size={13} /> Sign in again
        </button>
      )}
      {retry && failure.status !== 401 && failure.status !== 403 && (
        <button type="button" className="btn ghost small" onClick={retry}>
          <RefreshCw size={13} /> Retry
        </button>
      )}
    </div>
  );

  if (!settings) {
    return (
      <section className="settings-panel" aria-label="Address verification settings">
        {failureNode(loadFailure, () => void loadSettings()) || (
          <p className={`settings-placeholder-text ${styles.loading}`} role="status">
            <Loader2 size={14} className="spin" /> Loading address verification settings...
          </p>
        )}
      </section>
    );
  }

  const configured = settings.providerConfigured === true;
  const active = settings.active === true;
  const knownProvider = PROVIDERS.some((option) => option.value === savedProvider);
  const busy = saving || forbidden;

  return (
    <section className="settings-panel address-verification-settings" aria-label="Address verification settings">
      {toastNode}

      <div className={styles.status}>
        <span className={`badge ${enabledOff ? 'red' : 'green'}`}>
          <Lock size={11} aria-hidden="true" /> {enabledOff ? 'Verification off on the server' : 'Verification always enabled'}
        </span>
        <span className={`badge ${active ? 'green' : 'gray'}`}>{active ? 'Active' : 'Inactive'}</span>
        <span className={`badge ${configured ? 'green' : 'saffron'}`}>{configured ? 'Configured' : 'Not configured'}</span>
      </div>

      {!configured && (
        <div className="settings-note address-verification-warning" role="status">
          <AlertTriangle size={15} aria-hidden="true" />
          <span>
            Provider credentials are not configured on the server, so addresses are not being checked.
            Customers can still save addresses and type their city and state themselves.
          </span>
        </div>
      )}
      {enabledOff && (
        <div className="settings-note address-verification-warning" role="status">
          <AlertTriangle size={15} aria-hidden="true" />
          <span>The server reports address verification as off. Save settings to turn it back on.</span>
        </div>
      )}

      {failureNode(saveFailure)}

      <form onSubmit={handleSave} noValidate>
        <div className={styles.grid}>
          <fieldset className={styles.section}>
            <legend>Verification</legend>
            <div className="switch-field">
              <div className="switch-copy">
                <b>Address verification</b>
                <small>Always enabled. The store&rsquo;s ZIP lookup and address check depend on it.</small>
              </div>
              <span className="address-verification-locked">
                <Lock size={13} aria-hidden="true" /> On
                <ToggleSwitch checked disabled onChange={() => undefined} ariaLabel="Address verification (always enabled)" />
              </span>
            </div>
            <div className="switch-field">
              <div className="switch-copy">
                <label htmlFor={DELIVERABLE_ID}><b>Require deliverable address</b></label>
                <small>
                  {requireDeliverable
                    ? 'ON: addresses the provider cannot deliver to (not found, missing or wrong unit) are refused.'
                    : 'OFF: addresses are saved even when the provider cannot confirm delivery.'}
                  {' '}When the provider is unavailable, addresses are always accepted.
                </small>
              </div>
              <span className="address-verification-locked">
                {requireDeliverable ? 'On' : 'Off'}
                <ToggleSwitch
                  id={DELIVERABLE_ID}
                  checked={requireDeliverable}
                  disabled={busy}
                  onChange={setRequireDeliverable}
                />
              </span>
            </div>
          </fieldset>

          <fieldset className={styles.section}>
            <legend>Provider</legend>
            <div className={styles.field}>
              <label htmlFor={PROVIDER_SELECT_ID}>Address verification provider</label>
              <select
                id={PROVIDER_SELECT_ID}
                className="address-verification-select"
                value={provider}
                disabled={busy}
                onChange={(event) => setProvider(event.target.value)}
                aria-describedby={`${PROVIDER_SELECT_ID}-help`}
              >
                {!savedProvider && <option value="">None configured on the server</option>}
                {savedProvider && !knownProvider && <option value={savedProvider}>{settings.provider}</option>}
                {PROVIDERS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              <p id={`${PROVIDER_SELECT_ID}-help`} className={styles.help}>
                Saved provider: <b>{settings.provider || 'none'}</b>.
              </p>
            </div>
            {providerChanged && (
              <p className="address-verification-provider-note" role="status">
                <Info size={14} aria-hidden="true" />
                <span>
                  Changing the provider needs backend API support. The settings API can only save the
                  verification and deliverability settings, so {settings.provider || 'the saved provider'} stays
                  in use and the details below still describe it.
                </span>
              </p>
            )}
            <dl className="address-verification-facts">
              <div>
                <dt>Provider API URL</dt>
                <dd>{settings.providerApiUrl ? <code>{settings.providerApiUrl}</code> : '—'}</dd>
              </div>
              <div>
                <dt>Configuration</dt>
                <dd>{configured ? 'Configured' : 'Not configured'}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{active ? 'Active: addresses are being checked' : 'Inactive: addresses are not being checked'}</dd>
              </div>
            </dl>
          </fieldset>

          <fieldset className={styles.section}>
            <legend>Changes &amp; connection</legend>
            <dl className="address-verification-facts">
              <div>
                <dt>Last updated</dt>
                <dd>{formatCmsDate(settings.updatedAt)}</dd>
              </div>
              <div>
                <dt>Updated by</dt>
                <dd><StaffName id={settings.updatedBy} /></dd>
              </div>
            </dl>
            <div>
              <button type="button" className="btn ghost" onClick={() => void handleTest()} disabled={testing}>
                {testing ? <Loader2 size={14} className="spin" /> : <PlugZap size={14} aria-hidden="true" />}
                {testing ? 'Testing...' : 'Test Provider Connection'}
              </button>
              <p className={styles.help}>Looks up ZIP 10001 with the provider configured on the server. Works even while checks are off.</p>
            </div>
            {testResult && (
              <div
                className={`address-verification-test ${testResult.kind === 'ok' ? 'is-ok' : 'is-failed'}`}
                role={testResult.kind === 'ok' ? 'status' : 'alert'}
              >
                {testResult.kind === 'ok' ? <CheckCircle2 size={15} aria-hidden="true" /> : <XCircle size={15} aria-hidden="true" />}
                <span>
                  <b>{testResult.kind === 'ok' ? 'Connection successful' : 'Connection failed'}</b>
                  {testResult.message}
                </span>
              </div>
            )}
          </fieldset>
        </div>

        <div className={styles.actions}>
          <button
            type="submit"
            className="btn primary"
            disabled={busy || (!deliverableChanged && !enabledOff)}
          >
            {saving && <Loader2 size={14} className="spin" />}
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
          {(deliverableChanged || providerChanged) && (
            <button
              type="button"
              className="btn ghost"
              disabled={saving}
              onClick={() => { applySettings(settings); setSaveFailure(null); }}
            >
              Discard changes
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
