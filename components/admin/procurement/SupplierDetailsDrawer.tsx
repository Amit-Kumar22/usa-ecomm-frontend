'use client';

import React, { useEffect } from 'react';
import {
  AlertTriangle,
  Building2,
  CreditCard,
  Landmark,
  MapPin,
  RefreshCw,
  StickyNote,
  UserRound,
  X,
} from 'lucide-react';
import { useAdminSupplierDetail } from '../../../hooks/use-admin-suppliers';
import {
  formatDateOnly,
  supplierActiveTone,
  supplierRatingLabel,
} from '../../../lib/procurement';
import { formatDateTime } from '../../../lib/payments';
import type { Supplier } from '../../../types/procurement.types';

interface SupplierDetailsDrawerProps {
  supplierId: string | null;
  onClose: () => void;
  onEdit?: (supplier: Supplier) => void;
}

function Field({ label, children, mono }: { label: string; children?: React.ReactNode; mono?: boolean }) {
  const empty = children === undefined || children === null || children === '';
  return (
    <div className="kv">
      <label>{label}</label>
      <div className={mono ? 'mono' : undefined}>{empty ? '—' : children}</div>
    </div>
  );
}

function addressLines(supplier: Supplier): string[] {
  return [
    supplier.addressLine1,
    supplier.addressLine2,
    [supplier.city, supplier.district].filter(Boolean).join(', '),
    [supplier.state, supplier.postalCode].filter(Boolean).join(' - '),
  ].filter((line): line is string => Boolean(line && line.trim()));
}

export default function SupplierDetailsDrawer({
  supplierId,
  onClose,
  onEdit,
}: SupplierDetailsDrawerProps) {
  const { supplier, loading, error, reload } = useAdminSupplierDetail(supplierId);

  useEffect(() => {
    if (!supplierId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [supplierId, onClose]);

  if (!supplierId) return null;

  const active = supplier?.active !== false;
  const bank = supplier?.bankDetails;
  const hasBank = Boolean(
    bank && (bank.accountNumber || bank.accountHolderName || bank.bankName || bank.ifsc),
  );

  return (
    <div className="payment-drawer-backdrop" onClick={onClose}>
      <aside
        className="payment-drawer"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Supplier details"
      >
        <header className="payment-drawer-head">
          <div>
            <span className="payment-drawer-eyebrow">Supplier</span>
            <h2>{supplier?.name || 'Supplier details'}</h2>
            <div className="payment-drawer-tags">
              {supplier?.code ? <span className="badge gray">{supplier.code}</span> : null}
              {supplier ? (
                <span className={`badge ${supplierActiveTone(active)}`}>{active ? 'Active' : 'Inactive'}</span>
              ) : null}
              {supplier?.rating != null ? (
                <span className="badge blue">Rating {supplierRatingLabel(supplier.rating)}</span>
              ) : null}
            </div>
          </div>
          <button type="button" className="payment-drawer-close" onClick={onClose} aria-label="Close details">
            <X size={18} />
          </button>
        </header>

        <div className="payment-drawer-body">
          {loading && !supplier && <p className="muted">Loading supplier details…</p>}

          {error && (
            <div className="review-alert">
              <AlertTriangle size={18} />
              <div>
                <b>Unable to load supplier</b>
                <span>{error}</span>
              </div>
            </div>
          )}

          {supplier && (
            <>
              {supplier.fssaiExpiringSoon && (
                <div className="review-alert">
                  <AlertTriangle size={18} />
                  <div>
                    <b>FSSAI licence needs attention</b>
                    <span>The FSSAI licence lapses within 30 days or has already lapsed.</span>
                  </div>
                </div>
              )}

              <section className="payment-section">
                <h4><UserRound size={15} /> Contact Information</h4>
                <div className="payment-kv">
                  <Field label="Supplier name">{supplier.name}</Field>
                  <Field label="Code" mono>{supplier.code || ''}</Field>
                  <Field label="Contact person">{supplier.contactPerson || ''}</Field>
                  <Field label="Phone">{supplier.phone || ''}</Field>
                  <Field label="Email">{supplier.email || ''}</Field>
                  <Field label="Status">{active ? 'Active' : 'Inactive'}</Field>
                  <Field label="Rating">{supplierRatingLabel(supplier.rating)}</Field>
                  <Field label="Created">{formatDateTime(supplier.createdAt)}</Field>
                  <Field label="Last updated">{formatDateTime(supplier.updatedAt)}</Field>
                </div>
              </section>

              <section className="payment-section">
                <h4><MapPin size={15} /> Address</h4>
                {addressLines(supplier).length > 0 ? (
                  <div className="orders-address">
                    <strong>{supplier.name}</strong>
                    <span>{supplier.contactPerson || ''}</span>
                    {addressLines(supplier).map((line, index) => (
                      <span key={`${line}-${index}`}>{line}</span>
                    ))}
                    {supplier.phone ? <span>Phone: {supplier.phone}</span> : null}
                  </div>
                ) : (
                  <p className="orders-muted-note">No address details recorded.</p>
                )}
              </section>

              <section className="payment-section">
                <h4><Building2 size={15} /> Business Information</h4>
                <div className="payment-kv">
                  <Field label="GSTIN" mono>{supplier.gstin || ''}</Field>
                  <Field label="FSSAI licence number" mono>{supplier.fssaiLicenseNo || ''}</Field>
                  <Field label="FSSAI valid until">{formatDateOnly(supplier.fssaiValidUntil)}</Field>
                  <Field label="FSSAI status">
                    {supplier.fssaiExpiringSoon
                      ? <span className="badge saffron">Expiring soon</span>
                      : supplier.fssaiValidUntil
                        ? <span className="badge green">Valid</span>
                        : ''}
                  </Field>
                </div>
              </section>

              <section className="payment-section">
                <h4><Landmark size={15} /> Bank Details</h4>
                {hasBank ? (
                  <>
                    <div className="payment-kv">
                      <Field label="Account holder">{bank?.accountHolderName || ''}</Field>
                      <Field label="Account number" mono>{bank?.accountNumber || ''}</Field>
                      <Field label="Bank name">{bank?.bankName || ''}</Field>
                      <Field label="Branch">{bank?.branch || ''}</Field>
                      <Field label="IFSC" mono>{bank?.ifsc || ''}</Field>
                    </div>
                    <p className="orders-muted-note" style={{ marginBottom: 0 }}>
                      <CreditCard size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                      Account numbers are masked by the backend for security. Sensitive values are never revealed here.
                    </p>
                  </>
                ) : (
                  <p className="orders-muted-note">No bank details on file.</p>
                )}
              </section>

              {supplier.notes ? (
                <section className="payment-section">
                  <h4><StickyNote size={15} /> Notes</h4>
                  <p className="muted" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{supplier.notes}</p>
                </section>
              ) : null}
            </>
          )}
        </div>

        <footer className="payment-drawer-foot">
          <button type="button" className="btn ghost small" onClick={reload} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
          </button>
          {onEdit && supplier ? (
            <button type="button" className="btn primary small" onClick={() => onEdit(supplier)}>
              Edit supplier
            </button>
          ) : null}
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
        </footer>
      </aside>
    </div>
  );
}
