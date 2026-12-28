'use client';

import React, { useRef, useState } from 'react';
import { FileUp, Info, Loader2, Trash2, X } from 'lucide-react';
import { adminReturnService } from '../../../services/admin/admin-return.service';
import {
  ADMIN_RETURN_LIMITS,
  LABEL_ACCEPT,
  adminReturnError,
  formatFileSize,
  parseRefundAmount,
  validateLabelFile,
} from '../../../lib/admin-returns';
import { refundMethodLabel, shortReturnId } from '../../../lib/returns';
import { formatCharge } from '../../../lib/currency';
import type { AdminReturn } from '../../../types/admin-return.types';
import RefundLimitNotice from '../refunds/RefundLimitNotice';
import { useRefundLimit } from '../../../hooks/use-refund-limit';
import { refundLimitError, refundRoleLimitMessage } from '../../../lib/refund-limit';
import { moneyMinor } from '../../../lib/payments';
import { useBodyScrollLock } from '../../../hooks/use-body-scroll-lock';

interface ActionBase {
  record: AdminReturn;
  token: string | null;
  customerName?: string | null;
  onClose: () => void;
  /** The API's updated return and a success message. */
  onDone: (updated: AdminReturn | null, message: string) => void;
  /** 404/409: the caller re-reads the return. */
  onStale: () => void;
}

function Frame({ title, subtitle, busy, onClose, children, footer, wide }: {
  title: string;
  subtitle?: string;
  busy: boolean;
  onClose: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
  wide?: boolean;
}) {
  useBodyScrollLock(true);
  return (
    <div className="modal-backdrop adm-ret-action-backdrop" onClick={() => !busy && onClose()}>
      <div className={`modal combo-form-modal adm-ret-action-modal${wide ? ' is-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="adm-ret-action-title" onClick={(e) => e.stopPropagation()}>
        <div className="combo-modal-head">
          <div>
            <h3 id="adm-ret-action-title">{title}</h3>
            {subtitle && <p className="adm-ret-action-sub">{subtitle}</p>}
          </div>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} disabled={busy} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="combo-modal-body">{children}</div>
        <div className="combo-modal-foot">{footer}</div>
      </div>
    </div>
  );
}

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef(false);
  const run = async (fn: () => Promise<void>, onError: (err: unknown) => void) => {
    if (ref.current) return;
    ref.current = true;
    setBusy(true);
    setError('');
    try { await fn(); } catch (err) { onError(err); } finally { ref.current = false; setBusy(false); }
  };
  return { busy, error, setError, run };
}

const isStale = (err: unknown) => {
  const s = (err as { status?: unknown } | null)?.status;
  return s === 404 || s === 409;
};

/* ---------- Approve / Reject / Receive ---------- */

const DECISION_COPY = {
  approve: {
    title: 'Approve return',
    intro: 'The customer is told by email and can send the items back. Add a label next if you send one.',
    noteLabel: 'Note to the customer (optional)',
    button: 'Approve return',
    done: 'Return approved. The customer has been notified.',
    placeholder: 'e.g. Please pack the items in the original box.',
  },
  reject: {
    title: 'Reject return',
    intro: 'The customer is told by email with your note.',
    noteLabel: 'Reason for rejecting *',
    button: 'Reject return',
    done: 'Return rejected. The customer has been notified.',
    placeholder: 'e.g. The return window had closed when this was requested.',
  },
  receive: {
    title: 'Mark items received',
    intro: 'Inspect the returned products before processing the refund.',
    noteLabel: 'Inspection note (optional)',
    button: 'Mark received',
    done: 'Return marked received. You can now process the refund.',
    placeholder: 'e.g. Both packets sealed and in good condition.',
  },
} as const;

export function ReturnDecisionModal({ kind, record, token, customerName, onClose, onDone, onStale }: ActionBase & { kind: keyof typeof DECISION_COPY }) {
  const copy = DECISION_COPY[kind];
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const { busy, error, setError, run } = useSubmit();

  const submit = () => {
    const text = note.trim();
    if (kind === 'reject' && !text) { setNoteError('Tell the customer why the return is rejected.'); return; }
    if (text.length > ADMIN_RETURN_LIMITS.noteMax) { setNoteError(`Use at most ${ADMIN_RETURN_LIMITS.noteMax} characters.`); return; }
    void run(async () => {
      const payload = text ? { note: text } : {};
      const updated = kind === 'approve'
        ? await adminReturnService.approveReturn(record.returnId, payload, token)
        : kind === 'reject'
          ? await adminReturnService.rejectReturn(record.returnId, payload, token)
          : await adminReturnService.receiveReturn(record.returnId, payload, token);
      onDone(updated, copy.done);
    }, (err) => {
      setError(adminReturnError(err, 'The action failed. Please try again.'));
      if (isStale(err)) onStale();
    });
  };

  return (
    <Frame
      title={copy.title}
      subtitle={`${shortReturnId(record.returnId)}${record.orderNumber ? ` · Order ${record.orderNumber}` : ''}${customerName ? ` · ${customerName}` : ''}`}
      busy={busy}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className={`btn ${kind === 'reject' ? 'adm-ret-danger' : 'primary'}`} onClick={submit} disabled={busy}>
            {busy ? <><Loader2 size={14} className="spin" /> Saving…</> : copy.button}
          </button>
        </>
      )}
    >
      <p className={`combo-form-info${kind === 'receive' ? ' adm-ret-warning' : ''}`}><Info size={13} /> {copy.intro}</p>
      {kind === 'receive' && (
        <p className="combo-hint">Receiving does not change stock. If the items can be sold again, add an inventory adjustment separately.</p>
      )}
      {error && <div className="auth-error combo-form-alert" role="alert">{error}</div>}
      <label className="field">
        {copy.noteLabel}
        <textarea
          rows={3}
          value={note}
          maxLength={ADMIN_RETURN_LIMITS.noteMax}
          onChange={(e) => { setNote(e.target.value); setNoteError(''); }}
          placeholder={copy.placeholder}
          disabled={busy}
          aria-invalid={Boolean(noteError)}
        />
        <span className="combo-hint">{note.length}/{ADMIN_RETURN_LIMITS.noteMax} · shown to the customer</span>
        {noteError && <span className="field-error">{noteError}</span>}
      </label>
    </Frame>
  );
}

/* ---------- Upload label ---------- */

export function UploadReturnLabelModal({ record, token, onClose, onDone, onStale }: ActionBase) {
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [carrier, setCarrier] = useState(record.returnCarrier ?? '');
  const [tracking, setTracking] = useState(record.returnTracking ?? '');
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { busy, error, setError, run } = useSubmit();

  const pick = (next: File | null | undefined) => {
    if (!next) return;
    const problem = validateLabelFile(next);
    setFileError(problem);
    setFile(problem ? null : next);
  };

  const submit = () => {
    if (!file && !carrier.trim() && !tracking.trim()) {
      setError('Add a label file, a carrier or a tracking number.');
      return;
    }
    void run(async () => {
      const updated = await adminReturnService.uploadReturnLabel(record.returnId, { file, carrier, trackingNumber: tracking }, token);
      onDone(updated, file ? 'Return label uploaded. The customer can download it now.' : 'Shipping details saved.');
    }, (err) => {
      setError(adminReturnError(err, 'The label could not be uploaded. Please try again.'));
      if (isStale(err)) onStale();
    });
  };

  return (
    <Frame
      title={record.hasLabel ? 'Replace return label' : 'Upload return label'}
      subtitle={`${shortReturnId(record.returnId)}${record.orderNumber ? ` · Order ${record.orderNumber}` : ''}`}
      busy={busy}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn primary" onClick={submit} disabled={busy}>
            {busy ? <><Loader2 size={14} className="spin" /> Uploading…</> : 'Save label'}
          </button>
        </>
      )}
    >
      <p className="combo-form-info"><Info size={13} /> The customer downloads the label from their return. The file is optional; carrier and tracking can be saved alone.</p>
      {error && <div className="auth-error combo-form-alert" role="alert">{error}</div>}
      <div
        className={`adm-ret-drop${dragging ? ' is-dragging' : ''}${file ? ' has-file' : ''}`}
        onDragOver={(e) => { e.preventDefault(); if (!busy) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); if (!busy) pick(e.dataTransfer.files?.[0]); }}
      >
        {file ? (
          <div className="adm-ret-file">
            <FileUp size={18} />
            <span><b>{file.name}</b><small>{formatFileSize(file.size)}</small></span>
            <button type="button" className="icon-btn" onClick={() => { setFile(null); if (inputRef.current) inputRef.current.value = ''; }} disabled={busy} aria-label="Remove file"><Trash2 size={14} /></button>
          </div>
        ) : (
          <>
            <FileUp size={22} />
            <p>Drag a label here, or <button type="button" className="adm-ret-browse" onClick={() => inputRef.current?.click()} disabled={busy}>browse</button></p>
            <small>PDF, JPEG, PNG or WebP · up to 5 MB{record.hasLabel ? ' · replaces the current label' : ''}</small>
          </>
        )}
        <input ref={inputRef} type="file" accept={LABEL_ACCEPT} hidden onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      {fileError && <span className="field-error">{fileError}</span>}
      <div className="combo-grid">
        <label className="field">
          Carrier
          <input value={carrier} maxLength={ADMIN_RETURN_LIMITS.carrierMax} onChange={(e) => setCarrier(e.target.value)} placeholder="e.g. USPS" disabled={busy} />
        </label>
        <label className="field">
          Tracking number
          <input value={tracking} maxLength={ADMIN_RETURN_LIMITS.trackingMax} onChange={(e) => setTracking(e.target.value)} placeholder="e.g. 9400111899223197428490" disabled={busy} />
        </label>
      </div>
    </Frame>
  );
}

/* ---------- Refund ---------- */

export function RefundReturnModal({ record, token, customerName, onClose, onDone, onStale }: ActionBase) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [fieldError, setFieldError] = useState('');
  const { busy, error, setError, run } = useSubmit();
  // One refund per opened dialog, even if the response is slow to arrive.
  const doneRef = useRef(false);
  const roleLimit = useRefundLimit(true);
  const limitReady = roleLimit.status === 'ready';
  const denied = roleLimit.status === 'denied';
  // An empty amount refunds the expected amount, so that is what the limit is checked against.
  const entered = parseRefundAmount(amount);
  const refundMinor = entered.amount !== undefined
    ? Math.round(entered.amount * 100)
    : !amount.trim() && record.expectedRefund ? moneyMinor(record.expectedRefund) : null;
  const limitError = refundLimitError(refundMinor, record.expectedRefund?.currency || 'USD', roleLimit.limit);

  const submit = () => {
    if (doneRef.current || !limitReady || limitError) return;
    const parsed = parseRefundAmount(amount);
    if (parsed.error) { setFieldError(parsed.error); return; }
    if (note.trim().length > ADMIN_RETURN_LIMITS.noteMax) { setFieldError(`The note can be at most ${ADMIN_RETURN_LIMITS.noteMax} characters.`); return; }
    void run(async () => {
      const updated = await adminReturnService.refundReturn(record.returnId, { amount: parsed.amount, note }, token);
      doneRef.current = true;
      const paid = updated?.refunded ? formatCharge(updated.refunded) : '';
      onDone(updated, `Refund processed${paid ? `: ${paid}` : ''}${updated?.refundMethod ? ` to ${refundMethodLabel(updated.refundMethod).toLowerCase()}` : ''}.`);
    }, (err) => {
      setError(adminReturnError(err, 'The refund could not be processed. Please try again.'));
      // The limit shown did not match the server's, so read it again.
      if (refundRoleLimitMessage(err)) roleLimit.reload();
      if (isStale(err)) onStale();
    });
  };

  const expected = record.expectedRefund ? formatCharge(record.expectedRefund) : '—';

  return (
    <Frame
      title="Process refund"
      subtitle={`${shortReturnId(record.returnId)}${record.orderNumber ? ` · Order ${record.orderNumber}` : ''}`}
      busy={busy}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>{denied ? 'Close' : 'Cancel'}</button>
          {!denied && <button type="button" className="btn primary" onClick={submit} disabled={busy || !limitReady || Boolean(limitError)}>
            {busy ? <><Loader2 size={14} className="spin" /> Refunding…</> : `Refund ${amount.trim() ? `$${amount.trim().replace(/^\$/, '')}` : expected}`}
          </button>}
        </>
      )}
    >
      <dl className="combo-details-grid adm-ret-refund-facts">
        <div><dt>Order</dt><dd>{record.orderNumber || '—'}</dd></div>
        <div><dt>Customer</dt><dd>{customerName || '—'}</dd></div>
        <div><dt>Refund method</dt><dd>{refundMethodLabel(record.refundMethod) || 'Original payment (PayPal)'}</dd></div>
        <div><dt>Items value</dt><dd>{record.itemsValue ? formatCharge(record.itemsValue) : '—'}</dd></div>
        <div><dt>Return shipping fee</dt><dd>{record.returnShippingFee ? formatCharge(record.returnShippingFee) : '—'}</dd></div>
        <div><dt>Restocking fee</dt><dd>{record.restockingFee ? formatCharge(record.restockingFee) : '—'}</dd></div>
        <div className="is-strong"><dt>Expected refund</dt><dd className="combo-strong">{expected}</dd></div>
      </dl>
      <p className="combo-form-info"><Info size={13} /> The store refunds by the customer’s chosen method. Leave the amount empty to refund the expected amount.</p>
      {error && <div className="auth-error combo-form-alert" role="alert">{error}</div>}
      <RefundLimitNotice state={roleLimit} />
      {!denied && <div className="combo-grid">
        <label className="field">
          Refund amount (optional)
          <span className="combo-affix">
            <span>$</span>
            <input inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value.replace(/[^\d.]/g, '').slice(0, 10)); setFieldError(''); setError(''); }} placeholder={record.expectedRefund?.amount ? String(record.expectedRefund.amount) : ''} disabled={busy} aria-invalid={Boolean(fieldError || limitError)} />
          </span>
        </label>
        <label className="field span-2">
          Note to the customer (optional)
          <textarea rows={2} value={note} maxLength={ADMIN_RETURN_LIMITS.noteMax} onChange={(e) => setNote(e.target.value)} disabled={busy} placeholder="e.g. Refunded after inspection." />
        </label>
      </div>}
      {(fieldError || limitError) && <span className="field-error" role="alert">{fieldError || limitError}</span>}
    </Frame>
  );
}
