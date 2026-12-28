'use client';

import React, { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2 } from 'lucide-react';
import SubscriptionDialog from './SubscriptionDialog';
import { PlanPrice } from './PlanParts';
import { useAuth } from '../../context/AuthContext';
import { useSubscriptionPlans } from '../../hooks/use-subscription-plans';
import { errorStatus } from '../../lib/issues';
import { loginUrlWithRedirect } from '../../lib/safeRedirect';
import { formatDay, intervalLabel, localDay, planHref, subscribeError } from '../../lib/subscriptions';
import { subscriptionService } from '../../services/subscription.service';
import type { Subscription, SubscriptionPlan } from '../../types/subscription.types';

/** Signing in returns to the plan with this parameter, which opens the dialog again. */
export const SUBSCRIBE_PARAM = 'subscribe';

/** "Subscribe Now" for any page that shows plans: `start(plan)`, and `dialog` to render once. */
export function useSubscribe() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [plan, setPlan] = useState<SubscriptionPlan | null>(null);

  const signIn = useCallback((target: SubscriptionPlan) => {
    router.push(loginUrlWithRedirect(`${planHref(target.slug)}?${SUBSCRIBE_PARAM}=1`));
  }, [router]);

  const start = useCallback((target: SubscriptionPlan) => {
    if (isAuthenticated) setPlan(target);
    else signIn(target);
  }, [isAuthenticated, signIn]);

  const dialog = plan && <SubscribeDialog key={plan.planId} plan={plan} onClose={() => setPlan(null)} onSignIn={() => { setPlan(null); signIn(plan); }} />;
  return { start, dialog };
}

function SubscribeDialog({ plan, onClose, onSignIn }: { plan: SubscriptionPlan; onClose: () => void; onSignIn: () => void }) {
  const { accessToken } = useAuth();
  const { reload } = useSubscriptionPlans();
  const [firstBoxOn, setFirstBoxOn] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<Subscription | null>(null);
  const sendingRef = useRef(false);
  const dateRef = useRef<HTMLInputElement>(null);
  const tomorrow = localDay(1);

  const submit = async () => {
    if (sendingRef.current) return;
    // A half-typed date reads as empty: say so instead of quietly starting today.
    if (dateRef.current?.validity.badInput) { setError('Enter a complete date, or clear it to start today.'); return; }
    if (firstBoxOn && firstBoxOn < tomorrow) { setError('Choose a date from tomorrow, or clear it to start today.'); return; }
    sendingRef.current = true;
    setBusy(true);
    setError('');
    try {
      setCreated(await subscriptionService.createSubscription({ planId: plan.planId, ...(firstBoxOn ? { firstBoxOn } : {}) }, accessToken));
    } catch (err: unknown) {
      const status = errorStatus(err);
      if (status === 401) { onSignIn(); return; }
      // The plan or the whole feature was switched off meanwhile.
      if (status === 404 || status === 422) void reload();
      setError(subscribeError(err));
    } finally {
      sendingRef.current = false;
      setBusy(false);
    }
  };

  if (created) {
    const next = formatDay(created.nextBoxOn);
    return (
      <SubscriptionDialog
        title="Subscription confirmed"
        onClose={onClose}
        footer={<>
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
          <Link className="btn primary" href="/account/subscriptions">View My Subscriptions</Link>
        </>}
      >
        <div className="sbx-done" role="status">
          <CheckCircle2 size={34} aria-hidden="true" />
          <h3>{created.planName || plan.name}</h3>
          <p>You’re subscribed. {next ? <>Your next box is due on <b>{next}</b>.</> : 'Your first box will be prepared soon.'}</p>
          <p className="sbx-help">When it’s ready, we’ll add the items to your cart and email you. Nothing is charged until you check out.</p>
        </div>
      </SubscriptionDialog>
    );
  }

  return (
    <SubscriptionDialog
      title="Start your subscription"
      busy={busy}
      onClose={onClose}
      footer={<>
        <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>Not now</button>
        <button type="button" className="btn primary" onClick={() => void submit()} disabled={busy}>
          {busy ? <><Loader2 size={14} className="spin" aria-hidden="true" /> Subscribing…</> : 'Confirm Subscription'}
        </button>
      </>}
    >
      <div className="sbx-summary">
        <div>
          <h3>{plan.name}</h3>
          <span className="sbx-help">{intervalLabel(plan.intervalDays)}</span>
        </div>
        <PlanPrice plan={plan} />
      </div>
      <label className="sbx-field">
        <span>First box date (optional)</span>
        <input ref={dateRef} type="date" value={firstBoxOn} min={tomorrow} disabled={busy} onChange={(event) => { setFirstBoxOn(event.target.value); setError(''); }} />
        <small>Leave empty to start today.</small>
      </label>
      <p className="sbx-help">No card is saved and nothing is charged automatically. When each box is ready, its items go into your cart and you check out yourself. Prices are the store’s prices on that day.</p>
      {error && <div className="auth-error" role="alert">{error}</div>}
    </SubscriptionDialog>
  );
}
