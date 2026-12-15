'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import StoreHeader from '../../../components/layout/StoreHeader';
import {
  paymentService,
  PENDING_PAYPAL_ORDER_NUMBER_STORAGE_KEY,
  PENDING_PAYPAL_ORDER_STORAGE_KEY,
} from '../../../services/payment.service';
import type { PaymentStatus } from '../../../types/payment.types';

const MAX_STATUS_ATTEMPTS = 20;
const STATUS_POLL_INTERVAL_MS = 3000;

function isAwaitingConfirmation(status: PaymentStatus | null): boolean {
  return Boolean(status?.confirming || status?.orderStatus === 'PAYMENT_PENDING_REVIEW');
}

function formatMoney(m?: { amount: string; currency: string } | null): string {
  if (!m) return '—';
  const amount = Number(m.amount);
  if (!Number.isFinite(amount)) return `${m.currency || 'USD'} ${m.amount}`;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: m.currency || 'USD',
    }).format(amount);
  } catch {
    return `${m.currency || 'USD'} ${amount.toFixed(2)}`;
  }
}

export default function PayPalReturnPage() {
  const { accessToken, loading: authLoading } = useAuth();
  const [identifiersReady, setIdentifiersReady] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [status, setStatus] = useState<PaymentStatus | null>(null);
  const [statusError, setStatusError] = useState('');
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [attempts, setAttempts] = useState(0);

  const mountedRef = useRef(false);
  const statusRequestInFlightRef = useRef(false);
  const attemptRef = useRef(0);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    const query = new URLSearchParams(window.location.search);
    let storedOrderId = '';
    let storedOrderNumber = '';

    try {
      storedOrderId = window.sessionStorage.getItem(PENDING_PAYPAL_ORDER_STORAGE_KEY) || '';
      storedOrderNumber = window.sessionStorage.getItem(PENDING_PAYPAL_ORDER_NUMBER_STORAGE_KEY) || '';
    } catch (storageError: unknown) {
      console.warn('Unable to read the saved PayPal return state.', storageError);
    }

    const queryOrderId = query.get('orderId');
    const resolvedOrderId = queryOrderId?.trim() ? queryOrderId : storedOrderId;

    setOrderId(resolvedOrderId);
    setOrderNumber(query.get('orderNumber') || storedOrderNumber);
    setIdentifiersReady(true);
    if (!resolvedOrderId) setLoading(false);

    return () => {
      mountedRef.current = false;
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    };
  }, []);

  const checkPaymentStatus = useCallback(async () => {
    if (!orderId || !accessToken || statusRequestInFlightRef.current) return;
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }

    statusRequestInFlightRef.current = true;
    if (mountedRef.current) setChecking(true);
    const currentAttempt = attemptRef.current + 1;
    attemptRef.current = currentAttempt;
    if (mountedRef.current) setAttempts(currentAttempt);

    try {
      const latestStatus = await paymentService.getStatus(orderId, accessToken);
      if (!mountedRef.current) return;

      setStatus(latestStatus);
      if (latestStatus.orderNumber) setOrderNumber(latestStatus.orderNumber);
      setStatusError('');

      if (isAwaitingConfirmation(latestStatus)) {
        if (currentAttempt < MAX_STATUS_ATTEMPTS) {
          pollTimerRef.current = setTimeout(() => {
            void checkPaymentStatus();
          }, STATUS_POLL_INTERVAL_MS);
        } else {
          setTimedOut(true);
        }
      } else {
        setTimedOut(false);
      }
    } catch (error: unknown) {
      if (!mountedRef.current) return;
      setStatusError(error instanceof Error ? error.message : 'Unable to refresh payment status.');
      if (currentAttempt < MAX_STATUS_ATTEMPTS) {
        pollTimerRef.current = setTimeout(() => {
          void checkPaymentStatus();
        }, STATUS_POLL_INTERVAL_MS);
      } else {
        setTimedOut(true);
      }
    } finally {
      statusRequestInFlightRef.current = false;
      if (mountedRef.current) {
        setChecking(false);
        setLoading(false);
      }
    }
  }, [accessToken, orderId]);

  useEffect(() => {
    if (identifiersReady && !authLoading && !accessToken) {
      setLoading(false);
    }
  }, [accessToken, authLoading, identifiersReady]);

  useEffect(() => {
    if (!identifiersReady || !orderId || !accessToken) return;
    void checkPaymentStatus();
  }, [accessToken, checkPaymentStatus, identifiersReady, orderId]);

  const refreshPaymentStatus = () => {
    if (statusRequestInFlightRef.current) return;
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    attemptRef.current = 0;
    setAttempts(0);
    setTimedOut(false);
    setStatusError('');
    void checkPaymentStatus();
  };

  const paid = status?.orderStatus === 'PAID';
  const underReview = status?.orderStatus === 'PAYMENT_PENDING_REVIEW';
  const processing = !paid && (Boolean(status?.confirming) || underReview || timedOut || !status);

  if (loading || !identifiersReady) {
    return (
      <>
        <StoreHeader showSubNav={false} showLocation={false} />
        <main className="payment-page payment-result-page">
          <div className="account-card payment-result-card"><p className="muted">Loading payment confirmation...</p></div>
        </main>
      </>
    );
  }

  if (!orderId) {
    return (
      <>
        <StoreHeader showSubNav={false} showLocation={false} />
        <main className="payment-page payment-result-page">
          <div className="account-card payment-result-card">
            <h1 className="page-title">Unable to identify your order</h1>
            <p>We could not match this PayPal return to an order. Check your orders for the latest status.</p>
            <Link className="btn primary" href="/account/orders">View my orders</Link>
          </div>
        </main>
      </>
    );
  }

  if (!accessToken) {
    return (
      <>
        <StoreHeader showSubNav={false} showLocation={false} />
        <main className="payment-page payment-result-page">
          <div className="account-card payment-result-card">
            <h1 className="page-title">Sign in to check your payment</h1>
            <p>Your payment has not been confirmed on this page. Sign in, then check your order status.</p>
            <Link className="btn primary" href="/login">Sign in</Link>
            <Link className="btn ghost" href="/account/orders">View my orders</Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <StoreHeader showSubNav={false} showLocation={false} />
      <main className="payment-page payment-result-page">
        <div className="account-card payment-result-card" aria-live="polite">
          {paid ? (
            <>
              <div className="checkout-success-icon"><CheckCircle2 size={34} aria-hidden="true" /></div>
              <h1 className="page-title">Payment Successful</h1>
              <p>Your payment has been confirmed by the backend.</p>
              <p>Order number: <b>{status?.orderNumber || orderNumber || orderId}</b></p>
              <p>Payment status: <b>{status?.payment?.status || status?.orderStatus}</b></p>
              <p>Total: <b>{formatMoney(status?.total)}</b></p>
              <div className="checkout-success-actions">
                <Link className="btn primary" href={`/account/orders/${encodeURIComponent(orderId)}`}>View Order Details</Link>
                <Link className="btn ghost" href="/products">Continue Shopping</Link>
              </div>
            </>
          ) : processing ? (
            <>
              <span className="skeleton" style={{ display: 'block', width: 40, height: 40, borderRadius: '50%', marginBottom: 16 }} />
              {underReview && <AlertTriangle size={26} aria-hidden="true" />}
              <h1 className="page-title">{underReview ? 'Payment Under Review' : 'Confirming your payment...'}</h1>
              <p>
                {underReview
                  ? 'Our payment team is reviewing this transaction. Please do not retry payment while confirmation is pending.'
                  : timedOut
                    ? 'Your payment is still processing. We could not confirm the final status yet.'
                    : 'PayPal returned you to the store. We are checking the payment with the backend.'}
              </p>
              <p>Order number: <b>{status?.orderNumber || orderNumber || orderId}</b></p>
              {status?.orderStatus && <p>Current status: <b>{status.orderStatus}</b></p>}
              {statusError && <div className="auth-error" role="status">{statusError}</div>}
              <p className="muted">Status checks: {attempts}/{MAX_STATUS_ATTEMPTS}</p>
              <button className="btn primary" onClick={refreshPaymentStatus} disabled={checking}>
                {checking ? 'Checking...' : underReview ? 'Check Status' : 'Refresh Status'}
              </button>
            </>
          ) : (
            <>
              <XCircle size={38} aria-hidden="true" />
              <h1 className="page-title">Payment not completed</h1>
              <p>The backend has not confirmed a successful payment. Your order has not been marked as paid.</p>
              <p>Order number: <b>{status?.orderNumber || orderNumber || orderId}</b></p>
              {status?.orderStatus && <p>Payment status: <b>{status.orderStatus}</b></p>}
              {status?.payment?.failureReason && <p>{status.payment.failureReason}</p>}
              {statusError && <div className="auth-error" role="alert">{statusError}</div>}
              <div className="checkout-success-actions">
                {status?.payable && (
                  <Link className="btn primary" href={`/payment/${encodeURIComponent(orderId)}`}>Retry Payment</Link>
                )}
                <Link className="btn ghost" href={`/account/orders/${encodeURIComponent(orderId)}`}>View Order Details</Link>
                <Link className="btn ghost" href="/products">Continue Shopping</Link>
              </div>
              <button className="btn ghost" onClick={refreshPaymentStatus} disabled={checking}>
                {checking ? 'Checking...' : 'Refresh Status'}
              </button>
            </>
          )}
        </div>
      </main>
    </>
  );
}
