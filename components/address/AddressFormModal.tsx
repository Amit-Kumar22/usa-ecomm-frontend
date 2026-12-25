'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, Check, CheckCircle2, Info, Loader2, MapPinned, Search, ShieldCheck, X } from 'lucide-react';
import AddressFormFields, { EMPTY_ADDRESS_REQUEST } from './AddressFormFields';
import AddressSuggestionDialog from './AddressSuggestionDialog';
import RateLimitNotice from '../common/RateLimitNotice';
import { useAuth } from '../../context/AuthContext';
import { addressService } from '../../services/address.service';
import { useRateLimitCountdown } from '../../hooks/use-rate-limit-countdown';
import { useBodyScrollLock } from '../../hooks/use-body-scroll-lock';
import {
  ADDRESS_LINE_FIELDS,
  addressErrorMessage,
  addressFieldErrors,
  hasAddressErrors,
  hasSuggestedAddress,
  normalizeUsPhone,
  toAddressRequest,
  validateAddressForm,
} from '../../lib/address';
import type {
  Address,
  AddressFormErrors,
  AddressLines,
  AddressRequest,
  AddressVerification,
  ZipLookup,
} from '../../types/address.types';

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
  /** The backend's field errors from the last failed save. */
  submitFieldErrors?: AddressFormErrors;
  submitting: boolean;
}

const ZIP_INPUT_PATTERN = /^\d{5}(-?\d{4})?$/;
const INVALID_ZIP_MESSAGE = 'Please enter a valid 5-digit US ZIP code.';

type Notice = { tone: 'success' | 'info' | 'warning' | 'error'; text: string; detail?: string } | null;

type ZipState =
  | { kind: 'idle' }
  | { kind: 'result'; zip: string; lookup: ZipLookup }
  | { kind: 'error'; message: string };

interface VerifyState {
  result: AddressVerification;
  /** The customer's address exactly as it was when Verify was clicked. */
  entered: AddressLines;
  suggested: AddressLines | null;
}

function normalizeValues(values: AddressRequest): AddressRequest {
  return {
    ...values,
    city: values.city.trim(),
    fullName: values.fullName.trim(),
    line1: values.line1.trim(),
    line2: (values.line2 || '').trim(),
    phone: normalizeUsPhone(values.phone),
    state: values.state.trim().toUpperCase(),
    zip: values.zip.trim(),
  };
}

function linesOf(values: AddressRequest): AddressLines {
  return {
    line1: values.line1.trim(),
    line2: (values.line2 || '').trim(),
    city: values.city.trim(),
    state: values.state.trim().toUpperCase(),
    zip: values.zip.trim(),
  };
}

function linesKey(values: AddressRequest): string {
  const lines = linesOf(values);
  return ADDRESS_LINE_FIELDS.map((field) => (lines[field] || '').toUpperCase()).join('|');
}

function pickLineErrors(errors: AddressFormErrors): AddressFormErrors {
  const picked: AddressFormErrors = {};
  for (const field of ADDRESS_LINE_FIELDS) if (errors[field]) picked[field] = errors[field];
  return picked;
}

function NoticeBox({ notice, children }: { notice: NonNullable<Notice>; children?: React.ReactNode }) {
  const Icon = notice.tone === 'success' ? CheckCircle2 : notice.tone === 'info' ? Info : notice.tone === 'warning' ? AlertTriangle : AlertCircle;
  return (
    <div className={`address-inline-notice is-${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
      <Icon size={14} aria-hidden="true" />
      <span>
        {notice.text}
        {notice.detail && <small>{notice.detail}</small>}
        {children}
      </span>
    </div>
  );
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
  submitFieldErrors,
  submitting,
}: AddressFormModalProps) {
  const { accessToken, user } = useAuth();
  const sessionKey = String(user?.id ?? user?.email ?? '');
  const [values, setValues] = useState<AddressRequest>({ ...EMPTY_ADDRESS_REQUEST });
  const [errors, setErrors] = useState<AddressFormErrors>({});

  // ZIP lookup
  const [zipState, setZipState] = useState<ZipState>({ kind: 'idle' });
  const [zipLoading, setZipLoading] = useState(false);
  const zipBusyRef = useRef(false);
  const zipAbortRef = useRef<AbortController | null>(null);
  /** City and State as the last lookup filled them, so a ZIP change clears only untouched values. */
  const autoFilledRef = useRef<{ city: string; state: string } | null>(null);
  const zipLimit = useRateLimitCountdown(sessionKey, {
    limitedMessage: (seconds) => `Too many ZIP lookups. Please try again after ${seconds}.`,
  });

  // USPS verification
  const [verifying, setVerifying] = useState(false);
  const verifyBusyRef = useRef(false);
  const [verifyState, setVerifyState] = useState<VerifyState | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<Notice>(null);
  const [choiceOpen, setChoiceOpen] = useState(false);
  const [usingSuggested, setUsingSuggested] = useState(false);
  const verifyLimit = useRateLimitCountdown(sessionKey);
  // Results that arrive after the form was reset or the address edited are dropped.
  const formEpochRef = useRef(0);

  const resetChecks = useCallback(() => {
    formEpochRef.current += 1;
    zipAbortRef.current?.abort();
    zipAbortRef.current = null;
    zipBusyRef.current = false;
    autoFilledRef.current = null;
    verifyBusyRef.current = false;
    setZipLoading(false);
    setVerifying(false);
    setZipState({ kind: 'idle' });
    setVerifyState(null);
    setVerifyNotice(null);
    setChoiceOpen(false);
    setUsingSuggested(false);
  }, []);

  useEffect(() => {
    if (!open || loadingAddress) return;
    if (mode === 'edit' && !address) return;
    setValues(address ? toAddressRequest(address) : { ...EMPTY_ADDRESS_REQUEST });
    setErrors({});
    resetChecks();
  }, [address, loadingAddress, mode, open, resetChecks]);

  useEffect(() => {
    if (!open) resetChecks();
  }, [open, resetChecks]);

  useEffect(() => () => zipAbortRef.current?.abort(), []);

  useBodyScrollLock(open);

  // A failed save's field errors from the backend highlight the matching inputs.
  useEffect(() => {
    if (submitFieldErrors && hasAddressErrors(submitFieldErrors)) setErrors(submitFieldErrors);
  }, [submitFieldErrors]);

  /** The address lines changed, so an earlier verification or suggestion no longer applies. */
  const invalidateVerification = useCallback(() => {
    formEpochRef.current += 1;
    verifyBusyRef.current = false;
    setVerifying(false);
    setVerifyState(null);
    setVerifyNotice(null);
    setChoiceOpen(false);
    setUsingSuggested(false);
  }, []);

  const update = (input: AddressRequest) => {
    let next = input;
    if (next.zip.trim() !== values.zip.trim()) {
      // A lookup still running is for the old ZIP: drop it.
      if (zipAbortRef.current) zipAbortRef.current.abort();
      if (zipState.kind !== 'idle') setZipState({ kind: 'idle' });
      // City and State fetched for the old ZIP are now outdated; values the customer edited stay.
      const filled = autoFilledRef.current;
      if (filled) {
        next = {
          ...next,
          city: next.city === filled.city ? '' : next.city,
          state: next.state.trim().toUpperCase() === filled.state ? '' : next.state,
        };
        autoFilledRef.current = null;
      }
    }
    if (linesKey(next) !== linesKey(values)) invalidateVerification();
    setValues(next);
    if (Object.keys(errors).length > 0) setErrors({});
  };

  const fetchZip = async () => {
    if (zipBusyRef.current || zipLimit.active || submitting) return;
    const typed = values.zip.trim();
    if (!ZIP_INPUT_PATTERN.test(typed)) {
      setZipState({ kind: 'error', message: INVALID_ZIP_MESSAGE });
      return;
    }
    const zip5 = typed.slice(0, 5);
    zipBusyRef.current = true;
    setZipLoading(true);
    setZipState({ kind: 'idle' });
    zipLimit.reset();
    const controller = new AbortController();
    zipAbortRef.current = controller;
    try {
      const lookup = await addressService.lookupZip(zip5, controller.signal);
      if (controller.signal.aborted) return;
      setZipState({ kind: 'result', zip: typed, lookup });
      if (lookup.found === true) {
        const city = (lookup.city || '').trim();
        const state = (lookup.state || '').trim().toUpperCase();
        const returnedZip = (lookup.zip || '').trim();
        // Keep a typed ZIP+4 when it belongs to the returned ZIP.
        const zip = returnedZip && !typed.replace(/\D/g, '').startsWith(returnedZip) ? returnedZip : typed;
        // The customer asked for this lookup, so it fills City and State (name, phone and the rest are kept).
        setValues((prev) => ({
          ...prev,
          city: city || prev.city,
          state: state || prev.state,
          zip,
        }));
        autoFilledRef.current = city || state ? { city, state } : null;
        invalidateVerification();
        setZipState({ kind: 'result', zip, lookup });
        setErrors((prev) => ({ ...prev, city: undefined, state: undefined, zip: undefined }));
      }
    } catch (error: unknown) {
      if (controller.signal.aborted || (error as Error)?.name === 'AbortError') return;
      if (zipLimit.handleError(error)) return;
      const status = (error as { status?: unknown })?.status;
      setZipState({
        kind: 'error',
        message: status === 400 ? INVALID_ZIP_MESSAGE : addressErrorMessage(error, 'Could not look up this ZIP code. Enter the city and state yourself.'),
      });
    } finally {
      if (zipAbortRef.current === controller) {
        zipAbortRef.current = null;
        zipBusyRef.current = false;
        setZipLoading(false);
      }
    }
  };

  const verifyAddress = async () => {
    if (verifyBusyRef.current || verifyLimit.active || submitting) return;
    const normalized = normalizeValues(values);
    const lineErrors = pickLineErrors(validateAddressForm(normalized));
    if (hasAddressErrors(lineErrors)) {
      setErrors(lineErrors);
      return;
    }
    if (!accessToken) {
      setVerifyNotice({ tone: 'error', text: 'Please sign in again to verify this address.' });
      return;
    }
    const epoch = ++formEpochRef.current;
    verifyBusyRef.current = true;
    setVerifying(true);
    setVerifyNotice(null);
    setVerifyState(null);
    setUsingSuggested(false);
    verifyLimit.reset();
    const entered = linesOf(normalized);
    try {
      const result = await addressService.verify({
        line1: normalized.line1,
        line2: normalized.line2 || undefined,
        city: normalized.city,
        state: normalized.state,
        zip: normalized.zip,
      }, accessToken);
      if (epoch !== formEpochRef.current) return;
      const status = String(result?.status || '').toUpperCase();
      const message = typeof result?.message === 'string' ? result.message.trim() : '';
      const suggested = hasSuggestedAddress(result?.suggested) ? result.suggested : null;
      setVerifyState({ result: result ?? {}, entered, suggested });

      if (status === 'UNAVAILABLE') {
        setVerifyNotice({
          tone: 'warning',
          text: 'USPS verification is temporarily unavailable. You can still save your address as entered.',
        });
      } else if (status === 'NOT_CHECKED') {
        setVerifyNotice({
          tone: 'info',
          text: 'Address verification is currently turned off, so this address was not checked. You can still save it as entered.',
        });
      } else if (suggested) {
        setChoiceOpen(true);
      } else {
        setVerifyNotice({
          tone: 'warning',
          text: message || 'USPS could not find this address. Check the street, city and ZIP code, or save it as entered.',
          detail: result?.wouldBeRejected ? 'The store may refuse to save this address as entered.' : undefined,
        });
      }
    } catch (error: unknown) {
      if (epoch !== formEpochRef.current) return;
      if (verifyLimit.handleError(error)) return;
      const fieldErrors = addressFieldErrors(error);
      if (hasAddressErrors(fieldErrors)) setErrors(fieldErrors);
      setVerifyNotice({ tone: 'error', text: addressErrorMessage(error, 'Could not verify this address. You can still save it as entered.') });
    } finally {
      if (epoch === formEpochRef.current) {
        verifyBusyRef.current = false;
        setVerifying(false);
      }
    }
  };

  const applySuggested = () => {
    const suggested = verifyState?.suggested;
    if (!suggested) return;
    // Name, phone, type and default stay as the customer set them.
    setValues((prev) => ({
      ...prev,
      line1: (suggested.line1 || '').trim(),
      line2: (suggested.line2 || '').trim(),
      city: (suggested.city || '').trim(),
      state: (suggested.state || '').trim().toUpperCase(),
      zip: (suggested.zip || '').trim(),
    }));
    setErrors({});
    setZipState({ kind: 'idle' });
    setChoiceOpen(false);
    setUsingSuggested(true);
    setVerifyNotice(null);
  };

  const save = (source: AddressRequest) => {
    const normalized = normalizeValues(source);
    const nextErrors = validateAddressForm(normalized);
    setErrors(nextErrors);
    if (hasAddressErrors(nextErrors)) return false;
    onSubmit(normalized);
    return true;
  };

  const saveEntered = () => {
    // Exactly what the customer typed; the suggestion is not applied.
    setChoiceOpen(false);
    setUsingSuggested(false);
    save(values);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    save(values);
  };

  if (!open) return null;

  const handleClose = () => {
    if (!submitting) onClose();
  };

  const zipLookup = zipState.kind === 'result' ? zipState.lookup : null;
  const zipShown = zipLookup?.zip || (zipState.kind === 'result' ? zipState.zip : '');
  // `found` (the ZIP is known) and `shippable` (we deliver to its state) are separate answers.
  const zipNotices: NonNullable<Notice>[] = [];
  if (zipState.kind === 'error') {
    zipNotices.push({ tone: 'error', text: zipState.message });
  } else if (zipLookup) {
    if (zipLookup.found === true) {
      zipNotices.push({ tone: 'success', text: 'City and State fetched successfully.' });
      if (zipLookup.shippable !== true) {
        zipNotices.push({
          tone: 'warning',
          text: `Delivery is not available to ZIP ${zipShown}${zipLookup.state ? ` (${zipLookup.state})` : ''}. Please use an address in a state we ship to.`,
        });
      }
    } else {
      zipNotices.push({ tone: 'info', text: 'ZIP code details not available. Please enter City and State manually.' });
    }
  }

  const busy = submitting;
  const pendingChoice = Boolean(verifyState?.suggested) && !choiceOpen && !usingSuggested;

  const zipAction = (
    <button
      type="button"
      className="btn ghost address-zip-button"
      onClick={() => void fetchZip()}
      disabled={busy || zipLoading || zipLimit.active}
    >
      {zipLoading ? <Loader2 className="spin" size={14} /> : <Search size={14} aria-hidden="true" />}
      {zipLoading ? 'Fetching...' : 'Fetch Address'}
    </button>
  );

  const zipStatus = (
    <>
      {zipNotices.map((notice) => <NoticeBox key={notice.text} notice={notice} />)}
      <RateLimitNotice limit={zipLimit} />
    </>
  );

  const addressAction = (
    <div className="address-verify-area">
      <div className="address-verify-row">
        <button
          type="button"
          className="btn ghost"
          onClick={() => void verifyAddress()}
          disabled={busy || verifying || verifyLimit.active}
        >
          {verifying ? <Loader2 className="spin" size={14} /> : <ShieldCheck size={14} aria-hidden="true" />}
          {verifying ? 'Verifying...' : 'Verify Address'}
        </button>
        <span className="field-hint">Optional: check the address with USPS before saving.</span>
      </div>
      <RateLimitNotice limit={verifyLimit} />
      {verifyNotice && <NoticeBox notice={verifyNotice} />}
      {usingSuggested && (
        <NoticeBox notice={{ tone: 'success', text: 'Using the USPS suggested address. Review it below and click Save Address.' }} />
      )}
      {pendingChoice && (
        <NoticeBox notice={{ tone: 'info', text: 'USPS suggested a standardized version of this address.' }}>
          <button type="button" className="address-inline-link" onClick={() => setChoiceOpen(true)}>
            Review the suggestion
          </button>
        </NoticeBox>
      )}
    </div>
  );

  return (
    <div className="modal-backdrop address-modal-backdrop" role="presentation" onMouseDown={(event) => {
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
          <div className="address-modal-state address-form-body">
            <Loader2 className="spin" size={22} />
            <p>Loading address details...</p>
          </div>
        ) : loadError ? (
          <div className="address-modal-state address-form-body">
            <div className="auth-error address-modal-error">
              <AlertCircle size={16} /> {loadError}
            </div>
            <div className="address-form-actions">
              <button type="button" className="btn ghost" onClick={handleClose}>Cancel</button>
              <button type="button" className="btn primary" onClick={onRetryLoad}>Retry</button>
            </div>
          </div>
        ) : (
          <form className="address-form-layout" onSubmit={handleSubmit} noValidate>
            <div className="address-form-body">
              {submitError && (
                <div className="auth-error address-modal-error" role="alert">
                  <AlertCircle size={16} /> {submitError}
                </div>
              )}
              <AddressFormFields
                disabled={submitting}
                errors={errors}
                value={values}
                onChange={update}
                zipAction={zipAction}
                zipStatus={zipStatus}
                addressAction={addressAction}
              />
            </div>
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
                  <><MapPinned size={15} /> Save Address</>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {choiceOpen && verifyState?.suggested && (
        <AddressSuggestionDialog
          entered={verifyState.entered}
          suggested={verifyState.suggested}
          result={verifyState.result}
          saving={submitting}
          onUseSuggested={applySuggested}
          onSaveEntered={saveEntered}
          onClose={() => setChoiceOpen(false)}
        />
      )}
    </div>
  );
}
