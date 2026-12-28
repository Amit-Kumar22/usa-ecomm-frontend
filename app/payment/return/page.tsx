'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useCurrency } from '../../../context/CurrencyContext';
import StoreHeader from '../../../components/layout/StoreHeader';
import GiftCardPaymentReturn, {
  type GiftCardReturnParams,
  readGiftCardReturnParams,
} from '../../../components/payment/GiftCardPaymentReturn';
import {
  paymentService,
  PENDING_PAYPAL_ORDER_NUMBER_STORAGE_KEY,
  PENDING_PAYPAL_ORDER_STORAGE_KEY,
} from '../../../services/payment.service';
import { orderService } from '../../../services/order.service';
import GiftDetails from '../../../components/orders/GiftDetails';
import { CustomerOrderStatusBadge } from '../../../components/orders/CustomerOrderStatus';
import { customerOrderStatusLabel, isOrderVerifying, ORDER_VERIFICATION_LABEL, ORDER_VERIFICATION_MESSAGE } from '../../../lib/orders';
import type { OrderGift } from '../../../types/order.types';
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

type ReturnFlow =
  | { kind: 'detecting' }
  | { kind: 'order' }
  | { kind: 'giftCard'; params: GiftCardReturnParams | null };

/**
 * PayPal sends both payments back here. ?giftCard=<purchaseId>&token=<paypalOrderId> is a gift
 * card purchase: only the gift card capture runs. Without giftCard the regular order flow below
 * runs exactly as before; the two never call each other's capture.
 */
export default function PayPalReturnPage() {
  const [flow, setFlow] = useState<ReturnFlow>({ kind: 'detecting' });

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    setFlow(query.has('giftCard')
      ? { kind: 'giftCard', params: readGiftCardReturnParams(query) }
      : { kind: 'order' });
  }, []);

  if (flow.kind === 'order') return <OrderPaymentReturn />;

  return (
    <>
      <StoreHeader showSubNav={false} showLocation={false} />
      {flow.kind === 'giftCard' ? (
        <GiftCardPaymentReturn params={flow.params} />
      ) : (
        <main className="payment-page payment-result-page">
          <div className="account-card payment-result-card"><p className="muted">Loading payment confirmation...</p></div>
        </main>
      )}
    </>
  );
}

/** Regular order payment return (unchanged). */
function OrderPaymentReturn() {
  const { accessToken, loading: authLoading } = useAuth();
  const { format: formatEstimate, isConverted } = useCurrency();
  const [identifiersReady, setIdentifiersReady] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [status, setStatus] = useState<PaymentStatus | null>(null);
  const [statusError, setStatusError] = useState('');
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [attempts, setAttempts] = useState(0);
  // PayPal appends ?token=<PayPal order id>&PayerID=... to the return link.
  const [paypalOrderId, setPaypalOrderId] = useState('');
  const [captureDone, setCaptureDone] = useState(false);
  const [captureError, setCaptureError] = useState('');
  const captureStartedRef = useRef(false);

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
    setPaypalOrderId(query.get('token')?.trim() || '');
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

  // Capture once with the PayPal order id from the return link, then read the backend status.
  // A token/PayerID in the URL alone never counts as success.
  useEffect(() => {
    if (!identifiersReady || !orderId || !accessToken) return;
    if (!paypalOrderId) {
      setCaptureDone(true);
      return;
    }
    if (captureStartedRef.current) return;
    captureStartedRef.current = true;
    paymentService
      .capturePayPalOrder(orderId, paypalOrderId, accessToken)
      .catch((error: unknown) => {
        // 409 PAYMENT_NOT_APPROVED / 422 PAYMENT_DECLINED etc.: the status check below decides the result.
        if (mountedRef.current) {
          setCaptureError(error instanceof Error ? error.message : 'PayPal could not complete the payment.');
        }
      })
      .finally(() => {
        if (mountedRef.current) setCaptureDone(true);
      });
  }, [accessToken, identifiersReady, orderId, paypalOrderId]);

  useEffect(() => {
    if (!identifiersReady || !orderId || !accessToken || !captureDone) return;
    void checkPaymentStatus();
  }, [accessToken, captureDone, checkPaymentStatus, identifiersReady, orderId]);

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
  // A paid order may first be verified by the store: that is not a failed payment.
  const verifying = isOrderVerifying(status?.orderStatus) && !status?.confirming && !status?.payable;
  const placed = paid || verifying;
  const processing = !placed && (Boolean(status?.confirming) || underReview || timedOut || !status);

  // Don't leave the pending order id behind once the backend has settled the payment.
  useEffect(() => {
    if (!placed) return;
    try {
      window.sessionStorage.removeItem(PENDING_PAYPAL_ORDER_STORAGE_KEY);
      window.sessionStorage.removeItem(PENDING_PAYPAL_ORDER_NUMBER_STORAGE_KEY);
    } catch {
      /* storage unavailable */
    }
  }, [placed]);

  // Gift details come from the order itself. The confirmation stands without them if this read fails.
  const [gift, setGift] = useState<OrderGift | null>(null);
  useEffect(() => {
    if (!placed || !orderId || !accessToken) return;
    let active = true;
    orderService.getOrderDetails(orderId, accessToken)
      .then((detail) => { if (active) setGift(detail.order.gift ?? null); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [accessToken, orderId, placed]);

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
          {verifying ? (
            <>
              <div className="checkout-success-icon"><CheckCircle2 size={34} aria-hidden="true" /></div>
              <h1 className="page-title">{ORDER_VERIFICATION_LABEL}</h1>
              <p>{status?.orderPaymentStatus === 'PAID' && 'Your payment was successful. '}{ORDER_VERIFICATION_MESSAGE}</p>
              <p>Order number: <b>{status?.orderNumber || orderNumber || orderId}</b></p>
              <p>Order status: <CustomerOrderStatusBadge status={status?.orderStatus} /></p>
              <p>Total: <b>{formatMoney(status?.total)}</b>{isConverted && status?.total && <> (≈ {formatEstimate(status.total)})</>}</p>
              <GiftDetails gift={gift} />
              <div className="checkout-success-actions">
                <Link className="btn primary" href={`/account/orders/${encodeURIComponent(orderId)}`}>View Order Details</Link>
                <Link className="btn ghost" href="/products">Continue Shopping</Link>
              </div>
            </>
          ) : paid ? (
            <>
              <div className="checkout-success-icon"><CheckCircle2 size={34} aria-hidden="true" /></div>
              <h1 className="page-title">Payment Successful</h1>
              <p>Your payment has been confirmed by the backend.</p>
              <p>Order number: <b>{status?.orderNumber || orderNumber || orderId}</b></p>
              <p>Payment status: <b>{status?.payment?.status || status?.orderStatus}</b></p>
              <p>Total: <b>{formatMoney(status?.total)}</b>{isConverted && status?.total && <> (≈ {formatEstimate(status.total)})</>}</p>
              <GiftDetails gift={gift} />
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
              {status?.orderStatus && <p>Current status: <b>{customerOrderStatusLabel(status.orderStatus)}</b></p>}
              {statusError && <div className="auth-error" role="status">{statusError}</div>}
              <p className="muted">Status checks: {attempts}/{MAX_STATUS_ATTEMPTS}</p>
              <button className="btn primary" onClick={refreshPaymentStatus} disabled={checking}>
                {checking ? 'Checking...' : underReview ? 'Check Status' : 'Refresh Status'}
              </button>
            </>
          ) : (
            <>
              <XCircle size={38} aria-hidden="true" />
              <h1 className="page-title">Payment Failed</h1>
              <p>The payment was not completed, so your order has not been marked as paid.</p>
              <p>Order number: <b>{status?.orderNumber || orderNumber || orderId}</b></p>
              {status?.orderStatus && <p>Payment status: <b>{customerOrderStatusLabel(status.orderStatus)}</b></p>}
              {status?.payment?.failureReason && <p>{status.payment.failureReason}</p>}
              {captureError && !status?.payment?.failureReason && <div className="auth-error" role="alert">{captureError}</div>}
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
