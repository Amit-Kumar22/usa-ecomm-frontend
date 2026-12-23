'use client';

import React from 'react';
import { formatEffectiveDate, formatRateValue } from '../../../lib/exchange-rates';
import type { ExchangeRate } from '../../../types/exchange-rate.types';

interface DeleteExchangeRateDialogProps {
  rate: ExchangeRate | null;
  deleting: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function DeleteExchangeRateDialog({ rate, deleting, error, onCancel, onConfirm }: DeleteExchangeRateDialogProps) {
  if (!rate) return null;
  const base = rate.baseCurrency || 'USD';
  const quote = rate.quoteCurrency || 'INR';

  return (
    <div className="modal-backdrop" onClick={() => !deleting && onCancel()}>
      <div
        className="confirm-box"
        onClick={(event) => event.stopPropagation()}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-exchange-rate-title"
      >
        <h3 id="delete-exchange-rate-title">Delete exchange rate?</h3>
        <p className="muted" style={{ marginBottom: 8 }}>
          This permanently deletes the rate effective from <strong>{formatEffectiveDate(rate.effectiveDate)}</strong>:{' '}
          <strong>1 {base} = {formatRateValue(rate.rate)} {quote}</strong>
          {rate.note ? <> ({rate.note})</> : null}.
        </p>
        <p className="muted" style={{ marginBottom: 12 }}>This cannot be undone.</p>
        {error && <div className="auth-error" role="alert" style={{ marginBottom: 12, textAlign: 'left' }}>{error}</div>}
        <div className="btn-row">
          <button data-modal-close type="button" className="btn ghost" onClick={onCancel} disabled={deleting}>Cancel</button>
          <button type="button" className="btn" style={{ background: '#b42318', color: '#fff' }} onClick={onConfirm} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete Rate'}
          </button>
        </div>
      </div>
    </div>
  );
}
