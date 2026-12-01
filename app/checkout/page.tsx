'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useRouter } from 'next/navigation';
import { checkoutService } from '../../services/checkout.service';
import { addressService } from '../../services/address.service';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import type { Address, AddressRequest, CheckoutPreview, Order } from '../../types/checkout.types';

function formatMoney(m?: { amount: string; currency: string } | null) {
  if (!m) return '';
  const num = Number(m.amount);
  const value = Number.isFinite(num) ? num.toFixed(2) : m.amount;
  return m.currency && m.currency !== 'USD' ? `${m.currency} ${value}` : `$${value}`;
}

function CheckoutPageInner() {
  const { accessToken } = useAuth();
  const { refresh: refreshCart } = useCart();
  const router = useRouter();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [serviceLevel, setServiceLevel] = useState<'STANDARD' | 'EXPRESS'>('STANDARD');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');

  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [error, setError] = useState('');

  const [showAddressForm, setShowAddressForm] = useState(false);
  const [newAddress, setNewAddress] = useState<AddressRequest>({
    addressType: 'HOME',
    city: '',
    fullName: '',
    line1: '',
    phone: '',
    state: '',
    zip: '',
  });
  const [savingAddress, setSavingAddress] = useState(false);

  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [placing, setPlacing] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [paying, setPaying] = useState(false);

  // Load addresses
  useEffect(() => {
    if (!accessToken) return;
    setLoadingAddresses(true);
    addressService
      .list(accessToken)
      .then((list) => {
        setAddresses(list);
        const def = list.find((a) => a.defaultAddress) || list[0];
        if (def) setSelectedAddressId(def.publicId);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Failed to load addresses'))
      .finally(() => setLoadingAddresses(false));
  }, [accessToken]);

  const runPreview = async (addrId: string, svc: 'STANDARD' | 'EXPRESS', coupon: string) => {
    if (!addrId || !accessToken) return;
    setLoadingPreview(true);
    setError('');
    try {
      const data = await checkoutService.preview(
        { addressId: addrId, serviceLevel: svc, couponCode: coupon || undefined },
        accessToken,
      );
      setPreview(data);
      if (data.couponCode) setAppliedCoupon(data.couponCode);
    } catch (err: unknown) {
      setPreview(null);
      setError(err instanceof Error ? err.message : 'Failed to load checkout preview');
    } finally {
      setLoadingPreview(false);
    }
  };

  useEffect(() => {
    if (selectedAddressId) {
      runPreview(selectedAddressId, serviceLevel, appliedCoupon);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAddressId, serviceLevel, appliedCoupon]);

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSavingAddress(true);
    setError('');
    try {
      const created = await addressService.create(newAddress, accessToken);
      setAddresses((prev) => [...prev, created]);
      setSelectedAddressId(created.publicId);
      setShowAddressForm(false);
      setNewAddress({ addressType: 'HOME', city: '', fullName: '', line1: '', phone: '', state: '', zip: '' });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save address');
    } finally {
      setSavingAddress(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddressId || !preview?.pricing?.total?.amount) return;
    const key = idempotencyKey || (typeof crypto !== 'undefined' ? crypto.randomUUID() : `${Date.now()}`);
    setIdempotencyKey(key);
    setPlacing(true);
    setError('');
    try {
      const ord = await checkoutService.placeOrder(
        {
          addressId: selectedAddressId,
          serviceLevel,
          couponCode: appliedCoupon || undefined,
          expectedTotal: Number(preview.pricing.total.amount),
        },
        key,
        accessToken,
      );
      await refreshCart();
      if (ord.publicId) router.push(`/payment/${ord.publicId}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to place order';
      setError(msg);
      if (msg.includes('CHECKOUT_TOTAL_CHANGED')) {
        setIdempotencyKey('');
        await runPreview(selectedAddressId, serviceLevel, appliedCoupon);
      }
    } finally {
      setPlacing(false);
    }
  };

  const handlePay = async () => {
    if (!order?.publicId) return;
    setPaying(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/orders/${order.publicId}/paypal/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({ platform: 'WEB' }),
      });
      const data = await res.json();
      if (data?.approveUrl) window.location.href = data.approveUrl;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setPaying(false);
    }
  };

  if (order) {
    return (
      <main className="wrap" style={{ padding: '40px 0' }}>
        <div className="account-card">
          <h1 className="page-title">Order Confirmed</h1>
          <p>Status: <b>{order.status}</b></p>
          <p>Order: <b>{order.orderNumber}</b></p>
          {order.payment?.expiresAt && (
            <p>Pay before: <b>{new Date(order.payment.expiresAt).toLocaleString()}</b></p>
          )}
          <p>Total: <b>{formatMoney(order.pricing?.total)}</b></p>
          <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
            <button className="btn primary" onClick={handlePay} disabled={paying}>{paying ? 'Processing...' : 'Pay with PayPal'}</button>
            <Link className="btn ghost" href="/products">Continue shopping</Link>
          </div>
        </div>
      </main>
    );
  }

  const pricing = preview?.pricing;

  return (
    <main className="wrap cart-layout">
      <div>
        <h1 className="page-title">Checkout</h1>
        {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}

        {/* Address */}
        <div className="account-card" style={{ marginBottom: 16 }}>
          <h2>Delivery Address</h2>
          {loadingAddresses ? (
            <p className="muted">Loading addresses...</p>
          ) : (
            <>
              {addresses.map((a) => (
                <label key={a.publicId} style={{ display: 'block', border: selectedAddressId === a.publicId ? '2px solid var(--green)' : '1px solid var(--line)', borderRadius: 8, padding: 10, marginBottom: 8, cursor: 'pointer' }}>
                  <input type="radio" checked={selectedAddressId === a.publicId} onChange={() => setSelectedAddressId(a.publicId)} style={{ marginRight: 8 }} />
                  <b>{a.fullName}</b> · {a.phone}
                  <div style={{ fontSize: 13, color: 'var(--muted)' }}>{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.zip}</div>
                </label>
              ))}
              <button className="btn ghost small" onClick={() => setShowAddressForm((v) => !v)}>{showAddressForm ? 'Cancel' : 'Add new address'}</button>
            </>
          )}

          {showAddressForm && (
            <form onSubmit={handleSaveAddress} style={{ marginTop: 12, display: 'grid', gap: 8 }}>
              <input placeholder="Full name" value={newAddress.fullName} onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })} required />
              <input placeholder="Phone (+1...)" value={newAddress.phone} onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })} required />
              <input placeholder="Address line 1" value={newAddress.line1} onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })} required />
              <input placeholder="Address line 2" value={newAddress.line2 || ''} onChange={(e) => setNewAddress({ ...newAddress, line2: e.target.value })} />
              <input placeholder="City" value={newAddress.city} onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })} required />
              <input placeholder="State (2 letters)" value={newAddress.state} onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })} required />
              <input placeholder="ZIP" value={newAddress.zip} onChange={(e) => setNewAddress({ ...newAddress, zip: e.target.value })} required />
              <select value={newAddress.addressType} onChange={(e) => setNewAddress({ ...newAddress, addressType: e.target.value as any })}>
                <option value="HOME">Home</option>
                <option value="WORK">Work</option>
                <option value="OTHER">Other</option>
              </select>
              <button className="btn primary small" type="submit" disabled={savingAddress}>{savingAddress ? 'Saving...' : 'Save address'}</button>
            </form>
          )}
        </div>

        {/* Delivery options */}
        <div className="account-card" style={{ marginBottom: 16 }}>
          <h2>Delivery Options</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['STANDARD', 'EXPRESS'] as const).map((lvl) => (
              <button key={lvl} className={`btn ${serviceLevel === lvl ? 'primary' : 'ghost'} small`} onClick={() => setServiceLevel(lvl)}>{lvl}</button>
            ))}
          </div>
          {preview?.shippingOptions && (
            <div style={{ marginTop: 8, fontSize: 13 }}>
              {preview.shippingOptions.map((o) => (
                <div key={o.serviceLevel}>{o.serviceLevel}: {formatMoney(o.fee)} {o.deliveryEstimate?.label ? `(${o.deliveryEstimate.label})` : ''}</div>
              ))}
            </div>
          )}
          {preview?.deliveryEstimate && (
            <div style={{ marginTop: 8, fontSize: 13 }}>Delivery estimate: {preview.deliveryEstimate.label}</div>
          )}
        </div>

        {/* Coupon */}
        <div className="account-card" style={{ marginBottom: 16 }}>
          <h2>Coupon</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="Coupon code" />
            <button className="btn ghost small" onClick={() => setAppliedCoupon(couponInput.trim())} disabled={loadingPreview}>Apply</button>
            {appliedCoupon && <button className="btn ghost small" onClick={() => { setAppliedCoupon(''); setCouponInput(''); }}>Remove</button>}
          </div>
          {appliedCoupon && <div style={{ fontSize: 13, marginTop: 6 }}>Applied: {appliedCoupon}</div>}
        </div>

        {/* Items */}
        <div className="account-card">
          <h2>Order Items</h2>
          {preview?.items?.map((it) => (
            <div key={it.variantId} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13 }}>
              <span>{it.productName} ({it.variantName}) x {it.quantity}</span>
              <span>{formatMoney(it.netAmount || it.unitPrice)}</span>
            </div>
          ))}
          {!preview?.items && <p className="muted">Preview items will appear here.</p>}
        </div>
      </div>

      <aside className="cart-summary">
        <h3>Price Breakdown</h3>
        {loadingPreview && <p className="muted">Loading preview...</p>}
        {pricing && (
          <>
            <div className="summary-line"><span>Items subtotal</span><span>{formatMoney(pricing.itemsSubtotal)}</span></div>
            <div className="summary-line"><span>Item discount</span><span>-{formatMoney(pricing.itemDiscount)}</span></div>
            <div className="summary-line"><span>Coupon discount</span><span>-{formatMoney(pricing.couponDiscount)}</span></div>
            <div className="summary-line"><span>Shipping</span><span>{formatMoney(pricing.shippingFee)}</span></div>
            <div className="summary-line"><span>Packaging</span><span>{formatMoney(pricing.packagingFee)}</span></div>
            <div className="summary-line"><span>Import duties</span><span>{formatMoney(pricing.importDuties)}</span></div>
            <div className="summary-line"><span>Customs fees</span><span>{formatMoney(pricing.customsFees)}</span></div>
            <div className="summary-line"><span>Sales tax</span><span>{formatMoney(pricing.salesTax)}</span></div>
            <div className="summary-line total"><span>Total</span><span>{formatMoney(pricing.total)}</span></div>
          </>
        )}
        <button
          className="btn primary"
          style={{ width: '100%', marginTop: 16 }}
          onClick={handlePlaceOrder}
          disabled={placing || loadingPreview || !preview || !selectedAddressId}
        >
          {placing ? 'Placing order...' : 'Place order'}
        </button>
        <Link className="btn ghost" style={{ width: '100%', marginTop: 8, textAlign: 'center' }} href="/cart">Back to cart</Link>
      </aside>
    </main>
  );
}

export default function CheckoutPage() {
  return <ProtectedRoute><CheckoutPageInner /></ProtectedRoute>;
}
