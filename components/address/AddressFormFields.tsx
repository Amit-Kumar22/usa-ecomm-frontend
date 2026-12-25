'use client';

import React from 'react';
import UsStateSelect from './UsStateSelect';
import { ADDRESS_TYPE_OPTIONS } from '../../lib/address';
import type { AddressFormErrors, AddressRequest } from '../../types/address.types';

export const EMPTY_ADDRESS_REQUEST: AddressRequest = {
  addressType: 'HOME',
  city: '',
  defaultAddress: false,
  fullName: '',
  line1: '',
  line2: '',
  phone: '',
  state: '',
  zip: '',
};

interface AddressFormFieldsProps {
  disabled?: boolean;
  errors?: AddressFormErrors;
  onChange: (next: AddressRequest) => void;
  value: AddressRequest;
  /** Shown beside the ZIP input (the Fetch Address button). */
  zipAction?: React.ReactNode;
  /** Shown under the ZIP input (lookup result, countdown). */
  zipStatus?: React.ReactNode;
  /** Shown after City and State (the Verify Address button and its result). */
  addressAction?: React.ReactNode;
}

function FieldError({ id, message }: { id?: string; message?: string }) {
  return message ? <span className="field-error" id={id}>{message}</span> : null;
}

export default function AddressFormFields({
  disabled = false,
  errors = {},
  onChange,
  value,
  zipAction,
  zipStatus,
  addressAction,
}: AddressFormFieldsProps) {
  return (
    <div className="checkout-form-grid">
      <label className="field">
        Full name
        <input
          autoComplete="name"
          disabled={disabled}
          maxLength={120}
          value={value.fullName}
          onChange={(e) => onChange({ ...value, fullName: e.target.value })}
          required
          aria-invalid={!!errors.fullName}
        />
        <FieldError message={errors.fullName} />
      </label>
      <label className="field">
        Phone
        <input
          autoComplete="tel"
          disabled={disabled}
          inputMode="tel"
          maxLength={24}
          value={value.phone}
          onChange={(e) => onChange({ ...value, phone: e.target.value })}
          placeholder="+1 415 555 0123"
          required
          aria-invalid={!!errors.phone}
        />
        <FieldError message={errors.phone} />
      </label>
      <label className="field">
        Address type
        <select
          disabled={disabled}
          value={value.addressType}
          onChange={(e) => onChange({ ...value, addressType: e.target.value as AddressRequest['addressType'] })}
          aria-invalid={!!errors.addressType}
        >
          {ADDRESS_TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <FieldError message={errors.addressType} />
      </label>
      <div className="field address-zip-field">
        <label htmlFor="address-form-zip" className="address-field-label">ZIP code</label>
        <div className="address-zip-row">
          <input
            id="address-form-zip"
            autoComplete="postal-code"
            disabled={disabled}
            inputMode="text"
            maxLength={10}
            value={value.zip}
            onChange={(e) => onChange({ ...value, zip: e.target.value })}
            placeholder="94103 or 94103-1234"
            required
            aria-invalid={!!errors.zip}
            aria-describedby={errors.zip ? 'address-form-zip-error' : undefined}
          />
          {zipAction}
        </div>
        <FieldError id="address-form-zip-error" message={errors.zip} />
        {zipStatus}
      </div>
      <label className="field span-2">
        Address line 1
        <input
          autoComplete="address-line1"
          disabled={disabled}
          maxLength={100}
          value={value.line1}
          onChange={(e) => onChange({ ...value, line1: e.target.value })}
          required
          aria-invalid={!!errors.line1}
        />
        <FieldError message={errors.line1} />
      </label>
      <label className="field span-2">
        <span className="address-field-label">Address line 2 <span className="field-hint">(optional)</span></span>
        <input
          autoComplete="address-line2"
          disabled={disabled}
          maxLength={100}
          value={value.line2 || ''}
          onChange={(e) => onChange({ ...value, line2: e.target.value })}
          aria-invalid={!!errors.line2}
        />
        <FieldError message={errors.line2} />
      </label>
      <label className="field">
        City
        <input
          autoComplete="address-level2"
          disabled={disabled}
          maxLength={64}
          value={value.city}
          onChange={(e) => onChange({ ...value, city: e.target.value })}
          required
          aria-invalid={!!errors.city}
        />
        <FieldError message={errors.city} />
      </label>
      <label className="field">
        State
        <UsStateSelect
          value={value.state}
          onChange={(code) => onChange({ ...value, state: code })}
          required
          disabled={disabled}
        />
        <FieldError message={errors.state} />
      </label>
      {addressAction && <div className="span-2 address-verify-slot">{addressAction}</div>}
      <label className="checkout-checkbox span-2">
        <input
          type="checkbox"
          disabled={disabled}
          checked={!!value.defaultAddress}
          onChange={(e) => onChange({ ...value, defaultAddress: e.target.checked })}
        />
        Set as my default delivery address
      </label>
      <p className="field-hint span-2 address-form-note">
        Shipping is available to supported US states only. PO Boxes cannot receive deliveries.
      </p>
    </div>
  );
}
