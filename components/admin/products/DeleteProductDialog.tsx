'use client';

import React from 'react';
import type { AdminProductSummary } from '../../../types/product.types';

interface DeleteProductDialogProps {
  product: AdminProductSummary | null;
  deleting: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function DeleteProductDialog({
  product,
  deleting,
  error,
  onCancel,
  onConfirm,
}: DeleteProductDialogProps) {
  if (!product) return null;

  return (
    <div className="modal-backdrop" onClick={() => !deleting && onCancel()}>
      <div className="confirm-box" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>Delete product?</h3>
        <p className="muted" style={{ marginBottom: 12 }}>
          Delete <strong>“{product.name}”</strong>? It will be removed from the catalog and the storefront.
          The slug <code>{product.slug}</code> stays reserved and cannot be reused by another product.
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
            {deleting ? 'Deleting...' : 'Delete Product'}
          </button>
        </div>
      </div>
    </div>
  );
}
