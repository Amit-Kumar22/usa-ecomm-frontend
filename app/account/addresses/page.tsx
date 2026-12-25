'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, MapPin, Plus, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { addressService } from '../../../services/address.service';
import {
  addressErrorMessage,
  markDefaultAddress,
  mergeSavedAddress,
  sortAddressesDefaultFirst,
} from '../../../lib/address';
import { useAddressForm } from '../../../hooks/use-address-form';
import AddressCard from '../../../components/address/AddressCard';
import AddressDetailsModal from '../../../components/address/AddressDetailsModal';
import AddressFormModal from '../../../components/address/AddressFormModal';
import DeleteAddressDialog from '../../../components/address/DeleteAddressDialog';
import type { Address } from '../../../types/address.types';

interface DetailsState {
  address: Address | null;
  error: string;
  id: string | null;
  loading: boolean;
  open: boolean;
}

const EMPTY_DETAILS: DetailsState = {
  address: null,
  error: '',
  id: null,
  loading: false,
  open: false,
};

export default function AddressesPage() {
  const { accessToken } = useAuth();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [defaultingId, setDefaultingId] = useState<string | null>(null);
  const [details, setDetails] = useState<DetailsState>(EMPTY_DETAILS);
  const [deleteTarget, setDeleteTarget] = useState<Address | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const loadSeq = useRef(0);
  const detailsSeq = useRef(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ type, message });
    toastTimer.current = setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, 4000);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const loadAddresses = useCallback(async (options?: { showLoading?: boolean; signal?: AbortSignal }) => {
    const seq = ++loadSeq.current;
    if (!accessToken) {
      setAddresses([]);
      setLoading(false);
      setLoadError('Please sign in again to manage your delivery addresses.');
      return;
    }

    if (options?.showLoading) setLoading(true);
    setLoadError('');
    try {
      const list = await addressService.list(accessToken, options?.signal);
      if (seq !== loadSeq.current) return;
      setAddresses(sortAddressesDefaultFirst(list));
    } catch (error: unknown) {
      if (seq !== loadSeq.current || (error as Error)?.name === 'AbortError') return;
      setLoadError(addressErrorMessage(error, 'Could not load your saved addresses.'));
    } finally {
      if (seq === loadSeq.current && options?.showLoading) setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    const controller = new AbortController();
    void loadAddresses({ showLoading: true, signal: controller.signal });
    return () => controller.abort();
  }, [loadAddresses]);

  const loadDetails = useCallback(async (id: string) => {
    const seq = ++detailsSeq.current;
    setDetails({ address: null, error: '', id, loading: true, open: true });

    if (!accessToken) {
      setDetails((prev) => ({
        ...prev,
        error: 'Please sign in again to manage your delivery addresses.',
        loading: false,
      }));
      return;
    }

    try {
      const address = await addressService.get(id, accessToken);
      if (seq !== detailsSeq.current) return;
      setDetails((prev) => (prev.id === id ? { ...prev, address, loading: false } : prev));
    } catch (error: unknown) {
      if (seq !== detailsSeq.current) return;
      setDetails((prev) => ({
        ...prev,
        error: addressErrorMessage(error, 'Could not load address details.'),
        loading: false,
      }));
    }
  }, [accessToken]);

  const closeDetails = useCallback(() => {
    detailsSeq.current += 1;
    setDetails((prev) => ({ ...prev, open: false }));
  }, []);

  const {
    close: closeAddressForm,
    form: addressForm,
    openCreate: openCreateAddress,
    openEdit: openEditAddress,
    retry: retryAddressForm,
    submit: submitAddressForm,
  } = useAddressForm(accessToken, async (saved, mode) => {
    setAddresses((prev) => mergeSavedAddress(prev, saved, mode));
    await loadAddresses();
    showToast('success', mode === 'edit' ? 'Address updated.' : 'Address added.');
  });

  const makeDefault = async (address: Address) => {
    if (!accessToken || defaultingId) return;
    setDefaultingId(address.publicId);
    try {
      const saved = await addressService.setDefault(address.publicId, accessToken);
      setAddresses((prev) => markDefaultAddress(prev, saved?.publicId || address.publicId));
      await loadAddresses();
      showToast('success', 'Default address updated.');
    } catch (error: unknown) {
      showToast('error', addressErrorMessage(error, 'Could not update the default address.'));
    } finally {
      setDefaultingId(null);
    }
  };

  const openDelete = (address: Address) => {
    setDeleteTarget(address);
    setDeleteError('');
  };

  const closeDelete = () => {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError('');
  };

  const confirmDelete = async () => {
    if (!accessToken || !deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await addressService.remove(deleteTarget.publicId, accessToken);
      setAddresses((prev) => prev.filter((address) => address.publicId !== deleteTarget.publicId));
      setDeleteTarget(null);
      await loadAddresses();
      showToast('success', 'Address deleted.');
    } catch (error: unknown) {
      setDeleteError(addressErrorMessage(error, 'Could not delete this address.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="account-card addresses-card">
        <div className="addresses-head">
          <div>
            <p className="eyebrow">Delivery preferences</p>
            <h2>My Addresses</h2>
            <p className="muted">Manage the addresses we can use for your orders.</p>
          </div>
          <button type="button" className="btn primary" onClick={openCreateAddress} disabled={loading}>
            <Plus size={15} /> Add New Address
          </button>
        </div>

        {loadError && (
          <div className="auth-error addresses-error">
            <span><AlertCircle size={16} /> {loadError}</span>
            <button
              type="button"
              className="btn ghost small"
              onClick={() => void loadAddresses({ showLoading: true })}
            >
              <RefreshCw size={14} /> Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="addresses-grid" aria-label="Loading addresses">
            {[0, 1, 2, 3].map((item) => (
              <span key={item} className="skeleton address-card-skeleton" />
            ))}
          </div>
        ) : addresses.length === 0 ? (
          <div className="addresses-empty">
            <span className="addresses-empty-icon"><MapPin size={24} /></span>
            <b>No saved addresses yet</b>
            <p>Add a delivery address to make checkout faster and easier.</p>
            <button type="button" className="btn primary" onClick={openCreateAddress}>
              <Plus size={15} /> Add your first address
            </button>
          </div>
        ) : (
          <div className="addresses-grid">
            {addresses.map((address) => (
              <AddressCard
                key={address.publicId}
                address={address}
                busy={Boolean(defaultingId)}
                settingDefault={defaultingId === address.publicId}
                onDelete={openDelete}
                onEdit={openEditAddress}
                onSetDefault={(item) => void makeDefault(item)}
                onView={(item) => void loadDetails(item.publicId)}
              />
            ))}
          </div>
        )}
      </div>

      <AddressFormModal
        address={addressForm.address}
        loadError={addressForm.loadError}
        loadingAddress={addressForm.loading}
        mode={addressForm.mode}
        onClose={closeAddressForm}
        onRetryLoad={retryAddressForm}
        onSubmit={(values) => void submitAddressForm(values)}
        open={addressForm.open}
        submitError={addressForm.submitError}
        submitFieldErrors={addressForm.submitFieldErrors}
        submitting={addressForm.submitting}
      />

      {details.open && (
        <AddressDetailsModal
          address={details.address}
          error={details.error}
          loading={details.loading}
          onClose={closeDetails}
          onEdit={(address) => {
            closeDetails();
            openEditAddress(address);
          }}
          onRetry={() => {
            if (details.id) void loadDetails(details.id);
          }}
        />
      )}

      {deleteTarget && (
        <DeleteAddressDialog
          address={deleteTarget}
          deleting={deleting}
          error={deleteError}
          onClose={closeDelete}
          onConfirm={() => void confirmDelete()}
        />
      )}

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{toast.message}</span>
        </div>
      )}
    </>
  );
}
