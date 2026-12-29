'use client';

import CheckoutSectionHead from './CheckoutSectionHead';
import { GIFT_MESSAGE_MAX_LENGTH, type GiftChoice } from '../../types/checkout.types';

/** Cuts to the API's limit without leaving half an emoji at the end. */
function limitMessage(text: string): string {
  return text.length <= GIFT_MESSAGE_MAX_LENGTH
    ? text
    : text.slice(0, GIFT_MESSAGE_MAX_LENGTH).replace(/[\uD800-\uDBFF]$/, '');
}

/** "Is this a gift?" — sent as CreateOrderRequest.gift only while it is ticked. It does not change the price. */
export default function CheckoutGiftOptions({ value, disabled, error, onChange }: {
  value: GiftChoice;
  disabled: boolean;
  /** Set when the order was refused because of the gift details. */
  error?: string;
  onChange: (next: GiftChoice) => void;
}) {
  const { isGift, wrap, message } = value;
  return (
    <section className={`checkout-card checkout-gift-options${isGift ? ' is-gift' : ''}`}>
      <CheckoutSectionHead step={4} title="Gift options" hint={isGift ? 'We leave prices out of gift parcels.' : undefined}>
        <label className={`ck-check${disabled ? ' disabled' : ''}`}>
          <input
            type="checkbox"
            checked={isGift}
            disabled={disabled}
            aria-expanded={isGift}
            aria-controls="checkout-gift-fields"
            onChange={(e) => onChange({ ...value, isGift: e.target.checked })}
          />
          <span>This is a gift</span>
        </label>
      </CheckoutSectionHead>
      {isGift && (
        <div id="checkout-gift-fields" className="ck-gift-fields">
          <div className="checkout-gift-message">
            <div className="checkout-gift-label">
              <label htmlFor="checkout-gift-message">Gift message (optional)</label>
              <small id="checkout-gift-count">{message.length}/{GIFT_MESSAGE_MAX_LENGTH}</small>
            </div>
            <textarea
              id="checkout-gift-message"
              rows={2}
              maxLength={GIFT_MESSAGE_MAX_LENGTH}
              value={message}
              disabled={disabled}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'checkout-gift-error checkout-gift-count' : 'checkout-gift-count'}
              placeholder="Write a note for the recipient"
              onChange={(e) => onChange({ ...value, message: limitMessage(e.target.value) })}
            />
            {error && <small id="checkout-gift-error" className="checkout-gift-error" role="alert">{error}</small>}
          </div>
          <label className={`ck-check${disabled ? ' disabled' : ''}`}>
            <input type="checkbox" checked={wrap} disabled={disabled} onChange={(e) => onChange({ ...value, wrap: e.target.checked })} />
            <span>Gift wrap (Free)</span>
          </label>
        </div>
      )}
    </section>
  );
}
