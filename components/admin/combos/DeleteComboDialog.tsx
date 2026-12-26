'use client';

import React from 'react';
import type { Combo } from '../../../types/combo.types';

interface DeleteComboDialogProps {
  combo: Combo | null;
  deleting: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function DeleteComboDialog({ combo, deleting, error, onCancel, onConfirm }: DeleteComboDialogProps) {
  if (!combo) return null;
  return (
    <div className="modal-backdrop" onClick={() => !deleting && onCancel()}>
      <div className="confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="delete-combo-title" onClick={(e) => e.stopPropagation()}>
        <h3 id="delete-combo-title">Delete buy-together deal?</h3>
        <p className="muted" style={{ marginBottom: 12 }}>
          <strong>“{combo.name}”</strong> will stop applying to carts immediately. Orders already placed keep their discount.
        </p>
        {error && <div className="auth-error" style={{ marginBottom: 12, textAlign: 'left' }}>{error}</div>}
        <div className="btn-row">
          <button data-modal-close type="button" className="btn ghost" onClick={onCancel} disabled={deleting}>Cancel</button>
          <button type="button" className="btn" style={{ background: '#b42318', color: '#fff' }} onClick={onConfirm} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete Combo'}
          </button>
        </div>
      </div>
    </div>
  );
}
