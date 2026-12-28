'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { adminSupplierService } from '../../../services/admin/admin-supplier.service';
import type { BankDetails, Supplier } from '../../../types/procurement.types';

function revealError(cause: unknown): string {
  const status = (cause as { status?: unknown } | null)?.status;
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'Only a Super Admin can view bank details.';
  if (status === 404) return 'No bank details were found for this supplier.';
  return 'The bank details could not be loaded. Please try again.';
}

/**
 * Only SUPER_ADMIN sees a supplier's bank details. The full account number is fetched on request,
 * kept only while it is on screen, and never stored.
 */
export default function SupplierBankDetails({ supplier }: { supplier: Supplier }) {
  const { accessToken, isSuperAdmin } = useAuth();
  const [full, setFull] = useState<BankDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const shownFor = useRef(supplier.publicId);
  shownFor.current = supplier.publicId;

  useEffect(() => {
    setFull(null);
    setError('');
    setLoading(false);
  }, [supplier.publicId]);

  const masked = supplier.bankDetails;
  if (!masked || !(masked.accountNumber || masked.accountHolderName || masked.bankName || masked.ifsc)) {
    return <p className="orders-muted-note">No bank details on file.</p>;
  }
  if (!isSuperAdmin) {
    return <p className="orders-muted-note" style={{ marginBottom: 0 }}><Lock size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />On file. Only a Super Admin can view bank details.</p>;
  }

  const reveal = async () => {
    if (loading) return;
    const id = supplier.publicId;
    setLoading(true);
    setError('');
    try {
      const details = await adminSupplierService.getBankDetails(id, accessToken);
      if (shownFor.current === id) setFull(details);
    } catch (cause) {
      if (shownFor.current === id) setError(revealError(cause));
    } finally {
      if (shownFor.current === id) setLoading(false);
    }
  };

  const bank = full ?? masked;
  const rows: [string, string | null | undefined, boolean?][] = [
    ['Account holder', bank.accountHolderName],
    ['Account number', bank.accountNumber, true],
    ['Bank name', bank.bankName],
    ['Branch', bank.branch],
    ['IFSC', bank.ifsc, true],
  ];
  return (
    <>
      <div className="payment-kv">
        {rows.map(([label, value, mono]) => <div className="kv" key={label}><label>{label}</label><div className={mono ? 'mono' : undefined}>{value || '—'}</div></div>)}
      </div>
      {error && <div className="auth-error" role="alert" style={{ marginTop: 10 }}>{error}</div>}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 10 }}>
        {full ? (
          <button type="button" className="btn ghost small" onClick={() => setFull(null)}><EyeOff size={14} /> Hide full details</button>
        ) : (
          <button type="button" className="btn ghost small" onClick={() => void reveal()} disabled={loading}>
            {loading ? <Loader2 size={14} className="spin" /> : <Eye size={14} />} View full details
          </button>
        )}
        <small className="muted">Each view is recorded.</small>
      </div>
    </>
  );
}
