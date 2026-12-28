'use client';

import { CheckCircle2, Truck } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext';
import type { CartFreeShipping } from '../../types/cart.types';

/**
 * cart.freeShipping as the API worked it out, for the cart page and the mini cart (`compact`).
 * Hidden when it is null. Checkout confirms the shipping fee.
 */
export default function FreeShippingProgress({ freeShipping, updating, compact = false }: {
  freeShipping?: CartFreeShipping | null;
  updating: boolean;
  compact?: boolean;
}) {
  const { format } = useCurrency();
  if (!freeShipping) return null;
  const qualified = freeShipping.qualified === true;
  const remaining = format(freeShipping.remaining);
  const threshold = format(freeShipping.threshold);
  if (!qualified && !remaining) return null;
  const reported = Number(freeShipping.progressPercent);
  const percent = Number.isFinite(reported) ? Math.min(100, Math.max(0, reported)) : qualified ? 100 : 0;
  return (
    <div className={`cart-free-shipping${compact ? ' is-compact' : ''}${qualified ? ' is-qualified' : ''}${updating ? ' is-updating' : ''}`} aria-busy={updating}>
      <p role="status">
        {qualified ? <CheckCircle2 size={16} aria-hidden="true" /> : <Truck size={16} aria-hidden="true" />}
        <span>{qualified ? <b>Congratulations! You&apos;ve unlocked Free Shipping!</b> : <>Add <b>{remaining}</b> more to unlock Free Shipping!</>}</span>
      </p>
      <div
        className="cart-free-shipping-track"
        role="progressbar"
        aria-label="Progress towards free shipping"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <i style={{ width: `${percent}%` }} />
      </div>
      {!compact && <small>{threshold && `Free from ${threshold} on eligible delivery options. `}Confirmed at checkout.</small>}
    </div>
  );
}
