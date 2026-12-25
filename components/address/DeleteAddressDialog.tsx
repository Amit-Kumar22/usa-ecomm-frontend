'use client';

import React from 'react';
import { useBodyScrollLock } from '../../hooks/use-body-scroll-lock';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import type { Address } from '../../types/address.types';

interface DeleteAddressDialogProps {
  address: Address;
  deleting: boolean;
  error: string;
  onClose: () => void;
  onConfirm: () => void;
}

export default function DeleteAddressDialog({
  address,
  deleting,
  error,
  onClose,
  onConfirm,
}: DeleteAddressDialogProps) {
  useBodyScrollLock(true);
  const addressLine = [address.line1, address.line2].filter(Boolean).join(', ');
  const cityLine = [address.city, address.state].filter(Boolean).join(', ');

  return (
    <div className="modal-backdrop address-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !deleting) onClose();
    }}>
      <div className="confirm-box address-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-address-title">
        <span className="address-delete-icon">
          <AlertTriangle size={24} />
        </span>
        <h3 id="delete-address-title">Delete this address?</h3>
        <p className="muted">
          {address.fullName || 'This address'} will be removed from your saved delivery addresses.
        </p>
        <div className="address-delete-summary">
          <b>{address.fullName || 'Recipient'}</b>
          {addressLine && <span>{addressLine}</span>}
          <span>{cityLine} {address.zip}</span>
        </div>
        {address.defaultAddress && (
          <p className="address-delete-note">
            Your most recently used remaining address will become the default.
          </p>
        )}
        {error && (
          <div className="auth-error address-modal-error">
            <AlertTriangle size={15} /> {error}
          </div>
        )}
        <div className="address-form-actions">
          <button type="button" className="btn ghost" onClick={onClose} disabled={deleting}>Cancel</button>
          <button type="button" className="btn address-delete-confirm" onClick={onConfirm} disabled={deleting}>
            {deleting ? (
              <><Loader2 className="spin" size={15} /> Deleting...</>
            ) : (
              <><Trash2 size={15} /> Delete address</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
