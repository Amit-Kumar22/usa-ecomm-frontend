'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { formatShipsAround, usePreorders } from '../../hooks/use-preorders';
import { useRouter } from 'next/navigation';
import {
  AlertCircle, ArrowLeft, Check, CheckCircle2, Clock, Gift, Lock, MapPin, Package,
  Pencil, Phone, Plus, ShieldCheck, Tag, Trash2, Truck, Wallet, X, Zap,
} from 'lucide-react';
import { checkoutErrorCode, checkoutErrorStatus, checkoutService } from '../../services/checkout.service';
import { newIdempotencyKey } from '../../lib/payments';
import { addressService } from '../../services/address.service';
import { usStateService } from '../../services/public/us-state.service';
import AddressFormModal from '../../components/address/AddressFormModal';
import AddressTypeIcon from '../../components/address/AddressTypeIcon';
import AddressVerificationBadge from '../../components/address/AddressVerificationBadge';
import DeleteAddressDialog from '../../components/address/DeleteAddressDialog';
import StoreHeader from '../../components/layout/StoreHeader';
import { useCurrency } from '../../context/CurrencyContext';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import GuestCheckoutForm, { cartNeedsReview } from '../../components/auth/GuestCheckoutForm';
import { loginUrlWithRedirect } from '../../lib/safeRedirect';
import {
  addressErrorMessage,
  addressTypeLabel,
  mergeSavedAddress,
  sortAddressesDefaultFirst,
} from '../../lib/address';
import { useAddressForm } from '../../hooks/use-address-form';
import type { Address, CheckoutPreview, CheckoutPreviewRequest, CreateOrderRequest, Order } from '../../types/checkout.types';

function moneyAmount(m?: { amount: string } | null) {
  const n = Number(m?.amount ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/** 429 gets a plain-language message; everything else keeps the backend's own text. */
function checkoutMessage(err: unknown, fallback: string): string {
  if (checkoutErrorStatus(err) === 429) return 'Too many requests. Please wait a moment and try again.';
  if (checkoutErrorStatus(err) === undefined && err instanceof TypeError) {
    return 'We could not reach the store. Check your connection and try again.';
  }
  return err instanceof Error && err.message.trim() ? err.message.trim() : fallback;
}

/** Discounts are shown as −amount whatever sign the API uses. */
function absMoney<T extends { amount: string; amountMinor?: number }>(m: T): T {
  const minor = typeof m.amountMinor === 'number' ? Math.abs(m.amountMinor) : m.amountMinor;
  return { ...m, amount: String(Math.abs(moneyAmount(m))), amountMinor: minor };
}

interface RewardChoice {
  redeemPoints: number;
  useStoreCredit: boolean;
}

const NO_REWARDS: RewardChoice = { redeemPoints: 0, useStoreCredit: false };
/** Kept for this browser tab so leaving and coming back to checkout keeps the choice. */
const REWARDS_STORAGE_KEY = 'bb_checkout_rewards';

function readStoredRewards(): RewardChoice {
  try {
    const raw = window.sessionStorage.getItem(REWARDS_STORAGE_KEY);
    if (!raw) return NO_REWARDS;
    const parsed = JSON.parse(raw) as Partial<RewardChoice>;
    const points = Number(parsed.redeemPoints);
    return {
      redeemPoints: Number.isInteger(points) && points > 0 ? points : 0,
      useStoreCredit: parsed.useStoreCredit === true,
    };
  } catch {
    return NO_REWARDS;
  }
}

function storeRewards(choice: RewardChoice | null) {
  try {
    if (!choice || (choice.redeemPoints <= 0 && !choice.useStoreCredit)) window.sessionStorage.removeItem(REWARDS_STORAGE_KEY);
    else window.sessionStorage.setItem(REWARDS_STORAGE_KEY, JSON.stringify(choice));
  } catch {
    // Storage blocked: the choice lasts until the page is left.
  }
}

const SERVICE_OPTIONS = [
  { value: 'STANDARD' as const, title: 'Standard Delivery', description: 'Reliable, doorstep delivery', icon: Truck },
  { value: 'EXPRESS' as const, title: 'Express Delivery', description: 'Priority handling, sooner', icon: Zap },
];

function CheckoutPageInner() {
  const { accessToken, user } = useAuth();
  const { format: formatMoney, formatCharge, formatUsd, isConverted, option: currencyOption } = useCurrency();
  const formatDiscount = (m?: { amount: string; currency: string; amountMinor?: number } | null) =>
    (m ? `−${formatMoney(absMoney(m))}` : '');
  const { refresh: refreshCart, items: cartItems } = useCart();
  // The preview has no pre-order flag; like the cart page, GET /public/preorders (cached) tells which
  // lines have no stock and ship later. Only real shipsOn dates are shown.
  const { byVariant: preorders } = usePreorders(cartItems.map((item) => item.productSlug));
  const preorderShipsOn = (variantId?: string | null): string | null => {
    if (!variantId) return null;
    const line = cartItems.find((item) => item.variantId === variantId);
    const entry = preorders.get(variantId);
    if (!line || entry?.available !== true || (typeof line.maxQuantity === 'number' && line.maxQuantity > 0)) return null;
    return entry.shipsOn || '';
  };
  const router = useRouter();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [serviceLevel, setServiceLevel] = useState<'STANDARD' | 'EXPRESS' | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponError, setCouponError] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const appliedCouponRef = useRef('');

  // Loyalty points and store credit sent with every preview and with the order.
  const [rewardChoice, setRewardChoice] = useState<RewardChoice>(NO_REWARDS);
  const rewardChoiceRef = useRef<RewardChoice>(NO_REWARDS);
  const [pointsInput, setPointsInput] = useState('');
  const [pointsError, setPointsError] = useState('');
  const [priceNotice, setPriceNotice] = useState('');
  /** Bumped by every preview request; a response is shown only if it is still the latest. */
  const previewSeq = useRef(0);
  /** The request behind the preview on screen: the order is placed with exactly these choices. */
  const previewRequestRef = useRef<CheckoutPreviewRequest | null>(null);

  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [error, setError] = useState('');

  const [shippableCodes, setShippableCodes] = useState<Set<string> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Address | null>(null);
  const [deletingAddress, setDeletingAddress] = useState(false);
  const [deleteAddressError, setDeleteAddressError] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  /** One key per order attempt: reused only to retry the very same request body. */
  const orderAttemptRef = useRef<{ key: string; body: string } | null>(null);
  const placingRef = useRef(false);
  /** Set once an order exists, so a second order is never created from this page. */
  const placedOrderRef = useRef(false);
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
    const stored = readStoredRewards();
    rewardChoiceRef.current = stored;
    setRewardChoice(stored);
    if (stored.redeemPoints > 0) setPointsInput(String(stored.redeemPoints));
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

  const buildPreviewRequest = (
    addrId: string,
    svc: 'STANDARD' | 'EXPRESS' | null,
    coupon: string,
    rewards: RewardChoice,
  ): CheckoutPreviewRequest => ({
    addressId: addrId,
    serviceLevel: svc || 'STANDARD',
    couponCode: coupon || undefined,
    redeemPoints: rewards.redeemPoints > 0 ? rewards.redeemPoints : undefined,
    useStoreCredit: rewards.useStoreCredit || undefined,
  });

  const runPreview = async (
    addrId: string,
    svc: 'STANDARD' | 'EXPRESS' | null,
    coupon: string,
    rewards: RewardChoice = rewardChoiceRef.current,
  ): Promise<CheckoutPreview | null> => {
    if (!addrId || !accessToken) return null;
    const seq = ++previewSeq.current;
    const request = buildPreviewRequest(addrId, svc, coupon, rewards);
    setLoadingPreview(true);
    setError('');
    try {
      const data = await checkoutService.preview(request, accessToken);
      if (seq !== previewSeq.current) return null;
      previewRequestRef.current = request;
      setPreview(data);
      if (data.couponCode) setAppliedCoupon(data.couponCode);
      return data;
    } catch (err: unknown) {
      if (seq !== previewSeq.current) return null;
      const message = checkoutMessage(err, 'Failed to load checkout preview');
      // A points or store-credit choice the server refuses (400): drop it once and price again,
      // so the customer is not left without a summary or a way to change it.
      if (checkoutErrorStatus(err) === 400 && (rewards.redeemPoints > 0 || rewards.useStoreCredit)) {
        rewardChoiceRef.current = NO_REWARDS;
        setRewardChoice(NO_REWARDS);
        storeRewards(null);
        setPointsInput('');
        setPointsError(message);
        return runPreview(addrId, svc, coupon, NO_REWARDS);
      }
      previewRequestRef.current = null;
      setPreview(null);
      setError(message);
      if (checkoutErrorCode(err) === 'COUPON_NOT_APPLICABLE') setCouponError(message);
      return null;
    } finally {
      if (seq === previewSeq.current) setLoadingPreview(false);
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
    const seq = ++previewSeq.current;
    const request = buildPreviewRequest(selectedAddressId, serviceLevel, code, rewardChoiceRef.current);
    try {
      const data = await checkoutService.preview(request, accessToken);
      if (seq !== previewSeq.current) return;
      previewRequestRef.current = request;
      setPreview(data);
      const confirmedCode = (data.couponCode || code).toUpperCase();
      setAppliedCoupon(confirmedCode);
      setCouponInput(confirmedCode);
      setError('');
    } catch (err: unknown) {
      if (seq !== previewSeq.current) return;
      // The backend's own message, e.g. "This coupon is not available for your account."
      // (COUPON_NOT_APPLICABLE for coupons limited to customer segments or subscriptions).
      const backendMessage = err instanceof Error ? err.message.trim() : '';
      if (checkoutErrorStatus(err) === 429 || (checkoutErrorStatus(err) === undefined && err instanceof TypeError)) {
        setCouponError(checkoutMessage(err, ''));
      } else if (backendMessage) {
        setCouponError(backendMessage);
      } else if (checkoutErrorStatus(err) === 422) {
        setCouponError(
          'This coupon is not applicable to this order. Check that it is active, within its valid dates, meets the minimum order value, has not reached its usage limit, and matches the products in your cart.',
        );
      } else {
        setCouponError('This coupon is not valid for your cart.');
      }
    } finally {
      setApplyingCoupon(false);
      if (seq === previewSeq.current) setLoadingPreview(false);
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

  const applyRewardChoice = (next: RewardChoice) => {
    rewardChoiceRef.current = next;
    setRewardChoice(next);
    storeRewards(next);
    setPriceNotice('');
    if (selectedAddressId) void runPreview(selectedAddressId, serviceLevel, appliedCouponRef.current, next);
  };

  const applyPoints = () => {
    const rewards = preview?.rewards;
    const raw = pointsInput.trim();
    setPointsError('');
    if (!rewards?.pointsEnabled) return;
    if (!/^\d+$/.test(raw) || Number(raw) <= 0) {
      setPointsError('Enter a whole number of points.');
      return;
    }
    const points = Number(raw);
    const min = rewards.minRedeemPoints ?? 0;
    const max = rewards.maxRedeemablePoints ?? 0;
    if (max <= 0) {
      setPointsError('Points cannot be used on this order.');
      return;
    }
    if (points < min) {
      setPointsError(`Redeem at least ${min.toLocaleString()} points.`);
      return;
    }
    if (points > max) {
      setPointsError(`You can use up to ${max.toLocaleString()} points on this order.`);
      return;
    }
    applyRewardChoice({ ...rewardChoiceRef.current, redeemPoints: points });
  };

  const removePoints = () => {
    setPointsInput('');
    setPointsError('');
    applyRewardChoice({ ...rewardChoiceRef.current, redeemPoints: 0 });
  };

  const toggleStoreCredit = (checked: boolean) => {
    applyRewardChoice({ ...rewardChoiceRef.current, useStoreCredit: checked });
  };

  // Drop a restored choice that this store or account no longer allows.
  useEffect(() => {
    const rewards = preview?.rewards;
    if (!rewards) return;
    const current = rewardChoiceRef.current;
    const dropPoints = current.redeemPoints > 0 && rewards.pointsEnabled === false;
    const dropCredit = current.useStoreCredit && rewards.storeCreditEnabled === false;
    if (!dropPoints && !dropCredit) return;
    if (dropPoints) setPointsInput('');
    applyRewardChoice({
      redeemPoints: dropPoints ? 0 : current.redeemPoints,
      useStoreCredit: dropCredit ? false : current.useStoreCredit,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview?.rewards]);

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
    if (placingRef.current || placedOrderRef.current || loadingPreview) return;
    const request = previewRequestRef.current;
    const total = preview?.pricing?.total;
    if (!selectedAddressId || !serviceLevel || !request || !total?.amount) return;
    // The preview on screen must be for the current address and delivery option.
    const choice = rewardChoiceRef.current;
    if (
      request.addressId !== selectedAddressId
      || request.serviceLevel !== serviceLevel
      // ...and for the coupon and rewards chosen now; otherwise price those first.
      || (request.couponCode ?? '').toUpperCase() !== (appliedCouponRef.current ?? '').toUpperCase()
      || (request.redeemPoints ?? 0) !== (choice.redeemPoints > 0 ? choice.redeemPoints : 0)
      || (request.useStoreCredit === true) !== choice.useStoreCredit
    ) {
      void runPreview(selectedAddressId, serviceLevel, appliedCouponRef.current);
      return;
    }
    // pricing.total is what PayPal charges; send it as it is, never recomputed here.
    const expectedTotal = Number(total.amount);
    if (!Number.isFinite(expectedTotal) || expectedTotal <= 0) {
      setError('The order total could not be confirmed. Refresh the page and try again.');
      return;
    }

    // Exactly the choices the shown preview was priced with.
    const body: CreateOrderRequest = {
      addressId: request.addressId,
      serviceLevel: request.serviceLevel,
      couponCode: request.couponCode,
      redeemPoints: request.redeemPoints,
      useStoreCredit: request.useStoreCredit,
      expectedTotal,
    };
    const fingerprint = JSON.stringify(body);
    const previous = orderAttemptRef.current;
    const key = previous && previous.body === fingerprint ? previous.key : newIdempotencyKey();
    orderAttemptRef.current = { key, body: fingerprint };

    placingRef.current = true;
    setPlacing(true);
    setError('');
    setPriceNotice('');
    try {
      const ord = await checkoutService.placeOrder(body, key, accessToken);
      // Created (or replayed for this key): the order is PENDING_PAYMENT and the cart is empty.
      placedOrderRef.current = true;
      orderAttemptRef.current = null;
      storeRewards(null);
      await refreshCart().catch(() => undefined);
      const orderId = ord.publicId || ord.payment?.orderId;
      if (orderId) {
        router.push(`/payment/${encodeURIComponent(orderId)}`);
        return;
      }
      setOrder(ord);
    } catch (err: unknown) {
      const code = checkoutErrorCode(err);
      const status = checkoutErrorStatus(err);
      const message = checkoutMessage(err, 'Failed to place order');

      if (code === 'CHECKOUT_TOTAL_CHANGED') {
        // Never retry with the old expectedTotal: price again and let the customer review it.
        orderAttemptRef.current = null;
        await runPreview(selectedAddressId, serviceLevel, appliedCouponRef.current);
        setPriceNotice('Your order total has changed. Please review the updated total, then press "Proceed to payment" again.');
      } else if (code === 'INSUFFICIENT_STOCK' || code === 'CART_NOT_READY' || code === 'CART_EMPTY') {
        orderAttemptRef.current = null;
        await refreshCart().catch(() => undefined);
        await runPreview(selectedAddressId, serviceLevel, appliedCouponRef.current);
        setError(code === 'CART_EMPTY' ? message : `${message} Update your cart if needed, then try again.`);
      } else if (code === 'COUPON_NOT_APPLICABLE') {
        orderAttemptRef.current = null;
        setCouponError(message);
        setError(message);
      } else if (code === 'IDEMPOTENCY_KEY_REUSED') {
        orderAttemptRef.current = null;
        setError('Your checkout details changed while the order was being placed. Please press "Proceed to payment" again.');
      } else if (status === undefined || status === 429 || status >= 500) {
        // The order may or may not exist: keep the same key so a retry cannot create a second one.
        setError(
          status === undefined
            ? 'We could not reach the server. Check your connection, then press "Proceed to payment" again. You will not be charged twice or get a duplicate order.'
            : `${message} Press "Proceed to payment" again to retry; you will not get a duplicate order.`,
        );
      } else {
        orderAttemptRef.current = null;
        setError(message);
      }
    } finally {
      if (!placedOrderRef.current) {
        placingRef.current = false;
        setPlacing(false);
      }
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
                <b>{formatCharge(order.payment?.amount ?? order.pricing?.total)}</b>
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
  const rewards = preview?.rewards;
  const combos = preview?.combos ?? [];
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
            {user?.email && <p className="checkout-signed-in">Signed in as <b>{user.email}</b></p>}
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
                              <AddressVerificationBadge status={a.verificationStatus} />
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

            {/* Rewards: loyalty points and store credit, from preview.rewards */}
            {rewards && (rewards.pointsEnabled || rewards.storeCreditEnabled) && (
              <section className="checkout-card checkout-rewards">
                <div className="checkout-card-head">
                  <div className="checkout-card-title">
                    <span className="checkout-step-icon"><Wallet size={18} /></span>
                    <div>
                      <h2>Rewards</h2>
                      <p>Use your loyalty points or store credit on this order.</p>
                    </div>
                  </div>
                </div>

                {rewards.pointsEnabled && (
                  <div className="checkout-reward-block">
                    <div className="checkout-reward-line">
                      <span>Points balance</span>
                      <b>{(rewards.pointsBalance ?? 0).toLocaleString()} pts</b>
                    </div>
                    {rewards.redeemPointsPerDollar ? (
                      <p className="checkout-reward-hint">
                        {rewards.redeemPointsPerDollar.toLocaleString()} points = {formatUsd(1)}
                        {(rewards.minRedeemPoints ?? 0) > 0 && <> · minimum {(rewards.minRedeemPoints ?? 0).toLocaleString()} points</>}
                        {' '}· up to {(rewards.maxRedeemablePoints ?? 0).toLocaleString()} on this order
                      </p>
                    ) : null}
                    {(rewards.maxRedeemablePoints ?? 0) > 0 || rewardChoice.redeemPoints > 0 ? (
                      <>
                        <div className="coupon-row">
                          <div className="coupon-input">
                            <Gift size={16} />
                            <input
                              value={pointsInput}
                              inputMode="numeric"
                              onChange={(e) => {
                                setPointsInput(e.target.value.replace(/[^\d]/g, ''));
                                setPointsError('');
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  applyPoints();
                                }
                              }}
                              placeholder="Points to redeem"
                              aria-label="Points to redeem"
                            />
                            {(rewards.maxRedeemablePoints ?? 0) > 0 && (
                              <button
                                type="button"
                                className="checkout-reward-max"
                                onClick={() => { setPointsInput(String(rewards.maxRedeemablePoints)); setPointsError(''); }}
                              >
                                Max
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            className="btn dark small"
                            onClick={applyPoints}
                            disabled={!pointsInput.trim() || loadingPreview || applyingCoupon}
                          >
                            Redeem
                          </button>
                        </div>
                        {pointsError && (
                          <div className="checkout-error" style={{ marginTop: 10 }}>
                            <AlertCircle size={15} /> {pointsError}
                          </div>
                        )}
                        {rewardChoice.redeemPoints > 0 && (
                          <div className="coupon-applied">
                            <span>
                              <CheckCircle2 size={15} /> {(rewards.pointsRedeemed ?? rewardChoice.redeemPoints).toLocaleString()} points applied
                              {moneyAmount(pricing?.pointsDiscount) > 0 && <> ({formatDiscount(pricing?.pointsDiscount)})</>}
                            </span>
                            <button type="button" onClick={removePoints} aria-label="Stop using points" disabled={loadingPreview}>
                              <X size={15} />
                            </button>
                          </div>
                        )}
                        {rewardChoice.redeemPoints > 0
                          && typeof rewards.pointsRedeemed === 'number'
                          && rewards.pointsRedeemed < rewardChoice.redeemPoints && (
                          <p className="checkout-reward-hint">
                            Only {rewards.pointsRedeemed.toLocaleString()} of the {rewardChoice.redeemPoints.toLocaleString()} points can be used on this order.
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="checkout-reward-hint">
                        {(rewards.pointsBalance ?? 0) < (rewards.minRedeemPoints ?? 0)
                          ? `You need at least ${(rewards.minRedeemPoints ?? 0).toLocaleString()} points to redeem.`
                          : 'Points cannot be used on this order.'}
                      </p>
                    )}
                    {(rewards.pointsToEarn ?? 0) > 0 && (
                      <p className="checkout-reward-hint">
                        You will earn <b>{(rewards.pointsToEarn ?? 0).toLocaleString()} points</b> once this order is delivered.
                      </p>
                    )}
                  </div>
                )}

                {rewards.storeCreditEnabled && (
                  <div className="checkout-reward-block">
                    <label className={`checkout-reward-toggle${moneyAmount(rewards.storeCreditBalance) > 0 ? '' : ' disabled'}`}>
                      <input
                        type="checkbox"
                        checked={rewardChoice.useStoreCredit}
                        disabled={loadingPreview || (moneyAmount(rewards.storeCreditBalance) <= 0 && !rewardChoice.useStoreCredit)}
                        onChange={(e) => toggleStoreCredit(e.target.checked)}
                      />
                      <span>
                        <b>Use store credit</b>
                        <small>Balance {formatMoney(rewards.storeCreditBalance) || formatUsd(0)}</small>
                      </span>
                      {moneyAmount(pricing?.storeCredit) > 0 && (
                        <em>{formatDiscount(pricing?.storeCredit)}</em>
                      )}
                    </label>
                  </div>
                )}
              </section>
            )}

            {/* Combo offers found in the cart, from preview.combos; their saving is pricing.comboDiscount */}
            {combos.length > 0 && (
              <section className="checkout-card checkout-combos">
                <div className="checkout-card-head">
                  <div className="checkout-card-title">
                    <span className="checkout-step-icon"><Gift size={18} /></span>
                    <div>
                      <h2>Combo offers</h2>
                      <p>Buy-together deals applied to your cart.</p>
                    </div>
                  </div>
                </div>
                <ul className="checkout-combo-list">
                  {combos.map((combo, index) => (
                    <li key={combo.comboId || combo.slug || `${combo.name}-${index}`}>
                      <span className="checkout-combo-name">
                        <b>{combo.name || 'Combo offer'}</b>
                        {typeof combo.sets === 'number' && combo.sets > 0 && (
                          <small>{combo.sets} {combo.sets === 1 ? 'set' : 'sets'} in your cart</small>
                        )}
                      </span>
                      {combo.saving && moneyAmount(combo.saving) > 0 && (
                        <span className="checkout-combo-saving">{formatDiscount(combo.saving)}</span>
                      )}
                    </li>
                  ))}
                </ul>
                {moneyAmount(pricing?.comboDiscount) > 0 && (
                  <p className="checkout-reward-hint">Combo discount {formatDiscount(pricing?.comboDiscount)} is included in your total.</p>
                )}
              </section>
            )}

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
                      {preorderShipsOn(it.variantId) !== null && (
                        <small className="checkout-item-preorder">
                          Pre-order{preorderShipsOn(it.variantId) ? ` · ships around ${formatShipsAround(preorderShipsOn(it.variantId))}` : ''}
                        </small>
                      )}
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
                <div className="checkout-summary-row"><span>Subtotal</span><span>{formatMoney(pricing.itemsSubtotal)}</span></div>
                {moneyAmount(pricing.itemDiscount) > 0 && (
                  <div className="checkout-summary-row discount"><span>Product discount</span><span>{formatDiscount(pricing.itemDiscount)}</span></div>
                )}
                {moneyAmount(pricing.couponDiscount) > 0 && (
                  <div className="checkout-summary-row discount"><span>Coupon discount</span><span>{formatDiscount(pricing.couponDiscount)}</span></div>
                )}
                {moneyAmount(pricing.comboDiscount) > 0 && (
                  <div className="checkout-summary-row discount"><span>Combo discount</span><span>{formatDiscount(pricing.comboDiscount)}</span></div>
                )}
                <div className="checkout-summary-row">
                  <span>Shipping {pricing.freeShippingApplied && <span className="badge green" style={{ marginLeft: 6 }}>Free</span>}</span>
                  <span>{formatMoney(pricing.shippingFee)}</span>
                </div>
                {moneyAmount(pricing.packagingFee) > 0 && (
                  <div className="checkout-summary-row"><span>Packaging</span><span>{formatMoney(pricing.packagingFee)}</span></div>
                )}
                {moneyAmount(pricing.importDuties) > 0 && (
                  <div className="checkout-summary-row"><span>Estimated US duties</span><span>{formatMoney(pricing.importDuties)}</span></div>
                )}
                {moneyAmount(pricing.customsFees) > 0 && (
                  <div className="checkout-summary-row"><span>Customs fees</span><span>{formatMoney(pricing.customsFees)}</span></div>
                )}
                {moneyAmount(pricing.salesTax) > 0 && (
                  <div className="checkout-summary-row"><span>Estimated sales tax</span><span>{formatMoney(pricing.salesTax)}</span></div>
                )}
                {moneyAmount(pricing.pointsDiscount) > 0 && (
                  <div className="checkout-summary-row discount"><span>Loyalty points</span><span>{formatDiscount(pricing.pointsDiscount)}</span></div>
                )}
                {moneyAmount(pricing.storeCredit) > 0 && (
                  <div className="checkout-summary-row discount"><span>Store credit</span><span>{formatDiscount(pricing.storeCredit)}</span></div>
                )}
                {/* pricing.total already includes every line above: it is what PayPal charges. */}
                <div className="checkout-summary-row total"><span>Total</span><span>{formatMoney(pricing.total)}</span></div>
                {isConverted && (
                  <p className="currency-charge-note">
                    You will be charged <b>{formatCharge(pricing.total)}</b> via PayPal.
                    {' '}{currencyOption.code} amounts are estimates for reference only.
                  </p>
                )}
              </div>
            )}
            {priceNotice && (
              <div className="checkout-error checkout-price-notice" role="status">
                <AlertCircle size={15} /> {priceNotice}
              </div>
            )}
            <button
              className="btn primary checkout-place"
              onClick={handlePlaceOrder}
              disabled={placing || loadingPreview || !preview || !pricing?.total || !selectedAddressId || !serviceLevel}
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
        submitFieldErrors={addressForm.submitFieldErrors}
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

/** Guests confirm their email with a one-time code here, then the same checkout continues. */
function GuestCheckoutStep() {
  const router = useRouter();
  return (
    <>
      <StoreHeader />
      <main className="checkout-page">
        <div className="wrap">
          <div className="checkout-head">
            <div>
              <p className="eyebrow">Secure checkout</p>
              <h1 className="page-title">Checkout</h1>
              <p className="checkout-sub">Enter your email to continue. No account or password needed.</p>
            </div>
            <div className="checkout-steps" aria-label="Checkout progress">
              <span className="done"><Check size={13} /> Cart</span>
              <span className="active"><b>2</b> Email</span>
              <span><b>3</b> Delivery</span>
              <span><b>4</b> Payment</span>
            </div>
          </div>
          <section className="checkout-card guest-checkout-card" aria-labelledby="guest-checkout-title">
            <div className="checkout-card-head">
              <div className="checkout-card-title">
                <span className="checkout-step-icon"><Lock size={18} /></span>
                <div>
                  <h2 id="guest-checkout-title">Continue with your email</h2>
                  <p>We’ll send a 6-digit code to confirm it’s you.</p>
                </div>
              </div>
            </div>
            <GuestCheckoutForm
              onSignedIn={({ cart }) => {
                // Price changes or stock problems from the merge are resolved on the cart page first.
                if (cartNeedsReview(cart)) router.push('/cart');
              }}
            />
            <p className="guest-checkout-alt">
              Have a password?{' '}
              <Link href={loginUrlWithRedirect('/checkout')}>Sign in instead</Link>
            </p>
          </section>
        </div>
      </main>
    </>
  );
}

export default function CheckoutPage() {
  const { loading, isAuthenticated } = useAuth();
  if (loading) return <div className="page-loading">Loading...</div>;
  // Signed-in shoppers get the existing checkout (and its role checks); guests verify their email first.
  if (!isAuthenticated) return <GuestCheckoutStep />;
  return <ProtectedRoute><CheckoutPageInner /></ProtectedRoute>;
}
