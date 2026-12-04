'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, Loader2, Plus, X } from 'lucide-react';
import AddressFormFields, { EMPTY_ADDRESS_REQUEST } from './AddressFormFields';
import {
  hasAddressErrors,
  normalizeUsPhone,
  toAddressRequest,
  validateAddressForm,
} from '../../lib/address';
import type { Address, AddressFormErrors, AddressRequest } from '../../types/address.types';

interface AddressFormModalProps {
  address: Address | null;
  loadError: string;
  loadingAddress: boolean;
  mode: 'create' | 'edit';
  onClose: () => void;
  onRetryLoad: () => void;
  onSubmit: (values: AddressRequest) => void;
  open: boolean;
  submitError: string;
  submitting: boolean;
}

export default function AddressFormModal({
  address,
  loadError,
  loadingAddress,
  mode,
  onClose,
  onRetryLoad,
  onSubmit,
  open,
  submitError,
  submitting,
}: AddressFormModalProps) {
  const [values, setValues] = useState<AddressRequest>({ ...EMPTY_ADDRESS_REQUEST });
  const [errors, setErrors] = useState<AddressFormErrors>({});

  useEffect(() => {
    if (!open || loadingAddress) return;
    if (mode === 'edit' && !address) return;
    setValues(address ? toAddressRequest(address) : { ...EMPTY_ADDRESS_REQUEST });
    setErrors({});
  }, [address, loadingAddress, mode, open]);

  if (!open) return null;

  const update = (next: AddressRequest) => {
    setValues(next);
    if (Object.keys(errors).length > 0) setErrors({});
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const normalized: AddressRequest = {
      ...values,
      city: values.city.trim(),
      fullName: values.fullName.trim(),
      line1: values.line1.trim(),
      line2: (values.line2 || '').trim(),
      phone: normalizeUsPhone(values.phone),
      state: values.state.trim().toUpperCase(),
      zip: values.zip.trim(),
    };
    const nextErrors = validateAddressForm(normalized);
    setErrors(nextErrors);
    if (hasAddressErrors(nextErrors)) return;
    onSubmit(normalized);
  };

  const handleClose = () => {
    if (!submitting) onClose();
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) handleClose();
    }}>
      <div className="modal address-form-modal" role="dialog" aria-modal="true" aria-labelledby="address-form-title">
        <div className="address-modal-head">
          <div>
            <p className="eyebrow">{mode === 'edit' ? 'Update details' : 'Delivery details'}</p>
            <h3 id="address-form-title">{mode === 'edit' ? 'Edit address' : 'Add new address'}</h3>
          </div>
          <button type="button" className="address-modal-close" onClick={handleClose} disabled={submitting} aria-label="Close address form">
            <X size={18} />
          </button>
        </div>

        {loadingAddress ? (
          <div className="address-modal-state">
            <Loader2 className="spin" size={22} />
            <p>Loading address details...</p>
          </div>
        ) : loadError ? (
          <div className="address-modal-state">
            <div className="auth-error address-modal-error">
              <AlertCircle size={16} /> {loadError}
            </div>
            <div className="address-form-actions">
              <button type="button" className="btn ghost" onClick={handleClose}>Cancel</button>
              <button type="button" className="btn primary" onClick={onRetryLoad}>Retry</button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {submitError && (
              <div className="auth-error address-modal-error">
                <AlertCircle size={16} /> {submitError}
              </div>
            )}
            <AddressFormFields
              disabled={submitting}
              errors={errors}
              value={values}
              onChange={update}
            />
            <div className="address-form-actions">
              <button type="button" className="btn ghost" onClick={handleClose} disabled={submitting}>
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={submitting}>
                {submitting ? (
                  <><Loader2 className="spin" size={15} /> Saving...</>
                ) : mode === 'edit' ? (
                  <><Check size={15} /> Save changes</>
                ) : (
                  <><Plus size={15} /> Add address</>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
