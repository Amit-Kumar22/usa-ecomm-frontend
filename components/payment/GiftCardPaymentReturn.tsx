'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Gift, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { loginUrlWithRedirect } from '../../lib/safeRedirect';
import { giftCardService } from '../../services/gift-card.service';
import type { GiftCardPurchase } from '../../types/gift-card.types';

/** Server ids and PayPal order ids are short tokens of letters, digits, dashes and underscores. */
const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const CAPTURE_TIMEOUT_MS = 30_000;
/** While the server still says PENDING (or a temporary error), ask again this many times. */
const MAX_AUTO_RETRIES = 4;
const RETRY_DELAY_MS = 3000;

type Phase =
  | 'processing'
  | 'paid'
  | 'pending'
  | 'failed'
  | 'refunded'
  | 'temporary'
  | 'rejected'
  | 'notfound'
  | 'signin';

export interface GiftCardReturnParams {
  purchaseId: string;
  paypalOrderId: string;
}

/** Validates ?giftCard=<purchaseId>&token=<paypalOrderId>; null when either is missing or malformed. */
export function readGiftCardReturnParams(query: URLSearchParams): GiftCardReturnParams | null {
  const purchaseId = (query.get('giftCard') || '').trim();
  const paypalOrderId = (query.get('token') || '').trim();
  if (!ID_PATTERN.test(purchaseId) || !ID_PATTERN.test(paypalOrderId)) return null;
  return { purchaseId, paypalOrderId };
}

function errorStatus(error: unknown): number | undefined {
  const status = error && typeof error === 'object' ? (error as { status?: unknown }).status : undefined;
  return typeof status === 'number' ? status : undefined;
}

function formatDateTime(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="payment-page payment-result-page">
      <div className="account-card payment-result-card" aria-live="polite">{children}</div>
    </main>
  );
}

/**
 * PayPal return for a gift card purchase (/payment/return?giftCard=<purchaseId>&token=<paypalOrderId>).
 * Only the gift card capture API is called here; success is decided by the status it returns.
 */
export default function GiftCardPaymentReturn({ params }: { params: GiftCardReturnParams | null }) {
  const { accessToken, loading: authLoading } = useAuth();
  const { format, formatCharge, isConverted } = useCurrency();
  const [phase, setPhase] = useState<Phase>('processing');
  const [purchase, setPurchase] = useState<GiftCardPurchase | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [loginHref, setLoginHref] = useState('/login');

  const inFlightRef = useRef(false);
  const startedRef = useRef(false);
  const autoRetriesRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;

  useEffect(() => {
    setLoginHref(loginUrlWithRedirect(`${window.location.pathname}${window.location.search}`));
    return () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, []);

  const capture = useCallback(async () => {
    if (!params || inFlightRef.current) return;
    const token = tokenRef.current;
    if (!token) {
      setPhase('signin');
      return;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    inFlightRef.current = true;
    setBusy(true);
    setPhase((current) => (current === 'paid' ? current : 'processing'));
    setMessage('');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CAPTURE_TIMEOUT_MS);
    const scheduleRetry = () => {
      if (autoRetriesRef.current >= MAX_AUTO_RETRIES) return false;
      autoRetriesRef.current += 1;
      retryTimerRef.current = setTimeout(() => { void capture(); }, RETRY_DELAY_MS);
      return true;
    };

    try {
      const result = await giftCardService.capturePurchase(params.purchaseId, params.paypalOrderId, token, controller.signal);
      setPurchase(result);
      const status = String(result.status || '').toUpperCase();
      if (status === 'PAID') {
        setPhase('paid');
      } else if (status === 'FAILED') {
        setPhase('failed');
      } else if (status === 'REFUNDED') {
        setPhase('refunded');
      } else if (!scheduleRetry()) {
        // PENDING (or unknown): not confirmed yet; never shown as success.
        setPhase('pending');
      }
    } catch (error: unknown) {
      const status = errorStatus(error);
      if (status === 401) {
        setPhase('signin');
      } else if (status === 404) {
        setPhase('notfound');
      } else if (status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429) {
        setPhase('rejected');
        setMessage(error instanceof Error ? error.message : '');
      } else if (!scheduleRetry()) {
        // Network error, timeout, 408/429 or 5xx: the payment may still go through; nothing is marked failed.
        setPhase('temporary');
        setMessage(controller.signal.aborted
          ? 'The store took too long to answer.'
          : error instanceof Error ? error.message : '');
      }
    } finally {
      clearTimeout(timer);
      inFlightRef.current = false;
      setBusy(false);
    }
  }, [params]);

  // One capture per page load; a reload starts a new one (safe to repeat on the server).
  useEffect(() => {
    if (!params || authLoading || startedRef.current) return;
    if (!accessToken) {
      setPhase('signin');
      return;
    }
    startedRef.current = true;
    void capture();
  }, [accessToken, authLoading, capture, params]);

  const retry = () => {
    if (inFlightRef.current) return;
    autoRetriesRef.current = 0;
    void capture();
  };

  if (!params) {
    return (
      <Shell>
        <XCircle size={38} aria-hidden="true" />
        <h1 className="page-title">We couldn&apos;t read this gift card payment</h1>
        <p>The link PayPal sent you back with is missing the gift card or payment reference, so nothing was charged on this page.</p>
        <p className="muted">If you approved the payment in PayPal, the gift card is still completed automatically and emailed once the payment is confirmed.</p>
        <div className="checkout-success-actions">
          <Link className="btn primary" href="/account/gift-cards">My gift cards</Link>
          <Link className="btn ghost" href="/products">Continue Shopping</Link>
        </div>
      </Shell>
    );
  }

  if (authLoading) {
    return <Shell><p className="muted">Loading payment confirmation...</p></Shell>;
  }

  if (phase === 'signin') {
    return (
      <Shell>
        <h1 className="page-title">Sign in to finish your gift card purchase</h1>
        <p>Your gift card payment has not been confirmed on this page yet. Sign in with the account you used to buy it and we&apos;ll finish it.</p>
        <div className="checkout-success-actions">
          <Link className="btn primary" href={loginHref}>Sign in</Link>
        </div>
      </Shell>
    );
  }

  const amount = purchase?.amount;
  const amountText = amount ? formatCharge(amount) : '';
  const recipient = [purchase?.recipientName, purchase?.recipientEmail].filter(Boolean).join(' · ');

  if (phase === 'paid') {
    return (
      <Shell>
        <div className="checkout-success-icon"><CheckCircle2 size={34} aria-hidden="true" /></div>
        <h1 className="page-title">Gift Card Payment Successful</h1>
        <p>
          Your payment is confirmed
          {purchase?.recipientEmail ? <> and the gift card was emailed to <b>{purchase.recipientEmail}</b></> : ' and the gift card was emailed'}.
        </p>
        {amountText && <p>Amount: <b>{amountText}</b>{isConverted && amount && <> (≈ {format(amount)})</>}</p>}
        {purchase?.recipientName && <p>Recipient: <b>{purchase.recipientName}</b></p>}
        {purchase?.cardLast4 && <p>Gift card: <b>ending {purchase.cardLast4}</b></p>}
        {purchase?.paidAt && <p>Paid: <b>{formatDateTime(purchase.paidAt)}</b></p>}
        <div className="checkout-success-actions">
          <Link className="btn primary" href="/products">Continue Shopping</Link>
          <Link className="btn ghost" href="/account/gift-cards">My gift cards</Link>
        </div>
      </Shell>
    );
  }

  if (phase === 'processing' || phase === 'pending' || phase === 'temporary') {
    const waiting = phase === 'processing';
    return (
      <Shell>
        {waiting
          ? <span className="skeleton" style={{ display: 'block', width: 40, height: 40, borderRadius: '50%', marginBottom: 16 }} />
          : <AlertTriangle size={34} aria-hidden="true" />}
        <h1 className="page-title">
          {waiting ? 'Confirming your Gift Card payment...' : phase === 'pending' ? 'Your payment is still being confirmed' : 'We couldn’t confirm your payment yet'}
        </h1>
        <p>
          {waiting
            ? 'Please keep this page open while we confirm the payment with PayPal.'
            : phase === 'pending'
              ? 'PayPal hasn’t confirmed the payment yet. Nothing more is charged if you check again.'
              : 'Your payment has not been marked as failed. If you approved it in PayPal, checking again is safe and won’t charge you twice.'}
        </p>
        {message && phase === 'temporary' && <div className="auth-error" role="status">{message}</div>}
        {amountText && <p>Amount: <b>{amountText}</b></p>}
        {!waiting && (
          <>
            <p className="muted">If you close this page, the gift card is still completed and emailed once PayPal confirms the payment.</p>
            <button className="btn primary" type="button" onClick={retry} disabled={busy}>
              {busy ? 'Checking...' : 'Check again'}
            </button>
          </>
        )}
      </Shell>
    );
  }

  // failed, refunded, rejected, notfound: the server did not confirm a payment.
  const title = phase === 'refunded'
    ? 'This gift card purchase was refunded'
    : phase === 'notfound'
      ? 'We couldn’t find this gift card purchase'
      : 'Gift Card Payment Failed';
  const body = phase === 'refunded'
    ? 'The payment for this gift card was refunded, so the card is no longer active.'
    : phase === 'notfound'
      ? 'This purchase isn’t linked to your account, or the PayPal payment doesn’t match it. Make sure you are signed in with the account you used to buy it.'
      : phase === 'failed'
        ? 'PayPal didn’t complete the payment, so no gift card was issued.'
        : 'The payment could not be completed, so no gift card was issued.';

  return (
    <Shell>
      {phase === 'refunded' ? <Gift size={38} aria-hidden="true" /> : <XCircle size={38} aria-hidden="true" />}
      <h1 className="page-title">{title}</h1>
      <p>{body}</p>
      {message && <div className="auth-error" role="alert">{message}</div>}
      {amountText && <p>Amount: <b>{amountText}</b></p>}
      {recipient && <p>Recipient: <b>{recipient}</b></p>}
      <div className="checkout-success-actions">
        {phase !== 'refunded' && (
          <button className="btn primary" type="button" onClick={retry} disabled={busy}>
            {busy ? 'Checking...' : 'Try again'}
          </button>
        )}
        <Link className="btn ghost" href="/account/gift-cards">My gift cards</Link>
        <Link className="btn ghost" href="/products">Continue Shopping</Link>
      </div>
    </Shell>
  );
}
