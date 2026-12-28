'use client';

import React from 'react';
import Link from 'next/link';
import { CalendarClock } from 'lucide-react';
import { PlanBadges, PlanImage, PlanPrice } from './PlanParts';
import { useCurrency } from '../../context/CurrencyContext';
import { moneySaved } from '../../lib/catalog';
import { intervalLabel, planHref } from '../../lib/subscriptions';
import type { SubscriptionPlan } from '../../types/subscription.types';

type OnSubscribe = (plan: SubscriptionPlan) => void;

/** One or two plans get wide cards, so a short list does not leave the row half empty. */
export function PlanGrid({ plans, onSubscribe }: { plans: SubscriptionPlan[]; onSubscribe: OnSubscribe }) {
  return (
    <div className="sbx-grid" data-count={plans.length}>
      {plans.map((plan) => <PlanCard key={plan.planId} plan={plan} onSubscribe={onSubscribe} />)}
    </div>
  );
}

export default function PlanCard({ plan, onSubscribe }: { plan: SubscriptionPlan; onSubscribe: OnSubscribe }) {
  const { format } = useCurrency();
  const href = planHref(plan.slug);
  const saved = moneySaved(plan.boxPrice, plan.itemsPrice);
  return (
    <article className="sbx-card">
      <div className="sbx-card-media">
        <Link href={href} tabIndex={-1} aria-hidden="true"><PlanImage src={plan.imageUrl} alt="" /></Link>
        <PlanBadges plan={plan} />
      </div>
      <div className="sbx-card-body">
        <div className="sbx-card-main">
          <h3><Link href={href}>{plan.name}</Link></h3>
          {plan.description && <p className="sbx-card-text">{plan.description}</p>}
          <span className="sbx-interval"><CalendarClock size={13} aria-hidden="true" /> {intervalLabel(plan.intervalDays)}</span>
        </div>
        <div className="sbx-card-foot">
          <PlanPrice plan={plan} showDiscount={false} />
          {saved && <p className="sbx-save">Save {format(saved)} on today’s box</p>}
          <div className="sbx-actions">
            <button type="button" className="btn primary" onClick={() => onSubscribe(plan)} aria-label={`Subscribe now to ${plan.name}`}>Subscribe Now</button>
            <Link className="btn ghost" href={href} aria-label={`View details of ${plan.name}`}>View Details</Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export function PlanCardSkeleton() {
  return (
    <div className="sbx-card" aria-hidden="true">
      <div className="sbx-card-media skeleton" />
      <div className="sbx-card-body">
        {[['75%', 17], ['100%', 30], ['40%', 12], ['50%', 20], ['100%', 34]].map(([width, height], i) => (
          <span key={i} className="skeleton" style={{ width, height }} />
        ))}
      </div>
    </div>
  );
}
