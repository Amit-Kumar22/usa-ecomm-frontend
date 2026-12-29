'use client';

import React, { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  FileDown,
  MapPin,
  Package,
  RefreshCw,
  RotateCcw,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../../../../context/AuthContext';
import { CustomerOrderStatusBadge, OrderVerificationNote } from '../../../../components/orders/CustomerOrderStatus';
import GiftDetails from '../../../../components/orders/GiftDetails';
import OrderIssuesSection from '../../../../components/orders/issues/OrderIssuesSection';
import { OrderReturnsSection, ReturnRequestModal } from '../../../../components/orders/returns/OrderReturns';
import { formatShipsOn } from '../../../../hooks/use-preorders';
import { useOrderReturns } from '../../../../hooks/use-order-returns';
import { issueReportingWindow } from '../../../../lib/issues';
import { moneyMinorUnits } from '../../../../lib/currency';
import { orderRefund, type OrderRefund } from '../../../../lib/order-refunds';
import { customerOrderStatusLabel, humanizeOrderStatus, isOrderVerifying, paymentStatusTone, safeTrackingUrl } from '../../../../lib/orders';
import { useCurrency } from '../../../../context/CurrencyContext';
import { checkoutErrorCode } from '../../../../services/checkout.service';
import { ORDER_LIST_REFRESH_EVENT, orderService } from '../../../../services/order.service';
import { publicProductService } from '../../../../services/public/public-product.service';
import type { Money } from '../../../../types/category.types';
import type {
  OrderDetailsResponse,
  OrderItem,
  OrderPricingBreakdown,
  OrderShipment,
  PreorderHold,
} from '../../../../types/order.types';

/** B6 pre-order hold status → label shown beside that product only. RELEASED holds are not shown. */
const PREORDER_LABELS: Record<string, { label: string; tone: string }> = {
  CONFIRMED: { label: 'Waiting for Stock', tone: 'saffron' },
  ACTIVE: { label: 'Pre-order', tone: '' },
  ALLOCATED: { label: 'Pre-order · being prepared', tone: 'green' },
};

function errorStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error && typeof error.status === 'number') {
    return error.status;
  }
  return undefined;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function formatTrackingDateTime(value?: string | null): { date: string; time: string } | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return {
    date: parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
    time: parsed.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  };
}

function CustomerShipmentCard({ shipment, index, total }: { shipment: OrderShipment; index: number; total: number }) {
  const trackingUrl = safeTrackingUrl(shipment.trackingUrl);
  const events = Array.isArray(shipment.events)
    ? [...shipment.events].sort((left, right) => {
      const leftTime = left.occurredAt ? new Date(left.occurredAt).getTime() : 0;
      const rightTime = right.occurredAt ? new Date(right.occurredAt).getTime() : 0;
      return (Number.isNaN(rightTime) ? 0 : rightTime) - (Number.isNaN(leftTime) ? 0 : leftTime);
    })
    : [];
  const kind = (shipment.kind || '').toUpperCase();

  return (
    <article className="orders-customer-shipment">
      <div className="orders-customer-shipment-head">
        <div>
          <strong>{shipment.carrier?.trim() || 'Carrier not available'}</strong>
          <span className="muted">
            {total > 1 ? `Parcel ${index + 1}` : 'Parcel'}
            {kind === 'RESHIP' ? ' · Replacement' : ''}
          </span>
        </div>
        {shipment.status && <span className="orders-customer-shipment-status">{humanizeOrderStatus(shipment.status)}</span>}
      </div>
      <dl className="orders-customer-shipment-facts">
        <div><dt>Tracking number</dt><dd>{shipment.trackingNumber?.trim() || 'Not available yet'}</dd></div>
        {shipment.shippedAt && <div><dt>Shipped</dt><dd>{formatCompactOrderDate(shipment.shippedAt, true)}</dd></div>}
        {shipment.deliveredAt && <div><dt>Delivered</dt><dd>{formatCompactOrderDate(shipment.deliveredAt, true)}</dd></div>}
      </dl>
      {trackingUrl && (
        <a className="orders-customer-shipment-link" href={trackingUrl} target="_blank" rel="noopener noreferrer">Track with courier</a>
      )}
      {events.length > 0 ? (
        <ol className="orders-customer-tracking-timeline" aria-label="Tracking events">
          {events.map((event, eventIndex) => {
            const when = formatTrackingDateTime(event.occurredAt);
            const title = event.status ? humanizeOrderStatus(event.status) : 'Update';
            return (
              <li key={`${event.occurredAt || 'event'}-${eventIndex}`} className={eventIndex === 0 ? 'is-latest' : ''}>
                <span className="orders-customer-tracking-dot" aria-hidden="true" />
                <div>
                  <strong>{title}</strong>
                  {event.description && event.description !== title && <p>{event.description}</p>}
                  <span className="orders-customer-tracking-meta">
                    {event.location && <span><MapPin size={11} aria-hidden="true" /> {event.location}</span>}
                    {when && <time dateTime={event.occurredAt || undefined}>{when.date} · {when.time}</time>}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      ) : <p className="orders-muted-note">No tracking updates yet.</p>}
    </article>
  );
}

function formatCompactOrderDate(value?: string | null, includeYear = false): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(includeYear ? { year: 'numeric' } : {}),
  }).format(date);
}

function absoluteMoney(value: Money): Money {
  const minor = Math.abs(moneyMinorUnits(value) ?? 0);
  return { ...value, amount: (minor / 100).toFixed(2), amountMinor: minor };
}

function AmountRow({ label, value, total = false, discount = false }: { label: string; value?: Money | null; total?: boolean; discount?: boolean }) {
  const { format } = useCurrency();
  // Discounts may arrive positive or negative; show them once, with a minus sign.
  const shown = discount && value ? format(absoluteMoney(value)) : format(value);
  return (
    <div className={`orders-amount-row ${total ? 'orders-amount-total' : ''}`}>
      <span>{label}</span>
      <strong>{shown ? `${discount ? '−' : ''}${shown}` : '—'}</strong>
    </div>
  );
}

function hasNonZeroAmount(value?: Money | null): boolean {
  const minor = moneyMinorUnits(value);
  return minor != null && minor !== 0;
}

/** Discount lines are shown only when the backend reports a saving above zero. */
function hasPositiveAmount(value?: Money | null): boolean {
  const minor = moneyMinorUnits(value);
  return minor != null && minor > 0;
}

function PricingBreakdown({
  pricing,
  total,
  totalLabel,
  refund,
  refundLoading,
}: {
  pricing?: OrderPricingBreakdown | null;
  total?: Money | null;
  totalLabel: string;
  refund: OrderRefund | null;
  refundLoading: boolean;
}) {
  const { formatCharge, isConverted, option } = useCurrency();
  // Backend formula: total = itemsSubtotal - itemDiscount - comboDiscount - couponDiscount
  // + shippingFee + packagingFee + importDuties + customsFees + salesTax - pointsDiscount
  // - storeCredit. Discounts are listed first, then charges. Each value is shown as sent;
  // pricing.total is never recalculated.
  const rows = [
    { label: 'Items subtotal', value: pricing?.itemsSubtotal, showZero: true },
    { label: 'Item discount', value: pricing?.itemDiscount, discount: true },
    { label: 'Coupon discount', value: pricing?.couponDiscount, discount: true },
    { label: 'Combo discount', value: pricing?.comboDiscount, discount: true },
    { label: 'Loyalty points discount', value: pricing?.pointsDiscount, discount: true },
    { label: 'Store credit', value: pricing?.storeCredit, discount: true },
    { label: 'Shipping fee', value: pricing?.shippingFee, showZero: true },
    { label: 'Packaging fee', value: pricing?.packagingFee },
    { label: 'Import duties', value: pricing?.importDuties },
    { label: 'Customs fees', value: pricing?.customsFees },
    { label: 'Sales tax', value: pricing?.salesTax, showZero: true },
  ].filter((row) => row.value && (row.discount ? hasPositiveAmount(row.value) : row.showZero || hasNonZeroAmount(row.value)));
  const grandTotal = pricing?.total ?? total;

  return (
    <div className="orders-pricing-list">
      {rows.map(({ label, value, discount }) => <AmountRow key={label} label={label} value={value} discount={discount} />)}
      {typeof pricing?.freeShippingApplied === 'boolean' && (
        <div className="orders-amount-row">
          <span>Free shipping applied</span>
          <strong>{pricing.freeShippingApplied ? 'Yes' : 'No'}</strong>
        </div>
      )}
      <AmountRow label={totalLabel} value={grandTotal} total />
      {refund?.amount && <AmountRow label={refund.kind === 'full' ? 'Refunded' : 'Refunded for returns'} value={refund.amount} />}
      {refund?.kind === 'partial' && !refundLoading && (
        <p className="currency-charge-note">
          {refund.amount
            ? 'Any other refunds on this order are not included in this amount.'
            : 'Part of this payment was refunded. The exact amount isn’t available here.'}
        </p>
      )}
      {isConverted && grandTotal && (
        <p className="currency-charge-note">
          Order amount: <b>{formatCharge(grandTotal)}</b>. Amounts in {option.code} are estimates at today&apos;s rate.
        </p>
      )}
    </div>
  );
}

function OrderItemCard({
  item,
  imageUrl,
  canReview,
  preorder,
}: {
  item: OrderItem;
  imageUrl?: string;
  canReview: boolean;
  preorder?: PreorderHold;
}) {
  const { format } = useCurrency();
  const preorderLabel = preorder ? PREORDER_LABELS[String(preorder.status || '').toUpperCase()] : undefined;
  const shipsOn = preorderLabel ? formatShipsOn(preorder?.shipsOn) : '';
  // Item-level amounts from items[]; the order-level totals are in pricing.
  const comboDiscount = hasPositiveAmount(item.comboDiscount) && item.comboDiscount ? item.comboDiscount : null;
  const couponDiscount = hasPositiveAmount(item.couponDiscount) && item.couponDiscount ? item.couponDiscount : null;
  const importDuty = hasPositiveAmount(item.importDuty) ? item.importDuty : null;
  const regularPrice = item.regularUnitPrice
    && moneyMinorUnits(item.regularUnitPrice) !== moneyMinorUnits(item.unitPrice) ? item.regularUnitPrice : null;
  const reviewHref = item.productId
    ? `/account/reviews?${new URLSearchParams({
      productId: item.productId,
      productName: item.productName || 'Product',
    }).toString()}`
    : '';

  return (
    <article className="orders-item">
      <div className="orders-item-image">
        <Package size={24} aria-hidden="true" />
        {imageUrl && (
          <img
            src={imageUrl}
            alt={item.productName || 'Product'}
            onError={(event) => { event.currentTarget.style.display = 'none'; }}
          />
        )}
      </div>
      <div className="orders-item-content">
        <div className="orders-item-title">
          <div className="orders-item-copy">
            <h3>{item.productName || 'Product name unavailable'}</h3>
            {preorderLabel && (
              <span className="orders-item-preorder">
                <span className={`badge ${preorderLabel.tone}`}>{preorderLabel.label}</span>
                {shipsOn && <small>Expected to ship {shipsOn}</small>}
              </span>
            )}
          </div>
          <div className="orders-item-purchase">
            <strong>{format(item.netAmount) || '—'}</strong>
            {canReview && reviewHref && (
              <Link className="orders-item-review" href={reviewHref}>Write review</Link>
            )}
          </div>
        </div>
        <div className="orders-item-facts">
          <span><small>Variant</small>{item.variantName || '—'}</span>
          {item.sku && <span><small>SKU</small>{item.sku}</span>}
          <span><small>Quantity</small>{item.quantity ?? '—'}</span>
          {regularPrice && <span><small>Regular price</small>{format(regularPrice)}</span>}
          <span><small>Unit price</small>{format(item.unitPrice) || '—'}</span>
          {comboDiscount && (
            <span className="orders-item-combo"><small>Combo discount</small>−{format(comboDiscount)}</span>
          )}
          {couponDiscount && (
            <span className="orders-item-combo"><small>Coupon discount</small>−{format(couponDiscount)}</span>
          )}
          {importDuty && <span><small>Import duty</small>{format(importDuty)}</span>}
          <span><small>Net amount</small>{format(item.netAmount) || '—'}</span>
        </div>
      </div>
    </article>
  );
}

export default function OrderDetailsPage() {
  const params = useParams<{ orderId: string }>();
  const searchParams = useSearchParams();
  const orderId = Array.isArray(params.orderId) ? params.orderId[0] : params.orderId;
  const issueSubmitted = searchParams.get('issueSubmitted') === 'true';
  const { accessToken, logout } = useAuth();
  const { format } = useCurrency();
  const [detail, setDetail] = useState<OrderDetailsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [cancelNotice, setCancelNotice] = useState('');
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [invoiceMessage, setInvoiceMessage] = useState('');
  const [invoiceError, setInvoiceError] = useState('');
  const [productImages, setProductImages] = useState<Record<string, string>>({});
  const [preorders, setPreorders] = useState<PreorderHold[]>([]);
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnNotice, setReturnNotice] = useState('');
  const [createdReturnId, setCreatedReturnId] = useState<string | null>(null);
  // Order History links here with ?return=1 to open the return form once eligibility is known.
  const returnRequested = searchParams.get('return') === '1';
  const returnAutoOpened = useRef(false);
  const detailRequestId = useRef(0);
  const detailRequestInFlight = useRef(false);
  const cancellationInFlight = useRef(false);
  const invoiceInFlight = useRef(false);

  const loadDetails = useCallback(async () => {
    if (!orderId) {
      setLoading(false);
      setError('The order identifier is missing.');
      return;
    }
    if (!accessToken) {
      setLoading(false);
      setError('Please sign in to view this order.');
      return;
    }
    if (detailRequestInFlight.current) return;
    detailRequestInFlight.current = true;
    const requestId = ++detailRequestId.current;
    setRefreshing(true);
    setLoading(true);
    setError('');
    try {
      const [result, holds] = await Promise.all([
        orderService.getOrderDetails(orderId, accessToken),
        // B6: pre-order lines of this order. A failure here must not hide the order.
        orderService.getMyPreorders(accessToken).catch(() => null),
      ]);
      if (requestId === detailRequestId.current) {
        if (!result?.order) throw new Error('The order details response was incomplete.');
        setDetail(result);
        if (holds) setPreorders(holds);
      }
    } catch (requestError) {
      if (requestId === detailRequestId.current) {
        if (errorStatus(requestError) === 401) {
          logout();
          return;
        }
        setError(errorStatus(requestError) === 404
          ? 'This order could not be found or is not available to your account.'
          : errorMessage(requestError));
      }
    } finally {
      if (requestId === detailRequestId.current) {
        setLoading(false);
        setRefreshing(false);
        detailRequestInFlight.current = false;
      }
    }
  }, [accessToken, logout, orderId]);

  useEffect(() => {
    void loadDetails();
    return () => {
      detailRequestId.current += 1;
      detailRequestInFlight.current = false;
    };
  }, [loadDetails]);

  const order = detail?.order;
  const items = useMemo(() => order?.items ?? [], [order?.items]);
  const returnsState = useOrderReturns(detail ? order?.publicId : undefined, accessToken, logout);
  const { refresh: refreshReturns } = returnsState;

  /** Holds that belong to this order, by variantId. RELEASED holds (cancelled/expired) are ignored. */
  const preordersByVariant = useMemo(() => {
    const map = new Map<string, PreorderHold>();
    preorders.forEach((hold) => {
      if (!hold.variantId || hold.orderId !== order?.publicId) return;
      if (!PREORDER_LABELS[String(hold.status || '').toUpperCase()]) return;
      if (!map.has(hold.variantId)) map.set(hold.variantId, hold);
    });
    return map;
  }, [order?.publicId, preorders]);

  useEffect(() => {
    const productIds = Array.from(new Set(items.map((item) => item.productId).filter((id): id is string => Boolean(id))));
    if (!detail || productIds.length === 0) {
      setProductImages({});
      return;
    }

    let active = true;
    publicProductService.list({ page: 0, size: 100 }).then(({ content }) => {
      if (!active) return;
      const images: Record<string, string> = {};
      content.forEach((product) => {
        if (productIds.includes(product.publicId) && product.imageUrl) {
          images[product.publicId] = product.imageUrl;
        }
      });
      setProductImages(images);
    }).catch((imageError: unknown) => {
      if (!active) return;
      console.error('Unable to load product images for this order.', imageError);
      setProductImages({});
    });

    return () => { active = false; };
  }, [detail, items]);

  const timeline = useMemo(
    () => [...(detail?.timeline ?? [])].sort((left, right) => {
      const leftTime = left.at ? new Date(left.at).getTime() : 0;
      const rightTime = right.at ? new Date(right.at).getTime() : 0;
      return (Number.isNaN(leftTime) ? 0 : leftTime) - (Number.isNaN(rightTime) ? 0 : rightTime);
    }),
    [detail?.timeline],
  );
  const progressStages = [
    { label: 'Paid', statuses: ['PAID'] },
    { label: 'Packed', statuses: ['PACKED', 'PROCESSING'] },
    { label: 'Shipped', statuses: ['SHIPPED', 'IN_TRANSIT'] },
    { label: 'In customs', statuses: ['CUSTOMS_CLEARANCE'] },
    { label: 'Out for delivery', statuses: ['OUT_FOR_DELIVERY'] },
    { label: 'Delivered', statuses: ['DELIVERED'] },
  ];
  const currentStatus = (order?.status || '').toUpperCase();

  // ?return=1 (from Order History): open the form once, only when the API says the order is eligible.
  // The parameter is dropped so a reload does not reopen it; an ineligible order shows its reason instead.
  useEffect(() => {
    if (!returnRequested || returnAutoOpened.current || returnsState.loading) return;
    if (!returnsState.policy || !order) return;
    returnAutoOpened.current = true;
    const params = new URLSearchParams(window.location.search);
    params.delete('return');
    const query = params.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
    if (returnsState.policy.enabled === true && returnsState.eligibility?.eligible === true && currentStatus === 'DELIVERED') {
      setReturnOpen(true);
    }
  }, [returnRequested, returnsState.loading, returnsState.policy, returnsState.eligibility, order, currentStatus]);
  // While an order is being verified, keep showing the last stage it reached.
  const activeStage = isOrderVerifying(currentStatus)
    ? progressStages.reduce((last, stage, index) => (
      timeline.some((entry) => stage.statuses.includes((entry.status || '').toUpperCase())) ? index : last
    ), -1)
    : progressStages.findIndex((stage) => stage.statuses.includes(currentStatus));
  const trackingShipment = detail?.shipments?.find((shipment) => shipment.trackingNumber || shipment.trackingUrl);
  const shipments = Array.isArray(detail?.shipments) ? detail?.shipments ?? [] : [];
  const paymentStatus = (order?.paymentStatus || '').toUpperCase();

  async function submitCancellation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!orderId || !accessToken || detail?.cancellable !== true || cancellationInFlight.current) return;
    const reason = cancelReason.trim();
    if (!reason) {
      setCancelError('Please enter a reason for cancelling this order.');
      return;
    }
    cancellationInFlight.current = true;
    setCancelLoading(true);
    setCancelError('');
    setCancelNotice('');
    const wasPaid = ['PAID', 'PARTIALLY_REFUNDED'].includes(paymentStatus);
    try {
      const cancelled = await orderService.cancelOrder(orderId, reason, accessToken);
      setCancelOpen(false);
      setCancelNotice(wasPaid
        ? 'Your order was cancelled. Your payment is refunded in full to your original payment method.'
        : 'Your order was cancelled.');
      setCancelReason('');
      window.dispatchEvent(new Event(ORDER_LIST_REFRESH_EVENT));
      if (cancelled) setDetail(cancelled);
      try {
        const latest = await orderService.getOrderDetails(orderId, accessToken);
        setDetail(latest);
        void orderService.getMyPreorders(accessToken).then(setPreorders).catch(() => undefined);
      } catch (refreshError) {
        if (errorStatus(refreshError) === 401) {
          logout();
          return;
        }
        setCancelNotice(
          `Your cancellation was confirmed, but refreshing the order details failed: ${errorMessage(refreshError)}`,
        );
      }
    } catch (requestError) {
      if (errorStatus(requestError) === 401) {
        logout();
        return;
      }
      const code = checkoutErrorCode(requestError);
      if (code === 'PAYMENT_IN_PROGRESS') {
        setCancelError('Your payment is still being processed. Please try again in a minute.');
      } else if (code === 'ORDER_NOT_CANCELLABLE' || errorStatus(requestError) === 409) {
        setCancelOpen(false);
        setCancelError('');
        setError('This order can no longer be cancelled. The latest status is shown below.');
        void loadDetails();
      } else if (errorStatus(requestError) === 404) {
        setCancelError('This order could not be found or is not available to your account.');
      } else {
        setCancelError(errorMessage(requestError));
      }
    } finally {
      cancellationInFlight.current = false;
      setCancelLoading(false);
    }
  }

  async function downloadInvoice() {
    if (!orderId || !accessToken || detail?.invoiceAvailable !== true || invoiceInFlight.current) return;
    const orderNumber = order?.orderNumber;
    if (!orderNumber) {
      setInvoiceError('The order number is not available, so the invoice cannot be named safely.');
      return;
    }
    invoiceInFlight.current = true;
    setInvoiceLoading(true);
    setInvoiceError('');
    setInvoiceMessage('');
    try {
      const blob = await orderService.downloadOrderInvoice(orderId, accessToken);
      const signature = await blob.slice(0, 5).text();
      if (!signature.startsWith('%PDF-')) {
        throw new Error('The invoice response was not a valid PDF. Please try again later.');
      }
      const safeOrderNumber = orderNumber.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-');
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      try {
        anchor.href = url;
        anchor.download = `Invoice-${safeOrderNumber}.pdf`;
        document.body.appendChild(anchor);
        anchor.click();
        setInvoiceMessage('Invoice downloaded.');
      } finally {
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (requestError) {
      const status = errorStatus(requestError);
      const message = errorMessage(requestError);
      if (status === 401) {
        logout();
        return;
      }
      const code = checkoutErrorCode(requestError);
      if (status === 404) {
        setInvoiceError('The invoice for this order could not be found or is not available to your account.');
      } else if (code === 'COMPANY_SETTINGS_INCOMPLETE') {
        setInvoiceError('Invoices can’t be created right now because the store’s company details are incomplete. Please try again later or contact support.');
      } else if (status === 422) {
        setInvoiceError('The invoice will be available once your payment is confirmed.');
      } else {
        setInvoiceError(message);
      }
    } finally {
      invoiceInFlight.current = false;
      setInvoiceLoading(false);
    }
  }

  if (loading && !detail) {
    return <section className="account-card orders-detail-loading" aria-live="polite"><RefreshCw size={18} className="orders-spinning" /> Loading order details…</section>;
  }

  if (!detail || !order) {
    return (
      <section className="account-card orders-detail-error">
        <Link className="orders-back-link" href="/account/orders"><ArrowLeft size={16} /> My orders</Link>
        <h1>Order details unavailable</h1>
        <p role="alert">{error || 'The order details could not be loaded.'}</p>
        <button className="btn primary" type="button" onClick={() => void loadDetails()} disabled={refreshing}>
          Try again
        </button>
      </section>
    );
  }

  const refund = orderRefund(order, returnsState.returns);
  const refundAmount = refund?.amount ? format(refund.amount) : '';
  const paymentLabel = !refund ? humanizeOrderStatus(order.paymentStatus)
    : refund.kind === 'full' ? `Fully Refunded${refundAmount && ` – ${refundAmount} Refunded`}`
      : `Partially Refunded${refundAmount && ` – ${refundAmount} Refunded for returns`}`;
  const address = order.shippingAddress;
  const addressLines = Array.from(new Set([
    address?.line1,
    address?.line2,
    [address?.city, address?.state, address?.zip].filter(Boolean).join(', '),
    address?.country,
  ].filter((line): line is string => Boolean(line?.trim()))));
  const reportingWindow = issueReportingWindow(detail.reportIssuesUntil);
  const issueReportHref = `/account/orders/${encodeURIComponent(orderId)}/issues/new`;
  // B8: the button exists only while returns are switched on; eligibility decides whether it works.
  const returnPolicy = returnsState.policy;
  const returnEligibility = returnsState.eligibility;
  const returnEligible = returnPolicy?.enabled === true && returnEligibility?.eligible === true;
  // Returns are only for delivered orders, while the store has them switched on.
  const canRequestReturn = returnPolicy?.enabled === true
    && Boolean(returnEligibility)
    && currentStatus === 'DELIVERED';
  const returnBlockedReason = returnEligible ? '' : (returnEligibility?.reason?.trim() || 'Items from this order can’t be returned.');
  const invoicePending = detail.invoiceAvailable !== true
    && ['UNPAID', 'PENDING'].includes(paymentStatus)
    && !['CANCELLED', 'EXPIRED'].includes(currentStatus);

  return (
    <div className="orders-detail-page">
      <Link className="orders-back-link" href="/account/orders"><ArrowLeft size={14} /> My orders</Link>
      <section className="account-card orders-detail-hero">
        <div className="orders-detail-heading">
          <div>
            <h1>Order {order.orderNumber || ''}</h1>
            <p className="muted">
              <CalendarDays size={13} />
              Placed {formatCompactOrderDate(order.createdAt, true)}
              {order.deliveryEstimate?.label && <span> · {order.deliveryEstimate.label}</span>}
            </p>
            <div className="orders-detail-status-badges">
              <CustomerOrderStatusBadge status={order.status} prefix="Order: " title="Order status: where your order is" />
              <span className={`badge ${paymentStatusTone(order.paymentStatus)}${refund ? ' orders-refund-badge' : ''}`} title="Payment status: how much was paid or refunded">
                Payment: {paymentLabel}
              </span>
            </div>
          </div>
          <div className="orders-detail-actions">
            {detail.invoiceAvailable === true && (
              <button className="btn outline" type="button" onClick={() => void downloadInvoice()} disabled={invoiceLoading} aria-label="Download Invoice PDF">
                <FileDown size={16} /> {invoiceLoading ? 'Downloading…' : 'Invoice (PDF)'}
              </button>
            )}
            {reportingWindow.canReport ? (
              <Link className="btn orders-report-issue-button" href={issueReportHref}>Report a problem</Link>
            ) : (
              <button
                className="btn orders-report-issue-button"
                type="button"
                disabled
                title={reportingWindow.label}
                aria-describedby={reportingWindow.expired ? 'order-report-closed' : undefined}
              >
                Report a problem
              </button>
            )}
            {canRequestReturn && (
              <button
                className="btn outline orders-return-button"
                type="button"
                onClick={() => { setReturnNotice(''); setCreatedReturnId(null); setReturnOpen(true); }}
                disabled={!returnEligible || returnsState.loading}
                title={returnEligible ? undefined : returnBlockedReason}
              >
                <RotateCcw size={15} /> Return items
              </button>
            )}
            {detail.cancellable === true && !cancelNotice && (
              <button className="btn orders-cancel-button" type="button" onClick={() => { setCancelError(''); setCancelOpen(true); }} disabled={refreshing}>
                Cancel order
              </button>
            )}
          </div>
        </div>
        <OrderVerificationNote status={order.status} showTitle />
        {error && <div className="auth-error orders-inline-error" role="alert">{error}</div>}
        {reportingWindow.expired && (
          <p className="orders-report-closed-note" id="order-report-closed" role="note">
            <AlertCircle size={13} aria-hidden="true" /> {reportingWindow.label}
          </p>
        )}
        {cancelNotice && <div className="orders-success-note" role="status"><CheckCircle2 size={17} /> {cancelNotice}</div>}
        {invoiceError && <div className="auth-error orders-inline-error" role="alert">{invoiceError}</div>}
        {invoiceMessage && <div className="orders-success-note" role="status"><CheckCircle2 size={17} /> {invoiceMessage}</div>}
        {invoicePending && (
          <p className="orders-report-closed-note" role="note">
            <FileDown size={13} aria-hidden="true" /> The invoice will be available once your payment is confirmed.
          </p>
        )}
        {canRequestReturn && !returnEligible && returnBlockedReason && (
          <p className="orders-report-closed-note" role="note">
            <AlertCircle size={13} aria-hidden="true" /> {returnBlockedReason}
          </p>
        )}
        {returnsState.error && currentStatus === 'DELIVERED' && <div className="auth-error orders-inline-error" role="alert">{returnsState.error}</div>}
      </section>
      {issueSubmitted && (
        <div className="orders-success-note" role="status">
          <CheckCircle2 size={17} /> Your issue report was submitted. You can follow its status below.
        </div>
      )}

      <section className="orders-progress" aria-label="Order progress">
        <ol className="orders-progress-list">
          {progressStages.map((stage, index) => {
            const event = timeline.find((entry) => stage.statuses.includes((entry.status || '').toUpperCase()));
            return (
              <li className={activeStage >= index ? 'is-complete' : ''} key={stage.label}>
                <span className="orders-progress-bar" />
                <strong>{stage.label}</strong>
                <span>{event?.at ? formatCompactOrderDate(event.at) : ''}</span>
              </li>
            );
          })}
        </ol>
        {trackingShipment && (
          <div className="orders-progress-tracking">
            Tracking: <strong>{trackingShipment.trackingNumber || 'Tracking available'}</strong>
            {safeTrackingUrl(trackingShipment.trackingUrl) && (
              <> · <a href={safeTrackingUrl(trackingShipment.trackingUrl) || undefined} target="_blank" rel="noopener noreferrer">Track with courier</a></>
            )}
          </div>
        )}
        {timeline.length > 0 && (
          <details className="orders-history">
            <summary>Order history ({timeline.length})</summary>
            <ol>
              {timeline.map((entry, index) => {
                const when = formatTrackingDateTime(entry.at);
                return (
                  <li key={`${entry.status || 'status'}-${entry.at || index}`}>
                    <strong>{customerOrderStatusLabel(entry.status)}</strong>
                    {when && <time dateTime={entry.at || undefined}>{when.date} · {when.time}</time>}
                  </li>
                );
              })}
            </ol>
          </details>
        )}
      </section>

      <div className="orders-detail-grid">
        <section className="account-card orders-section orders-items-section">
          <div className="orders-section-heading"><Package size={16} /><h2>Items</h2></div>
          {items.length > 0 ? (
            <div className="orders-items-list">{items.map((item, index) => (
              <OrderItemCard
                key={`${item.productId || item.sku || 'item'}-${index}`}
                item={item}
                imageUrl={item.productId ? productImages[item.productId] : undefined}
                canReview={currentStatus === 'DELIVERED'}
                preorder={item.variantId ? preordersByVariant.get(item.variantId) : undefined}
              />
            ))}</div>
          ) : <p className="orders-muted-note">No item information is available for this order.</p>}
        </section>

        <section className="account-card orders-section orders-payment-section">
          <div className="orders-section-heading"><h2>Payment</h2></div>
          <PricingBreakdown
            pricing={order.pricing}
            total={order.payment?.amount}
            totalLabel={paymentStatus === 'PAID' ? 'Total paid' : 'Total'}
            refund={refund}
            refundLoading={returnsState.loading}
          />
        </section>

        <GiftDetails gift={order.gift} className="account-card orders-section orders-gift-section" />

        {shipments.length > 0 && (
          <section className="account-card orders-section orders-shipments-section">
            <div className="orders-section-heading"><Truck size={15} /><h2>Shipment tracking</h2></div>
            <div className="orders-customer-shipments">
              {shipments.map((shipment, index) => (
                <CustomerShipmentCard
                  key={shipment.shipmentId || `${shipment.trackingNumber || 'shipment'}-${index}`}
                  shipment={shipment}
                  index={index}
                  total={shipments.length}
                />
              ))}
            </div>
          </section>
        )}

        <OrderReturnsSection
          returns={returnsState.returns}
          items={items}
          token={accessToken}
          notice={returnNotice}
          createdReturnId={createdReturnId}
          onChanged={(message) => {
            if (message) setReturnNotice(message);
            void refreshReturns();
          }}
          onUnauthorized={logout}
        />

        <OrderIssuesSection orderId={orderId} />

        <section className="account-card orders-section orders-address-section">
          <div className="orders-section-heading"><MapPin size={15} /><h2>{currentStatus === 'DELIVERED' ? 'Delivered To' : 'Ship To'}</h2></div>
          <div className="orders-address">
            <strong>{address?.fullName || '—'}</strong>
            {addressLines.length ? addressLines.map((line, index) => (
              <span key={`${line}-${index}`}>{line}</span>
            )) : <span>—</span>}
          </div>
        </section>
      </div>

      {returnOpen && returnEligible && (
        <ReturnRequestModal
          orderId={order.publicId}
          orderNumber={order.orderNumber}
          issueHref={reportingWindow.canReport ? issueReportHref : undefined}
          eligibility={returnsState.eligibility}
          items={items}
          images={productImages}
          token={accessToken}
          onClose={() => setReturnOpen(false)}
          onUnauthorized={logout}
          onSubmitted={(record) => {
            setReturnOpen(false);
            setCreatedReturnId(record.returnId);
            setReturnNotice('Your return request was sent. We’ll review it and email you the next steps.');
            void refreshReturns();
            void loadDetails();
          }}
        />
      )}

      {cancelOpen && detail.cancellable === true && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !cancelLoading) setCancelOpen(false);
        }}>
          <section className="modal orders-cancel-modal" role="dialog" aria-modal="true" aria-labelledby="cancel-order-title">
            <button className="orders-modal-close" type="button" aria-label="Close dialog" onClick={() => setCancelOpen(false)} disabled={cancelLoading}>
              <X size={18} />
            </button>
            <p className="orders-eyebrow">Order cancellation</p>
            <h2 id="cancel-order-title">Cancel order?</h2>
            <p className="muted">
              Are you sure you want to cancel order {detail.order?.orderNumber || 'this order'}?
              {paymentStatus === 'PAID' ? ' Your payment is refunded in full automatically.' : ''}
            </p>
            <form onSubmit={submitCancellation}>
              <label className="orders-reason-label" htmlFor="cancel-reason">Reason for cancellation</label>
              <textarea
                id="cancel-reason"
                value={cancelReason}
                onChange={(event) => setCancelReason(event.target.value)}
                maxLength={500}
                required
                rows={4}
                placeholder="Tell us why you want to cancel"
                disabled={cancelLoading}
              />
              <div className="orders-reason-meta">{cancelReason.length}/500</div>
              {cancelError && <div className="auth-error" role="alert">{cancelError}</div>}
              <div className="modal-actions">
                <button className="btn outline" type="button" onClick={() => setCancelOpen(false)} disabled={cancelLoading}>Keep order</button>
                <button className="btn orders-cancel-button" type="submit" disabled={cancelLoading || !cancelReason.trim()}>
                  {cancelLoading ? 'Cancelling…' : 'Confirm cancellation'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
