'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, PackageCheck } from 'lucide-react';
import { PlanGrid } from './PlanCard';
import { useSubscribe } from './useSubscribe';
import { useSubscriptionPlans } from '../../hooks/use-subscription-plans';
import { SUBSCRIPTIONS_PATH } from '../../lib/subscriptions';

const SHOWN = 4;

/** Homepage plans. Renders nothing while loading, when subscriptions are off, or when they fail to load. */
export default function HomeSubscriptions() {
  const { plans, available } = useSubscriptionPlans();
  const { start, dialog } = useSubscribe();
  if (!available) return null;
  return (
    <section className="section sbx-home" aria-labelledby="home-subscriptions-title">
      <div className="wrap">
        <div className="sbx-head">
          <span className="sbx-head-icon" aria-hidden="true"><PackageCheck size={19} strokeWidth={1.8} /></span>
          <div>
            <h2 id="home-subscriptions-title">Subscription Boxes</h2>
            <p>Your favourite Bihar flavours, delivered regularly.</p>
          </div>
          {plans.length > 1 && <Link className="sbx-view-all" href={SUBSCRIPTIONS_PATH}>View All <ArrowRight size={13} aria-hidden="true" /></Link>}
        </div>
        <PlanGrid plans={plans.slice(0, SHOWN)} onSubscribe={start} />
      </div>
      {dialog}
    </section>
  );
}
