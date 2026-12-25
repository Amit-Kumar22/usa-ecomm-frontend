'use client';

import React from 'react';
import { Eye, Pencil, Phone, Star, Trash2 } from 'lucide-react';
import AddressTypeIcon from './AddressTypeIcon';
import AddressVerificationBadge from './AddressVerificationBadge';
import { addressTypeLabel } from '../../lib/address';
import type { Address } from '../../types/address.types';

interface AddressCardProps {
  address: Address;
  busy?: boolean;
  onDelete: (address: Address) => void;
  onEdit: (address: Address) => void;
  onSetDefault: (address: Address) => void;
  onView: (address: Address) => void;
  settingDefault?: boolean;
}

export default function AddressCard({
  address,
  busy = false,
  onDelete,
  onEdit,
  onSetDefault,
  onView,
  settingDefault = false,
}: AddressCardProps) {
  const addressLine = [address.line1, address.line2].filter(Boolean).join(', ');
  const cityLine = [address.city, address.state].filter(Boolean).join(', ');

  return (
    <article className={`address-card${address.defaultAddress ? ' is-default' : ''}`}>
      <div className="address-card-head">
        <span className="address-card-icon">
          <AddressTypeIcon size={19} type={address.addressType} />
        </span>
        <div className="address-card-heading">
          <b className="address-card-name">{address.fullName || 'Recipient'}</b>
          <div className="address-card-badges">
            <span className="badge gray">{addressTypeLabel(address.addressType)}</span>
            {address.defaultAddress && (
              <span className="badge green address-default-badge">
                <Star size={11} /> Default
              </span>
            )}
            <AddressVerificationBadge status={address.verificationStatus} />
          </div>
        </div>
      </div>

      <div className="address-card-body">
        {addressLine && <span>{addressLine}</span>}
        <span>{cityLine} {address.zip}</span>
        <span>{address.country && address.country !== 'US' ? address.country : 'United States'}</span>
        {address.verificationNotes && (
          <span className="address-card-notes">{address.verificationNotes}</span>
        )}
        {address.phone && (
          <span className="address-card-phone">
            <Phone size={13} /> {address.phone}
          </span>
        )}
      </div>

      <div className="address-card-actions">
        <button type="button" className="btn ghost small" onClick={() => onView(address)}>
          <Eye size={13} /> View
        </button>
        <button type="button" className="btn ghost small" disabled={busy} onClick={() => onEdit(address)}>
          <Pencil size={13} /> Edit
        </button>
        {!address.defaultAddress && (
          <button
            type="button"
            className="btn ghost small"
            disabled={busy}
            onClick={() => onSetDefault(address)}
          >
            <Star size={13} /> {settingDefault ? 'Setting...' : 'Set as default'}
          </button>
        )}
        <button
          type="button"
          className="btn ghost small address-delete-button"
          disabled={busy}
          onClick={() => onDelete(address)}
        >
          <Trash2 size={13} /> Delete
        </button>
      </div>
    </article>
  );
}
