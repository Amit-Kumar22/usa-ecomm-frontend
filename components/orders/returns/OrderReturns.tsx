'use client';

import React, { type FormEvent, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, ChevronRight, FileDown, Info, LoaderCircle, Package, RotateCcw, Truck, X } from 'lucide-react';
import { useCurrency } from '../../../context/CurrencyContext';
import { returnService } from '../../../services/return.service';
import { errorStatus } from '../../../lib/issues';
import { returnLineName, returnLineProduct } from '../../../lib/return-orders';
import {
  RETURN_LIMITS,
  RETURN_REASONS,
  canCancelReturn,
  canMarkReturnShipped,
  eligibleUnits,
  estimateRefund,
  formatReturnDate,
  hasAmount,
  moneyFromMinor,
  reasonLabel,
  refundMethodLabel,
  returnErrorMessage,
  returnFeeMessage,
  returnStatusInfo,
  unitValueMinor,
} from '../../../lib/returns';
import { CancelReturnDialog, ShipReturnDialog, useReturnLabelDownload } from '../../returns/ReturnActionDialogs';
import type { OrderItem } from '../../../types/order.types';
import type {
  ReturnEligibility,
  ReturnReason,
  ReturnRefundMethod,
  ReturnRequestRecord,
} from '../../../types/return.types';

interface ReturnLine {
  key: string;
  itemId: string | null;
  name: string;
  variantName: string;
  imageUrl?: string;
  orderItem?: OrderItem;
  ordered: number;
  max: number;
  returnable: boolean;
  note: string;
}

/**
 * Joins the eligibility lines to the order items (by variantId) for names, images and prices.
 * The order line's itemId is read from the eligibility line, else from the order item, when the
 * backend sends it (the published schemas do not list it; see the implementation report).
 */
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
    const units = eligibleUnits(line);
    const ordered = Number(orderItem?.quantity);
    const max = Number.isInteger(ordered) && ordered > 0 ? Math.min(units, ordered) : units;
    const returnable = line.returnable !== false && max > 0;
    return {
      key: itemId || `${line.variantId || 'item'}-${index}`,
      itemId,
      name: line.productName || orderItem?.productName || 'Product',
      variantName: line.variantName || orderItem?.variantName || '',
      imageUrl: orderItem?.productId ? images[orderItem.productId] : undefined,
      orderItem,
      ordered: Number.isInteger(ordered) && ordered > 0 ? ordered : units,
      max,
      returnable,
      note: returnable ? '' : line.reason || 'This item cannot be returned.',
    };
  });
}

export function ReturnRequestModal({
  orderId,
  orderNumber,
  eligibility,
  items,
  images,
  token,
  issueHref,
  onClose,
  onSubmitted,
  onUnauthorized,
}: {
  orderId: string;
  orderNumber?: string | null;
  eligibility: ReturnEligibility | null;
  items: OrderItem[];
  images: Record<string, string>;
  token: string | null | undefined;
  /** Report-a-problem page for this order: damaged, wrong or missing items go there. */
  issueHref?: string;
  onClose: () => void;
  onSubmitted: (record: ReturnRequestRecord) => void;
  onUnauthorized: () => void;
}) {
  const { format, formatCharge } = useCurrency();
  const lines = useMemo(() => buildReturnLines(eligibility, items, images), [eligibility, items, images]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [reason, setReason] = useState<ReturnReason | ''>('');
  const [comment, setComment] = useState('');
  const [refundMethod, setRefundMethod] = useState<ReturnRefundMethod>('ORIGINAL');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ items?: string; reason?: string; comment?: string }>({});
  const submittingRef = useRef(false);
  // One request per opened form: a second click (or a retry after success) cannot create another return.
  const submittedRef = useRef(false);

  const rules = eligibility?.rules;
  const storeCreditAllowed = rules?.storeCreditAllowed === true;
  const selected = lines.filter((line) => line.returnable && line.itemId && (quantities[line.key] ?? 0) > 0);
  const missingIds = lines.some((line) => line.returnable && !line.itemId);
  const estimate = estimateRefund(selected.map((line) => ({ item: line.orderItem, quantity: quantities[line.key] })), rules);

  function setQuantity(line: ReturnLine, value: number) {
    const next = Math.max(0, Math.min(line.max, Math.floor(value) || 0));
    setQuantities((current) => ({ ...current, [line.key]: next }));
    setFieldErrors((current) => ({ ...current, items: undefined }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current || submittedRef.current) return;
    const nextErrors: typeof fieldErrors = {};
    if (!selected.length) nextErrors.items = 'Choose at least one item to return.';
    if (selected.some((line) => (quantities[line.key] ?? 0) > line.max)) nextErrors.items = 'One of the quantities is more than you can return.';
    if (!reason) nextErrors.reason = 'Choose a reason for the return.';
    if (comment.trim().length > RETURN_LIMITS.commentMax) nextErrors.comment = `Use at most ${RETURN_LIMITS.commentMax} characters.`;
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !reason) {
      setError('');
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const record = await returnService.createReturn({
        orderId,
        items: selected.map((line) => ({ itemId: line.itemId as string, quantity: quantities[line.key] })),
        reason,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
        refundMethod: storeCreditAllowed ? refundMethod : 'ORIGINAL',
      }, token);
      submittedRef.current = true;
      onSubmitted(record);
    } catch (requestError) {
      if (errorStatus(requestError) === 401) {
        onUnauthorized();
        return;
      }
      setError(returnErrorMessage(requestError, 'Your return could not be requested. Please try again.', 'create'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop returns-dialog-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !submitting) onClose();
    }}>
      <section className="modal orders-cancel-modal orders-return-modal" role="dialog" aria-modal="true" aria-labelledby="return-items-title">
        <button className="orders-modal-close" type="button" aria-label="Close dialog" onClick={onClose} disabled={submitting}>
          <X size={18} />
        </button>
        <p className="orders-eyebrow">Returns{orderNumber ? ` · Order ${orderNumber}` : ''}</p>
        <h2 id="return-items-title">Return items</h2>
        <ul className="orders-return-rules">
          {eligibility?.deadline && <li>Request by <b>{formatReturnDate(eligibility.deadline, true)}</b>.</li>}
          {rules?.instructions && <li>{rules.instructions}</li>}
        </ul>

        {issueHref && (
          <p className="returns-issue-hint">
            <AlertTriangle size={14} aria-hidden="true" />
            <span>Item damaged, wrong, missing, or need a different size? <Link href={issueHref}>Report a problem</Link> instead. It’s faster and free.</span>
          </p>
        )}

        <form onSubmit={submit} noValidate>
          <fieldset className="orders-return-lines" disabled={submitting}>
            <legend className="orders-reason-label">Items to return</legend>
            {lines.length === 0 && <p className="orders-muted-note">No items in this order can be returned.</p>}
            {lines.map((line) => {
              const quantity = quantities[line.key] ?? 0;
              const usable = line.returnable && Boolean(line.itemId);
              const unit = unitValueMinor(line.orderItem);
              const currency = line.orderItem?.netAmount?.currency || line.orderItem?.unitPrice?.currency || 'USD';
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
                        {[
                          line.variantName,
                          `Ordered ${line.ordered}`,
                          unit !== null ? `${format(moneyFromMinor(unit, currency))} each` : '',
                          usable ? `Return up to ${line.max}` : line.note,
                        ].filter(Boolean).join(' · ')}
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
            {fieldErrors.items && <span className="field-error" role="alert">{fieldErrors.items}</span>}
          </fieldset>

          <label className="orders-reason-label" htmlFor="return-reason">Reason *</label>
          <select
            id="return-reason"
            className="orders-return-select"
            value={reason}
            onChange={(event) => { setReason(event.target.value as ReturnReason); setFieldErrors((c) => ({ ...c, reason: undefined })); }}
            required
            disabled={submitting}
            aria-invalid={Boolean(fieldErrors.reason)}
          >
            <option value="" disabled>Choose a reason</option>
            {RETURN_REASONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          {fieldErrors.reason && <span className="field-error" role="alert">{fieldErrors.reason}</span>}

          <label className="orders-reason-label" htmlFor="return-comment">Comment (optional)</label>
          <textarea
            id="return-comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={RETURN_LIMITS.commentMax}
            rows={3}
            placeholder="Anything we should know?"
            disabled={submitting}
          />
          {fieldErrors.comment && <span className="field-error" role="alert">{fieldErrors.comment}</span>}

          <fieldset className="orders-return-refund" disabled={submitting}>
            <legend className="orders-reason-label">Refund to</legend>
            <label><input type="radio" name="refund-method" checked={refundMethod === 'ORIGINAL' || !storeCreditAllowed} onChange={() => setRefundMethod('ORIGINAL')} /> Original payment (PayPal)</label>
            {storeCreditAllowed && (
              <label><input type="radio" name="refund-method" checked={refundMethod === 'STORE_CREDIT'} onChange={() => setRefundMethod('STORE_CREDIT')} /> Store credit</label>
            )}
          </fieldset>

          <div className="returns-fee-box" role="note">
            <p><Info size={14} aria-hidden="true" /> {returnFeeMessage(rules, formatCharge)}</p>
            {estimate && (
              <dl>
                <div><dt>Items</dt><dd>{format(estimate.value)}</dd></div>
                {hasAmount(estimate.restocking) && <div><dt>Restocking fee ({Number(rules?.restockingFeePercent) || 0}%)</dt><dd>−{format(estimate.restocking)}</dd></div>}
                {estimate.shipping && <div><dt>Return shipping</dt><dd>−{format(estimate.shipping)}</dd></div>}
                <div className="is-total"><dt>Estimated refund</dt><dd>{format(estimate.refund)}</dd></div>
              </dl>
            )}
            {estimate && <small>An estimate. Sales tax and the final amount are confirmed when we approve your return.</small>}
          </div>

          {missingIds && (
            <p className="orders-muted-note" role="note">
              Some items can&apos;t be selected because the store didn&apos;t send their order line reference. Please contact support to return them.
            </p>
          )}
          {error && <div className="auth-error" role="alert">{error}</div>}
          <div className="modal-actions">
            <button className="btn outline" type="button" onClick={onClose} disabled={submitting}>Close</button>
            <button className="btn primary" type="submit" disabled={submitting || lines.every((line) => !line.returnable || !line.itemId)}>
              {submitting ? <><LoaderCircle size={14} className="orders-spinning" /> Sending…</> : 'Request return'}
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
  const [dialog, setDialog] = useState<'' | 'cancel' | 'shipped'>('');
  const label = useReturnLabelDownload(token, onUnauthorized);

  const meta = returnStatusInfo(record.status);
  const canCancel = canCancelReturn(record);
  const canShip = canMarkReturnShipped(record);
  const refund = hasAmount(record.refunded) ? record.refunded : null;
  const detailsHref = `/account/returns/${encodeURIComponent(record.returnId)}`;

  return (
    <article className="orders-return-card">
      <div className="orders-return-card-head">
        <div>
          <strong>Return requested {formatReturnDate(record.createdAt)}</strong>
          {record.reason && <span className="muted"> · {reasonLabel(record.reason)}</span>}
        </div>
        <span className={`badge ${meta.tone}`}>{meta.label}</span>
      </div>
      {meta.hint && <p className="orders-return-hint">{meta.hint}</p>}
      <ul className="orders-return-items">
        {(record.items ?? []).map((line, index) => {
          const product = returnLineProduct(line, items);
          return (
            <li key={`${line.variantId || 'item'}-${index}`}>
              {returnLineName(product)}{product.variant ? ` (${product.variant})` : ''} × {line.quantity ?? '—'}
            </li>
          );
        })}
      </ul>
      <dl className="orders-return-facts">
        {refund ? (
          <div><dt>Refunded</dt><dd>{format(refund)}{record.refundedAt ? ` · ${formatReturnDate(record.refundedAt)}` : ''}</dd></div>
        ) : record.expectedRefund ? (
          <div><dt>Expected refund</dt><dd>{format(record.expectedRefund)}</dd></div>
        ) : null}
        {record.refundMethod && <div><dt>Refund to</dt><dd>{refundMethodLabel(record.refundMethod)}</dd></div>}
        {record.returnTracking && <div><dt>Tracking</dt><dd>{[record.returnCarrier, record.returnTracking].filter(Boolean).join(' · ')}</dd></div>}
      </dl>
      {record.staffNote && <p className="orders-return-hint">Note from us: {record.staffNote}</p>}

      <div className="orders-return-actions">
        <Link className="btn outline" href={detailsHref}>View details <ChevronRight size={13} /></Link>
        {record.hasLabel === true && (
          <button className="btn outline" type="button" disabled={Boolean(label.downloadingId)} onClick={() => void label.download(record.returnId)}>
            <FileDown size={14} /> {label.downloadingId === record.returnId ? 'Downloading…' : 'Download label'}
          </button>
        )}
        {canShip && (
          <button className="btn outline" type="button" onClick={() => setDialog('shipped')}>
            <Truck size={14} /> I&apos;ve shipped the items
          </button>
        )}
        {canCancel && (
          <button className="btn outline orders-return-cancel" type="button" onClick={() => setDialog('cancel')}>
            Cancel return
          </button>
        )}
      </div>
      {label.error?.id === record.returnId && <div className="auth-error" role="alert">{label.error.text}</div>}

      {dialog === 'shipped' && (
        <ShipReturnDialog
          record={record}
          token={token}
          onClose={() => setDialog('')}
          onUnauthorized={onUnauthorized}
          onConflict={() => onChanged('')}
          onDone={(_, message) => { setDialog(''); onChanged(message); }}
        />
      )}
      {dialog === 'cancel' && (
        <CancelReturnDialog
          record={record}
          token={token}
          onClose={() => setDialog('')}
          onUnauthorized={onUnauthorized}
          onConflict={() => onChanged('')}
          onDone={(_, message) => { setDialog(''); onChanged(message); }}
        />
      )}
    </article>
  );
}

export function OrderReturnsSection({
  returns,
  items,
  token,
  notice,
  createdReturnId,
  onChanged,
  onUnauthorized,
}: {
  returns: ReturnRequestRecord[];
  items: OrderItem[];
  token: string | null | undefined;
  notice: string;
  /** The return just created from this page: its details link is shown with the notice. */
  createdReturnId?: string | null;
  onChanged: (message: string) => void;
  onUnauthorized: () => void;
}) {
  if (!returns.length && !notice) return null;
  return (
    <section className="account-card orders-section orders-returns-section">
      <div className="orders-section-heading">
        <RotateCcw size={15} /><h2>Returns</h2>
        <Link className="returns-all-link" href="/account/returns">All returns</Link>
      </div>
      {notice && (
        <div className="orders-success-note" role="status">
          <CheckCircle2 size={15} /> {notice}
          {createdReturnId && <> <Link href={`/account/returns/${encodeURIComponent(createdReturnId)}`}>View return details</Link></>}
        </div>
      )}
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
