'use client';

import React from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import type { Supplier } from '../../../types/procurement.types';

interface DeleteSupplierDialogProps {
  supplier: Supplier | null;
  deleting: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function DeleteSupplierDialog({
  supplier,
  deleting,
  error,
  onCancel,
  onConfirm,
}: DeleteSupplierDialogProps) {
  if (!supplier) return null;

  return (
    <div className="modal-backdrop" style={{ zIndex: 120 }} onClick={() => !deleting && onCancel()}>
      <div className="confirm-box" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-label="Delete supplier">
        <div style={{ display: 'grid', placeItems: 'center', marginBottom: 10, color: '#b42318' }}>
          <AlertTriangle size={26} />
        </div>
        <h3>Delete supplier?</h3>
        <p className="muted">
          Delete <strong>{supplier.name}</strong>
          {supplier.code ? ` (${supplier.code})` : ''}? This is a soft delete and the supplier will no longer
          appear in listings.
        </p>

        {error && <div className="auth-error" style={{ margin: '12px 0', textAlign: 'left' }} role="alert">{error}</div>}

        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <button data-modal-close type="button" className="btn ghost" onClick={onCancel} disabled={deleting}>
            Cancel
          </button>
          <button
            type="button"
            className="btn"
            style={{ background: '#b42318', color: '#fff' }}
            onClick={onConfirm}
            disabled={deleting}
          >
            <Trash2 size={14} /> {deleting ? 'Deleting…' : 'Delete supplier'}
          </button>
        </div>
      </div>
    </div>
  );
}
