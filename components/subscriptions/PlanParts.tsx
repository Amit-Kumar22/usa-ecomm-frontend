'use client';

import React, { useState } from 'react';
import { PackageOpen, Repeat } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext';
import { moneySaved } from '../../lib/catalog';
import { planDiscount, subscriptionBadge } from '../../lib/subscriptions';
import type { SubscriptionPlan } from '../../types/subscription.types';

export function PlanImage({ src, alt }: { src?: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  return src && !failed
    ? <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />
    : <span className="sbx-image-fallback" aria-hidden="true"><PackageOpen size={34} strokeWidth={1.3} /></span>;
}

/** Today's box price, the items' normal price when higher, and the plan's discount. */
export function PlanPrice({ plan, showDiscount = true }: { plan: SubscriptionPlan; showDiscount?: boolean }) {
  const { format } = useCurrency();
  const saved = moneySaved(plan.boxPrice, plan.itemsPrice);
  const discount = planDiscount(plan.discountPercent);
  return (
    <div className="sbx-price">
      <div className="sbx-price-now">{format(plan.boxPrice) || 'Price unavailable'}</div>
      {saved && <s>{format(plan.itemsPrice)}</s>}
      {showDiscount && discount && <span className="sbx-off">{discount}% off</span>}
    </div>
  );
}

/** The two small badges over a plan's picture. */
export function PlanBadges({ plan }: { plan: SubscriptionPlan }) {
  const discount = planDiscount(plan.discountPercent);
  return (
    <>
      <span className="sbx-tag"><Repeat size={10} aria-hidden="true" /> {subscriptionBadge(plan.intervalDays)}</span>
      {discount && <span className="sbx-tag is-discount">{discount}% off</span>}
    </>
  );
}
