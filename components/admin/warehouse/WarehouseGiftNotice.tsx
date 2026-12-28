import type { OrderGift } from '../../../types/order.types';

/** Packing instruction for a gift order (WarehouseOrder.gift); nothing for other orders. */
export default function WarehouseGiftNotice({ gift, compact = false }: { gift?: OrderGift | null; compact?: boolean }) {
  if (!gift) return null;
  // Only a wrapped gift says "Gift wrap karein"; prices stay out of every gift box.
  const wrap = gift.wrap === true;
  const message = gift.message?.trim();
  const instruction = wrap ? 'Gift wrap karein / prices box mein na daalein' : 'Prices box mein na daalein';
  if (compact) return <div className="warehouse-gift is-compact"><b><span aria-hidden="true">🎁</span> {instruction}</b></div>;
  return (
    <section className={`warehouse-gift${wrap ? ' needs-wrap' : ''}`} aria-label="Gift packing instructions">
      <h3><span aria-hidden="true">🎁</span> Gift Order</h3>
      <b>{wrap ? 'Gift wrap required – Please wrap this order before dispatch.' : 'Gift wrap not required.'}</b>
      <p className="warehouse-gift-instruction">{instruction}</p>
      {message && <blockquote><small>Gift message</small>{message}</blockquote>}
    </section>
  );
}
