'use client';

import React from 'react';
import Link from 'next/link';
import { PackageCheck, PackageOpen, RefreshCw } from 'lucide-react';
import StoreHeader from '../layout/StoreHeader';
import { PlanCardSkeleton, PlanGrid } from './PlanCard';
import { useSubscribe } from './useSubscribe';
import { useSubscriptionPlans } from '../../hooks/use-subscription-plans';

export default function SubscriptionPlansClient() {
  const { plans, loading, error, reload } = useSubscriptionPlans();
  const { start, dialog } = useSubscribe();

  return (
    <main className="sbx-page">
      <StoreHeader showSubNav />
      <nav className="wrap catalog-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="crumb-sep">/</span>
        <span aria-current="page">Subscription Boxes</span>
      </nav>
      <section className="wrap sbx-page-body">
        <header className="sbx-head">
          <span className="sbx-head-icon" aria-hidden="true"><PackageCheck size={19} strokeWidth={1.8} /></span>
          <div>
            <h1>Subscription Boxes</h1>
            {plans.length > 0 && <p>Your favourite Bihar flavours, delivered regularly. Pause, skip or cancel at any time; you pay only when you check out.</p>}
          </div>
        </header>
        {loading ? (
          <div className="sbx-grid" aria-busy="true" aria-label="Loading subscription boxes">{[0, 1, 2].map((i) => <PlanCardSkeleton key={i} />)}</div>
        ) : error ? (
          <div className="sbx-state" role="alert">
            <p>{error}</p>
            <button type="button" className="btn ghost" onClick={() => void reload()}><RefreshCw size={14} /> Try again</button>
          </div>
        ) : plans.length === 0 ? (
          <div className="sbx-state">
            <PackageOpen size={30} aria-hidden="true" />
            <h2>No subscription boxes right now</h2>
            <p>Subscriptions aren’t being offered at the moment. Please check back later.</p>
            <Link className="btn primary" href="/shop">Shop all products</Link>
          </div>
        ) : (
          <PlanGrid plans={plans} onSubscribe={start} />
        )}
      </section>
      {dialog}
    </main>
  );
}
