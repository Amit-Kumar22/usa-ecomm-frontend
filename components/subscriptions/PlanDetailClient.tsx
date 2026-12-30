'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BadgePercent, CalendarCheck, CalendarClock, PackageOpen, ShieldCheck, ShoppingBag, SlidersHorizontal, TicketPercent, Truck } from 'lucide-react';
import OpenAtTop from '../common/OpenAtTop';
import StoreHeader from '../layout/StoreHeader';
import { PlanBadges, PlanImage, PlanPrice } from './PlanParts';
import { SUBSCRIBE_PARAM, useSubscribe } from './useSubscribe';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { moneySaved } from '../../lib/catalog';
import { intervalLabel, planDiscount, SUBSCRIPTIONS_PATH } from '../../lib/subscriptions';
import { namedPlanProducts, resolvePlanProducts, type PlanProduct } from '../../lib/subscription-items';
import type { SubscriptionPlan } from '../../types/subscription.types';

function PlanItems({ plan }: { plan: SubscriptionPlan }) {
  const named = useMemo(() => namedPlanProducts(plan.items ?? []), [plan]);
  const [resolved, setResolved] = useState<PlanProduct[] | null>(null);
  const products = named ?? resolved;

  useEffect(() => {
    if (named) return undefined;
    let live = true;
    const items = plan.items ?? [];
    setResolved(null);
    resolvePlanProducts(items)
      // The quantities are still right without the names.
      .catch(() => items.map((item) => ({ variantId: item.variantId, quantity: item.quantity, product: null })))
      .then((list) => { if (live) setResolved(list); });
    return () => { live = false; };
  }, [plan, named]);

  if (!plan.items?.length) return <p className="sbx-help">The store has not listed this box’s products yet.</p>;
  if (!products) {
    return <div className="sbx-items" aria-busy="true" aria-label="Loading products">{plan.items.map((item) => <span key={item.variantId} className="skeleton" style={{ height: 70 }} />)}</div>;
  }
  return (
    <ul className="sbx-items">
      {products.map(({ variantId, quantity, product, unavailable }) => (
        <li key={variantId}>
          <span className="sbx-item-media"><PlanImage src={product?.imageUrl} alt="" /></span>
          <div>
            {product?.slug
              ? <Link href={`/products/${encodeURIComponent(product.slug)}`}>{product.name}</Link>
              : <span>{product?.name ?? 'Product details unavailable'}</span>}
            {product?.variantName && <small>{product.variantName}</small>}
            {unavailable && <small className="sbx-item-out">Currently unavailable</small>}
          </div>
          <span className="sbx-qty">Qty {quantity}</span>
        </li>
      ))}
    </ul>
  );
}

export default function PlanDetailClient({ plan }: { plan: SubscriptionPlan }) {
  const { format } = useCurrency();
  const { loading: authLoading, isAuthenticated } = useAuth();
  const { start, dialog } = useSubscribe();
  const saved = moneySaved(plan.boxPrice, plan.itemsPrice);
  const discount = planDiscount(plan.discountPercent);
  const interval = intervalLabel(plan.intervalDays);
  const delivered = interval && `Delivered ${interval.toLowerCase()}`;

  // Back from signing in: continue with this plan. The customer still confirms.
  useEffect(() => {
    if (authLoading) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has(SUBSCRIBE_PARAM)) return;
    url.searchParams.delete(SUBSCRIBE_PARAM);
    window.history.replaceState(null, '', `${url.pathname}${url.search}`);
    if (isAuthenticated) start(plan);
  }, [authLoading, isAuthenticated, plan, start]);

  const prices = [
    { label: 'Box Price', value: format(plan.boxPrice), main: true },
    { label: 'Original Items Price', value: format(plan.itemsPrice), struck: Boolean(saved) },
    { label: 'Discount', value: discount && `${discount}%` },
    { label: 'You Save', value: saved && format(saved) },
    { label: 'Subscription Interval', value: interval },
  ].filter((row) => row.value);

  // A plan without a discount comes without a coupon, so it does not promise one.
  const steps = [
    { icon: PackageOpen, title: 'Choose Your Box', text: 'Select your favourite subscription box.' },
    { icon: ShoppingBag, title: 'We Prepare Your Box', text: 'Your selected products are added to your cart on the scheduled date.' },
    { icon: TicketPercent, title: 'Checkout & Enjoy', text: discount ? 'Receive your personal coupon and complete checkout manually.' : 'Complete checkout manually when your box is ready.' },
  ];
  const benefits = [
    { icon: Truck, text: 'Regular delivery of favourite products' },
    ...(discount ? [{ icon: BadgePercent, text: 'Exclusive subscription discounts' }] : []),
    { icon: CalendarCheck, text: 'Convenient scheduled boxes' },
    ...(discount ? [{ icon: TicketPercent, text: 'Personal checkout coupon' }] : []),
    { icon: SlidersHorizontal, text: 'Flexible management: pause, skip or cancel' },
  ];

  return (
    <main className="sbx-page">
      <OpenAtTop />
      <StoreHeader showSubNav />
      <div className="wrap sbx-page-body">
        <Link className="sbx-back" href={SUBSCRIPTIONS_PATH}><ArrowLeft size={13} aria-hidden="true" /> Back to Subscription Plans</Link>

        <section className="sbx-hero" aria-labelledby="sbx-plan-title">
          <div className="sbx-hero-media">
            <PlanImage src={plan.imageUrl} alt={plan.name} />
            <PlanBadges plan={plan} />
          </div>
          <div className="sbx-hero-info">
            <p className="sbx-eyebrow">SanskarVirasat Subscription</p>
            <h1 id="sbx-plan-title">{plan.name}</h1>
            {plan.description && <p className="sbx-hero-text">{plan.description}</p>}
            {interval && <span className="sbx-frequency"><CalendarClock size={12} aria-hidden="true" /> {interval}</span>}
            <PlanPrice plan={plan} showDiscount={false} />
            {saved && <p className="sbx-save">You save {format(saved)}{discount && ` (${discount}%)`} on today’s box</p>}
            <button type="button" className="btn primary sbx-subscribe" onClick={() => start(plan)}>Subscribe Now</button>
            <p className="sbx-help sbx-assure"><ShieldCheck size={13} aria-hidden="true" /> No card saved, no automatic charges</p>
          </div>
        </section>

        <section className="sbx-pricing" aria-label="Subscription pricing">
          <dl>
            {prices.map((row) => (
              <div key={row.label} className={row.main ? 'is-main' : undefined}>
                <dt>{row.label}</dt>
                <dd>{row.struck ? <s>{row.value}</s> : row.value}</dd>
              </div>
            ))}
          </dl>
          <p className="sbx-help">Based on today’s item prices. Shipping, duty and tax are worked out at checkout.</p>
        </section>

        <section className="sbx-section" aria-labelledby="sbx-items-title">
          <h2 id="sbx-items-title">What’s Inside Your Box?</h2>
          <PlanItems plan={plan} />
        </section>

        <section className="sbx-section" aria-labelledby="sbx-steps-title">
          <h2 id="sbx-steps-title">How Subscription Works</h2>
          <ol className="sbx-steps">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <li key={title}>
                <span className="sbx-step-icon" aria-hidden="true"><Icon size={17} strokeWidth={1.8} /><b>{i + 1}</b></span>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="sbx-note"><ShieldCheck size={15} aria-hidden="true" /> <span><b>You are never charged automatically.</b> We don’t save your card. You pay only when you check out a box yourself.</span></p>
        </section>

        <section className="sbx-section" aria-labelledby="sbx-benefits-title">
          <h2 id="sbx-benefits-title">Why Subscribe?</h2>
          <ul className="sbx-benefits">
            {benefits.map(({ icon: Icon, text }) => <li key={text}><Icon size={16} strokeWidth={1.8} aria-hidden="true" /> <span>{text}</span></li>)}
          </ul>
        </section>

        <section className="sbx-cta" aria-label={`Subscribe to ${plan.name}`}>
          <div className="sbx-cta-name">
            <h2>{plan.name}</h2>
            {delivered && <p>{delivered}</p>}
          </div>
          <PlanPrice plan={plan} />
          <button type="button" className="btn sbx-subscribe" onClick={() => start(plan)}>Subscribe Now</button>
        </section>
      </div>
      {dialog}
    </main>
  );
}
