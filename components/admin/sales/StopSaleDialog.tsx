'use client';

import React from 'react';
import type { Sale } from '../../../types/sale.types';

interface StopSaleDialogProps {
  sale: Sale | null;
  stopping: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function StopSaleDialog({ sale, stopping, error, onCancel, onConfirm }: StopSaleDialogProps) {
  if (!sale) return null;
  const running = String(sale.status).toUpperCase() === 'RUNNING';
  return (
    <div className="modal-backdrop sale-stop-backdrop" onClick={() => !stopping && onCancel()}>
      <div className="confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="stop-sale-title" onClick={(e) => e.stopPropagation()}>
        <h3 id="stop-sale-title">{running ? 'End this sale now?' : 'Cancel this scheduled sale?'}</h3>
        <p className="muted" style={{ marginBottom: 12 }}>
          {running ? (
            <><strong>“{sale.name}”</strong> ends immediately and prices go back to normal, except prices staff changed during the sale.</>
          ) : (
            <><strong>“{sale.name}”</strong> will not start. Prices are not changed.</>
          )}
          {' '}This cannot be undone.
        </p>
        {error && <div className="auth-error" style={{ marginBottom: 12, textAlign: 'left' }}>{error}</div>}
        <div className="btn-row">
          <button data-modal-close type="button" className="btn ghost" onClick={onCancel} disabled={stopping}>Keep sale</button>
          <button type="button" className="btn" style={{ background: '#b42318', color: '#fff' }} onClick={onConfirm} disabled={stopping}>
            {stopping ? 'Stopping...' : running ? 'End Sale Now' : 'Cancel Sale'}
          </button>
        </div>
      </div>
    </div>
  );
}
