'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useRouter } from 'next/navigation';
import {
  AlertCircle, ArrowLeft, Check, CheckCircle2, Clock, Lock, MapPin, Package,
  Pencil, Phone, Plus, ShieldCheck, Tag, Trash2, Truck, X, Zap,
} from 'lucide-react';
import { checkoutService } from '../../services/checkout.service';
import { addressService } from '../../services/address.service';
import { usStateService } from '../../services/public/us-state.service';
import AddressFormModal from '../../components/address/AddressFormModal';
import AddressTypeIcon from '../../components/address/AddressTypeIcon';
import DeleteAddressDialog from '../../components/address/DeleteAddressDialog';
import StoreHeader from '../../components/layout/StoreHeader';
import { useCurrency } from '../../context/CurrencyContext';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import {
  addressErrorMessage,
  addressTypeLabel,
  mergeSavedAddress,
  sortAddressesDefaultFirst,
} from '../../lib/address';
import { useAddressForm } from '../../hooks/use-address-form';
import type { Address, CheckoutPreview, Order } from '../../types/checkout.types';

function moneyAmount(m?: { amount: string } | null) {
  const n = Number(m?.amount ?? 0);
  return Number.isFinite(n) ? n : 0;
}

const SERVICE_OPTIONS = [
  { value: 'STANDARD' as const, title: 'Standard Delivery', description: 'Reliable, doorstep delivery', icon: Truck },
  { value: 'EXPRESS' as const, title: 'Express Delivery', description: 'Priority handling, sooner', icon: Zap },
];

function CheckoutPageInner() {
  const { accessToken } = useAuth();
  const { format: formatMoney, formatCharge, isConverted, option: currencyOption } = useCurrency();
  const { refresh: refreshCart } = useCart();
  const router = useRouter();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [serviceLevel, setServiceLevel] = useState<'STANDARD' | 'EXPRESS' | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponError, setCouponError] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const appliedCouponRef = useRef('');

  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [error, setError] = useState('');

  const [shippableCodes, setShippableCodes] = useState<Set<string> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Address | null>(null);
  const [deletingAddress, setDeletingAddress] = useState(false);
  const [deleteAddressError, setDeleteAddressError] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [placing, setPlacing] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ type, message });
    toastTimer.current = setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, 4000);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  useEffect(() => {
    usStateService
      .shippable()
      .then((list) => setShippableCodes(new Set(list.map((s) => s.code))))
      .catch(() => setShippableCodes(null));
  }, []);

  useEffect(() => {
    let active = true;

    if (!accessToken) {
      setAddresses([]);
      setLoadingAddresses(false);
      setError('Please sign in again to load your delivery addresses.');
      return () => {
        active = false;
      };
    }

    const controller = new AbortController();
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 15000);

    setLoadingAddresses(true);
    setError('');
    addressService
      .list(accessToken, controller.signal)
      .then((list) => {
        if (active) setAddresses(sortAddressesDefaultFirst(Array.isArray(list) ? list : []));
      })
      .catch((err: unknown) => {
        if (active) {
          setAddresses([]);
          setError(
            timedOut
              ? 'Loading delivery addresses timed out. Please refresh and try again.'
              : err instanceof Error
                ? err.message
                : 'Failed to load addresses',
          );
        }
      })
      .finally(() => {
        clearTimeout(timeoutId);
        if (active) setLoadingAddresses(false);
      });

    return () => {
      active = false;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [accessToken]);

  useEffect(() => {
    if (!selectedAddressId) return;
    if (addresses.some((address) => address.publicId === selectedAddressId)) return;
    setSelectedAddressId('');
    setPreview(null);
  }, [addresses, selectedAddressId]);

  const runPreview = async (addrId: string, svc: 'STANDARD' | 'EXPRESS' | null, coupon: string) => {
    if (!addrId || !accessToken) return;
    setLoadingPreview(true);
    setError('');
    try {
      const data = await checkoutService.preview(
        { addressId: addrId, serviceLevel: svc || 'STANDARD', couponCode: coupon || undefined },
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
    appliedCouponRef.current = appliedCoupon;
  }, [appliedCoupon]);

  useEffect(() => {
    if (selectedAddressId) {
      void runPreview(selectedAddressId, serviceLevel, appliedCouponRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAddressId, serviceLevel]);

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    setCouponError('');

    if (!code) {
      setCouponError('Enter a coupon code to apply.');
      return;
    }
    if (!selectedAddressId) {
      setCouponError('Select a delivery address before applying a coupon.');
      return;
    }
    if (!accessToken || applyingCoupon || loadingPreview) return;

    setApplyingCoupon(true);
    try {
      const data = await checkoutService.preview(
        {
          addressId: selectedAddressId,
          serviceLevel: serviceLevel || 'STANDARD',
          couponCode: code,
        },
        accessToken,
      );
      setPreview(data);
      const confirmedCode = (data.couponCode || code).toUpperCase();
      setAppliedCoupon(confirmedCode);
      setCouponInput(confirmedCode);
      setError('');
    } catch (err: unknown) {
      const status =
        err && typeof err === 'object' && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : undefined;
      if (status === 422) {
        setCouponError(
          'This coupon is not applicable to this order. Check that it is active, within its valid dates, meets the minimum order value, has not reached its usage limit, and matches the products in your cart.',
        );
      } else {
        setCouponError(
          err instanceof Error && err.message
            ? err.message
            : 'This coupon is not valid for your cart.',
        );
      }
    } finally {
      setApplyingCoupon(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon('');
    setCouponInput('');
    setCouponError('');
    if (selectedAddressId) {
      void runPreview(selectedAddressId, serviceLevel, '');
    }
  };

  const refreshAddresses = useCallback(async () => {
    if (!accessToken) return;
    try {
      const list = await addressService.list(accessToken);
      setAddresses(sortAddressesDefaultFirst(Array.isArray(list) ? list : []));
    } catch (err: unknown) {
      setError(addressErrorMessage(err, 'Failed to load addresses'));
    }
  }, [accessToken]);

  const {
    close: closeAddressForm,
    form: addressForm,
    openCreate: openCreateAddress,
    openEdit: openEditAddress,
    retry: retryAddressForm,
    submit: submitAddressForm,
  } = useAddressForm(accessToken, async (saved, mode) => {
    setAddresses((prev) => mergeSavedAddress(prev, saved, mode));
    if (saved.publicId && saved.publicId === selectedAddressId) {
      void runPreview(saved.publicId, serviceLevel, appliedCoupon);
    }
    await refreshAddresses();
    showToast('success', mode === 'edit' ? 'Address updated.' : 'Address added.');
  });

  const openDeleteAddress = (address: Address) => {
    setDeleteTarget(address);
    setDeleteAddressError('');
  };

  const closeDeleteAddress = () => {
    if (deletingAddress) return;
    setDeleteTarget(null);
    setDeleteAddressError('');
  };

  const confirmDeleteAddress = async () => {
    if (!accessToken || !deleteTarget) return;
    setDeletingAddress(true);
    setDeleteAddressError('');
    try {
      const wasSelected = selectedAddressId === deleteTarget.publicId;
      await addressService.remove(deleteTarget.publicId, accessToken);
      setAddresses((prev) => prev.filter((address) => address.publicId !== deleteTarget.publicId));
      setDeleteTarget(null);
      if (wasSelected) {
        setSelectedAddressId('');
        setPreview(null);
      }
      await refreshAddresses();
      showToast('success', 'Address deleted.');
    } catch (err: unknown) {
      setDeleteAddressError(addressErrorMessage(err, 'Could not delete this address.'));
    } finally {
      setDeletingAddress(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddressId || !serviceLevel || !preview?.pricing?.total?.amount) return;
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

  const handlePay = () => {
    if (!order?.publicId) return;
    router.push(`/payment/${encodeURIComponent(order.publicId)}`);
  };

  if (order) {
    return (
      <>
      <StoreHeader />
      <main className="checkout-page">
        <div className="wrap checkout-success">
          <div className="checkout-success-card">
            <span className="checkout-success-icon"><CheckCircle2 size={36} /></span>
            <p className="eyebrow">Order placed</p>
            <h1>Thank you! Your order is confirmed.</h1>
            <p className="checkout-success-sub">We&apos;ve received your order and will notify you when it ships.</p>
            <div className="checkout-success-meta">
              <div>
                <small>Order number</small>
                <b>{order.orderNumber || '—'}</b>
              </div>
              <div>
                <small>Status</small>
                <b>{order.status || '—'}</b>
              </div>
              <div>
                <small>Total</small>
                <b>{formatCharge(order.pricing?.total)}</b>
              </div>
            </div>
            {order.payment?.expiresAt && (
              <div className="checkout-note">
                <Clock size={16} /> Pay before <b>{new Date(order.payment.expiresAt).toLocaleString()}</b>
              </div>
            )}
            {error && <div className="checkout-error" style={{ marginTop: 16 }}><AlertCircle size={16} /> {error}</div>}
            <div className="checkout-success-actions">
              <button className="btn primary" onClick={handlePay}>
                <><Lock size={16} /> Proceed to payment</>
              </button>
              <Link className="btn ghost" href="/products">Continue shopping</Link>
            </div>
          </div>
        </div>
      </main>
      </>
    );
  }

  const pricing = serviceLevel ? preview?.pricing : undefined;
  const itemCount = preview?.items?.reduce((sum, it) => sum + (it.quantity || 0), 0) ?? 0;
  const deliveryEstimate = serviceLevel
    ? preview?.deliveryEstimate?.label
      || preview?.shippingOptions?.find((o) => o.serviceLevel === serviceLevel)?.deliveryEstimate?.label
    : undefined;

  return (
    <>
    <StoreHeader />
    <main className="checkout-page">
      <div className="wrap">
        <div className="checkout-head">
          <div>
            <p className="eyebrow">Secure checkout</p>
            <h1 className="page-title">Checkout</h1>
            <p className="checkout-sub">Review your delivery details and complete your order.</p>
          </div>
          <div className="checkout-steps" aria-label="Checkout progress">
            <span className="done"><Check size={13} /> Cart</span>
            <span className="active"><b>2</b> Delivery</span>
            <span><b>3</b> Payment</span>
          </div>
        </div>

        {error && <div className="checkout-error"><AlertCircle size={16} /> {error}</div>}

        <div className="checkout-layout">
          <div className="checkout-main">
            {/* Delivery address */}
            <section className="checkout-card">
              <div className="checkout-card-head">
                <div className="checkout-card-title">
                  <span className="checkout-step-icon"><MapPin size={18} /></span>
                  <div>
                    <h2>Delivery address</h2>
                    <p>Where should we deliver your order?</p>
                  </div>
                </div>
                <button type="button" className="btn ghost small" onClick={openCreateAddress}>
                  <Plus size={14} /> Add address
                </button>
              </div>

              {loadingAddresses ? (
                <div className="checkout-skeletons">
                  <span className="skeleton checkout-skeleton-row" />
                  <span className="skeleton checkout-skeleton-row" />
                </div>
              ) : addresses.length === 0 ? (
                <div className="checkout-empty">
                  <span className="checkout-empty-icon"><MapPin size={20} /></span>
                  <b>No delivery address yet</b>
                  <p>Add an address so we know where to send your order.</p>
                  <button type="button" className="btn primary small" onClick={openCreateAddress}>
                    <Plus size={14} /> Add your first address
                  </button>
                </div>
              ) : (
                <>
                  {!selectedAddressId && (
                    <p className="checkout-note" style={{ marginTop: 0, marginBottom: 14 }}>
                      <MapPin size={15} /> Select a delivery address below to calculate shipping and review your total.
                    </p>
                  )}
                  <div className="address-list">
                    {addresses.map((a) => {
                      const selected = selectedAddressId === a.publicId;
                      const code = a.state?.trim().toUpperCase() || '';
                      const unshippable = Boolean(shippableCodes && code && !shippableCodes.has(code));
                      return (
                        <div
                          key={a.publicId}
                          className={`address-option${selected ? ' selected' : ''}`}
                          role="radio"
                          aria-checked={selected}
                          tabIndex={0}
                          onClick={() => setSelectedAddressId(a.publicId)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedAddressId(a.publicId);
                            }
                          }}
                        >
                          <input
                            type="radio"
                            name="delivery-address"
                            checked={selected}
                            onChange={() => setSelectedAddressId(a.publicId)}
                            tabIndex={-1}
                          />
                          <span className="address-type-icon"><AddressTypeIcon size={17} type={a.addressType} /></span>
                          <span className="address-body">
                            <span className="address-top">
                              <b>{a.fullName || 'Recipient'}</b>
                              {a.defaultAddress && <span className="badge green">Default</span>}
                              {a.addressType && <span className="badge gray">{addressTypeLabel(a.addressType)}</span>}
                              {unshippable && <span className="badge red">Delivery unavailable</span>}
                            </span>
                            <span>{[a.line1, a.line2].filter(Boolean).join(', ')}</span>
                            <span>{[a.city, a.state].filter(Boolean).join(', ')} {a.zip}</span>
                            {a.phone && <span className="address-phone"><Phone size={12} /> {a.phone}</span>}
                          </span>
                          <span className="address-option-side">
                            <span className={`address-check${selected ? '' : ' unselected'}`} aria-hidden>
                              {selected && <Check size={14} />}
                            </span>
                            <span
                              className="address-option-actions"
                              onClick={(e) => e.stopPropagation()}
                              onKeyDown={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                className="address-action"
                                onClick={() => openEditAddress(a)}
                              >
                                <Pencil size={12} /> Edit
                              </button>
                              <button
                                type="button"
                                className="address-action danger"
                                onClick={() => openDeleteAddress(a)}
                              >
                                <Trash2 size={12} /> Delete
                              </button>
                            </span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </section>

            {/* Delivery options */}
            <section className="checkout-card">
              <div className="checkout-card-head">
                <div className="checkout-card-title">
                  <span className="checkout-step-icon"><Truck size={18} /></span>
                  <div>
                    <h2>Delivery options</h2>
                    <p>Choose how fast you&apos;d like your order delivered.</p>
                  </div>
                </div>
              </div>
              {!serviceLevel && (
                <p className="checkout-note" style={{ marginTop: 0, marginBottom: 14 }}>
                  <Truck size={15} /> {selectedAddressId ? 'Select a delivery option below to continue.' : 'Choose a delivery address first, then select your delivery option.'}
                </p>
              )}
              <div className="delivery-options">
                {SERVICE_OPTIONS.map((opt) => {
                  const ship = preview?.shippingOptions?.find((o) => o.serviceLevel === opt.value);
                  const active = serviceLevel === opt.value;
                  const Icon = opt.icon;
                  return (
                    <button
                      type="button"
                      key={opt.value}
                      className={`delivery-option${active ? ' selected' : ''}`}
                      onClick={() => setServiceLevel(opt.value)}
                    >
                      <span className="delivery-icon"><Icon size={18} /></span>
                      <span className="delivery-body">
                        <b>{opt.title}</b>
                        <small>{ship?.deliveryEstimate?.label || opt.description}</small>
                      </span>
                      <span className="delivery-price">{ship?.fee ? formatMoney(ship.fee) : '—'}</span>
                      <span className="delivery-radio">{active && <Check size={13} />}</span>
                    </button>
                  );
                })}
              </div>
              {deliveryEstimate && (
                <p className="checkout-note"><Clock size={16} /> Estimated delivery: <b>{deliveryEstimate}</b></p>
              )}
            </section>

            {/* Coupon */}
            <section className="checkout-card">
              <div className="checkout-card-head">
                <div className="checkout-card-title">
                  <span className="checkout-step-icon"><Tag size={18} /></span>
                  <div>
                    <h2>Have a coupon?</h2>
                    <p>Apply a promo code to unlock extra savings.</p>
                  </div>
                </div>
              </div>
              <div className="coupon-row">
                <div className="coupon-input">
                  <Tag size={16} />
                  <input
                    value={couponInput}
                    onChange={(e) => {
                      setCouponInput(e.target.value.toUpperCase());
                      setCouponError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void applyCoupon();
                      }
                    }}
                    placeholder="Enter coupon code"
                    aria-label="Coupon code"
                  />
                </div>
                <button
                  type="button"
                  className="btn dark small"
                  onClick={() => void applyCoupon()}
                  disabled={!couponInput.trim() || loadingPreview || applyingCoupon}
                >
                  {applyingCoupon ? 'Applying...' : 'Apply'}
                </button>
              </div>
              {couponError && (
                <div className="checkout-error" style={{ marginTop: 12 }}>
                  <AlertCircle size={15} /> {couponError}
                </div>
              )}
              {appliedCoupon && (
                <div className="coupon-applied">
                  <span><CheckCircle2 size={15} /> {appliedCoupon} applied</span>
                  <button type="button" onClick={removeCoupon} aria-label="Remove coupon">
                    <X size={15} />
                  </button>
                </div>
              )}
            </section>

            {/* Items */}
            <section className="checkout-card">
              <div className="checkout-card-head">
                <div className="checkout-card-title">
                  <span className="checkout-step-icon"><Package size={18} /></span>
                  <div>
                    <h2>Order items</h2>
                    <p>Review the products in your order.</p>
                  </div>
                </div>
                <span className="checkout-count">{itemCount} item{itemCount === 1 ? '' : 's'}</span>
              </div>
              <div className="checkout-items">
                {preview?.items?.map((it) => (
                  <div key={it.variantId} className="checkout-item">
                    <span className="checkout-item-thumb"><Package size={18} /></span>
                    <span className="checkout-item-body">
                      <b>{it.productName}</b>
                      <small>{it.variantName}{it.quantity ? ` · Qty ${it.quantity}` : ''}</small>
                    </span>
                    <span className="checkout-item-price">{formatMoney(it.netAmount || it.unitPrice)}</span>
                  </div>
                ))}
                {!preview?.items?.length && (
                  <p className="muted">
                    {selectedAddressId ? 'Preview items will appear here.' : 'Select a delivery address to preview your order items.'}
                  </p>
                )}
              </div>
            </section>
          </div>

          {/* Summary */}
          <aside className="checkout-summary">
            <div className="checkout-summary-head">
              <h2>Order summary</h2>
              <span className="checkout-count">{itemCount} item{itemCount === 1 ? '' : 's'}</span>
            </div>
            {(!selectedAddressId || !serviceLevel) && !loadingPreview && (
              <p className="checkout-note" style={{ marginTop: 0 }}>
                <MapPin size={15} /> {!selectedAddressId
                  ? 'Choose a delivery address to see shipping and order total.'
                  : 'Select a delivery option to see shipping and final total.'}
              </p>
            )}
            {loadingPreview && !pricing && (
              <div className="checkout-skeletons" style={{ marginBottom: 16 }}>
                <span className="skeleton" style={{ height: 18, width: '100%' }} />
                <span className="skeleton" style={{ height: 18, width: '80%' }} />
                <span className="skeleton" style={{ height: 18, width: '90%' }} />
              </div>
            )}
            {pricing && (
              <div className="checkout-summary-rows">
                <div className="checkout-summary-row"><span>Items subtotal</span><span>{formatMoney(pricing.itemsSubtotal)}</span></div>
                {moneyAmount(pricing.itemDiscount) > 0 && (
                  <div className="checkout-summary-row discount"><span>Item discount</span><span>-{formatMoney(pricing.itemDiscount)}</span></div>
                )}
                {moneyAmount(pricing.couponDiscount) > 0 && (
                  <div className="checkout-summary-row discount"><span>Coupon discount</span><span>-{formatMoney(pricing.couponDiscount)}</span></div>
                )}
                <div className="checkout-summary-row">
                  <span>Shipping {pricing.freeShippingApplied && <span className="badge green" style={{ marginLeft: 6 }}>Free</span>}</span>
                  <span>{formatMoney(pricing.shippingFee)}</span>
                </div>
                {moneyAmount(pricing.packagingFee) > 0 && (
                  <div className="checkout-summary-row"><span>Packaging</span><span>{formatMoney(pricing.packagingFee)}</span></div>
                )}
                {moneyAmount(pricing.importDuties) > 0 && (
                  <div className="checkout-summary-row"><span>Import duties</span><span>{formatMoney(pricing.importDuties)}</span></div>
                )}
                {moneyAmount(pricing.customsFees) > 0 && (
                  <div className="checkout-summary-row"><span>Customs fees</span><span>{formatMoney(pricing.customsFees)}</span></div>
                )}
                {moneyAmount(pricing.salesTax) > 0 && (
                  <div className="checkout-summary-row"><span>Sales tax</span><span>{formatMoney(pricing.salesTax)}</span></div>
                )}
                <div className="checkout-summary-row total"><span>Total</span><span>{formatMoney(pricing.total)}</span></div>
                {isConverted && (
                  <p className="currency-charge-note">
                    You will be charged <b>{formatCharge(pricing.total)}</b> via PayPal.
                    {' '}{currencyOption.code} amounts are estimates for reference only.
                  </p>
                )}
              </div>
            )}
            <button
              className="btn primary checkout-place"
              onClick={handlePlaceOrder}
              disabled={placing || loadingPreview || !preview || !selectedAddressId || !serviceLevel}
            >
              {placing ? 'Preparing payment...' : <><Lock size={16} /> Proceed to payment</>}
            </button>
            <Link className="checkout-back" href="/cart"><ArrowLeft size={15} /> Back to cart</Link>
            <div className="checkout-trust">
              <span><ShieldCheck size={14} /> Secure payment</span>
              <span><Truck size={14} /> Reliable delivery</span>
            </div>
          </aside>

          <AddressFormModal
            address={addressForm.address}
            loadError={addressForm.loadError}
            loadingAddress={addressForm.loading}
            mode={addressForm.mode}
            onClose={closeAddressForm}
            onRetryLoad={retryAddressForm}
            onSubmit={(values) => void submitAddressForm(values)}
            open={addressForm.open}
            submitError={addressForm.submitError}
            submitting={addressForm.submitting}
          />

          {deleteTarget && (
            <DeleteAddressDialog
              address={deleteTarget}
              deleting={deletingAddress}
              error={deleteAddressError}
              onClose={closeDeleteAddress}
              onConfirm={() => void confirmDeleteAddress()}
            />
          )}

          {toast && (
            <div className={`toast ${toast.type}`} role="status">
              {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{toast.message}</span>
            </div>
          )}
        </div>
      </div>
    </main>
    </>
  );
}

export default function CheckoutPage() {
  return <ProtectedRoute><CheckoutPageInner /></ProtectedRoute>;
}
