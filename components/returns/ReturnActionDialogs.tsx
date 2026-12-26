'use client';

import React, { useRef, useState } from 'react';
import { LoaderCircle, Truck, X } from 'lucide-react';
import { returnService } from '../../services/return.service';
import { errorStatus } from '../../lib/issues';
import {
  CANCEL_CONFIRM_TEXT,
  RETURN_LIMITS,
  isLabelFile,
  returnErrorMessage,
  returnLabelFilename,
  saveBlob,
} from '../../lib/returns';
import type { ReturnRequestRecord } from '../../types/return.types';
import { useBodyScrollLock } from '../../hooks/use-body-scroll-lock';

interface DialogBase {
  record: ReturnRequestRecord;
  token: string | null | undefined;
  onClose: () => void;
  /** The API's updated return. */
  onDone: (updated: ReturnRequestRecord | null, message: string) => void;
  onUnauthorized: () => void;
  /** 409: the return moved on; the caller re-reads it. */
  onConflict?: () => void;
}

function Shell({ title, eyebrow, busy, onClose, children, labelledBy }: {
  title: string;
  eyebrow: string;
  busy: boolean;
  onClose: () => void;
  children: React.ReactNode;
  labelledBy: string;
}) {
  useBodyScrollLock(true);
  return (
    <div className="modal-backdrop returns-dialog-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busy) onClose();
    }}>
      <section className="modal orders-cancel-modal returns-dialog" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        <button className="orders-modal-close" type="button" aria-label="Close dialog" onClick={onClose} disabled={busy}>
          <X size={18} />
        </button>
        <p className="orders-eyebrow">{eyebrow}</p>
        <h2 id={labelledBy}>{title}</h2>
        {children}
      </section>
    </div>
  );
}

/** "I've shipped the items": optional carrier and tracking number. */
export function ShipReturnDialog({ record, token, onClose, onDone, onUnauthorized, onConflict }: DialogBase) {
  const [carrier, setCarrier] = useState('');
  const [tracking, setTracking] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const updated = await returnService.markReturnAsShipped(record.returnId, {
        ...(carrier.trim() ? { carrier: carrier.trim() } : {}),
        ...(tracking.trim() ? { trackingNumber: tracking.trim() } : {}),
      }, token);
      onDone(updated, 'Thanks! We’ve noted that the items are on their way back.');
    } catch (err) {
      if (errorStatus(err) === 401) { onUnauthorized(); return; }
      setError(returnErrorMessage(err, 'Could not save the shipping details. Please try again.', 'shipped'));
      if (errorStatus(err) === 409) onConflict?.();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <Shell title="I’ve shipped the items" eyebrow="Return shipping" busy={busy} onClose={onClose} labelledBy="return-shipped-title">
      <p className="returns-dialog-text">Let us know the parcel is on its way. Tracking details are optional but help us find it faster.</p>
      <form className="returns-dialog-form" onSubmit={submit} noValidate>
        <label className="orders-reason-label" htmlFor="return-carrier">Carrier name (optional)</label>
        <input id="return-carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)} maxLength={RETURN_LIMITS.carrierMax} placeholder="e.g. USPS" disabled={busy} autoComplete="off" />
        <label className="orders-reason-label" htmlFor="return-tracking">Tracking number (optional)</label>
        <input id="return-tracking" value={tracking} onChange={(e) => setTracking(e.target.value)} maxLength={RETURN_LIMITS.trackingMax} placeholder="e.g. 9400111899223197428490" disabled={busy} autoComplete="off" />
        {error && <div className="auth-error" role="alert">{error}</div>}
        <div className="modal-actions">
          <button className="btn outline" type="button" onClick={onClose} disabled={busy}>Back</button>
          <button className="btn primary" type="submit" disabled={busy}>
            {busy ? <><LoaderCircle size={14} className="orders-spinning" /> Saving…</> : <><Truck size={14} /> Confirm shipped</>}
          </button>
        </div>
      </form>
    </Shell>
  );
}

/** Confirmation before POST /cancel. 409 shows the "too late" message. */
export function CancelReturnDialog({ record, token, onClose, onDone, onUnauthorized, onConflict }: DialogBase) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // After a 409 the button stays disabled: retrying cannot succeed.
  const [tooLate, setTooLate] = useState(false);
  const busyRef = useRef(false);

  const confirm = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const updated = await returnService.cancelReturn(record.returnId, token);
      onDone(updated, 'Your return request was cancelled.');
    } catch (err) {
      if (errorStatus(err) === 401) { onUnauthorized(); return; }
      setError(returnErrorMessage(err, 'Could not cancel the return. Please try again.', 'cancel'));
      if (errorStatus(err) === 409) { setTooLate(true); onConflict?.(); }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <Shell title="Cancel return request?" eyebrow="Returns" busy={busy} onClose={onClose} labelledBy="return-cancel-title">
      <p className="returns-dialog-text">{CANCEL_CONFIRM_TEXT}</p>
      {error && <div className="auth-error" role="alert">{error}</div>}
      <div className="modal-actions">
        <button className="btn outline" type="button" onClick={onClose} disabled={busy}>Keep return</button>
        <button className="btn orders-cancel-button" type="button" onClick={() => void confirm()} disabled={busy || tooLate}>
          {busy ? <><LoaderCircle size={14} className="orders-spinning" /> Cancelling…</> : 'Yes, cancel return'}
        </button>
      </div>
    </Shell>
  );
}

/** Download the label with the session token; refuses to save something that is not a PDF or image. */
export function useReturnLabelDownload(token: string | null | undefined, onUnauthorized: () => void) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const busyRef = useRef(false);

  const download = async (returnId: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setDownloadingId(returnId);
    setError(null);
    try {
      const blob = await returnService.downloadReturnLabel(returnId, token);
      if (!isLabelFile(blob)) {
        setError({ id: returnId, text: 'The return label could not be opened. Please try again later.' });
        return;
      }
      saveBlob(blob, returnLabelFilename(returnId, blob));
    } catch (err) {
      if (errorStatus(err) === 401) { onUnauthorized(); return; }
      setError({ id: returnId, text: returnErrorMessage(err, 'Could not download the label. Please try again.', 'label') });
    } finally {
      busyRef.current = false;
      setDownloadingId(null);
    }
  };

  return { download, downloadingId, error, clearError: () => setError(null) };
}
