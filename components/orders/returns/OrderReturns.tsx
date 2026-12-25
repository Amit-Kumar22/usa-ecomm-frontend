'use client';

import React, { type FormEvent, useMemo, useRef, useState } from 'react';
import { CheckCircle2, FileDown, Package, RotateCcw, X } from 'lucide-react';
import { useCurrency } from '../../../context/CurrencyContext';
import { checkoutErrorStatus } from '../../../services/checkout.service';
import { returnService } from '../../../services/return.service';
import type { OrderItem } from '../../../types/order.types';
import type {
  ReturnEligibility,
  ReturnReason,
  ReturnRefundMethod,
  ReturnRequestRecord,
} from '../../../types/return.types';

export const RETURN_REASONS: { value: ReturnReason; label: string }[] = [
  { value: 'CHANGED_MIND', label: 'Changed my mind' },
  { value: 'DOES_NOT_FIT', label: 'Does not fit' },
  { value: 'NOT_AS_DESCRIBED', label: 'Not as described' },
  { value: 'QUALITY', label: 'Quality problem' },
  { value: 'OTHER', label: 'Other' },
];

const STATUS_LABELS: Record<string, { label: string; hint: string; tone: string }> = {
  REQUESTED: { label: 'Requested', hint: 'We are reviewing your request.', tone: 'saffron' },
  APPROVED: { label: 'Approved', hint: 'Please send the items back, then tell us they are on their way.', tone: 'blue' },
  SHIPPED_BACK: { label: 'Sent back', hint: 'We will check the items when they arrive.', tone: 'blue' },
  RECEIVED: { label: 'Received', hint: 'Your refund is being prepared.', tone: 'blue' },
  REFUNDED: { label: 'Refunded', hint: '', tone: 'green' },
  REJECTED: { label: 'Rejected', hint: '', tone: 'red' },
  CANCELLED: { label: 'Cancelled', hint: '', tone: '' },
};

function reasonLabel(value?: string | null): string {
  return RETURN_REASONS.find((reason) => reason.value === value)?.label || (value ? value.replace(/_/g, ' ').toLowerCase() : '');
}

function returnErrorMessage(error: unknown, fallback: string): string {
  const status = checkoutErrorStatus(error);
  const message = error instanceof Error ? error.message : '';
  if (status === 404) return 'This order or return is not available to your account.';
  if (status === 409) return 'This return has already moved on, so it can no longer be changed. The latest status is shown.';
  return message || fallback;
}

function formatShortDate(value?: string | null, withTime = false): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date);
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  try {
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function labelExtension(type: string): string {
  if (type.includes('pdf')) return 'pdf';
  if (type.includes('png')) return 'png';
  if (type.includes('jpeg') || type.includes('jpg')) return 'jpg';
  if (type.includes('webp')) return 'webp';
  return 'pdf';
}

interface ReturnLine {
  key: string;
  itemId: string | null;
  name: string;
  variantName: string;
  imageUrl?: string;
  max: number;
  returnable: boolean;
  note: string;
}

/** Joins the eligibility lines to the order items (by variantId) for names and images. */
function buildReturnLines(
  eligibility: ReturnEligibility | null,
  items: OrderItem[],
  images: Record<string, string>,
): ReturnLine[] {
  return (eligibility?.items ?? []).map((line, index) => {
    const orderItem = items.find((item) => item.variantId && item.variantId === line.variantId);
    const orderItemId = orderItem ? (orderItem as OrderItem & { itemId?: unknown }).itemId : undefined;
    const itemId = typeof line.itemId === 'string' && line.itemId
      ? line.itemId
      : typeof orderItemId === 'string' && orderItemId ? orderItemId : null;
    const units = Number.isInteger(line.quantity) && Number(line.quantity) > 0 ? Number(line.quantity) : 0;
    const ordered = Number(orderItem?.quantity);
    const max = Number.isInteger(ordered) && ordered > 0 ? Math.min(units, ordered) : units;
    const returnable = line.returnable !== false && max > 0;
    return {
      key: itemId || `${line.variantId || 'item'}-${index}`,
      itemId,
      name: line.productName || orderItem?.productName || 'Product',
      variantName: line.variantName || orderItem?.variantName || '',
      imageUrl: orderItem?.productId ? images[orderItem.productId] : undefined,
      max,
      returnable,
      note: returnable ? '' : line.reason || 'This item cannot be returned.',
    };
  });
}

export function ReturnRequestModal({
  orderId,
  eligibility,
  items,
  images,
  token,
  onClose,
  onSubmitted,
  onUnauthorized,
}: {
  orderId: string;
  eligibility: ReturnEligibility | null;
  items: OrderItem[];
  images: Record<string, string>;
  token: string | null | undefined;
  onClose: () => void;
  onSubmitted: (record: ReturnRequestRecord) => void;
  onUnauthorized: () => void;
}) {
  const { format } = useCurrency();
  const lines = useMemo(() => buildReturnLines(eligibility, items, images), [eligibility, items, images]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [reason, setReason] = useState<ReturnReason | ''>('');
  const [comment, setComment] = useState('');
  const [refundMethod, setRefundMethod] = useState<ReturnRefundMethod>('ORIGINAL');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const submittingRef = useRef(false);

  const rules = eligibility?.rules;
  const storeCreditAllowed = rules?.storeCreditAllowed === true;
  const selected = lines.filter((line) => line.returnable && line.itemId && (quantities[line.key] ?? 0) > 0);
  const missingIds = lines.some((line) => line.returnable && !line.itemId);
  const restockingFee = Number(rules?.restockingFeePercent) || 0;
  const returnShippingFee = rules?.customerPaysReturnShipping && rules.returnShippingFee
    && Number(rules.returnShippingFee.amountMinor ?? rules.returnShippingFee.amount) > 0
    ? format(rules.returnShippingFee)
    : '';

  function setQuantity(line: ReturnLine, value: number) {
    const next = Math.max(0, Math.min(line.max, Math.floor(value) || 0));
    setQuantities((current) => ({ ...current, [line.key]: next }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    if (!selected.length) {
      setError('Choose at least one item to return.');
      return;
    }
    if (!reason) {
      setError('Choose a reason for the return.');
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const record = await returnService.create({
        orderId,
        items: selected.map((line) => ({ itemId: line.itemId as string, quantity: quantities[line.key] })),
        reason,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
        ...(storeCreditAllowed ? { refundMethod } : {}),
      }, token);
      onSubmitted(record);
    } catch (requestError) {
      if (checkoutErrorStatus(requestError) === 401) {
        onUnauthorized();
        return;
      }
      setError(returnErrorMessage(requestError, 'Your return could not be requested. Please try again.'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !submitting) onClose();
    }}>
      <section className="modal orders-cancel-modal orders-return-modal" role="dialog" aria-modal="true" aria-labelledby="return-items-title">
        <button className="orders-modal-close" type="button" aria-label="Close dialog" onClick={onClose} disabled={submitting}>
          <X size={18} />
        </button>
        <p className="orders-eyebrow">Returns</p>
        <h2 id="return-items-title">Return items</h2>
        <ul className="orders-return-rules">
          {eligibility?.deadline && <li>Request by <b>{formatShortDate(eligibility.deadline, true)}</b>.</li>}
          {restockingFee > 0 && <li>A restocking fee of {restockingFee}% is taken from the refund.</li>}
          {returnShippingFee && <li>Return shipping of {returnShippingFee} is taken from the refund.</li>}
          {rules?.customerPaysReturnShipping && !returnShippingFee && <li>You pay for return shipping.</li>}
          {rules?.instructions && <li>{rules.instructions}</li>}
        </ul>

        <form onSubmit={submit}>
          <fieldset className="orders-return-lines" disabled={submitting}>
            <legend className="orders-reason-label">Items to return</legend>
            {lines.length === 0 && <p className="orders-muted-note">No items in this order can be returned.</p>}
            {lines.map((line) => {
              const quantity = quantities[line.key] ?? 0;
              const usable = line.returnable && Boolean(line.itemId);
              return (
                <div className={`orders-return-line ${usable ? '' : 'is-disabled'}`} key={line.key}>
                  <label className="orders-return-line-main">
                    <input
                      type="checkbox"
                      checked={quantity > 0}
                      disabled={!usable}
                      onChange={(event) => setQuantity(line, event.target.checked ? 1 : 0)}
                    />
                    <span className="orders-return-thumb" aria-hidden="true">
                      {line.imageUrl ? <img src={line.imageUrl} alt="" /> : <Package size={16} />}
                    </span>
                    <span className="orders-return-name">
                      <strong>{line.name}</strong>
                      <small>
                        {[line.variantName, usable ? `Up to ${line.max}` : line.note].filter(Boolean).join(' · ')}
                      </small>
                    </span>
                  </label>
                  {usable && quantity > 0 && line.max > 1 && (
                    <div className="orders-return-qty" role="group" aria-label={`Units of ${line.name} to return`}>
                      <button type="button" onClick={() => setQuantity(line, quantity - 1)} disabled={quantity <= 1} aria-label="Fewer">−</button>
                      <span aria-live="polite">{quantity}</span>
                      <button type="button" onClick={() => setQuantity(line, quantity + 1)} disabled={quantity >= line.max} aria-label="More">+</button>
                    </div>
                  )}
                </div>
              );
            })}
          </fieldset>

          <label className="orders-reason-label" htmlFor="return-reason">Reason</label>
          <select
            id="return-reason"
            className="orders-return-select"
            value={reason}
            onChange={(event) => setReason(event.target.value as ReturnReason)}
            required
            disabled={submitting}
          >
            <option value="" disabled>Choose a reason</option>
            {RETURN_REASONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>

          <label className="orders-reason-label" htmlFor="return-comment">Comment (optional)</label>
          <textarea
            id="return-comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Anything we should know?"
            disabled={submitting}
          />

          {storeCreditAllowed && (
            <fieldset className="orders-return-refund" disabled={submitting}>
              <legend className="orders-reason-label">Refund to</legend>
              <label><input type="radio" name="refund-method" checked={refundMethod === 'ORIGINAL'} onChange={() => setRefundMethod('ORIGINAL')} /> Original payment (PayPal)</label>
              <label><input type="radio" name="refund-method" checked={refundMethod === 'STORE_CREDIT'} onChange={() => setRefundMethod('STORE_CREDIT')} /> Store credit</label>
            </fieldset>
          )}

          {missingIds && (
            <p className="orders-muted-note" role="note">
              Some items can&apos;t be selected because the store didn&apos;t send their order line reference. Please contact support to return them.
            </p>
          )}
          {error && <div className="auth-error" role="alert">{error}</div>}
          <div className="modal-actions">
            <button className="btn outline" type="button" onClick={onClose} disabled={submitting}>Close</button>
            <button className="btn primary" type="submit" disabled={submitting || !selected.length || !reason}>
              {submitting ? 'Sending…' : 'Request return'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function ReturnCard({
  record,
  items,
  token,
  onChanged,
  onUnauthorized,
}: {
  record: ReturnRequestRecord;
  items: OrderItem[];
  token: string | null | undefined;
  onChanged: (message: string) => void;
  onUnauthorized: () => void;
}) {
  const { format } = useCurrency();
  const [busy, setBusy] = useState<'' | 'cancel' | 'shipped' | 'label'>('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [shippedOpen, setShippedOpen] = useState(false);
  const [carrier, setCarrier] = useState('');
  const [tracking, setTracking] = useState('');
  const [error, setError] = useState('');
  const busyRef = useRef(false);

  const status = String(record.status || '').toUpperCase();
  const meta = STATUS_LABELS[status] || { label: status ? status.replace(/_/g, ' ').toLowerCase() : 'Unknown', hint: '', tone: '' };
  const canCancel = status === 'REQUESTED' || status === 'APPROVED';
  const canMarkShipped = status === 'APPROVED';
  const refund = record.refunded && Number(record.refunded.amountMinor ?? record.refunded.amount) > 0 ? record.refunded : null;

  async function act(kind: 'cancel' | 'shipped' | 'label', run: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(kind);
    setError('');
    try {
      await run();
    } catch (actionError) {
      if (checkoutErrorStatus(actionError) === 401) {
        onUnauthorized();
        return;
      }
      setError(kind === 'label' && checkoutErrorStatus(actionError) === 404
        ? 'The return label is not ready yet.'
        : returnErrorMessage(actionError, 'That did not work. Please try again.'));
      if (checkoutErrorStatus(actionError) === 409) onChanged('');
    } finally {
      busyRef.current = false;
      setBusy('');
    }
  }

  return (
    <article className="orders-return-card">
      <div className="orders-return-card-head">
        <div>
          <strong>Return requested {formatShortDate(record.createdAt)}</strong>
          {record.reason && <span className="muted"> · {reasonLabel(record.reason)}</span>}
        </div>
        <span className={`badge ${meta.tone}`}>{meta.label}</span>
      </div>
      {meta.hint && <p className="orders-return-hint">{meta.hint}</p>}
      <ul className="orders-return-items">
        {(record.items ?? []).map((line, index) => {
          const item = items.find((entry) => entry.variantId && entry.variantId === line.variantId);
          return (
            <li key={`${line.variantId || 'item'}-${index}`}>
              {item?.productName || 'Item'}{item?.variantName ? ` (${item.variantName})` : ''} × {line.quantity ?? '—'}
            </li>
          );
        })}
      </ul>
      <dl className="orders-return-facts">
        {refund ? (
          <div><dt>Refunded</dt><dd>{format(refund)}{record.refundedAt ? ` · ${formatShortDate(record.refundedAt)}` : ''}</dd></div>
        ) : record.expectedRefund ? (
          <div><dt>Expected refund</dt><dd>{format(record.expectedRefund)}</dd></div>
        ) : null}
        {record.refundMethod && <div><dt>Refund to</dt><dd>{record.refundMethod === 'STORE_CREDIT' ? 'Store credit' : 'Original payment'}</dd></div>}
        {record.returnTracking && <div><dt>Tracking</dt><dd>{[record.returnCarrier, record.returnTracking].filter(Boolean).join(' · ')}</dd></div>}
      </dl>
      {record.staffNote && <p className="orders-return-hint">Note from us: {record.staffNote}</p>}

      {(canCancel || canMarkShipped || record.hasLabel) && (
        <div className="orders-return-actions">
          {record.hasLabel && (
            <button className="btn outline" type="button" disabled={Boolean(busy)} onClick={() => void act('label', async () => {
              const blob = await returnService.downloadLabel(record.returnId, token);
              saveBlob(blob, `Return-label-${(record.orderNumber || record.returnId).replace(/[^A-Za-z0-9_-]/g, '-')}.${labelExtension(blob.type)}`);
            })}>
              <FileDown size={14} /> {busy === 'label' ? 'Downloading…' : 'Return label'}
            </button>
          )}
          {canMarkShipped && !shippedOpen && (
            <button className="btn outline" type="button" disabled={Boolean(busy)} onClick={() => setShippedOpen(true)}>
              I&apos;ve sent it back
            </button>
          )}
          {canCancel && !confirmCancel && (
            <button className="btn outline orders-return-cancel" type="button" disabled={Boolean(busy)} onClick={() => setConfirmCancel(true)}>
              Cancel return
            </button>
          )}
        </div>
      )}

      {confirmCancel && (
        <div className="orders-return-confirm" role="group" aria-label="Confirm cancelling this return">
          <span>Cancel this return request?</span>
          <button className="btn outline" type="button" disabled={Boolean(busy)} onClick={() => setConfirmCancel(false)}>Keep it</button>
          <button className="btn orders-cancel-button" type="button" disabled={Boolean(busy)} onClick={() => void act('cancel', async () => {
            await returnService.cancel(record.returnId, token);
            setConfirmCancel(false);
            onChanged('Your return request was cancelled.');
          })}>
            {busy === 'cancel' ? 'Cancelling…' : 'Yes, cancel'}
          </button>
        </div>
      )}

      {shippedOpen && canMarkShipped && (
        <form className="orders-return-shipped" onSubmit={(event) => {
          event.preventDefault();
          void act('shipped', async () => {
            await returnService.markShipped(record.returnId, {
              ...(carrier.trim() ? { carrier: carrier.trim() } : {}),
              ...(tracking.trim() ? { trackingNumber: tracking.trim() } : {}),
            }, token);
            setShippedOpen(false);
            onChanged('Thanks, we have noted that the items are on their way back.');
          });
        }}>
          <input value={carrier} onChange={(event) => setCarrier(event.target.value)} placeholder="Carrier (optional)" maxLength={100} aria-label="Carrier" disabled={Boolean(busy)} />
          <input value={tracking} onChange={(event) => setTracking(event.target.value)} placeholder="Tracking number (optional)" maxLength={100} aria-label="Tracking number" disabled={Boolean(busy)} />
          <div className="orders-return-shipped-actions">
            <button className="btn outline" type="button" onClick={() => setShippedOpen(false)} disabled={Boolean(busy)}>Back</button>
            <button className="btn primary" type="submit" disabled={Boolean(busy)}>{busy === 'shipped' ? 'Saving…' : 'Save'}</button>
          </div>
        </form>
      )}
      {error && <div className="auth-error" role="alert">{error}</div>}
    </article>
  );
}

export function OrderReturnsSection({
  returns,
  items,
  token,
  notice,
  onChanged,
  onUnauthorized,
}: {
  returns: ReturnRequestRecord[];
  items: OrderItem[];
  token: string | null | undefined;
  notice: string;
  onChanged: (message: string) => void;
  onUnauthorized: () => void;
}) {
  if (!returns.length && !notice) return null;
  return (
    <section className="account-card orders-section orders-returns-section">
      <div className="orders-section-heading"><RotateCcw size={15} /><h2>Returns</h2></div>
      {notice && <div className="orders-success-note" role="status"><CheckCircle2 size={15} /> {notice}</div>}
      <div className="orders-returns-list">
        {returns.map((record) => (
          <ReturnCard
            key={record.returnId}
            record={record}
            items={items}
            token={token}
            onChanged={onChanged}
            onUnauthorized={onUnauthorized}
          />
        ))}
      </div>
    </section>
  );
}
