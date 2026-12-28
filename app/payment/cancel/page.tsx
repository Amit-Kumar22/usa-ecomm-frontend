'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import StoreHeader from '../../../components/layout/StoreHeader';
import { useAuth } from '../../../context/AuthContext';
import {
  paymentService,
  PENDING_PAYPAL_ORDER_NUMBER_STORAGE_KEY,
  PENDING_PAYPAL_ORDER_STORAGE_KEY,
} from '../../../services/payment.service';
import { customerOrderStatusLabel, isOrderVerifying, ORDER_VERIFICATION_LABEL, ORDER_VERIFICATION_MESSAGE } from '../../../lib/orders';
import type { PaymentStatus } from '../../../types/payment.types';

export default function PayPalCancelPage() {
  const { accessToken, loading: authLoading } = useAuth();
  const [identifiersReady, setIdentifiersReady] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [status, setStatus] = useState<PaymentStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [error, setError] = useState('');
  const statusRequestInFlightRef = useRef(false);
  // PayPal appends ?token=<PayPal order id> to the cancel link.
  const [paypalOrderId, setPaypalOrderId] = useState('');
  // A cancelled gift card purchase: never touch the saved pending order.
  const [giftCardCancelled, setGiftCardCancelled] = useState(false);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.has('giftCard')) {
      setGiftCardCancelled(true);
      setLoadingStatus(false);
      return;
    }
    let storedOrderId = '';
    let storedOrderNumber = '';
    try {
      storedOrderId = window.sessionStorage.getItem(PENDING_PAYPAL_ORDER_STORAGE_KEY) || '';
      storedOrderNumber = window.sessionStorage.getItem(PENDING_PAYPAL_ORDER_NUMBER_STORAGE_KEY) || '';
    } catch (storageError: unknown) {
      console.warn('Unable to read the saved PayPal cancellation state.', storageError);
    }

    setOrderId(query.get('orderId') || storedOrderId);
    setPaypalOrderId(query.get('token')?.trim() || '');
    setOrderNumber(query.get('orderNumber') || storedOrderNumber);
    setIdentifiersReady(true);
  }, []);

  useEffect(() => {
    if (!identifiersReady || authLoading) return;
    if (!orderId || !accessToken) {
      setLoadingStatus(false);
      return;
    }
    if (statusRequestInFlightRef.current) return;

    statusRequestInFlightRef.current = true;
    // Tell the backend the customer cancelled (safe to repeat; the order stays payable until
    // payableUntil). Its answer does not matter here: the status read below is the source of truth.
    const cancelled = paypalOrderId
      ? paymentService.cancelPayPalOrder(orderId, paypalOrderId, accessToken).catch(() => undefined)
      : Promise.resolve(undefined);
    cancelled
      .then(() => paymentService.getStatus(orderId, accessToken))
      .then((result) => {
        setStatus(result);
        if (result.orderNumber) setOrderNumber(result.orderNumber);
        setError('');
      })
      .catch((requestError: unknown) => {
        setError(requestError instanceof Error ? requestError.message : 'Unable to load order status.');
      })
      .finally(() => {
        statusRequestInFlightRef.current = false;
        setLoadingStatus(false);
      });
  }, [accessToken, authLoading, identifiersReady, orderId, paypalOrderId]);

  const orderLabel = status?.orderNumber || orderNumber || orderId;

  if (giftCardCancelled) {
    return (
      <>
        <StoreHeader showSubNav={false} showLocation={false} />
        <main className="payment-page payment-result-page">
          <div className="account-card payment-result-card">
            <XCircle size={38} aria-hidden="true" />
            <h1 className="page-title">Gift Card Payment Not Completed</h1>
            <p>The PayPal payment was cancelled, so you were not charged and no gift card was issued.</p>
            <div className="checkout-success-actions">
              <Link className="btn primary" href="/account/gift-cards">My gift cards</Link>
              <Link className="btn ghost" href="/products">Continue Shopping</Link>
            </div>
          </div>
        </main>
      </>
    );
  }
  // Being verified by the store: nothing to pay again, and not a failed payment.
  const verifying = isOrderVerifying(status?.orderStatus) && !status?.confirming && !status?.payable;
  const paymentConfirmed = status?.orderStatus === 'PAID' || verifying;
  const paymentPending = Boolean(status?.confirming || status?.orderStatus === 'PAYMENT_PENDING_REVIEW');
  const retryEligible = Boolean(status?.payable && !paymentConfirmed && !paymentPending);

  return (
    <>
      <StoreHeader showSubNav={false} showLocation={false} />
      <main className="payment-page payment-result-page">
        <div className="account-card payment-result-card">
          {paymentConfirmed ? (
            <CheckCircle2 size={38} aria-hidden="true" />
          ) : paymentPending ? (
            <AlertTriangle size={38} aria-hidden="true" />
          ) : (
            <XCircle size={38} aria-hidden="true" />
          )}
          <h1 className="page-title">
            {verifying ? ORDER_VERIFICATION_LABEL : paymentConfirmed ? 'Payment Confirmed' : paymentPending ? 'Payment Under Review' : 'Payment Not Completed'}
          </h1>
          <p>
            {verifying ? ORDER_VERIFICATION_MESSAGE : paymentConfirmed
              ? 'The backend has confirmed this order as paid.'
              : paymentPending
                ? 'The backend is still confirming this payment. Please do not start another payment attempt.'
                : 'The PayPal payment was cancelled or could not be completed. Your order has not been cancelled or marked as paid. You can retry the payment or return to checkout.'}
          </p>
          {orderLabel && <p>Order: <b>{orderLabel}</b></p>}
          {loadingStatus && <p className="muted">Checking whether this order is still payable...</p>}
          {status?.orderStatus && !verifying && <p>Current order status: <b>{customerOrderStatusLabel(status.orderStatus)}</b></p>}
          {error && <div className="auth-error" role="status">{error}</div>}
          {!accessToken && !authLoading && orderId && (
            <p className="muted">Sign in to check whether this order is eligible for another payment attempt.</p>
          )}
          <div className="checkout-success-actions">
            {retryEligible && orderId && (
              <Link className="btn primary" href={`/payment/${encodeURIComponent(orderId)}`}>Retry Payment</Link>
            )}
            {orderId && (
              <Link className="btn ghost" href={`/account/orders/${encodeURIComponent(orderId)}`}>
                View Order Details
              </Link>
            )}
            {paymentConfirmed ? (
              <Link className="btn ghost" href="/products">Continue Shopping</Link>
            ) : (
              <Link className="btn ghost" href="/checkout">Return to Checkout</Link>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
