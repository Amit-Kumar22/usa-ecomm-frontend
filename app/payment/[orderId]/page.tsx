'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext';
import { paymentService, PENDING_PAYPAL_ORDER_NUMBER_STORAGE_KEY, PENDING_PAYPAL_ORDER_STORAGE_KEY } from '../../../services/payment.service';
import { newIdempotencyKey } from '../../../lib/payments';
import type { PaymentStatus } from '../../../types/payment.types';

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
    <main className="wrap cart-layout">
      <div>
        <h1 className="page-title">Payment</h1>
        {error && <div className="auth-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
        {paid && (
          <div className="auth-success" style={{ marginBottom: 12 }}>
            Payment successful! Order {status?.orderNumber || orderId} is paid.
          </div>
        )}
        <div className="account-card" style={{ marginBottom: 16 }}>
          <h2>Order Summary</h2>
          <p>Order: <b>{status?.orderNumber || orderId}</b></p>
          <p>Status: <b>{status?.orderStatus || 'Unknown'}</b></p>
          <p>Total: <b>{formatMoney(status?.total)}</b></p>
          {status?.payableUntil && <p>Pay before: <b>{new Date(status.payableUntil).toLocaleString()}</b></p>}
          {status?.payment?.failureReason && <p>Failure: {status.payment.failureReason}</p>}
          {pendingConfirmation && (
            <p className="muted">
              {status?.orderStatus === 'PAYMENT_PENDING_REVIEW'
                ? 'Payment is under review. Please wait for confirmation before trying again.'
                : 'Payment confirmation is in progress. Please wait before trying again.'}
            </p>
          )}
        </div>

        {canPay && (
          <div className="account-card">
            <h2>Pay with PayPal</h2>
            <p>You will be redirected to PayPal to approve this payment.</p>
            <button className="btn primary" onClick={continueToPayPal} disabled={creatingPayment}>
              {creatingPayment
                ? retryingSameAttempt ? 'Retrying PayPal...' : 'Connecting to PayPal...'
                : retryingSameAttempt ? 'Retry PayPal' : 'Continue to PayPal'}
            </button>
          </div>
        )}

        {!paid && !status?.payable && !pendingConfirmation && (
          <div className="auth-error">This order is no longer payable.</div>
        )}
      </div>
      <aside className="cart-summary">
        <h3>Actions</h3>
        <button className="btn ghost" style={{ width: '100%' }} onClick={() => void loadStatus()} disabled={loading}>
          Refresh status
        </button>
        <Link className="btn ghost" style={{ width: '100%', marginTop: 8, textAlign: 'center' }} href="/products">
          Continue shopping
        </Link>
        {paid && (
          <Link className="btn primary" style={{ width: '100%', marginTop: 8, textAlign: 'center' }} href={`/account/orders/${encodeURIComponent(orderId)}`}>
            View order details
          </Link>
        )}
      </aside>
    </main>
  );
}
