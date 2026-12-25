'use client';

import React from 'react';
import { useBodyScrollLock } from '../../hooks/use-body-scroll-lock';
import { AlertCircle, Loader2, Pencil, X } from 'lucide-react';
import AddressTypeIcon from './AddressTypeIcon';
import AddressVerificationBadge from './AddressVerificationBadge';
import { addressTypeLabel, verificationStatusInfo } from '../../lib/address';
import type { Address } from '../../types/address.types';

interface AddressDetailsModalProps {
  address: Address | null;
  error: string;
  loading: boolean;
  onClose: () => void;
  onEdit?: (address: Address) => void;
  onRetry: () => void;
}

function formatDate(value?: string) {
  if (!value) return 'Not available';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function DetailItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="address-detail-item">
      <span>{label}</span>
      <b>{value || 'Not provided'}</b>
    </div>
  );
}

export default function AddressDetailsModal({
  address,
  error,
  loading,
  onClose,
  onEdit,
  onRetry,
}: AddressDetailsModalProps) {
  useBodyScrollLock(true);
  const cityLine = [address?.city, address?.state].filter(Boolean).join(', ');

  return (
    <div className="modal-backdrop address-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <div className="modal address-details-modal" role="dialog" aria-modal="true" aria-labelledby="address-details-title">
        <div className="address-modal-head">
          <div>
            <p className="eyebrow">Saved address</p>
            <h3 id="address-details-title">Address details</h3>
          </div>
          <button type="button" className="address-modal-close" onClick={onClose} aria-label="Close address details">
            <X size={18} />
          </button>
        </div>

        {loading ? (
          <div className="address-modal-state">
            <Loader2 className="spin" size={22} />
            <p>Loading address details...</p>
          </div>
        ) : error ? (
          <div className="address-modal-state">
            <div className="auth-error address-modal-error">
              <AlertCircle size={16} /> {error}
            </div>
            <div className="address-form-actions">
              <button type="button" className="btn ghost" onClick={onClose}>Close</button>
              <button type="button" className="btn primary" onClick={onRetry}>Retry</button>
            </div>
          </div>
        ) : address ? (
          <>
            <div className="address-details-hero">
              <span className="address-details-icon">
                <AddressTypeIcon size={22} type={address.addressType} />
              </span>
              <div>
                <b>{address.fullName || 'Recipient'}</b>
                <div className="address-card-badges">
                  <span className="badge gray">{addressTypeLabel(address.addressType)}</span>
                  {address.defaultAddress && <span className="badge green">Default address</span>}
                  <AddressVerificationBadge status={address.verificationStatus} />
                </div>
              </div>
            </div>

            <div className="address-detail-grid">
              <DetailItem label="Phone" value={address.phone} />
              <DetailItem label="Address type" value={addressTypeLabel(address.addressType)} />
              <DetailItem label="Street address" value={[address.line1, address.line2].filter(Boolean).join(', ')} />
              <DetailItem label="City" value={address.city} />
              <DetailItem label="State" value={address.state} />
              <DetailItem label="ZIP code" value={address.zip} />
              <DetailItem label="Country" value={address.country || 'United States'} />
              <DetailItem label="Delivery city" value={cityLine} />
              <DetailItem
                label="USPS verification"
                value={verificationStatusInfo(address.verificationStatus)?.hint || verificationStatusInfo(address.verificationStatus)?.label || 'Not available'}
              />
              {address.verificationNotes && <DetailItem label="Verification notes" value={address.verificationNotes} />}
              {address.verificationCheckedAt && <DetailItem label="Last checked" value={formatDate(address.verificationCheckedAt)} />}
              <DetailItem label="Added" value={formatDate(address.createdAt)} />
              <DetailItem label="Last updated" value={formatDate(address.updatedAt)} />
            </div>

            <div className="address-form-actions">
              <button type="button" className="btn ghost" onClick={onClose}>Close</button>
              {onEdit && (
                <button type="button" className="btn primary" onClick={() => onEdit(address)}>
                  <Pencil size={15} /> Edit address
                </button>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
