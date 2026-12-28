'use client';

import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext';
import { cardStatusInfo, formatGiftCardDate } from '../../lib/gift-cards';
import type { GiftCardCheck, GiftCardRedeemed } from '../../types/gift-card.types';

/** What POST /me/gift-cards/check returned: value, status and expiry. */
export function GiftCardCheckResult({ card, children }: { card: GiftCardCheck; children?: React.ReactNode }) {
  const { formatCharge } = useCurrency();
  const status = cardStatusInfo(card.status);
  return (
    <div className="gift-card-result" role="status">
      <span><small>Value</small><b>{formatCharge(card.amount) || '—'}</b></span>
      <span><small>Status</small><em className={`badge ${status.tone}`}>{status.label}</em></span>
      <span><small>Expires</small><b>{formatGiftCardDate(card.expiresAt) || 'No expiry date'}</b></span>
      {children}
    </div>
  );
}

export function GiftCardRedeemedNote({ result }: { result: GiftCardRedeemed }) {
  const { formatCharge } = useCurrency();
  return (
    <div className="orders-success-note" role="status">
      <CheckCircle2 size={17} aria-hidden="true" />
      <span>
        Gift card redeemed successfully. Its full value{result.amount ? <> of <b>{formatCharge(result.amount)}</b></> : ''} has been added to your store credit balance.
        {result.storeCreditBalance && <> New balance: <b>{formatCharge(result.storeCreditBalance)}</b>.</>}
      </span>
    </div>
  );
}
