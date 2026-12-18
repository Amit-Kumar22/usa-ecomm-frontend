'use client';

import React from 'react';
import type { AdminCollection } from '../../../types/collection.types';

interface DeleteCollectionDialogProps {
  collection: AdminCollection | null;
  deleting: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function DeleteCollectionDialog({
  collection,
  deleting,
  error,
  onCancel,
  onConfirm,
}: DeleteCollectionDialogProps) {
  if (!collection) return null;

  return (
    <div className="modal-backdrop" onClick={() => !deleting && onCancel()}>
      <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
        <h3>Delete collection?</h3>
        <p className="muted" style={{ marginBottom: 12 }}>
          This will permanently delete <strong>“{collection.name}”</strong> ({collection.slug}). This action cannot be undone.
        </p>
        {error && (
          <div className="auth-error" style={{ marginBottom: 12, textAlign: 'left' }}>
            {error}
          </div>
        )}
        <div className="btn-row">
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
            {deleting ? 'Deleting...' : 'Delete Collection'}
          </button>
        </div>
      </div>
    </div>
  );
}
