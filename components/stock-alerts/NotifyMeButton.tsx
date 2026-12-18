'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, BellRing, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useStockAlerts } from '../../context/StockAlertContext';
import { loginUrlWithRedirect } from '../../lib/safeRedirect';

/** Query parameter that asks a product page to finish a "Notify me" started before sign-in. */
export const NOTIFY_QUERY_PARAM = 'notify';

interface NotifyMeButtonProps {
  /** publicId of the OUT_OF_STOCK variant. */
  variantId: string;
  /** Product page path, e.g. /products/gaya-thekua: where the customer returns after signing in. */
  productPath: string;
  productName: string;
  variantName?: string | null;
  /** detail: full-width button with an inline status line. card: compact button for product cards. */
  appearance?: 'detail' | 'card';
  className?: string;
  /** Subscribe as soon as the customer is signed in (used after returning from the login page). */
  autoSubscribe?: boolean;
  onAutoSubscribeHandled?: () => void;
}

type Feedback = { tone: 'success' | 'info' | 'error'; text: string } | null;

export default function NotifyMeButton({
  variantId,
  productPath,
  productName,
  variantName,
  appearance = 'detail',
  className = '',
  autoSubscribe = false,
  onAutoSubscribeHandled,
}: NotifyMeButtonProps) {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { notify } = useCart();
  const { activeAlertFor, ensureLoaded, subscribe } = useStockAlerts();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const autoHandled = useRef(false);

  const subscribed = Boolean(activeAlertFor(variantId));
  const label = variantName ? `${productName} (${variantName})` : productName;

  useEffect(() => {
    if (isAuthenticated) void ensureLoaded();
  }, [isAuthenticated, ensureLoaded]);

  // Feedback belongs to the variant it was shown for.
  useEffect(() => { setFeedback(null); }, [variantId]);

  const show = (next: NonNullable<Feedback>) => {
    if (appearance === 'detail') setFeedback(next);
    notify(next.text);
  };

  const run = async () => {
    if (busy) return;
    if (!isAuthenticated) {
      const returnTo = `${productPath}?${NOTIFY_QUERY_PARAM}=${encodeURIComponent(variantId)}`;
      router.push(loginUrlWithRedirect(returnTo));
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const outcome = await subscribe(variantId);
      switch (outcome.kind) {
        case 'created':
          show({ tone: 'success', text: `We'll let you know as soon as ${label} is back in stock.` });
          break;
        case 'existing':
          show({ tone: 'info', text: `You're already subscribed. We'll notify you when ${label} is back in stock.` });
          break;
        case 'in-stock':
          show({ tone: 'success', text: outcome.message });
          // Reload the page data so the variant shows as available and can be bought.
          router.refresh();
          break;
        default:
          show({ tone: 'error', text: outcome.message });
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!autoSubscribe || autoHandled.current || authLoading || !isAuthenticated) return;
    autoHandled.current = true;
    onAutoSubscribeHandled?.();
    void run();
    // run() reads the latest state; it only needs to fire once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSubscribe, authLoading, isAuthenticated]);

  const handleClick = (e: React.MouseEvent) => {
    // Product cards sit inside a link to the product page.
    e.preventDefault();
    e.stopPropagation();
    if (subscribed) {
      show({ tone: 'info', text: `You're already subscribed. We'll notify you when ${label} is back in stock.` });
      return;
    }
    void run();
  };

  const icon = busy
    ? <Loader2 size={appearance === 'card' ? 13 : 17} className="notify-me-spin" aria-hidden="true" />
    : subscribed
      ? <BellRing size={appearance === 'card' ? 13 : 17} aria-hidden="true" />
      : <Bell size={appearance === 'card' ? 13 : 17} aria-hidden="true" />;

  const text = busy
    ? 'Saving…'
    : subscribed
      ? (appearance === 'card' ? 'Alert set' : "Alert set – we'll notify you")
      : (appearance === 'card' ? 'Notify me' : 'Notify Me When Available');

  const button = (
    <button
      type="button"
      className={`notify-me-btn notify-me-${appearance}${subscribed ? ' is-subscribed' : ''} ${className}`.trim()}
      onClick={handleClick}
      disabled={busy}
      aria-busy={busy}
      aria-label={subscribed ? `Stock alert set for ${label}` : `Notify me when ${label} is back in stock`}
    >
      {icon}
      <span>{text}</span>
    </button>
  );

  if (appearance === 'card') return button;

  return (
    <>
      {button}
      <div className="notify-me-status" role="status" aria-live="polite">
        {feedback ? (
          <p className={`notify-me-feedback is-${feedback.tone}`}>
            {feedback.text}
            {feedback.tone !== 'error' && subscribed && (
              <> <Link href="/account/stock-alerts">Manage alerts</Link></>
            )}
          </p>
        ) : subscribed ? (
          <p className="notify-me-feedback is-info">
            You&apos;re on the list for this option. <Link href="/account/stock-alerts">Manage alerts</Link>
          </p>
        ) : null}
      </div>
    </>
  );
}
