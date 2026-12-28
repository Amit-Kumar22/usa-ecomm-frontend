'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

interface Props {
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  busyLabel: string;
  busy: boolean;
  danger?: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function SubscriptionConfirm({ title, children, confirmLabel, busyLabel, busy, danger = false, error, onCancel, onConfirm }: Props) {
  return (
    <div className="modal-backdrop adm-ret-action-backdrop">
      <div className="confirm-box adm-gc-action adm-sub-confirm" role="alertdialog" aria-modal="true" aria-labelledby="adm-sub-confirm-title">
        <h3 id="adm-sub-confirm-title">{title}</h3>
        <div className="muted adm-sub-confirm-text">{children}</div>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <div className="btn-row">
          <button data-modal-close type="button" className="btn ghost" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className={`btn ${danger ? 'adm-ret-danger' : 'primary'}`} onClick={onConfirm} disabled={busy}>
            {busy ? <><Loader2 size={14} className="spin" /> {busyLabel}</> : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
