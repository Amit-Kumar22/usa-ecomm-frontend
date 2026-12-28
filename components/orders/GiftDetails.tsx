import type { OrderGift } from '../../types/order.types';

/** Order.gift as the API returned it. Renders nothing when the order is not a gift. */
export default function GiftDetails({ gift, className = '' }: { gift?: OrderGift | null; className?: string }) {
  if (!gift) return null;
  const message = gift.message?.trim() || '';
  const wrapped = gift.wrap === true;
  return (
    <section className={`gift-details ${className}`.trim()} aria-label="Gift order">
      <div className="gift-details-head">
        <h2><span aria-hidden="true">🎁</span> Gift Order</h2>
        <span className={`badge ${wrapped ? 'green' : 'gray'}`}>{wrapped ? 'Gift Wrapped' : 'Gift Wrap Not Required'}</span>
      </div>
      {message && (
        <dl>
          <div className="gift-details-message"><dt>Gift message</dt><dd>{message}</dd></div>
        </dl>
      )}
    </section>
  );
}
