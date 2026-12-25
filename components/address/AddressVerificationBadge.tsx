import React from 'react';
import { verificationStatusInfo } from '../../lib/address';

interface AddressVerificationBadgeProps {
  status?: string | null;
  className?: string;
}

/** The backend's verificationStatus for a saved address. Renders nothing when the API sent none. */
export default function AddressVerificationBadge({ status, className = '' }: AddressVerificationBadgeProps) {
  const info = verificationStatusInfo(status);
  if (!info) return null;
  return (
    <span className={`badge ${info.tone} address-verification-badge ${className}`.trim()} title={info.hint || undefined}>
      {info.label}
    </span>
  );
}
