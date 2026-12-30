'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, Building2, Info, Loader2, LogIn, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { extractErrorDetails, type ApiError } from '../../../lib/api';
import { adminSettingsService } from '../../../services/admin/admin-settings.service';
import type { CompanySettings, CompanySettingsRequest } from '../../../types/company.types';
import {
  formatCmsDate,
  getApiMessage,
  getApiStatus,
  useCmsToast,
  useLoginRedirect,
} from '../pages/cmsShared';
import styles from './StoreSettingsForm.module.css';

type FieldName = keyof CompanySettingsRequest;
type FormValues = Record<FieldName, string>;
type FormErrors = Partial<Record<FieldName, string>>;

// Rules from the backend's CompanySettingsRequest schema.
const REQUIRED: FieldName[] = ['legalName', 'addressLine1', 'city', 'state', 'postalCode', 'countryCode', 'email', 'phone'];
const MAX_LENGTH: Partial<Record<FieldName, number>> = {
  legalName: 160,
  addressLine1: 120,
  addressLine2: 120,
  city: 64,
  state: 64,
  postalCode: 12,
  email: 254,
};
const PATTERNS: Partial<Record<FieldName, { pattern: RegExp; message: string }>> = {
  countryCode: { pattern: /^[A-Z]{2}$/, message: 'Use the 2-letter country code, e.g. IN.' },
  phone: { pattern: /^\+[1-9]\d{7,14}$/, message: 'Start with + and the country code, e.g. +916122345678.' },
  email: { pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email address.' },
  gstin: {
    pattern: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
    message: 'GSTIN must be 15 characters, e.g. 10ABCDE1234F1Z5.',
  },
  iec: { pattern: /^[A-Z0-9]{10}$/, message: 'IEC must be 10 capital letters or digits.' },
  fssaiLicenseNo: { pattern: /^[0-9]{14}$/, message: 'FSSAI licence number must be 14 digits.' },
  fdaRegistrationNo: { pattern: /^[0-9]{11}$/, message: 'FDA registration number must be 11 digits.' },
};

const FIELD_ORDER: FieldName[] = [
  'legalName', 'email', 'phone',
  'addressLine1', 'addressLine2', 'city', 'state', 'postalCode', 'countryCode',
  'iec', 'gstin', 'fssaiLicenseNo', 'fdaRegistrationNo',
];

const LABELS: Record<FieldName, string> = {
  legalName: 'Legal name',
  email: 'Email',
  phone: 'Phone',
  addressLine1: 'Address line 1',
  addressLine2: 'Address line 2',
  city: 'City',
  state: 'State',
  postalCode: 'Postal code',
  countryCode: 'Country code',
  iec: 'IEC (Importer Exporter Code)',
  gstin: 'GSTIN',
  fssaiLicenseNo: 'FSSAI licence no.',
  fdaRegistrationNo: 'US FDA registration no.',
};

/** Fields typed in capitals / without spaces by convention; normalised before validating. */
const UPPERCASE: FieldName[] = ['countryCode', 'gstin', 'iec'];
const NO_SPACES: FieldName[] = ['phone', 'gstin', 'iec', 'fssaiLicenseNo', 'fdaRegistrationNo', 'countryCode'];

const fieldId = (name: FieldName) => `company-settings-${name}`;

// The API omits fields that are null.
function toFormValues(settings: CompanySettings): FormValues {
  const values = {} as FormValues;
  for (const name of FIELD_ORDER) values[name] = (settings[name] as string | null | undefined) ?? '';
  return values;
}

function normalise(name: FieldName, raw: string): string {
  let value = raw.trim();
  if (NO_SPACES.includes(name)) value = value.replace(name === 'phone' ? /[\s().-]/g : /\s/g, '');
  if (UPPERCASE.includes(name)) value = value.toUpperCase();
  return value;
}

function validate(values: FormValues): { errors: FormErrors; payload: CompanySettingsRequest } {
  const errors: FormErrors = {};
  const payload = {} as CompanySettingsRequest;

  for (const name of FIELD_ORDER) {
    const value = normalise(name, values[name]);
    payload[name] = value;
    const max = MAX_LENGTH[name];
    const rule = PATTERNS[name];
    if (!value) {
      if (REQUIRED.includes(name)) errors[name] = `${LABELS[name]} is required.`;
    } else if (max && value.length > max) {
      errors[name] = `Use at most ${max} characters.`;
    } else if (rule && !rule.pattern.test(value)) {
      errors[name] = rule.message;
    }
  }
  // Optional fields go as "" when blank: the backend patterns accept "" (^$|...) and it clears them.
  return { errors, payload };
}

/** Maps the backend's "field: message" validation details onto the form fields. */
function readServerFieldErrors(err: unknown): FormErrors {
  const errors: FormErrors = {};
  for (const detail of extractErrorDetails((err as ApiError | null)?.data)) {
    const separator = detail.indexOf(': ');
    const field = FIELD_ORDER.find((name) => name === detail.slice(0, separator));
    if (field) errors[field] = detail.slice(separator + 2);
  }
  return errors;
}

function describeError(err: unknown, fallback: string): string {
  const status = getApiStatus(err);
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'Company settings can only be managed by ADMIN or SUPER_ADMIN accounts.';
  if (status !== undefined && status >= 500) return 'The server could not process the request. Please try again shortly.';
  if (status === undefined && err instanceof TypeError) return 'Could not reach the server. Check your connection and try again.';
  return getApiMessage(err, fallback);
}

interface FieldProps {
  name: FieldName;
  value: string;
  error?: string;
  disabled: boolean;
  onChange: (name: FieldName, value: string) => void;
  help: string;
  type?: 'text' | 'email' | 'tel';
  inputMode?: 'text' | 'numeric' | 'email' | 'tel';
  placeholder?: string;
  autoComplete?: string;
}

function CompanyField({ name, value, error, disabled, onChange, help, type = 'text', inputMode, placeholder, autoComplete = 'off' }: FieldProps) {
  const id = fieldId(name);
  const optional = !REQUIRED.includes(name);
  return (
    <div className={styles.field}>
      <label htmlFor={id}>
        {LABELS[name]}
        {optional ? <span className={styles.optional}> (optional)</span> : <span aria-hidden="true"> *</span>}
      </label>
      <div className={`${styles.control} ${error ? styles.controlInvalid : ''}`}>
        <input
          id={id}
          type={type}
          inputMode={inputMode}
          autoComplete={autoComplete}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          maxLength={MAX_LENGTH[name] ?? (name === 'countryCode' ? 2 : 20)}
          required={!optional}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error ${id}-help` : `${id}-help`}
          onChange={(event) => onChange(name, event.target.value)}
        />
      </div>
      {error && <p id={`${id}-error`} className={styles.error}>{error}</p>}
      <p id={`${id}-help`} className={styles.help}>{help}</p>
    </div>
  );
}

interface CompanySettingsFormProps {
  /** Lets the page confirm before switching tabs with unsaved changes. */
  onDirtyChange?: (dirty: boolean) => void;
}

export default function CompanySettingsForm({ onDirtyChange }: CompanySettingsFormProps) {
  const { accessToken } = useAuth();
  const toLogin = useLoginRedirect();
  const { showToast, toastNode } = useCmsToast();

  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [values, setValues] = useState<FormValues | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [failure, setFailure] = useState<{ message: string; status?: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const savingRef = useRef(false);
  const loadIdRef = useRef(0);

  const applySettings = useCallback((next: CompanySettings) => {
    setSettings(next);
    setValues(toFormValues(next));
    setErrors({});
  }, []);

  const loadSettings = useCallback(async () => {
    const loadId = ++loadIdRef.current;
    setFailure(null);
    setRefreshing(true);
    try {
      const data = await adminSettingsService.getCompanySettings(accessToken);
      if (loadId === loadIdRef.current) applySettings(data);
    } catch (err: unknown) {
      if (loadId !== loadIdRef.current) return;
      const status = getApiStatus(err);
      setFailure({ status, message: describeError(err, 'Could not load the company settings.') });
      if (status === 401) toLogin();
    } finally {
      if (loadId === loadIdRef.current) setRefreshing(false);
    }
  }, [accessToken, applySettings, toLogin]);

  useEffect(() => {
    loadSettings();
    return () => { loadIdRef.current += 1; };
  }, [loadSettings]);

  const original = settings ? toFormValues(settings) : null;
  const dirty = Boolean(values && original && FIELD_ORDER.some((name) => values[name] !== original[name]));

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  // Warn before leaving with unsaved changes: closing/reloading the tab, or following an in-app link.
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    const onLinkClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const anchor = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor.target === '_blank') return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin === window.location.origin && url.pathname === window.location.pathname) return;
      if (!window.confirm('You have unsaved company settings. Leave without saving?')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', beforeUnload);
    document.addEventListener('click', onLinkClick, true);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      document.removeEventListener('click', onLinkClick, true);
    };
  }, [dirty]);

  const handleChange = (name: FieldName, value: string) => {
    setValues((prev) => (prev ? { ...prev, [name]: value } : prev));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const showFieldErrors = (next: FormErrors) => {
    setErrors(next);
    const first = FIELD_ORDER.find((name) => next[name]);
    if (first) setTimeout(() => document.getElementById(fieldId(first))?.focus(), 0);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current || !values || !settings) return;

    setFailure(null);
    const { errors: nextErrors, payload } = validate(values);
    if (Object.keys(nextErrors).length > 0) {
      showFieldErrors(nextErrors);
      showToast('error', 'Please fix the highlighted fields.');
      return;
    }

    const firstSave = !settings.configured;
    savingRef.current = true;
    setSaving(true);
    setErrors({});
    try {
      const saved = await adminSettingsService.updateCompanySettings(payload, accessToken);
      // Re-read so the page shows exactly what the backend stored. The save already succeeded,
      // so a failed re-read falls back to the PUT response instead of reporting a failed save.
      const latest = await adminSettingsService.getCompanySettings(accessToken).catch(() => saved);
      applySettings(latest && typeof latest === 'object' ? latest : { ...payload, configured: true });
      showToast('success', firstSave ? 'Company settings saved.' : 'Company settings updated.');
    } catch (err: unknown) {
      const serverErrors = readServerFieldErrors(err);
      const message = describeError(err, 'Could not save the company settings. Please try again.');
      showFieldErrors(serverErrors);
      setFailure({ status: getApiStatus(err), message });
      showToast('error', 'Company settings were not saved.');
      if (getApiStatus(err) === 401) toLogin();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const failureNode = failure && (
    <div className={`settings-note settings-note-error ${styles.notice}`} role="alert">
      <AlertCircle size={15} />
      <span>{failure.message}</span>
      {failure.status === 401 && (
        <button type="button" className="btn ghost small" onClick={toLogin}>
          <LogIn size={13} /> Sign in again
        </button>
      )}
      {!settings && failure.status !== 401 && failure.status !== 403 && (
        <button type="button" className="btn ghost small" onClick={loadSettings} disabled={refreshing}>
          <RefreshCw size={13} className={refreshing ? 'spin' : undefined} /> Retry
        </button>
      )}
    </div>
  );

  if (!settings || !values) {
    return (
      <section className="settings-panel" aria-label="Company and export settings">
        {failureNode || (
          <p className={`settings-placeholder-text ${styles.loading}`} role="status">
            <Loader2 size={14} className="spin" /> Loading company settings...
          </p>
        )}
      </section>
    );
  }

  // Only a 403 hides editing; other failures keep the form usable.
  const forbidden = failure?.status === 403;
  const locked = saving || forbidden;
  const missing = (settings.missingForExport ?? []).filter(Boolean);
  const fieldProps = (name: FieldName) => ({
    name,
    value: values[name],
    error: errors[name],
    disabled: locked,
    onChange: handleChange,
  });

  return (
    <section className="settings-panel" aria-label="Company and export settings">
      {toastNode}

      <div className={styles.status}>
        <span className={`badge ${settings.configured ? 'green' : 'saffron'}`}>
          {settings.configured ? 'Configured' : 'Not configured'}
        </span>
        {settings.updatedAt && <span>Last updated {formatCmsDate(settings.updatedAt)}</span>}
      </div>

      {!settings.configured && (
        <div className={`settings-note ${styles.notice}`} role="status">
          <Building2 size={15} />
          <span>
            Company details have not been set up yet. No documents (invoices, customs papers) can be made until you
            save them below.
          </span>
        </div>
      )}

      {settings.configured && missing.length > 0 && (
        <div className={`settings-note ${styles.notice}`} role="status">
          <AlertTriangle size={15} />
          <span>
            Still needed for customs documents:{' '}
            <b>{missing.map((field) => LABELS[field as FieldName] ?? field).join(', ')}</b>.
          </span>
        </div>
      )}

      {failureNode}

      <form onSubmit={handleSubmit} noValidate>
        <div className={styles.grid}>
          <fieldset className={styles.section}>
            <legend>Company</legend>
            <CompanyField
              {...fieldProps('legalName')}
              autoComplete="organization"
              placeholder="e.g. SanskarVirasat Foods Pvt Ltd"
              help="Registered business name printed on invoices and export papers."
            />
            <CompanyField
              {...fieldProps('email')}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="accounts@example.com"
              help="Business contact email shown on documents."
            />
            <CompanyField
              {...fieldProps('phone')}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+916122345678"
              help="International format with + and country code."
            />
          </fieldset>

          <fieldset className={styles.section}>
            <legend>Registered address</legend>
            <CompanyField {...fieldProps('addressLine1')} autoComplete="address-line1" help="Building, street." />
            <CompanyField {...fieldProps('addressLine2')} autoComplete="address-line2" help="Area, landmark." />
            <CompanyField {...fieldProps('city')} autoComplete="address-level2" placeholder="Patna" help="City or town." />
            <CompanyField {...fieldProps('state')} autoComplete="address-level1" placeholder="Bihar" help="State or province." />
            <CompanyField {...fieldProps('postalCode')} autoComplete="postal-code" placeholder="800001" help="PIN or postal code." />
            <CompanyField
              {...fieldProps('countryCode')}
              autoComplete="country"
              placeholder="IN"
              help="2-letter ISO country code, e.g. IN."
            />
          </fieldset>

          <fieldset className={styles.section}>
            <legend>Export &amp; compliance</legend>
            <CompanyField {...fieldProps('iec')} placeholder="ABCDE12345" help="10 characters. Needed for customs documents." />
            <CompanyField {...fieldProps('gstin')} placeholder="10ABCDE1234F1Z5" help="15-character GST number." />
            <CompanyField {...fieldProps('fssaiLicenseNo')} inputMode="numeric" placeholder="14 digits" help="Food business licence, 14 digits." />
            <CompanyField
              {...fieldProps('fdaRegistrationNo')}
              inputMode="numeric"
              placeholder="11 digits"
              help="US FDA food facility registration, 11 digits."
            />
          </fieldset>
        </div>

        <p className={styles.info}>
          <Info size={14} />
          Saved details are used for documents made from now on. Documents that were already made do not change.
        </p>

        {!forbidden && (
          <div className={styles.actions}>
            <button
              type="submit"
              className="btn primary"
              disabled={saving || (settings.configured && !dirty)}
            >
              {saving && <Loader2 size={14} className="spin" />}
              {saving ? 'Saving...' : settings.configured ? 'Update Settings' : 'Save Settings'}
            </button>
            {dirty && (
              <button
                type="button"
                className="btn ghost"
                disabled={saving}
                onClick={() => { applySettings(settings); setFailure(null); }}
              >
                Discard changes
              </button>
            )}
          </div>
        )}
      </form>
    </section>
  );
}
