'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, ChevronDown, Gift } from 'lucide-react';
import RateLimitNotice from '../common/RateLimitNotice';
import { GiftCardCheckResult, GiftCardRedeemedNote } from './GiftCardResult';
import { useGiftCardCode } from '../../hooks/use-gift-card-code';
import { GIFT_CARD_CODE_MAX } from '../../lib/gift-cards';
import { giftCardService } from '../../services/gift-card.service';

interface Props {
  /** The order is being placed or priced. */
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
  /** The card's value is now in store credit: price the order again. */
  onRedeemed: () => void;
}

/**
 * Redeems a gift card into store credit from checkout. It never changes a total itself: the checkout
 * preview works out how much store credit this order can use. Hidden while redeeming is switched off.
 */
export default function CheckoutGiftCard({ disabled, onBusyChange, onRedeemed }: Props) {
  const [enabled, setEnabled] = useState(false);
  const card = useGiftCardCode();

  useEffect(() => {
    const controller = new AbortController();
    giftCardService.options(controller.signal)
      .then((options) => { if (!controller.signal.aborted) setEnabled(options?.redeemEnabled === true); })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const redeem = async () => {
    onBusyChange(true);
    try {
      if (await card.redeem()) onRedeemed();
    } finally {
      onBusyChange(false);
    }
  };

  if (!enabled) return null;
  const locked = disabled || card.busy !== null;

  return (
    <details className="ck-fold">
      <summary>
        <Gift size={16} aria-hidden="true" />
        <span className="ck-fold-title">Have a gift card?</span>
        <ChevronDown size={16} className="ck-fold-arrow" aria-hidden="true" />
      </summary>
      <div className="ck-fold-body">
      <p className="ck-hint">Its full value is added to your store credit, which is then used on this order. Anything left stays in your account.</p>
      <div className="coupon-row ck-gift-card-row">
        <div className="coupon-input">
          <Gift size={16} />
          <input
            value={card.code}
            maxLength={GIFT_CARD_CODE_MAX}
            onChange={(event) => card.setCode(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              if (!locked && card.code.trim() && !card.redeemLimit.active) void redeem();
            }}
            placeholder="ABCD-EFGH-JKLM-NPQR"
            aria-label="Gift card code"
            aria-invalid={Boolean(card.error)}
            autoComplete="off"
            spellCheck={false}
            disabled={card.busy !== null}
          />
        </div>
        <button type="button" className="btn ghost small" onClick={() => void card.check()} disabled={locked || !card.code.trim() || card.checkLimit.active}>
          {card.busy === 'check' ? 'Checking...' : 'Check balance'}
        </button>
        <button type="button" className="btn dark small" onClick={() => void redeem()} disabled={locked || !card.code.trim() || card.redeemLimit.active}>
          {card.busy === 'redeem' ? 'Applying...' : 'Apply gift card'}
        </button>
      </div>
      <RateLimitNotice limit={card.checkLimit} />
      <RateLimitNotice limit={card.redeemLimit} />
      {card.error && <div className="checkout-error" role="alert"><AlertCircle size={15} /> {card.error}</div>}
      {card.checked && <GiftCardCheckResult card={card.checked} />}
      {card.redeemed && <GiftCardRedeemedNote result={card.redeemed} />}
      </div>
    </details>
  );
}
