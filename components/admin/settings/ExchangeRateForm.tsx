'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { adminExchangeRateService } from '../../../services/admin/admin-exchange-rate.service';
import {
  apiStatus,
  buildExchangeRateRequest,
  exchangeRateErrorMessage,
  formatEffectiveDate,
  MAX_EXCHANGE_NOTE_LENGTH,
  MAX_EXCHANGE_RATE,
  MIN_EXCHANGE_RATE,
  validateEffectiveDate,
  validateRate,
} from '../../../lib/exchange-rates';
import type { ExchangeRate } from '../../../types/exchange-rate.types';

interface ExchangeRateFormProps {
  open: boolean;
  /** null = add a new rate. */
  rate: ExchangeRate | null;
  /** Rates already loaded, used to flag a duplicate effective date before submitting. */
  knownRates: ExchangeRate[];
  token: string | null;
  onClose: () => void;
  onSaved: (saved: ExchangeRate, message: string) => void;
  /** 401 from the API. */
  onUnauthorized: () => void;
  /** 404 on edit: the rate was deleted meanwhile. */
  onStale: () => void;
}

interface FieldErrors {
  effectiveDate?: string;
  rate?: string;
  note?: string;
}

/** Add / edit an exchange rate (POST or PUT /api/v1/admin/exchange-rates). */
export default function ExchangeRateForm({
  open,
  rate,
  knownRates,
  token,
  onClose,
  onSaved,
  onUnauthorized,
  onStale,
}: ExchangeRateFormProps) {
  const editing = Boolean(rate);
  const [effectiveDate, setEffectiveDate] = useState('');
  const [rateValue, setRateValue] = useState('');
  const [note, setNote] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setEffectiveDate(rate?.effectiveDate?.slice(0, 10) ?? '');
    setRateValue(rate ? String(rate.rate) : '');
    setNote(rate?.note ?? '');
    setFieldErrors({});
    setError('');
    setSaving(false);
    savingRef.current = false;
  }, [open, rate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !savingRef.current) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleClose = () => {
    if (!savingRef.current) onClose();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current) return;

    const dateError = validateEffectiveDate(effectiveDate);
    const parsedRate = validateRate(rateValue);
    const noteError = note.trim().length > MAX_EXCHANGE_NOTE_LENGTH
      ? `Note cannot exceed ${MAX_EXCHANGE_NOTE_LENGTH} characters.`
      : undefined;
    const duplicate = !dateError && knownRates.find(
      (item) => item.effectiveDate?.slice(0, 10) === effectiveDate && item.id !== rate?.id,
    );
    const nextErrors: FieldErrors = {
      effectiveDate: dateError || (duplicate ? `A rate from ${formatEffectiveDate(effectiveDate)} already exists. Edit that rate instead.` : undefined),
      rate: parsedRate.error,
      note: noteError,
    };
    setFieldErrors(nextErrors);
    setError('');
    if (nextErrors.effectiveDate || nextErrors.rate || nextErrors.note || parsedRate.value === undefined) return;
    if (!token) {
      onUnauthorized();
      return;
    }

    const payload = buildExchangeRateRequest(effectiveDate, parsedRate.value, note);
    savingRef.current = true;
    setSaving(true);
    try {
      const saved = rate
        ? await adminExchangeRateService.update(rate.id, payload, token)
        : await adminExchangeRateService.create(payload, token);
      const when = formatEffectiveDate(saved?.effectiveDate || effectiveDate);
      onSaved(saved, rate ? `Exchange rate from ${when} updated.` : `Exchange rate from ${when} added.`);
      onClose();
    } catch (err: unknown) {
      const status = apiStatus(err);
      if (status === 401) {
        onUnauthorized();
        return;
      }
      if (status === 409) {
        setFieldErrors((current) => ({ ...current, effectiveDate: exchangeRateErrorMessage(err, '') }));
      } else {
        setError(exchangeRateErrorMessage(err, rate ? 'Failed to update the exchange rate.' : 'Failed to add the exchange rate.'));
      }
      if (rate && status === 404) onStale();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div
        className="modal duties-modal exchange-rate-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="exchange-rate-form-title"
      >
        <div className="duties-modal-head">
          <div>
            <h3 id="exchange-rate-form-title">{editing ? 'Edit Exchange Rate' : 'Add Exchange Rate'}</h3>
            <p className="muted">
              {editing
                ? 'Reports made later use the new value. Reports already made are not changed.'
                : 'The rate is used from its effective date until the next rate.'}
            </p>
          </div>
          <button
            data-modal-close
            type="button"
            className="icon-btn duties-modal-close"
            onClick={handleClose}
            disabled={saving}
            aria-label="Close exchange rate dialog"
          >
            <X size={16} />
          </button>
        </div>

        {error && <div className="auth-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}

        <form id="exchange-rate-form" onSubmit={handleSubmit} noValidate>
          <label className="field">
            Effective Date *
            <input
              type="date"
              value={effectiveDate}
              onChange={(event) => {
                setEffectiveDate(event.target.value);
                setFieldErrors((current) => ({ ...current, effectiveDate: undefined }));
              }}
              disabled={saving}
              aria-invalid={Boolean(fieldErrors.effectiveDate)}
              autoFocus
            />
            {fieldErrors.effectiveDate ? (
              <span className="field-hint shipping-field-error">{fieldErrors.effectiveDate}</span>
            ) : (
              <span className="field-hint">Used from this date until the next rate.</span>
            )}
          </label>

          <label className="field">
            Exchange Rate (INR per 1 USD) *
            <input
              type="number"
              min={MIN_EXCHANGE_RATE}
              max={MAX_EXCHANGE_RATE}
              step="any"
              inputMode="decimal"
              value={rateValue}
              onChange={(event) => {
                setRateValue(event.target.value);
                setFieldErrors((current) => ({ ...current, rate: undefined }));
              }}
              disabled={saving}
              placeholder="e.g. 84.25"
              aria-invalid={Boolean(fieldErrors.rate)}
            />
            {fieldErrors.rate ? (
              <span className="field-hint shipping-field-error">{fieldErrors.rate}</span>
            ) : (
              <span className="field-hint">Rupees for one US dollar ({MIN_EXCHANGE_RATE}–{MAX_EXCHANGE_RATE}).</span>
            )}
          </label>

          <label className="field">
            Note
            <input
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
                setFieldErrors((current) => ({ ...current, note: undefined }));
              }}
              disabled={saving}
              placeholder="e.g. RBI reference rate"
              maxLength={MAX_EXCHANGE_NOTE_LENGTH}
            />
            {fieldErrors.note ? (
              <span className="field-hint shipping-field-error">{fieldErrors.note}</span>
            ) : (
              <span className="field-hint">{note.length}/{MAX_EXCHANGE_NOTE_LENGTH}. Optional.</span>
            )}
          </label>
        </form>

        <div className="duties-modal-foot">
          <button data-modal-close type="button" className="btn ghost" onClick={handleClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="exchange-rate-form" className="btn primary" disabled={saving}>
            {saving && <Loader2 size={15} className="spin" />}
            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Rate'}
          </button>
        </div>
      </div>
    </div>
  );
}
