'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { adminDutiesService } from '../../../services/admin/admin-duties.service';
import {
  dutyRateErrorMessage,
  formatHsCode,
  hsCodeDigits,
  MAX_DUTY_RATE_PERCENT,
  validateDutyRate,
} from '../../../lib/duties';
import {
  classificationForRate,
  PRODUCT_HS_PATTERN,
  type ResolvedClassification,
} from '../../../lib/hs-classifications';
import type { DutyRate } from '../../../types/duties.types';

interface HsClassificationFormProps {
  classification: ResolvedClassification | null;
  rates: DutyRate[];
  token: string | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

/**
 * Sets a classification's common HS code and duty rate. Stored as one duty rate whose
 * description is the classification label (existing POST/PUT /admin/duties/rates).
 */
export default function HsClassificationForm({ classification, rates, token, onClose, onSaved }: HsClassificationFormProps) {
  const [hsCode, setHsCode] = useState('');
  const [ratePercent, setRatePercent] = useState('');
  const [errors, setErrors] = useState<{ hsCode?: string; ratePercent?: string }>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    if (!classification) return;
    setHsCode(classification.rate?.hsCode ?? '');
    setRatePercent(classification.rate ? String(classification.rate.ratePercent) : '');
    setErrors({});
    setError('');
  }, [classification]);

  if (!classification) return null;

  const current = classification.rate;
  const codeChanged = Boolean(current) && hsCode.trim() !== '' && hsCodeDigits(hsCode) !== hsCodeDigits(current!.hsCode);
  // An existing, unlabelled rate with the same code is adopted instead of duplicated (409).
  const sameCodeRate = rates.find(
    (rate) => hsCodeDigits(rate.hsCode) === hsCodeDigits(hsCode) && rate.publicId !== current?.publicId,
  );
  const sameCodeOwner = sameCodeRate ? classificationForRate(sameCodeRate) : undefined;

  const close = () => {
    if (!savingRef.current) onClose();
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current) return;
    const code = hsCode.trim();
    const duty = validateDutyRate(ratePercent);
    const nextErrors = {
      hsCode: !code
        ? 'HS code is required.'
        : !PRODUCT_HS_PATTERN.test(code)
          ? 'Use 6–10 digits (dots allowed), e.g. 6204.42, so products can save it.'
          : sameCodeOwner && sameCodeOwner.key !== classification.key
            ? `HS ${formatHsCode(code)} is already used by ${sameCodeOwner.label}. Each classification needs its own code.`
            : current && sameCodeRate
              ? `HS ${formatHsCode(code)} already has its own duty rate. Delete that rate first, or pick another code.`
              : undefined,
      ratePercent: duty.error,
    };
    setErrors(nextErrors);
    setError('');
    if (nextErrors.hsCode || nextErrors.ratePercent || duty.value === undefined) return;
    if (!token) {
      setError('Your session has expired. Please sign in again.');
      return;
    }

    const payload = { hsCode: code, ratePercent: duty.value, description: classification.label };
    savingRef.current = true;
    setSaving(true);
    try {
      if (current) {
        await adminDutiesService.updateDutyRate(current.publicId, payload, token);
      } else if (sameCodeRate) {
        await adminDutiesService.updateDutyRate(sameCodeRate.publicId, payload, token);
      } else {
        await adminDutiesService.createDutyRate(payload, token);
      }
      onSaved(`${classification.label}: HS ${formatHsCode(code)} at ${duty.value}% duty saved.`);
      onClose();
    } catch (err: unknown) {
      setError(dutyRateErrorMessage(err, 'Failed to save the classification.'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={close}>
      <div
        className="modal duties-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="hs-classification-title"
      >
        <div className="duties-modal-head">
          <div>
            <h3 id="hs-classification-title">{classification.label}</h3>
            <p className="muted">{classification.hint} Every product in this classification uses this HS code and duty rate.</p>
          </div>
          <button type="button" className="icon-btn duties-modal-close" onClick={close} disabled={saving} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {error && <div className="auth-error" style={{ marginBottom: 14 }}>{error}</div>}

        <form id="hs-classification-form" onSubmit={submit} noValidate>
          <label className="field">
            Common HS Code *
            <input
              value={hsCode}
              onChange={(event) => {
                setHsCode(event.target.value);
                setErrors((prev) => ({ ...prev, hsCode: undefined }));
              }}
              disabled={saving}
              placeholder={classification.productType === 'APPAREL' ? 'e.g. 6204.42' : 'e.g. 1905.90'}
              inputMode="decimal"
              autoFocus
            />
            {errors.hsCode ? (
              <span className="field-hint shipping-field-error">{errors.hsCode}</span>
            ) : !current && sameCodeRate ? (
              <span className="field-hint">The existing rate for this HS code will become the {classification.label} rate.</span>
            ) : (
              <span className="field-hint">6–10 digits; dots are optional.</span>
            )}
          </label>

          <label className="field">
            Customs Duty Rate (%) *
            <input
              type="number"
              min="0"
              max={MAX_DUTY_RATE_PERCENT}
              step="0.001"
              value={ratePercent}
              onChange={(event) => {
                setRatePercent(event.target.value);
                setErrors((prev) => ({ ...prev, ratePercent: undefined }));
              }}
              disabled={saving}
              placeholder="e.g. 12.5"
            />
            {errors.ratePercent ? (
              <span className="field-hint shipping-field-error">{errors.ratePercent}</span>
            ) : (
              <span className="field-hint">
                A rate change applies to every product in this classification right away. Existing orders keep their duties.
              </span>
            )}
          </label>

          {codeChanged && (
            <div className="hs-class-warning" role="alert">
              <AlertTriangle size={16} />
              <span>
                Products already saved with HS <b>{formatHsCode(current!.hsCode)}</b> keep that code and will no longer
                match a duty rate, so their checkout is blocked. Open each one and save it again to move it to the new code.
              </span>
            </div>
          )}
        </form>

        <div className="duties-modal-foot">
          <button type="button" className="btn ghost" onClick={close} disabled={saving}>Cancel</button>
          <button type="submit" form="hs-classification-form" className="btn primary" disabled={saving}>
            {saving && <Loader2 size={15} className="spin" />}
            {saving ? 'Saving...' : 'Save Classification'}
          </button>
        </div>
      </div>
    </div>
  );
}
