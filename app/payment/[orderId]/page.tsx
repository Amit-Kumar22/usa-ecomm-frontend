'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext';
import { useCurrency } from '../../../context/CurrencyContext';
import { useCart } from '../../../context/CartContext';
import { paymentService, PENDING_PAYPAL_ORDER_NUMBER_STORAGE_KEY, PENDING_PAYPAL_ORDER_STORAGE_KEY } from '../../../services/payment.service';
import { newIdempotencyKey } from '../../../lib/payments';
import { isOrderVerifying, ORDER_VERIFICATION_LABEL, ORDER_VERIFICATION_MESSAGE } from '../../../lib/orders';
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

export default function PaymentPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = Array.isArray(params.orderId) ? params.orderId[0] : params.orderId;
  const { accessToken, loading: authLoading } = useAuth();
  const { format: formatEstimate, formatCharge, isConverted, option: currencyOption } = useCurrency();
  // PayPal is charged the order's own amount and currency; the display currency is only an estimate.
  const formatMoney = (m?: Parameters<typeof formatCharge>[0]) => formatCharge(m) || '—';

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

  const { refresh: refreshCart } = useCart();

  // When the deadline passes while this page is open, ask the server for the new state.
  useEffect(() => {
    if (!status?.payableUntil || status.orderStatus !== 'PENDING_PAYMENT') return;
    const remaining = Date.parse(status.payableUntil) - Date.now();
    if (!Number.isFinite(remaining)) return;
    const timer = setTimeout(() => void loadStatus(), Math.max(remaining, 0) + 2000);
    return () => clearTimeout(timer);
  }, [status?.payableUntil, status?.orderStatus, loadStatus]);

  const expired = status?.orderStatus === 'EXPIRED';
  // An expired order releases its stock and puts the items back in the cart.
  useEffect(() => {
    if (expired) void refreshCart().catch(() => undefined);
  }, [expired, refreshCart]);

  // Being verified by the store: nothing to pay here, the order is already placed.
  const verifying = isOrderVerifying(status?.orderStatus) && !status?.confirming && !status?.payable;
  const paid = status?.orderStatus === 'PAID' || verifying;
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
    return (
      <>
        <StoreHeader showSubNav={false} showLocation={false} />
        <main className="payment-page payment-page-loading"><p className="muted">Loading payment...</p></main>
      </>
    );
  }

  if (!accessToken) {
    return (
      <>
        <StoreHeader showSubNav={false} showLocation={false} />
        <main className="payment-page payment-result-page">
          <div className="account-card payment-result-card">
          <h1 className="page-title">Sign in to continue</h1>
          <p>Sign in to check this order and continue to payment.</p>
          <Link className="btn primary" href="/login">Sign in</Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <StoreHeader showSubNav={false} showLocation={false} />
      <main className="payment-page">
        {error && <div className="auth-error payment-page-alert" role="alert">{error}</div>}
        <section className="payment-checkout-card">
          <p className="payment-order-label">Order {status?.orderNumber || orderId}</p>
          <h1>{verifying ? ORDER_VERIFICATION_LABEL : paid ? 'Payment successful' : pendingConfirmation ? 'Payment processing' : 'Pay'} <span>{formatMoney(status?.total)}</span></h1>
          {verifying ? (
            <p className="payment-message">{status?.orderPaymentStatus === 'PAID' && 'Your payment is confirmed. '}{ORDER_VERIFICATION_MESSAGE}</p>
          ) : paid ? (
            <p className="payment-message">Your payment is confirmed. Order {status?.orderNumber || orderId} is paid.</p>
          ) : pendingConfirmation ? (
            <p className="payment-message">{status?.orderStatus === 'PAYMENT_PENDING_REVIEW'
              ? 'Your payment is under review. Please wait for confirmation before trying again.'
              : 'Payment confirmation is in progress. Please wait before trying again.'}</p>
          ) : (
            <p className="payment-message">You will be redirected to PayPal to approve this payment.</p>
          )}
          {isConverted && status?.total && (
            <p className="currency-charge-note">
              PayPal charges <b>{formatCharge(status.total)}</b> (about {formatEstimate(status.total)}).
              {' '}Your bank or card may convert this to {currencyOption.code} at its own rate.
            </p>
          )}
          {status?.payableUntil && !paid && <p className="payment-expiry">Pay before {new Date(status.payableUntil).toLocaleString()}</p>}
          {status?.payment?.failureReason && !verifying && <p className="payment-failure">{status.payment.failureReason}</p>}
          {canPay && (
            <button className="btn primary payment-paypal-button" onClick={continueToPayPal} disabled={creatingPayment}>
              {creatingPayment
                ? retryingSameAttempt ? 'Retrying PayPal...' : 'Connecting to PayPal...'
                : retryingSameAttempt ? 'Retry PayPal' : 'Pay with PayPal'}
            </button>
          )}
          {expired ? (
            <p className="payment-failure">
              Your payment session has expired, so this order was not placed. The items have been returned to your cart.
              {' '}<Link href="/cart">Return to cart</Link> to check out again.
            </p>
          ) : !paid && !status?.payable && !pendingConfirmation && <p className="payment-failure">This order is no longer payable.</p>}
          <button className="payment-refresh" onClick={() => void loadStatus()} disabled={loading}>Refresh payment status</button>
        </section>

        <div className="payment-page-links">
          {paid && <Link href={`/account/orders/${encodeURIComponent(orderId)}`}>View order</Link>}
          <Link href="/products">Continue shopping</Link>
        </div>
      </main>
    </>
  );
}
