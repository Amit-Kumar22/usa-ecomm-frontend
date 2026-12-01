'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext';
import { paymentService } from '../../../services/payment.service';
import type { PaymentStatus } from '../../../types/payment.types';

declare global {
  interface Window {
    paypal?: any;
  }
}

function formatMoney(m?: { amount: string; currency: string } | null) {
  if (!m) return '';
  const num = Number(m.amount);
  const value = Number.isFinite(num) ? num.toFixed(2) : m.amount;
  return m.currency && m.currency !== 'USD' ? `${m.currency} ${value}` : `$${value}`;
}

export default function PaymentPage() {
  const params = useParams();
  const orderId = (params?.orderId as string) || '';
  const { accessToken } = useAuth();
  const router = useRouter();

  const [status, setStatus] = useState<PaymentStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sdkReady, setSdkReady] = useState(false);
  const [polling, setPolling] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const renderedRef = useRef(false);
  const pollRef = useRef<any>(null);

  const loadStatus = async () => {
    if (!orderId || !accessToken) return;
    try {
      const s = await paymentService.getStatus(orderId, accessToken);
      setStatus(s);
      return s;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load payment status');
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, accessToken]);

  // Polling
  useEffect(() => {
    if (!status) return;
    if (status.confirming || status.orderStatus === 'PAYMENT_PENDING_REVIEW') {
      setPolling(true);
      pollRef.current = setInterval(async () => {
        const s = await paymentService.getStatus(orderId, accessToken).catch(() => null);
        if (s) setStatus(s);
        if (s && !s.confirming && s.orderStatus !== 'PAYMENT_PENDING_REVIEW') {
          clearInterval(pollRef.current);
          setPolling(false);
        }
      }, 3000);
    } else {
      setPolling(false);
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [status?.confirming, status?.orderStatus, orderId, accessToken]);

  // Load PayPal SDK
  useEffect(() => {
    const clientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
    if (!clientId) {
      setError('PayPal client ID is not configured.');
      return;
    }
    if (window.paypal) {
      setSdkReady(true);
      return;
    }
    const script = document.createElement('script');
    script.src = `https://www.paypal.com/sdk/js?client-id=${clientId}&currency=USD`;
    script.onload = () => setSdkReady(true);
    script.onerror = () => setError('Failed to load PayPal SDK.');
    document.body.appendChild(script);
  }, []);

  // Render PayPal button
  useEffect(() => {
    if (!sdkReady || !window.paypal || !containerRef.current || renderedRef.current) return;
    if (!status?.payable) return;
    renderedRef.current = true;
    window.paypal.Buttons({
      createOrder: async () => {
        const key = (typeof crypto !== 'undefined' ? crypto.randomUUID() : `${Date.now()}`);
        const res = await paymentService.createPayPal(orderId, key, accessToken);
        return res.paypalOrderId;
      },
      onApprove: async (data: any) => {
        setError('');
        try {
          await paymentService.capturePayPal(orderId, data.orderID, accessToken);
          await loadStatus();
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'Capture failed');
          await loadStatus();
        }
      },
      onCancel: async (data: any) => {
        try {
          await paymentService.cancelPayPal(orderId, data.orderID, accessToken);
        } catch {
          /* ignore */
        }
        setError('Payment cancelled.');
        await loadStatus();
      },
      onError: (err: any) => {
        setError('PayPal error occurred. Please try again.');
      },
    }).render(containerRef.current);
  }, [sdkReady, status?.payable, orderId, accessToken]);

  if (loading) {
    return <main className="wrap" style={{ padding: '40px 0' }}><p className="muted">Loading payment...</p></main>;
  }

  const paid = status?.orderStatus === 'PAID';

  return (
    <main className="wrap cart-layout">
      <div>
        <h1 className="page-title">Payment</h1>
        {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}
        {paid && (
          <div className="auth-success" style={{ marginBottom: 12 }}>
            Payment successful! Order {status?.orderNumber} is paid.
          </div>
        )}
        <div className="account-card" style={{ marginBottom: 16 }}>
          <h2>Order Summary</h2>
          <p>Order: <b>{status?.orderNumber}</b></p>
          <p>Status: <b>{status?.orderStatus}</b></p>
          <p>Total: <b>{formatMoney(status?.total)}</b></p>
          {status?.payableUntil && <p>Pay before: <b>{new Date(status.payableUntil).toLocaleString()}</b></p>}
          {status?.payment?.failureReason && <p>Failure: {status.payment.failureReason}</p>}
          {status?.confirming && <p className="muted">Confirming payment...</p>}
          {polling && <p className="muted">Checking payment status...</p>}
        </div>

        {!paid && status?.payable && (
          <div className="account-card">
            <h2>Pay with PayPal</h2>
            <div ref={containerRef} />
          </div>
        )}

        {!paid && !status?.payable && (
          <div className="auth-error">This order is no longer payable.</div>
        )}
      </div>
      <aside className="cart-summary">
        <h3>Actions</h3>
        <button className="btn ghost" style={{ width: '100%' }} onClick={loadStatus} disabled={loading}>Refresh status</button>
        <Link className="btn ghost" style={{ width: '100%', marginTop: 8, textAlign: 'center' }} href="/products">Continue shopping</Link>
        {paid && <Link className="btn primary" style={{ width: '100%', marginTop: 8, textAlign: 'center' }} href="/account/orders">View orders</Link>}
      </aside>
    </main>
  );
}
