'use client';

import React, { useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { adminGiftCardService } from '../../../services/admin/admin-gift-card.service';
import { GIFT_CARD_LIMITS, adminGiftCardError, maskedCode } from '../../../lib/admin-gift-cards';
import { formatCharge } from '../../../lib/currency';
import type { AdminGiftCard } from '../../../types/admin-gift-card.types';

export type GiftCardAction = 'disable' | 'refund';

interface Props {
  action: GiftCardAction;
  card: AdminGiftCard;
  token: string | null;
  onClose: () => void;
  onDone: (type: 'success' | 'error', message: string) => void;
  /** The card's real status may have changed: read it again. */
  onStale: () => void;
  onAuthError: (err: unknown) => boolean;
}

export default function GiftCardActionDialog({ action, card, token, onClose, onDone, onStale, onAuthError }: Props) {
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const refund = action === 'refund';
  const amount = formatCharge(card.amount);
  const who = card.recipientName || card.recipientEmail;

  const confirm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busyRef.current) return;
    if (!refund && !reason.trim()) { setReasonError('Enter a reason.'); return; }
    if (refund && !card.purchaseId) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      if (refund) {
        const purchase = await adminGiftCardService.refundGiftCardPurchase(card.purchaseId as string, token);
        // Success only when the API says REFUNDED.
        if (String(purchase?.status || '').toUpperCase() === 'REFUNDED') onDone('success', `${formatCharge(purchase.amount) || amount} was refunded to the buyer through PayPal. The gift card is disabled.`);
        else onDone('error', 'The refund is not confirmed yet. Check the card’s status and your PayPal account before trying again.');
      } else {
        const updated = await adminGiftCardService.disableGiftCard(card.giftCardId, { reason }, token);
        if (String(updated?.status || '').toUpperCase() === 'DISABLED') onDone('success', `Gift card ${maskedCode(card)} was disabled.`);
        else onDone('error', 'The gift card is not confirmed as disabled. Check its status.');
      }
    } catch (err) {
      if (onAuthError(err)) return;
      const message = adminGiftCardError(err, action);
      const status = (err as { status?: number } | null)?.status;
      if (status === 404 || status === 409) onDone('error', message);
      else {
        setError(message);
        if (status === undefined || status >= 500) onStale();
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop adm-ret-action-backdrop">
      <form className="confirm-box adm-gc-action" role="alertdialog" aria-modal="true" aria-labelledby="adm-gc-action-title" onSubmit={confirm} noValidate>
        <h3 id="adm-gc-action-title">{refund ? `Refund ${amount}?` : 'Disable this gift card?'}</h3>
        <p className="muted">
          {refund
            ? <>The buyer gets the full <b>{amount}</b> back through PayPal, and gift card <b>{maskedCode(card)}</b>{who ? ` for ${who}` : ''} is disabled. This cannot be undone.</>
            : <>Gift card <b>{maskedCode(card)}</b> ({amount}){who ? ` for ${who}` : ''} can no longer be redeemed. It cannot be reactivated.{card.purchaseId ? ' Disabling does not refund the buyer.' : ''}</>}
        </p>
        {!refund && (
          <label className="field">
            Reason *
            <textarea rows={3} value={reason} maxLength={GIFT_CARD_LIMITS.reasonMax} onChange={(e) => { setReason(e.target.value); setReasonError(''); }} disabled={busy} aria-invalid={Boolean(reasonError)} />
            {reasonError ? <span className="field-error">{reasonError}</span> : <span className="combo-hint">{reason.length}/{GIFT_CARD_LIMITS.reasonMax}</span>}
          </label>
        )}
        {error && <div className="auth-error" role="alert">{error}</div>}
        <div className="btn-row">
          <button data-modal-close type="button" className="btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn adm-ret-danger" disabled={busy}>
            {busy ? <><Loader2 size={14} className="spin" /> {refund ? 'Refunding…' : 'Disabling…'}</> : refund ? `Refund ${amount}` : 'Disable card'}
          </button>
        </div>
      </form>
    </div>
  );
}
