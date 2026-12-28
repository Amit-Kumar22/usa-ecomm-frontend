'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { adminSupplierService } from '../../../services/admin/admin-supplier.service';
import {
  EMPTY_SUPPLIER_FORM,
  apiErrorMessage,
  buildSupplierRequest,
  formHasBankInput,
  hasValidationErrors,
  supplierToFormValues,
  validateSupplierForm,
} from '../../../lib/procurement';
import type {
  Supplier,
  SupplierFormErrors,
  SupplierFormValues,
} from '../../../types/procurement.types';

interface SupplierFormProps {
  open: boolean;
  mode: 'create' | 'edit';
  supplierId: string | null;
  token: string | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

function FormField({
  label,
  required,
  error,
  full,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  full?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="field" style={full ? { gridColumn: '1 / -1' } : undefined}>
      <span>{label}{required ? ' *' : ''}</span>
      {children}
      {error ? <small style={{ color: '#b42318', fontWeight: 400 }}>{error}</small> : null}
    </label>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h4 style={{ margin: '20px 0 12px', fontSize: 13, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--muted)' }}>
      {children}
    </h4>
  );
}

export default function SupplierForm({
  open,
  mode,
  supplierId,
  token,
  onClose,
  onSaved,
}: SupplierFormProps) {
  const { isSuperAdmin } = useAuth();
  const editing = mode === 'edit';

  const [form, setForm] = useState<SupplierFormValues>({ ...EMPTY_SUPPLIER_FORM });
  const [existing, setExisting] = useState<Supplier | null>(null);
  const [errors, setErrors] = useState<SupplierFormErrors>({});
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [replaceBank, setReplaceBank] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setSubmitError('');
    setReplaceBank(false);

    if (!editing || !supplierId) {
      setExisting(null);
      setForm({ ...EMPTY_SUPPLIER_FORM });
      setLoadingExisting(false);
      return;
    }

    let active = true;
    setLoadingExisting(true);
    setExisting(null);

    adminSupplierService
      .get(supplierId, token)
      .then((supplier) => {
        if (!active) return;
        setExisting(supplier);
        const values = supplierToFormValues(supplier);
        // Only SUPER_ADMIN sees saved bank details; anyone else types the replacement in full.
        setForm(isSuperAdmin ? values : { ...values, accountHolderName: '', bankName: '', branch: '', ifsc: '' });
      })
      .catch((cause: unknown) => {
        if (active) setSubmitError(apiErrorMessage(cause, 'Failed to load supplier details.'));
      })
      .finally(() => {
        if (active) setLoadingExisting(false);
      });

    return () => {
      active = false;
    };
  }, [open, editing, supplierId, token, isSuperAdmin]);

  if (!open) return null;

  const set = <K extends keyof SupplierFormValues>(key: K, value: SupplierFormValues[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => {
      if (!previous[key]) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
    if (submitError) setSubmitError('');
  };

  const hasExistingBank = Boolean(
    existing?.bankDetails
    && (existing.bankDetails.accountNumber
      || existing.bankDetails.accountHolderName
      || existing.bankDetails.bankName
      || existing.bankDetails.ifsc),
  );

  const includeBank = editing && hasExistingBank ? replaceBank : formHasBankInput(form);
  const showBankFields = !editing || !hasExistingBank || replaceBank;
  const loadFailed = editing && !loadingExisting && !existing;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting || loadingExisting || loadFailed) return;

    const validation = validateSupplierForm(form, { includeBank });
    setErrors(validation);
    if (hasValidationErrors(validation)) {
      setSubmitError('Please fix the highlighted fields before saving.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const payload = buildSupplierRequest(form, { includeBank });
      if (editing && supplierId) {
        await adminSupplierService.update(supplierId, payload, token);
        onSaved('Supplier updated successfully.');
      } else {
        await adminSupplierService.create(payload, token);
        onSaved('Supplier created successfully.');
      }
    } catch (cause) {
      setSubmitError(apiErrorMessage(cause, 'Failed to save supplier.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" style={{ zIndex: 110 }} onClick={() => !submitting && onClose()}>
      <form
        className="modal"
        style={{ maxWidth: 860 }}
        onClick={(event) => event.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="refund-modal-head">
          <div>
            <h3>{editing ? 'Edit supplier' : 'Add supplier'}</h3>
            <p className="muted">
              {editing ? 'Update supplier information. Bank details are only replaced when re-entered.' : 'Create a new supplier record for procurement.'}
            </p>
          </div>
          <button data-modal-close
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close dialog"
            style={{ borderRadius: '50%', width: 32, height: 32, display: 'grid', placeItems: 'center' }}
          >
            <X size={16} />
          </button>
        </div>

        {loadingExisting ? (
          <p className="muted" style={{ padding: '24px 0' }}>Loading supplier…</p>
        ) : loadFailed ? (
          <div className="auth-error" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }} role="alert">
            <AlertTriangle size={15} />
            <span>{submitError || 'Failed to load supplier details. Close this dialog and try again.'}</span>
          </div>
        ) : (
          <>
            {submitError && (
              <div className="auth-error" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }} role="alert">
                <AlertTriangle size={15} /> {submitError}
              </div>
            )}

            <SectionTitle>Basic Information</SectionTitle>
            <div className="modal-grid">
              <FormField label="Supplier name" required error={errors.name}>
                <input
                  value={form.name}
                  maxLength={160}
                  onChange={(event) => set('name', event.target.value)}
                  placeholder="Gaya Didi Kitchen SHG"
                  required
                />
              </FormField>
              <FormField label="Contact person" error={errors.contactPerson}>
                <input
                  value={form.contactPerson}
                  maxLength={120}
                  onChange={(event) => set('contactPerson', event.target.value)}
                  placeholder="Sunita Devi"
                />
              </FormField>
              <FormField label="Email" error={errors.email}>
                <input
                  type="email"
                  value={form.email}
                  maxLength={254}
                  onChange={(event) => set('email', event.target.value)}
                  placeholder="supplier@example.com"
                />
              </FormField>
              <FormField label="Phone" error={errors.phone}>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(event) => set('phone', event.target.value)}
                  placeholder="+919876543210"
                />
              </FormField>
              <FormField label="Rating (1–5)" error={errors.rating}>
                <input
                  type="number"
                  min={1}
                  max={5}
                  step={1}
                  value={form.rating}
                  onChange={(event) => set('rating', event.target.value)}
                  placeholder="4"
                />
              </FormField>
              <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'end', paddingBottom: 10 }}>
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(event) => set('active', event.target.checked)}
                />
                Active supplier
              </label>
              <FormField label="Notes" error={errors.notes} full>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={form.notes}
                  onChange={(event) => set('notes', event.target.value)}
                  placeholder="Sourcing notes, delivery preferences, etc."
                  style={{ resize: 'vertical', minHeight: 70 }}
                />
              </FormField>
            </div>

            <SectionTitle>Address Information</SectionTitle>
            <div className="modal-grid">
              <FormField label="Address line 1" error={errors.addressLine1} full>
                <input
                  value={form.addressLine1}
                  maxLength={120}
                  onChange={(event) => set('addressLine1', event.target.value)}
                />
              </FormField>
              <FormField label="Address line 2" error={errors.addressLine2} full>
                <input
                  value={form.addressLine2}
                  maxLength={120}
                  onChange={(event) => set('addressLine2', event.target.value)}
                />
              </FormField>
              <FormField label="City" error={errors.city}>
                <input value={form.city} maxLength={64} onChange={(event) => set('city', event.target.value)} />
              </FormField>
              <FormField label="District" error={errors.district}>
                <input value={form.district} maxLength={64} onChange={(event) => set('district', event.target.value)} />
              </FormField>
              <FormField label="State" error={errors.state}>
                <input value={form.state} maxLength={64} onChange={(event) => set('state', event.target.value)} />
              </FormField>
              <FormField label="Postal code" error={errors.postalCode}>
                <input
                  value={form.postalCode}
                  maxLength={6}
                  inputMode="numeric"
                  onChange={(event) => set('postalCode', event.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="823001"
                />
              </FormField>
            </div>

            <SectionTitle>Business Information</SectionTitle>
            <div className="modal-grid">
              <FormField label="GSTIN" error={errors.gstin}>
                <input
                  value={form.gstin}
                  maxLength={15}
                  onChange={(event) => set('gstin', event.target.value.toUpperCase().slice(0, 15))}
                  placeholder="10ABCDE1234F1Z5"
                />
              </FormField>
              <FormField label="FSSAI licence number" error={errors.fssaiLicenseNo}>
                <input
                  value={form.fssaiLicenseNo}
                  maxLength={14}
                  inputMode="numeric"
                  onChange={(event) => set('fssaiLicenseNo', event.target.value.replace(/\D/g, '').slice(0, 14))}
                  placeholder="10423010000123"
                />
              </FormField>
              <FormField label="FSSAI valid until" error={errors.fssaiValidUntil}>
                <input
                  type="date"
                  value={form.fssaiValidUntil}
                  onChange={(event) => set('fssaiValidUntil', event.target.value)}
                />
              </FormField>
            </div>

            <SectionTitle>Bank Details</SectionTitle>
            {editing && hasExistingBank && (
              <div
                style={{
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: 14,
                  marginBottom: 14,
                  background: 'var(--cream)',
                }}
              >
                {!isSuperAdmin ? (
                  <p className="orders-muted-note" style={{ margin: 0 }}>Bank details are on file. Only a Super Admin can view them.</p>
                ) : <div className="payment-kv">
                  <div className="kv"><label>Account holder</label><div>{existing?.bankDetails?.accountHolderName || '—'}</div></div>
                  <div className="kv"><label>Account number</label><div className="mono">{existing?.bankDetails?.accountNumber || '—'}</div></div>
                  <div className="kv"><label>Bank name</label><div>{existing?.bankDetails?.bankName || '—'}</div></div>
                  <div className="kv"><label>IFSC</label><div className="mono">{existing?.bankDetails?.ifsc || '—'}</div></div>
                </div>}
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: 13, fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={replaceBank}
                    onChange={(event) => setReplaceBank(event.target.checked)}
                  />
                  Replace bank details
                </label>
                <small className="field-hint">
                  Leave unchecked to keep the existing encrypted bank details unchanged. The masked account number cannot be reused.
                </small>
              </div>
            )}

            {showBankFields ? (
              <div className="modal-grid">
                <FormField label="Account holder name" required={includeBank} error={errors.accountHolderName}>
                  <input
                    value={form.accountHolderName}
                    maxLength={120}
                    onChange={(event) => set('accountHolderName', event.target.value)}
                  />
                </FormField>
                <FormField label="Account number" required={includeBank} error={errors.accountNumber}>
                  <input
                    value={form.accountNumber}
                    maxLength={18}
                    inputMode="numeric"
                    onChange={(event) => set('accountNumber', event.target.value.replace(/\D/g, '').slice(0, 18))}
                    placeholder="Enter the full account number"
                  />
                </FormField>
                <FormField label="Bank name" required={includeBank} error={errors.bankName}>
                  <input
                    value={form.bankName}
                    maxLength={120}
                    onChange={(event) => set('bankName', event.target.value)}
                    placeholder="State Bank of India"
                  />
                </FormField>
                <FormField label="Branch" error={errors.branch}>
                  <input
                    value={form.branch}
                    maxLength={120}
                    onChange={(event) => set('branch', event.target.value)}
                    placeholder="Gaya Main"
                  />
                </FormField>
                <FormField label="IFSC" required={includeBank} error={errors.ifsc}>
                  <input
                    value={form.ifsc}
                    maxLength={11}
                    onChange={(event) => set('ifsc', event.target.value.toUpperCase().slice(0, 11))}
                    placeholder="SBIN0001234"
                  />
                </FormField>
                <small className="field-hint" style={{ alignSelf: 'end', paddingBottom: 10 }}>
                  {includeBank
                    ? 'Bank details are sent to the backend and encrypted at rest (AES-256-GCM).'
                    : 'Bank details are optional. Fill every bank field to store them securely.'}
                </small>
              </div>
            ) : null}
          </>
        )}

        <div className="modal-actions">
          <button data-modal-close type="button" className="btn ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={submitting || loadingExisting || loadFailed}>
            {submitting ? 'Saving…' : editing ? 'Update Supplier' : 'Create Supplier'}
          </button>
        </div>
      </form>
    </div>
  );
}
