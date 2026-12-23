'use client';

import React from 'react';
import { formatHsCode, formatTaxRate } from '../../../lib/duties';
import type { DutyRate } from '../../../types/duties.types';

interface DeleteDutyRateDialogProps {
  rate: DutyRate | null;
  deleting: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function DeleteDutyRateDialog({ rate, deleting, error, onCancel, onConfirm }: DeleteDutyRateDialogProps) {
  if (!rate) return null;

  return (
    <div className="modal-backdrop" onClick={() => !deleting && onCancel()}>
      <div className="confirm-box" onClick={(event) => event.stopPropagation()} role="alertdialog" aria-modal="true" aria-labelledby="delete-duty-rate-title">
        <h3 id="delete-duty-rate-title">Delete duty rate?</h3>
        <p className="muted" style={{ marginBottom: 8 }}>
          This permanently deletes the <strong>{formatTaxRate(rate.ratePercent)}%</strong> rate for HS code{' '}
          <strong className="mono">{formatHsCode(rate.hsCode)}</strong>
          {rate.description ? <> ({rate.description})</> : null}.
        </p>
        <p className="muted" style={{ marginBottom: 12 }}>
          Products using this HS code with no other matching rate cannot be checked out until a rate is added again.
          Existing orders keep their duties.
        </p>
        {error && <div className="auth-error" style={{ marginBottom: 12, textAlign: 'left' }}>{error}</div>}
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
