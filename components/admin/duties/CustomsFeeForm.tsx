'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { adminDutiesService } from '../../../services/admin/admin-duties.service';
import { moneyNumber } from '../../../lib/catalog';
import type { CustomsFeeConfig } from '../../../types/duties.types';

interface CustomsFeeFormProps {
  open: boolean;
  config: CustomsFeeConfig | null;
  token: string | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export default function CustomsFeeForm({
  open,
  config,
  token,
  onClose,
  onSaved,
}: CustomsFeeFormProps) {
  const [feeText, setFeeText] = useState('0');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    const current = moneyNumber(config?.fee);
    setFeeText(current === null ? '0' : String(current));
    setError('');
    setSaving(false);
    savingRef.current = false;
  }, [open, config]);

  if (!open) return null;

  const handleClose = () => {
    if (savingRef.current) return;
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;

    const trimmed = feeText.trim();
    if (!trimmed) {
      setError('Customs fee is required. Enter 0 for no fee.');
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
      setError('Enter a valid fee with up to 2 decimal places.');
      return;
    }
    const fee = Number(trimmed);
    if (!Number.isFinite(fee) || fee < 0) {
      setError('Customs fee cannot be negative.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      await adminDutiesService.updateCustomsFee(Math.round(fee * 100) / 100, token);
      onSaved('Customs fee configuration updated successfully.');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update the customs fee.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div className="modal duties-modal" onClick={(e) => e.stopPropagation()}>
        <div className="duties-modal-head">
          <div>
            <h3>{config?.configured ? 'Edit Customs Configuration' : 'Set Customs Fee'}</h3>
            <p className="muted">
              Fixed processing and brokerage fee charged per order. Use 0 for no fee.
            </p>
          </div>
          <button data-modal-close
            type="button"
            className="icon-btn duties-modal-close"
            onClick={handleClose}
            disabled={saving}
            aria-label="Close customs fee dialog"
          >
            <X size={16} />
          </button>
        </div>

        {error && <div className="auth-error" style={{ marginBottom: 14 }}>{error}</div>}

        <form id="customs-fee-form" onSubmit={handleSubmit}>
          <label className="field">
            Customs Fee (USD per order) *
            <input
              type="number"
              min="0"
              step="0.01"
              value={feeText}
              onChange={(e) => setFeeText(e.target.value)}
              disabled={saving}
              placeholder="e.g. 5.00"
              autoFocus
            />
            <span className="field-hint">
              Checkout is blocked until the customs fee is configured.
            </span>
          </label>
        </form>

        <div className="duties-modal-foot">
          <button data-modal-close type="button" className="btn ghost" onClick={handleClose} disabled={saving}>
            Cancel
          </button>
          <button
            type="submit"
            form="customs-fee-form"
            className="btn primary"
            disabled={saving}
          >
            {saving && <Loader2 size={15} className="spin" />}
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
