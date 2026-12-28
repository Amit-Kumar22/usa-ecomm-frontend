'use client';

import React, { useEffect, useState } from 'react';
import { Ban, Info, Undo2, X } from 'lucide-react';
import { adminGiftCardService } from '../../../services/admin/admin-gift-card.service';
import { adminCardStatusInfo, adminGiftCardError, canDisableCard, canRefundCard, maskedCode, sourceText } from '../../../lib/admin-gift-cards';
import { formatCharge } from '../../../lib/currency';
import { formatReturnDate } from '../../../lib/returns';
import type { AdminGiftCard } from '../../../types/admin-gift-card.types';
import GiftCardFullCode from './GiftCardFullCode';

interface Props {
  giftCardId: string;
  token: string | null;
  canManage: boolean;
  /** Changes after an action, to read the card again. */
  version: number;
  /** Super Admin. */
  canViewCode: boolean;
  fullCode: string | null;
  onToast: (type: 'success' | 'error', message: string) => void;
  onClose: () => void;
  onDisable: (card: AdminGiftCard) => void;
  onRefund: (card: AdminGiftCard) => void;
  onAuthError: (err: unknown) => boolean;
}

export default function GiftCardDetails({ giftCardId, token, canManage, version, canViewCode, fullCode, onToast, onClose, onDisable, onRefund, onAuthError }: Props) {
  const [card, setCard] = useState<AdminGiftCard | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    setError('');
    adminGiftCardService.getGiftCardById(giftCardId, token, controller.signal)
      .then((res) => { if (!controller.signal.aborted) setCard(res); })
      .catch((err) => {
        if (controller.signal.aborted || onAuthError(err)) return;
        setCard(null);
        setError(adminGiftCardError(err, 'details'));
      });
    return () => controller.abort();
  }, [giftCardId, token, version, attempt, onAuthError]);

  const status = card ? adminCardStatusInfo(card) : null;
  const date = (value?: string | null) => formatReturnDate(value, true) || '—';
  const bought = Boolean(card?.source) && String(card?.source).toUpperCase() !== 'ADMIN';

  return (
    <div className="modal-backdrop combo-modal-backdrop">
      <div className="modal combo-form-modal adm-gc-modal adm-ret-details" role="dialog" aria-modal="true" aria-labelledby="adm-gc-details-title">
        <div className="combo-modal-head">
          <h3 id="adm-gc-details-title">Gift card {card ? maskedCode(card) : ''} {status && <span className={`badge ${status.tone}`}>{status.label}</span>}</h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="combo-modal-body">
          {error ? (
            <div className="combo-modal-state">
              <div className="auth-error" role="alert">{error}</div>
              <button type="button" className="btn ghost small" onClick={() => setAttempt((n) => n + 1)}>Retry</button>
            </div>
          ) : !card ? (
            <div className="combo-details-grid adm-gc-details-grid" aria-busy="true" aria-label="Loading gift card">
              {Array.from({ length: 9 }, (_, i) => <div key={i}><span className="skeleton adm-ret-skel" /></div>)}
            </div>
          ) : (
            <>
              <dl className="combo-details-grid adm-gc-details-grid">
                <div><dt>Amount</dt><dd className="combo-strong">{formatCharge(card.amount) || '—'}</dd></div>
                <div><dt>Card code</dt><dd className="adm-gc-last4">{maskedCode(card)}</dd></div>
                <div><dt>Source</dt><dd>{sourceText(card.source)}</dd></div>
                {canViewCode && (
                  <div className="adm-ret-wide"><dt>Full gift card code</dt><dd><GiftCardFullCode code={fullCode} masked={maskedCode(card)} replaceable={!bought && canDisableCard(card)} onToast={onToast} /></dd></div>
                )}
                <div><dt>Recipient</dt><dd>{card.recipientName || '—'}</dd></div>
                <div><dt>Recipient email</dt><dd>{card.recipientEmail || '—'}</dd></div>
                <div><dt>Sender</dt><dd>{card.senderName || '—'}</dd></div>
                <div><dt>Created</dt><dd>{date(card.createdAt)}</dd></div>
                <div><dt>Expires</dt><dd>{card.expiresAt ? date(card.expiresAt) : 'Never'}</dd></div>
                <div><dt>Redeemed</dt><dd>{date(card.redeemedAt)}</dd></div>
                {card.disabledReason && <div className="adm-ret-wide adm-ret-warning"><dt>Disabled reason</dt><dd className="adm-ret-pre">{card.disabledReason}</dd></div>}
                {card.redeemedByUserId && <div className="adm-ret-wide"><dt>Redeemed by user ID</dt><dd className="adm-ret-mono">{card.redeemedByUserId}</dd></div>}
                <div className="adm-ret-wide"><dt>Message</dt><dd className="adm-ret-pre">{card.message || '—'}</dd></div>
                <div className="adm-ret-wide"><dt>Internal note</dt><dd className="adm-ret-pre">{card.note || '—'}</dd></div>
                <div className="adm-ret-wide"><dt>Gift card ID</dt><dd className="adm-ret-mono">{card.giftCardId}</dd></div>
              </dl>
              {canManage && bought && canDisableCard(card) && !card.purchaseId && (
                <p className="combo-form-info"><Info size={13} /> <span>This card cannot be refunded from here because its purchase ID is not available. Disabling it does not return the buyer’s money.</span></p>
              )}
            </>
          )}
        </div>
        <div className="combo-modal-foot adm-ret-details-foot">
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
          {card && canManage && canDisableCard(card) && <button type="button" className="btn ghost adm-ret-danger-text" onClick={() => onDisable(card)}><Ban size={14} /> Disable</button>}
          {card && canManage && canRefundCard(card) && <button type="button" className="btn primary" onClick={() => onRefund(card)}><Undo2 size={14} /> Refund</button>}
        </div>
      </div>
    </div>
  );
}
