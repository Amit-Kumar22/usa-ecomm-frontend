'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';
import { adminShippingService } from '../../../services/admin/admin-shipping.service';
import { errorMessage } from '../../../lib/shipping';
import type { ShippingZone } from '../../../types/shipping.types';

interface DeleteShippingZoneModalProps {
  zone: ShippingZone | null;
  token: string | null;
  onClose: () => void;
  onDeleted: (message: string) => void;
}

export default function DeleteShippingZoneModal({
  zone,
  token,
  onClose,
  onDeleted,
}: DeleteShippingZoneModalProps) {
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);

  useEffect(() => {
    if (!zone) return;
    setConfirmation('');
    setError('');
    setDeleting(false);
    deletingRef.current = false;
  }, [zone]);

  useEffect(() => {
    if (!zone) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !deletingRef.current) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zone, onClose]);

  if (!zone) return null;

  const hasRates = (zone.rates ?? []).length > 0;
  const confirmed = confirmation.trim().toUpperCase() === zone.code.toUpperCase();
  const canDelete = confirmed && !hasRates && !deleting;

  const handleClose = () => {
    if (deletingRef.current) return;
    onClose();
  };

  const submit = async () => {
    if (!canDelete || deletingRef.current) return;
    if (!token) {
      setError('Please sign in again to delete this shipping zone.');
      return;
    }

    deletingRef.current = true;
    setDeleting(true);
    setError('');
    try {
      await adminShippingService.deleteShippingZone(zone.publicId, token);
      onDeleted(`${zone.name || 'Shipping zone'} deleted successfully.`);
      onClose();
    } catch (cause: unknown) {
      setError(errorMessage(cause, 'Failed to delete this shipping zone.'));
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  return (
    <div className="modal-backdrop shipping-modal-backdrop" onClick={handleClose}>
      <div
        className="modal shipping-modal delete-zone-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-zone-title"
      >
        <div className="shipping-modal-head">
          <div>
            <span className="shipping-modal-eyebrow is-danger">Permanent action</span>
            <h3 id="delete-zone-title">Delete Shipping Zone</h3>
            <p className="muted">{zone.name} · {zone.code}</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={handleClose}
            disabled={deleting}
            aria-label="Close delete confirmation"
          >
            <X size={16} />
          </button>
        </div>

        <div className="review-alert">
          <AlertTriangle size={18} />
          <div>
            <b>This deletes the zone permanently</b>
            <span>
              Existing rates and state assignments for this zone will be removed. Past orders are not affected.
            </span>
          </div>
        </div>

        {hasRates ? (
          <div className="shipping-delete-blocked">
            This zone still has {zone.rates.length} configured rate slab{zone.rates.length === 1 ? '' : 's'}.
            Remove every STANDARD and EXPRESS rate before deleting the zone.
          </div>
        ) : (
          <label className="field">
            <span>Type <b className="mono">{zone.code}</b> to confirm</span>
            <input
              value={confirmation}
              onChange={(event) => {
                setConfirmation(event.target.value.toUpperCase());
                setError('');
              }}
              placeholder={zone.code}
              disabled={deleting}
              autoComplete="off"
            />
            <small className="field-hint">This safeguard prevents accidental deletion.</small>
          </label>
        )}

        {error && <div className="auth-error" style={{ marginTop: 14 }}>{error}</div>}

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={handleClose} disabled={deleting}>
            Cancel
          </button>
          <button
            type="button"
            className="btn primary shipping-danger-btn"
            onClick={submit}
            disabled={!canDelete}
          >
            {deleting ? <><Loader2 size={15} className="spin" /> Deleting…</> : <><Trash2 size={15} /> Delete Zone</>}
          </button>
        </div>
      </div>
    </div>
  );
}
