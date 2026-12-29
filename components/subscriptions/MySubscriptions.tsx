'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Loader2, PackageOpen, RefreshCw } from 'lucide-react';
import SubscriptionCard from './SubscriptionCard';
import SubscriptionDialog from './SubscriptionDialog';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useSubscriptionPlans } from '../../hooks/use-subscription-plans';
import { errorStatus } from '../../lib/issues';
import { copyText } from '../../lib/rewards';
import { boxState, formatDay, subscriptionActionError, subscriptionError, SUBSCRIPTIONS_PATH } from '../../lib/subscriptions';
import { subscriptionService } from '../../services/subscription.service';
import type { Subscription, SubscriptionAction } from '../../types/subscription.types';

const REQUESTS = {
  pause: subscriptionService.pauseSubscription,
  resume: subscriptionService.resumeSubscription,
  skip: subscriptionService.skipSubscription,
  cancel: subscriptionService.cancelSubscription,
};

/** What the API's answer means, in the customer's words. */
function doneMessage(action: SubscriptionAction, sub: Subscription): string {
  const next = formatDay(sub.nextBoxOn);
  if (action === 'pause') return 'Subscription paused.';
  if (action === 'resume') return next ? `Subscription resumed. Next box: ${next}.` : 'Subscription resumed.';
  if (action === 'skip') return next ? `Box skipped. Next box: ${next}.` : 'Your next box was skipped.';
  return 'Your subscription has been cancelled.';
}

export default function MySubscriptions() {
  const { accessToken } = useAuth();
  const { cart, loading: cartLoading, error: cartError, notify, refresh: refreshCart } = useCart();
  const { plans, loading: plansLoading, error: plansError } = useSubscriptionPlans();
  const [list, setList] = useState<Subscription[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState<{ sub: Subscription; action: Exclude<SubscriptionAction, 'resume'> } | null>(null);
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState('');
  const busyRef = useRef(false);
  const seq = useRef(0);
  const cartReadRef = useRef(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    const id = ++seq.current;
    setLoading(true);
    try {
      const data = await subscriptionService.getMySubscriptions(accessToken);
      if (id !== seq.current) return;
      setList(data);
      setError('');
      // The backend put the box in the cart, maybe after this visit's cart was read.
      if (!cartReadRef.current && data.some((sub) => sub.recentBoxes?.some((box) => boxState(box) === 'ready' || boxState(box) === 'no-coupon'))) {
        cartReadRef.current = true;
        void refreshCart();
      }
    } catch (err: unknown) {
      if (id === seq.current) setError(subscriptionError(err, 'Your subscriptions could not be loaded. Please try again.'));
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [accessToken, refreshCart]);

  useEffect(() => {
    void load();
    return () => { seq.current += 1; };
  }, [load]);

  const run = async (sub: Subscription, action: SubscriptionAction) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyId(sub.subscriptionId);
    setActionError('');
    try {
      const updated = await REQUESTS[action](sub.subscriptionId, accessToken);
      setList((prev) => prev && prev.map((item) => (item.subscriptionId === updated.subscriptionId ? { ...item, ...updated } : item)));
      setConfirm(null);
      notify(doneMessage(action, updated));
      void load();
    } catch (err: unknown) {
      setActionError(subscriptionActionError(err, action));
      // It changed somewhere else: show it as it is now.
      if ([404, 409].includes(errorStatus(err) ?? 0)) void load();
    } finally {
      busyRef.current = false;
      setBusyId('');
    }
  };

  const onAction = (sub: Subscription, action: SubscriptionAction) => {
    setActionError('');
    if (action === 'resume') void run(sub, action);
    else setConfirm({ sub, action });
  };

  const onCopy = async (code: string) => {
    notify(await copyText(code) ? 'Coupon code copied.' : 'Your browser blocked copying. Please select the code and copy it.');
  };

  const available = plans.length > 0;
  const dialog = confirm && (() => {
    const { sub, action } = confirm;
    const busy = busyId === sub.subscriptionId;
    const name = sub.planName || 'this subscription';
    const next = formatDay(sub.nextBoxOn);
    const text = {
      pause: { title: 'Pause subscription?', keep: 'Not now', yes: 'Pause Subscription', working: 'Pausing…', body: `No boxes from ${name} will be prepared until you resume.` },
      skip: { title: 'Skip next box?', keep: 'Keep This Box', yes: 'Skip Next Box', working: 'Skipping…', body: `Your next scheduled box${next ? `, due ${next},` : ''} will be skipped. The one after it stays on your usual schedule${sub.intervalDays ? `, ${sub.intervalDays} days later` : ''}.` },
      cancel: { title: 'Cancel subscription?', keep: 'Keep Subscription', yes: 'Yes, Cancel Subscription', working: 'Cancelling…', body: 'Are you sure you want to cancel this subscription? You may not receive future subscription boxes.' },
    }[action];
    return (
      <SubscriptionDialog
        title={text.title}
        busy={busy}
        onClose={() => setConfirm(null)}
        footer={<>
          <button type="button" className="btn ghost" disabled={busy} onClick={() => setConfirm(null)}>{text.keep}</button>
          <button type="button" className={`btn primary${action === 'cancel' ? ' sbx-danger' : ''}`} disabled={busy} onClick={() => void run(sub, action)}>
            {busy ? <><Loader2 size={14} className="spin" aria-hidden="true" /> {text.working}</> : text.yes}
          </button>
        </>}
      >
        <h3>{sub.planName}</h3>
        <p>{text.body}</p>
        {action === 'cancel' && <p className="sbx-help">This can’t be undone, but you can subscribe again while the plan is offered.</p>}
        {actionError && <div className="auth-error" role="alert">{actionError}</div>}
      </SubscriptionDialog>
    );
  })();

  return (
    <section className="account-card sbx-mine">
      <header className="sbx-mine-head">
        <div>
          <h1>My Subscriptions</h1>
          <p>Your boxes, coupon codes and next dates.</p>
        </div>
        <button type="button" className="btn ghost small" onClick={() => void load()} disabled={loading}><RefreshCw size={13} className={loading ? 'spin' : ''} /> Refresh</button>
      </header>

      {error && <div className="auth-error" role="alert">{error}</div>}
      {actionError && !confirm && <div className="auth-error" role="alert">{actionError}</div>}

      {!list ? (
        loading && <div className="sbx-subs" aria-busy="true" aria-label="Loading your subscriptions">{[0, 1].map((i) => <span key={i} className="skeleton" style={{ height: 170, borderRadius: 12 }} />)}</div>
      ) : list.length === 0 ? (
        <div className="sbx-state">
          <PackageOpen size={28} aria-hidden="true" />
          <h2>You have no subscriptions yet</h2>
          {available ? <>
            <p>Choose a box and we’ll have it ready for you on a schedule.</p>
            <Link className="btn primary" href={SUBSCRIPTIONS_PATH}>See Subscription Boxes</Link>
          </> : !plansLoading && !plansError && <p>Subscription boxes aren’t being offered right now. Please check back later.</p>}
        </div>
      ) : (
        <div className="sbx-subs">
          {list.map((sub) => (
            <SubscriptionCard
              key={sub.subscriptionId}
              subscription={sub}
              plan={plans.find((plan) => plan.planId === sub.planId)}
              cartItems={cartLoading || cartError ? null : cart?.items ?? null}
              busy={busyId === sub.subscriptionId}
              onAction={(action) => onAction(sub, action)}
              onCopy={(code) => void onCopy(code)}
            />
          ))}
        </div>
      )}
      {dialog}
    </section>
  );
}
