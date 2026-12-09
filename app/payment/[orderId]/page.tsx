'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext';
import { paymentService, PENDING_PAYPAL_ORDER_NUMBER_STORAGE_KEY, PENDING_PAYPAL_ORDER_STORAGE_KEY } from '../../../services/payment.service';
import { newIdempotencyKey } from '../../../lib/payments';
import type { PaymentStatus } from '../../../types/payment.types';
import StoreHeader from '../../../components/layout/StoreHeader';

function getTrustedPayPalApprovalUrl(value: string): string | null {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    const isPayPalHost = hostname === 'paypal.com' || hostname.endsWith('.paypal.com');
    if (url.protocol !== 'https:' || !isPayPalHost || url.username || url.password || url.port) return null;
    return value;
  } catch {
    return null;
  }
}

function formatMoney(m?: { amount: string; currency: string } | null) {
  if (!m) return '—';
  const num = Number(m.amount);
  const value = Number.isFinite(num) ? num.toFixed(2) : m.amount;
  return m.currency && m.currency !== 'USD' ? `${m.currency} ${value}` : `$${value}`;
}

export default function PaymentPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = Array.isArray(params.orderId) ? params.orderId[0] : params.orderId;
  const { accessToken, loading: authLoading } = useAuth();

  const [status, setStatus] = useState<PaymentStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [creatingPayment, setCreatingPayment] = useState(false);
  const [error, setError] = useState('');
  const [retryingSameAttempt, setRetryingSameAttempt] = useState(false);
  const creatingPaymentRef = useRef(false);
  const retryKeyRef = useRef('');

  const loadStatus = useCallback(async () => {
    if (!orderId || !accessToken) return;
    setLoading(true);
    setError('');
    try {
      setStatus(await paymentService.getStatus(orderId, accessToken));
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to load payment status.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, orderId]);

  useEffect(() => {
    if (authLoading) return;
    if (!accessToken) {
      setLoading(false);
      return;
    }
    void loadStatus();
  }, [accessToken, authLoading, loadStatus]);

  const paid = status?.orderStatus === 'PAID';
  const pendingConfirmation = Boolean(
    status?.confirming || status?.orderStatus === 'PAYMENT_PENDING_REVIEW',
  );
  const canPay = Boolean(status?.payable && !paid && !pendingConfirmation);
  const paymentState = status?.orderStatus === 'PAID'
    ? 'paid'
    : pendingConfirmation
      ? 'pending'
      : status?.orderStatus === 'CANCELLED'
        ? 'cancelled'
        : status?.orderStatus === 'EXPIRED'
          ? 'expired'
          : status?.payment?.status === 'FAILED'
            ? 'failed'
            : 'pending';

  const continueToPayPal = async () => {
    if (!canPay || !accessToken || creatingPaymentRef.current) return;
    creatingPaymentRef.current = true;
    setCreatingPayment(true);
    setError('');
    let createRequestSucceeded = false;
    try {
      const idempotencyKey = retryKeyRef.current || newIdempotencyKey();
      retryKeyRef.current = idempotencyKey;

      try {
        window.sessionStorage.setItem(PENDING_PAYPAL_ORDER_STORAGE_KEY, orderId);
        window.sessionStorage.setItem(PENDING_PAYPAL_ORDER_NUMBER_STORAGE_KEY, status?.orderNumber || '');
      } catch {
        throw new Error('Unable to save your order details for the PayPal return. Please enable browser storage and try again.');
      }

      const paypalOrder = await paymentService.createPayPalOrder(orderId, idempotencyKey, accessToken);
      createRequestSucceeded = true;
      if (!paypalOrder.paypalOrderId?.trim() || !paypalOrder.approveUrl?.trim()) {
        throw new Error('PayPal returned an incomplete order response. Please try again.');
      }

      const approvalUrl = getTrustedPayPalApprovalUrl(paypalOrder.approveUrl);
      if (!approvalUrl) {
        throw new Error('PayPal returned an invalid approval link. Please try again.');
      }

      window.location.assign(approvalUrl);
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to start PayPal payment.');
      const serviceUnavailable = requestError instanceof Error
        && 'status' in requestError
        && requestError.status === 503;
      const retrySameAttempt = serviceUnavailable || createRequestSucceeded;
      if (!retrySameAttempt) retryKeyRef.current = '';
      setRetryingSameAttempt(retrySameAttempt);
      creatingPaymentRef.current = false;
      setCreatingPayment(false);
    }
  };

  if (authLoading || loading) {
    return <main className="wrap" style={{ padding: '40px 0' }}><p className="muted">Loading payment...</p></main>;
  }

  if (!accessToken) {
    return (
      <main className="wrap" style={{ padding: '40px 0' }}>
        <div className="account-card">
          <h1 className="page-title">Sign in to continue</h1>
          <p>Sign in to check this order and continue to payment.</p>
          <Link className="btn primary" href="/login">Sign in</Link>
        </div>
      </main>
    );
  }

  return (
    <>
      <StoreHeader showSubNav={false} showLocation={false} />
      <main className="payment-page">
        {error && <div className="auth-error payment-page-alert" role="alert">{error}</div>}
        <section className="payment-checkout-card">
          <p className="payment-order-label">Order {status?.orderNumber || orderId}</p>
          <h1>{paid ? 'Payment successful' : pendingConfirmation ? 'Payment processing' : 'Pay'} <span>{formatMoney(status?.total)}</span></h1>
          {paid ? (
            <p className="payment-message">Your payment is confirmed. Order {status?.orderNumber || orderId} is paid.</p>
          ) : pendingConfirmation ? (
            <p className="payment-message">{status?.orderStatus === 'PAYMENT_PENDING_REVIEW'
              ? 'Your payment is under review. Please wait for confirmation before trying again.'
              : 'Payment confirmation is in progress. Please wait before trying again.'}</p>
          ) : (
            <p className="payment-message">You will be redirected to PayPal to approve this payment.</p>
          )}
          {status?.payableUntil && !paid && <p className="payment-expiry">Pay before {new Date(status.payableUntil).toLocaleString()}</p>}
          {status?.payment?.failureReason && <p className="payment-failure">{status.payment.failureReason}</p>}
          {canPay && (
            <button className="btn primary payment-paypal-button" onClick={continueToPayPal} disabled={creatingPayment}>
              {creatingPayment
                ? retryingSameAttempt ? 'Retrying PayPal...' : 'Connecting to PayPal...'
                : retryingSameAttempt ? 'Retry PayPal' : 'Pay with PayPal'}
            </button>
          )}
          {!paid && !status?.payable && !pendingConfirmation && <p className="payment-failure">This order is no longer payable.</p>}
          <button className="payment-refresh" onClick={() => void loadStatus()} disabled={loading}>Refresh payment status</button>
        </section>

        <section className="payment-status-section" aria-labelledby="payment-status-title">
          <h2 id="payment-status-title">Payment status</h2>
          <div className="payment-status-grid">
            <article className={`payment-status-card ${paymentState === 'paid' ? 'is-current' : ''}`}>
              <small>PAID</small><b>Success</b><p>Payment received and confirmed.</p>
            </article>
            <article className={`payment-status-card ${paymentState === 'pending' ? 'is-current' : ''}`}>
              <small>PENDING / REVIEW</small><b>Payment pending</b><p>We&apos;re waiting for PayPal to confirm the payment.</p>
            </article>
            <article className={`payment-status-card ${paymentState === 'failed' ? 'is-current' : ''}`}>
              <small>FAILED / DECLINED</small><b>Payment failed</b><p>{status?.payment?.failureReason || 'Payment could not be completed.'}</p>
            </article>
            <article className={`payment-status-card ${paymentState === 'expired' ? 'is-current' : ''}`}>
              <small>EXPIRED</small><b>Time ran out</b><p>This payment window has ended.</p>
            </article>
            <article className={`payment-status-card ${paymentState === 'cancelled' ? 'is-current' : ''}`}>
              <small>CANCELLED</small><b>Order cancelled</b><p>This order has been cancelled.</p>
            </article>
          </div>
          <div className="payment-page-links">
            {paid && <Link href={`/account/orders/${encodeURIComponent(orderId)}`}>View order</Link>}
            <Link href="/products">Continue shopping</Link>
          </div>
        </section>
      </main>
    </>
  );
}
