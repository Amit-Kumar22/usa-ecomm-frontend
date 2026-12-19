'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Info, Loader2, LogIn, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { extractErrorDetails, type ApiError } from '../../../lib/api';
import { adminSettingsService } from '../../../services/admin/admin-settings.service';
import type { StoreSettings, StoreSettingsUpdateRequest } from '../../../types/store.types';
import {
  formatCmsDate,
  getApiMessage,
  getApiStatus,
  useCmsToast,
  useLoginRedirect,
} from '../pages/cmsShared';
import styles from './StoreSettingsForm.module.css';

type FieldName = keyof StoreSettingsUpdateRequest;
type FormValues = Record<FieldName, string>;
type FormErrors = Partial<Record<FieldName, string>>;

// Limits documented on the backend's StoreSettingsRequest schema.
const TTL_MIN = 5;
const TTL_MAX = 120;
const EMAIL_MAX_LENGTH = 254;
const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const E164_PATTERN = /^\+[1-9]\d{7,14}$/;

const FIELD_ORDER: FieldName[] = [
  'minOrderValue',
  'freeShippingThreshold',
  'reservationTtlMinutes',
  'supportEmail',
  'supportWhatsapp',
];

const fieldId = (name: FieldName) => `store-settings-${name}`;

// The API omits fields that are null.
function toFormValues(settings: StoreSettings): FormValues {
  return {
    minOrderValue: settings.minOrderValue?.amount ?? '',
    freeShippingThreshold: settings.freeShippingThreshold?.amount ?? '',
    reservationTtlMinutes: settings.reservationTtlMinutes?.toString() ?? '',
    supportEmail: settings.supportEmail ?? '',
    supportWhatsapp: settings.supportWhatsapp ?? '',
  };
}

function validate(values: FormValues): { errors: FormErrors; payload: StoreSettingsUpdateRequest } {
  const errors: FormErrors = {};
  const min = values.minOrderValue.trim();
  const free = values.freeShippingThreshold.trim();
  const ttl = values.reservationTtlMinutes.trim();
  const email = values.supportEmail.trim();
  const whatsapp = values.supportWhatsapp.replace(/[\s().-]/g, '');

  if (!min) errors.minOrderValue = 'Enter an amount, or 0 for no minimum.';
  else if (!AMOUNT_PATTERN.test(min)) {
    errors.minOrderValue = 'Enter a valid amount with up to 2 decimal places.';
  }

  if (free && !AMOUNT_PATTERN.test(free)) {
    errors.freeShippingThreshold = 'Enter a valid amount with up to 2 decimal places.';
  } else if (free && Number(free) <= 0) {
    errors.freeShippingThreshold = 'Enter at least 0.01, or leave blank to turn free shipping off.';
  }

  if (!/^\d+$/.test(ttl) || Number(ttl) < TTL_MIN || Number(ttl) > TTL_MAX) {
    errors.reservationTtlMinutes = `Enter a whole number from ${TTL_MIN} to ${TTL_MAX}.`;
  }

  if (!email) errors.supportEmail = 'Support email is required.';
  else if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    errors.supportEmail = 'Enter a valid email address.';
  }

  if (whatsapp && !E164_PATTERN.test(whatsapp)) {
    errors.supportWhatsapp = 'Start with + and the country code, e.g. +919876543210.';
  }

  return {
    errors,
    payload: {
      minOrderValue: Number(min),
      freeShippingThreshold: free ? Number(free) : null,
      reservationTtlMinutes: Number(ttl),
      supportEmail: email,
      supportWhatsapp: whatsapp || null,
    },
  };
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
  if (status === 403) return 'Store settings can only be managed by ADMIN or SUPER_ADMIN accounts.';
  return getApiMessage(err, fallback);
}

interface FieldProps {
  name: FieldName;
  label: string;
  help: string;
  value: string;
  error?: string;
  disabled: boolean;
  onChange: (name: FieldName, value: string) => void;
  prefix?: string;
  suffix?: string;
  optional?: boolean;
  type?: 'text' | 'email' | 'tel';
  inputMode?: 'decimal' | 'numeric' | 'email' | 'tel';
  placeholder?: string;
}

function SettingsField({
  name, label, help, value, error, disabled, onChange,
  prefix, suffix, optional, type = 'text', inputMode, placeholder,
}: FieldProps) {
  const id = fieldId(name);
  return (
    <div className={styles.field}>
      <label htmlFor={id}>
        {label}{optional && <span className={styles.optional}> (optional)</span>}
      </label>
      <div className={`${styles.control} ${error ? styles.controlInvalid : ''}`}>
        {prefix && <span className={styles.affix} aria-hidden="true">{prefix}</span>}
        <input
          id={id}
          type={type}
          inputMode={inputMode}
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error ${id}-help` : `${id}-help`}
          onChange={(e) => onChange(name, e.target.value)}
        />
        {suffix && <span className={styles.affix}>{suffix}</span>}
      </div>
      {error && <p id={`${id}-error`} className={styles.error}>{error}</p>}
      <p id={`${id}-help`} className={styles.help}>{help}</p>
    </div>
  );
}

export default function StoreSettingsForm() {
  const { accessToken } = useAuth();
  const toLogin = useLoginRedirect();
  const { showToast, toastNode } = useCmsToast();

  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [values, setValues] = useState<FormValues | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [failure, setFailure] = useState<{ message: string; status?: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const loadIdRef = useRef(0);

  const applySettings = useCallback((next: StoreSettings) => {
    setSettings(next);
    setValues(toFormValues(next));
    setErrors({});
  }, []);

  const loadSettings = useCallback(async () => {
    const loadId = ++loadIdRef.current;
    setFailure(null);
    try {
      const data = await adminSettingsService.getStoreSettings(accessToken);
      if (loadId === loadIdRef.current) applySettings(data);
    } catch (err: unknown) {
      if (loadId !== loadIdRef.current) return;
      const status = getApiStatus(err);
      setFailure({ status, message: describeError(err, 'Could not load the store settings.') });
      if (status === 401) toLogin();
    }
  }, [accessToken, applySettings, toLogin]);

  useEffect(() => {
    loadSettings();
    return () => { loadIdRef.current += 1; };
  }, [loadSettings]);

  const handleChange = (name: FieldName, value: string) => {
    setValues((prev) => (prev ? { ...prev, [name]: value } : prev));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const showFieldErrors = (next: FormErrors) => {
    setErrors(next);
    const first = FIELD_ORDER.find((name) => next[name]);
    // Wait for the inputs to be re-enabled after a failed save.
    if (first) setTimeout(() => document.getElementById(fieldId(first))?.focus(), 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRef.current || !values) return;

    setFailure(null);
    const { errors: nextErrors, payload } = validate(values);
    if (Object.keys(nextErrors).length > 0) {
      showFieldErrors(nextErrors);
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setErrors({});
    try {
      const saved = await adminSettingsService.updateStoreSettings(payload, accessToken);
      // The save already succeeded, so a failed re-read must not be reported as a failed save.
      const latest = await adminSettingsService.getStoreSettings(accessToken).catch(() => saved);
      applySettings(latest);
      showToast('success', 'Store settings saved.');
    } catch (err: unknown) {
      const serverErrors = readServerFieldErrors(err);
      const message = describeError(err, 'Could not save the store settings. Please try again.');
      showFieldErrors(serverErrors);
      setFailure({ status: getApiStatus(err), message });
      showToast('error', 'Store settings were not saved.');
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
        <button type="button" className="btn ghost small" onClick={loadSettings}>
          <RefreshCw size={13} /> Retry
        </button>
      )}
    </div>
  );

  if (!settings || !values) {
    return (
      <section className="settings-panel" aria-label="Store settings">
        {failureNode || (
          <p className={`settings-placeholder-text ${styles.loading}`} role="status">
            <Loader2 size={14} className="spin" /> Loading store settings...
          </p>
        )}
      </section>
    );
  }

  const original = toFormValues(settings);
  const dirty = FIELD_ORDER.some((name) => values[name] !== original[name]);
  const fieldProps = (name: FieldName) => ({
    name,
    value: values[name],
    error: errors[name],
    disabled: saving,
    onChange: handleChange,
  });

  return (
    <section className="settings-panel" aria-label="Store settings">
      {toastNode}

      <div className={styles.status}>
        <span className={`badge ${settings.saved ? 'green' : 'saffron'}`}>
          {settings.saved ? 'Custom settings saved' : 'Server defaults in effect'}
        </span>
        {settings.updatedAt && <span>Last updated {formatCmsDate(settings.updatedAt)}</span>}
        {!settings.saved && <span>No custom settings yet. Save to replace the defaults.</span>}
      </div>

      {failureNode}

      <form onSubmit={handleSubmit} noValidate>
        <div className={styles.grid}>
          <fieldset className={styles.section}>
            <legend>Orders &amp; shipping</legend>
            <SettingsField
              {...fieldProps('minOrderValue')}
              label="Minimum order value"
              prefix="$"
              suffix="USD"
              inputMode="decimal"
              placeholder="0.00"
              help="Lowest goods value a customer can check out with. Use 0 for no minimum."
            />
            <SettingsField
              {...fieldProps('freeShippingThreshold')}
              label="Free shipping threshold"
              optional
              prefix="$"
              suffix="USD"
              inputMode="decimal"
              placeholder="No free shipping"
              help="Standard shipping is free from this goods value. Leave blank to never offer it."
            />
          </fieldset>

          <fieldset className={styles.section}>
            <legend>Stock reservation</legend>
            <SettingsField
              {...fieldProps('reservationTtlMinutes')}
              label="Stock hold time"
              suffix="minutes"
              inputMode="numeric"
              help={`How long stock is held for an unpaid order, from ${TTL_MIN} to ${TTL_MAX} minutes.`}
            />
          </fieldset>

          <fieldset className={styles.section}>
            <legend>Customer support</legend>
            <SettingsField
              {...fieldProps('supportEmail')}
              label="Support email"
              type="email"
              inputMode="email"
              placeholder="support@example.com"
              help="Shown to customers as the store's contact address."
            />
            <SettingsField
              {...fieldProps('supportWhatsapp')}
              label="Support WhatsApp"
              optional
              type="tel"
              inputMode="tel"
              placeholder="+919876543210"
              help="Include the country code. Leave blank to hide WhatsApp from the store."
            />
          </fieldset>
        </div>

        <p className={styles.info}>
          <Info size={14} />
          Changes apply to new checkouts immediately. Orders already placed keep their original terms.
        </p>

        <div className={styles.actions}>
          <button
            type="submit"
            className="btn primary"
            disabled={saving || (settings.saved && !dirty)}
          >
            {saving && <Loader2 size={14} className="spin" />}
            {saving ? 'Saving...' : 'Save Changes'}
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
      </form>
    </section>
  );
}
