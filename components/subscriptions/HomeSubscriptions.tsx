'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Crown } from 'lucide-react';
import { PlanImage } from './PlanParts';
import { useSubscribe } from './useSubscribe';
import { useCurrency } from '../../context/CurrencyContext';
import { useSubscriptionPlans } from '../../hooks/use-subscription-plans';
import { moneySaved } from '../../lib/catalog';
import { intervalLabel, planDiscount, planHref, SUBSCRIPTIONS_PATH } from '../../lib/subscriptions';
import type { SubscriptionPlan } from '../../types/subscription.types';

const SHOWN = 4;

/** The plan with the highest discount, when exactly one has it. */
function bestSaving(plans: SubscriptionPlan[]): string | null {
  if (plans.length < 2) return null;
  const top = Math.max(...plans.map((p) => p.discountPercent ?? 0));
  const best = plans.filter((p) => (p.discountPercent ?? 0) === top);
  return top > 0 && best.length === 1 ? best[0].planId : null;
}

/** Homepage plans panel. Renders nothing while loading, when subscriptions are off, or when they fail to load. */
export default function HomeSubscriptions() {
  const { plans, available } = useSubscriptionPlans();
  const { start, dialog } = useSubscribe();
  const { format } = useCurrency();
  if (!available) return null;
  const shown = plans.slice(0, SHOWN);
  const best = bestSaving(shown);
  return (
    <section className="deal-panel is-plans sbx-home" aria-labelledby="home-subscriptions-title">
      <div className="deal-panel-head">
        <Crown className="deal-panel-icon" size={24} fill="currentColor" aria-hidden="true" />
        <h2 id="home-subscriptions-title">Subscription <em>Plans</em></h2>
        <p>Your favourites, delivered regularly.</p>
        <Link className="deal-panel-link" href={SUBSCRIPTIONS_PATH}>View Plans <ArrowRight size={14} aria-hidden="true" /></Link>
      </div>
      <div className="deal-plans">
        {shown.map((plan) => {
          const percent = planDiscount(plan.discountPercent);
          return (
            <article key={plan.planId} className={`deal-plan${plan.planId === best ? ' is-best' : ''}`}>
              {plan.planId === best && <span className="deal-plan-flag">Best Saving</span>}
              <div className="deal-plan-row">
                <Link className="deal-plan-media" href={planHref(plan.slug)} tabIndex={-1} aria-hidden="true"><PlanImage src={plan.imageUrl} alt="" /></Link>
                <div className="deal-plan-text">
                  <h3 title={plan.name}><Link href={planHref(plan.slug)}>{plan.name}</Link></h3>
                  <div className="deal-price">
                    <b>{format(plan.boxPrice) || 'Price unavailable'}</b>
                    {moneySaved(plan.boxPrice, plan.itemsPrice) && <del>{format(plan.itemsPrice)}</del>}
                  </div>
                  <span className="deal-plan-interval">{intervalLabel(plan.intervalDays)}</span>
                  {percent && <span className="deal-save">Save {percent}%</span>}
                  <button type="button" className="deal-plan-btn" onClick={() => start(plan)} aria-label={`Subscribe to ${plan.name}`}>Subscribe</button>
                  <Link className="deal-plan-more" href={planHref(plan.slug)} aria-label={`View details of ${plan.name}`}>View details</Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {dialog}
    </section>
  );
}
