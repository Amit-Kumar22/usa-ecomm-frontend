'use client';

import { useCallback, useRef, useState } from 'react';
import { addressService } from '../services/address.service';
import { addressErrorMessage, addressFieldErrors } from '../lib/address';
import type { Address, AddressFormErrors, AddressRequest } from '../types/address.types';

export interface AddressFormControllerState {
  address: Address | null;
  id: string | null;
  loadError: string;
  loading: boolean;
  mode: 'create' | 'edit';
  open: boolean;
  submitError: string;
  /** The backend's field errors from the last failed save. */
  submitFieldErrors: AddressFormErrors;
  submitting: boolean;
}

const INITIAL_STATE: AddressFormControllerState = {
  address: null,
  id: null,
  loadError: '',
  loading: false,
  mode: 'create',
  open: false,
  submitError: '',
  submitFieldErrors: {},
  submitting: false,
};

export function useAddressForm(
  accessToken: string | null,
  onSaved: (address: Address, mode: 'create' | 'edit') => void | Promise<void>,
) {
  const [form, setForm] = useState<AddressFormControllerState>(INITIAL_STATE);
  const requestSeq = useRef(0);

  const openCreate = useCallback(() => {
    requestSeq.current += 1;
    setForm({ ...INITIAL_STATE, open: true, mode: 'create' });
  }, []);

  const loadEdit = useCallback(async (id: string) => {
    const seq = ++requestSeq.current;
    setForm((prev) => ({
      ...prev,
      address: null,
      id,
      loadError: '',
      loading: true,
      mode: 'edit',
      open: true,
      submitError: '',
      submitFieldErrors: {},
      submitting: false,
    }));

    if (!accessToken) {
      setForm((prev) => ({
        ...prev,
        loadError: 'Please sign in again to manage your delivery addresses.',
        loading: false,
      }));
      return;
    }

    try {
      const address = await addressService.get(id, accessToken);
      if (seq !== requestSeq.current) return;
      setForm((prev) => (
        prev.id === id
          ? { ...prev, address, loading: false }
          : prev
      ));
    } catch (error: unknown) {
      if (seq !== requestSeq.current) return;
      setForm((prev) => ({
        ...prev,
        loadError: addressErrorMessage(error, 'Could not load this address.'),
        loading: false,
      }));
    }
  }, [accessToken]);

  const openEdit = useCallback((address: Address) => {
    void loadEdit(address.publicId);
  }, [loadEdit]);

  const retry = useCallback(() => {
    if (form.id) void loadEdit(form.id);
  }, [form.id, loadEdit]);

  const close = useCallback(() => {
    requestSeq.current += 1;
    setForm((prev) => ({ ...prev, open: false, submitting: false }));
  }, []);

  const submit = useCallback(async (values: AddressRequest) => {
    if (!accessToken || !form.open || form.submitting) return;
    const mode = form.mode;
    const id = form.id;
    setForm((prev) => ({ ...prev, submitError: '', submitFieldErrors: {}, submitting: true }));
    try {
      const saved = mode === 'edit' && id
        ? await addressService.update(id, values, accessToken)
        : await addressService.create(values, accessToken);
      setForm((prev) => ({ ...prev, address: saved, open: false, submitting: false }));
      await onSaved(saved, mode);
    } catch (error: unknown) {
      setForm((prev) => ({
        ...prev,
        submitError: addressErrorMessage(error, 'Could not save this address.'),
        submitFieldErrors: addressFieldErrors(error),
        submitting: false,
      }));
    }
  }, [accessToken, form.id, form.mode, form.open, form.submitting, onSaved]);

  return { close, form, openCreate, openEdit, retry, submit };
}
