'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { adminDutiesService } from '../../../services/admin/admin-duties.service';
import {
  buildDutyRateRequest,
  dutyRateErrorMessage,
  MAX_DUTY_DESCRIPTION_LENGTH,
  MAX_DUTY_RATE_PERCENT,
  validateDutyRate,
  validateHsCode,
} from '../../../lib/duties';
import type { DutyRate } from '../../../types/duties.types';

interface DutyRateFormProps {
  open: boolean;
  /** null = add a new rate. */
  rate: DutyRate | null;
  token: string | null;
  onClose: () => void;
  onSaved: (saved: DutyRate, message: string) => void;
  /** The rate was deleted meanwhile (404): the page reloads the list. */
  onStale?: () => void;
}

interface FieldErrors {
  hsCode?: string;
  ratePercent?: string;
}

/** Add / edit an import duty rate (POST or PUT /api/v1/admin/duties/rates). */
export default function DutyRateForm({ open, rate, token, onClose, onSaved, onStale }: DutyRateFormProps) {
  const editing = Boolean(rate);
  const [hsCode, setHsCode] = useState('');
  const [ratePercent, setRatePercent] = useState('');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setHsCode(rate?.hsCode ?? '');
    setRatePercent(rate ? String(rate.ratePercent) : '');
    setDescription(rate?.description ?? '');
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
    if (savingRef.current) return;
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current) return;

    const code = validateHsCode(hsCode);
    const duty = validateDutyRate(ratePercent);
    const nextErrors: FieldErrors = { hsCode: code.error, ratePercent: duty.error };
    setFieldErrors(nextErrors);
    setError('');
    if (code.error || duty.error || code.value === undefined || duty.value === undefined) return;
    if (description.trim().length > MAX_DUTY_DESCRIPTION_LENGTH) {
      setError(`Description cannot exceed ${MAX_DUTY_DESCRIPTION_LENGTH} characters.`);
      return;
    }
    if (!token) {
      setError('Your session has expired. Please sign in again.');
      return;
    }

    const payload = buildDutyRateRequest(code.value, duty.value, description);
    savingRef.current = true;
    setSaving(true);
    try {
      const saved = rate
        ? await adminDutiesService.updateDutyRate(rate.publicId, payload, token)
        : await adminDutiesService.createDutyRate(payload, token);
      onSaved(saved, rate ? `Duty rate for HS ${saved.hsCode} updated.` : `Duty rate for HS ${saved.hsCode} added.`);
      onClose();
    } catch (err: unknown) {
      setError(dutyRateErrorMessage(err, rate ? 'Failed to update the duty rate.' : 'Failed to add the duty rate.'));
      if (rate && (err as { status?: number })?.status === 404) onStale?.();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div
        className="modal duties-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="duty-rate-form-title"
      >
        <div className="duties-modal-head">
          <div>
            <h3 id="duty-rate-form-title">{editing ? 'Edit Duty Rate' : 'Add Duty Rate'}</h3>
            <p className="muted">
              {editing
                ? 'Existing orders keep the duties they were charged; the new rate applies to new orders.'
                : 'Every product on sale needs a matching rate, or its checkout is blocked.'}
            </p>
          </div>
          <button
            data-modal-close
            type="button"
            className="icon-btn duties-modal-close"
            onClick={handleClose}
            disabled={saving}
            aria-label="Close duty rate dialog"
          >
            <X size={16} />
          </button>
        </div>

        {error && <div className="auth-error" style={{ marginBottom: 14 }}>{error}</div>}

        <form id="duty-rate-form" onSubmit={handleSubmit} noValidate>
          <label className="field">
            HS Code *
            <input
              value={hsCode}
              onChange={(event) => {
                setHsCode(event.target.value);
                setFieldErrors((current) => ({ ...current, hsCode: undefined }));
              }}
              disabled={saving}
              placeholder="e.g. 1905.90"
              inputMode="decimal"
              maxLength={13}
              autoFocus
            />
            {fieldErrors.hsCode ? (
              <span className="field-hint shipping-field-error">{fieldErrors.hsCode}</span>
            ) : (
              <span className="field-hint">4, 6, 8 or 10 digits; dots are optional. The longest matching code is used.</span>
            )}
          </label>

          <label className="field">
            Duty Rate (%) *
            <input
              type="number"
              min="0"
              max={MAX_DUTY_RATE_PERCENT}
              step="0.001"
              value={ratePercent}
              onChange={(event) => {
                setRatePercent(event.target.value);
                setFieldErrors((current) => ({ ...current, ratePercent: undefined }));
              }}
              disabled={saving}
              placeholder="e.g. 12.5"
            />
            {fieldErrors.ratePercent ? (
              <span className="field-hint shipping-field-error">{fieldErrors.ratePercent}</span>
            ) : (
              <span className="field-hint">Total duty for goods from India, including any additional tariffs (0–{MAX_DUTY_RATE_PERCENT}%).</span>
            )}
          </label>

          <label className="field">
            Description
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              disabled={saving}
              placeholder="e.g. Bakery products"
              maxLength={MAX_DUTY_DESCRIPTION_LENGTH}
            />
            <span className="field-hint">
              {description.length}/{MAX_DUTY_DESCRIPTION_LENGTH}. A description of &quot;Apparel / Clothing&quot;, &quot;Ready-to-Eat Food&quot; or
              &quot;Packaged / Stored Food&quot; makes this rate that classification; changing it unlinks the classification.
            </span>
          </label>
        </form>

        <div className="duties-modal-foot">
          <button data-modal-close type="button" className="btn ghost" onClick={handleClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="duty-rate-form" className="btn primary" disabled={saving}>
            {saving && <Loader2 size={15} className="spin" />}
            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Rate'}
          </button>
        </div>
      </div>
    </div>
  );
}
