'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { adminDutiesService } from '../../../services/admin/admin-duties.service';
import { formatHsCode, formatTaxRate, hsCodeDigits } from '../../../lib/duties';
import {
  classificationForHsCode,
  matchDutyRate,
  resolveClassifications,
} from '../../../lib/hs-classifications';
import type { DutyRate } from '../../../types/duties.types';

interface HsCodeFieldProps {
  label: string;
  value: string;
  onChange: (hsCode: string) => void;
  productType: 'FOOD' | 'APPAREL' | '';
  disabled?: boolean;
  token: string | null;
  /** Added to the field's own class. */
  className?: string;
  /** Shown under the field. */
  note?: React.ReactNode;
}

/**
 * Product HS code by classification. The admin picks Apparel, Ready-to-Eat Food or
 * Packaged / Stored Food; the product inherits that classification's common HS code
 * (configured centrally under Duties & Tax) and saves it in its existing `hsCode` field.
 */
export default function HsCodeField({ label, value, onChange, productType, disabled, token, className = '', note }: HsCodeFieldProps) {
  const [rates, setRates] = useState<DutyRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [replacedCode, setReplacedCode] = useState('');

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let active = true;
    adminDutiesService
      .getDutyRates(token)
      .then((list) => {
        if (active) setRates(list);
      })
      .catch(() => {
        if (active) setLoadError('Classifications could not be loaded; enter the HS code manually.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const resolved = useMemo(() => resolveClassifications(rates), [rates]);
  const options = resolved.filter((item) => !productType || item.productType === productType);
  const trimmed = value.trim();
  const current = classificationForHsCode(trimmed, resolved);
  const apparel = resolved.find((item) => item.key === 'APPAREL');

  // Apparel has a single classification: every clothing product inherits its code automatically.
  useEffect(() => {
    if (loading || loadError || disabled || productType !== 'APPAREL' || !apparel?.rate) return;
    if (hsCodeDigits(trimmed) !== hsCodeDigits(apparel.rate.hsCode)) {
      setReplacedCode(trimmed);
      onChange(apparel.rate.hsCode);
    }
  }, [loading, loadError, disabled, productType, apparel?.rate, trimmed, onChange]);

  if (loadError) {
    return (
      <label className={`field hs-code-field ${className}`}>
        {label}
        <input
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          placeholder="1905.90"
          pattern="^\d{4}\.?\d{2}(\.?\d{2}){0,2}$"
          title="6–10 digits; dots allowed (e.g. 1905.90)"
        />
        <small className="field-hint hs-code-hint is-error">{loadError}</small>
        {note}
      </label>
    );
  }

  const legacyRate = trimmed && !current ? matchDutyRate(trimmed, rates) : null;

  return (
    <div className={`field hs-code-field ${className}`} role="group" aria-label={label}>
      <span>{label}</span>

      {loading ? (
        <span className="skeleton" style={{ width: '100%', height: 40 }} />
      ) : !productType ? (
        <small className="field-hint">Select the product type first.</small>
      ) : (
        <div className="hs-class-options">
          {options.map((item) => {
            const selected = current?.key === item.key;
            const usable = Boolean(item.rate) && !disabled;
            return (
              <button
                key={item.key}
                type="button"
                className={`hs-class-option${selected ? ' is-selected' : ''}`}
                aria-pressed={selected}
                disabled={!usable || (productType === 'APPAREL')}
                onClick={() => {
                  if (!item.rate) return;
                  setReplacedCode('');
                  onChange(item.rate.hsCode);
                }}
                title={item.hint}
              >
                <b>{item.label}</b>
                {item.rate ? (
                  <small>
                    HS <span className="mono">{formatHsCode(item.rate.hsCode)}</span> · {formatTaxRate(item.rate.ratePercent)}% duty
                  </small>
                ) : (
                  <small className="is-missing">Not configured yet</small>
                )}
              </button>
            );
          })}
        </div>
      )}

      {!loading && productType && (
        current ? (
          <small className="field-hint hs-code-hint is-ok">
            Inherited HS code <b className="mono">{formatHsCode(current.rate!.hsCode)}</b> from {current.label}.
            {replacedCode && hsCodeDigits(replacedCode) !== hsCodeDigits(current.rate!.hsCode)
              ? ` Replaces the previous code ${formatHsCode(replacedCode)} when you save.`
              : ''}
          </small>
        ) : options.every((item) => !item.rate) ? (
          <small className="field-hint hs-code-hint is-error">
            {productType === 'APPAREL' ? 'The Apparel classification is' : 'The food classifications are'} not configured.{' '}
            <Link href="/admin/duties">Set the HS code under Duties &amp; Tax</Link>.
          </small>
        ) : trimmed ? (
          <small className="field-hint hs-code-hint is-error">
            Current HS code {formatHsCode(trimmed)} is not a classification code
            {legacyRate ? ` (duty ${formatTaxRate(legacyRate.ratePercent)}% via HS ${formatHsCode(legacyRate.hsCode)})` : ' and has no duty rate, so checkout is blocked'}.
            {' '}Choose a classification to replace it.
          </small>
        ) : (
          <small className="field-hint">Choose how this product is consumed; it inherits that classification&apos;s HS code.</small>
        )
      )}
      {note}
    </div>
  );
}
