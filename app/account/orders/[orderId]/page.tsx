'use client';

import React, { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  FileDown,
  MapPin,
  Package,
  RefreshCw,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../../../../context/AuthContext';
import OrderIssuesSection from '../../../../components/orders/issues/OrderIssuesSection';
import { issueReportingWindow } from '../../../../lib/issues';
import { formatOrderDate, formatOrderMoney, humanizeOrderStatus, orderStatusTone, paymentStatusTone, safeTrackingUrl } from '../../../../lib/orders';
import { ORDER_LIST_REFRESH_EVENT, orderService } from '../../../../services/order.service';
import { publicProductService } from '../../../../services/public/public-product.service';
import type { Money } from '../../../../types/category.types';
import type { OrderDetailsResponse, OrderItem, OrderPricingBreakdown, OrderShipment } from '../../../../types/order.types';

function errorStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error && typeof error.status === 'number') {
    return error.status;
  }
  return undefined;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function OrderStatusBadge({ value, payment = false }: { value?: string | null; payment?: boolean }) {
  const tone = payment ? paymentStatusTone(value) : orderStatusTone(value);
  return <span className={`badge ${tone}`}>{humanizeOrderStatus(value)}</span>;
}

function AmountRow({ label, value, total = false }: { label: string; value?: Money | null; total?: boolean }) {
  return (
    <div className={`orders-amount-row ${total ? 'orders-amount-total' : ''}`}>
      <span>{label}</span>
      <strong>{formatOrderMoney(value)}</strong>
    </div>
  );
}

function PricingBreakdown({
  pricing,
  total,
}: {
  pricing?: OrderPricingBreakdown | null;
  total?: Money | null;
}) {
  const rows = [
    ['Items subtotal', pricing?.itemsSubtotal],
    ['Item discount', pricing?.itemDiscount],
    ['Coupon discount', pricing?.couponDiscount],
    ['Shipping fee', pricing?.shippingFee],
    ['Packaging fee', pricing?.packagingFee],
    ['Import duties', pricing?.importDuties],
    ['Customs fees', pricing?.customsFees],
    ['Sales tax', pricing?.salesTax],
  ] as const;

  return (
    <div className="orders-pricing-list">
      {rows.map(([label, amount]) => <AmountRow key={label} label={label} value={amount} />)}
      <AmountRow label="Final total" value={pricing?.total ?? total} total />
    </div>
  );
}

function OrderItemCard({ item, imageUrl }: { item: OrderItem; imageUrl?: string }) {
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
          <div>
            <h3>{item.productName || 'Product name unavailable'}</h3>
            {item.variantName && <span>{item.variantName}</span>}
          </div>
          <strong>{formatOrderMoney(item.netAmount)}</strong>
        </div>
        <div className="orders-item-facts">
          <span><small>SKU</small>{item.sku || '—'}</span>
          <span><small>Quantity</small>{item.quantity ?? '—'}</span>
          <span><small>Unit price</small>{formatOrderMoney(item.unitPrice)}</span>
          <span><small>Regular unit price</small>{formatOrderMoney(item.regularUnitPrice)}</span>
          <span><small>Coupon discount</small>{formatOrderMoney(item.couponDiscount)}</span>
          <span><small>Import duty</small>{formatOrderMoney(item.importDuty)}</span>
          <span><small>Duty rate</small>{item.dutyRatePercent == null ? '—' : `${item.dutyRatePercent}%`}</span>
          <span><small>HS code</small>{item.hsCode || '—'}</span>
        </div>
      </div>
    </article>
  );
}

function ShipmentCard({ shipment }: { shipment: OrderShipment }) {
  const trackingUrl = safeTrackingUrl(shipment.trackingUrl);
  const events = [...(shipment.events ?? [])].sort((left, right) => {
    const leftTime = Date.parse(left.occurredAt || '');
    const rightTime = Date.parse(right.occurredAt || '');
    if (Number.isNaN(leftTime)) return Number.isNaN(rightTime) ? 0 : 1;
    if (Number.isNaN(rightTime)) return -1;
    return leftTime - rightTime;
  });

  return (
    <article className="orders-shipment">
      <div className="orders-shipment-head">
        <div className="orders-section-icon"><Truck size={18} /></div>
        <div className="orders-shipment-title">
          <h3>{shipment.carrier || 'Shipment'}</h3>
          <OrderStatusBadge value={shipment.status} />
        </div>
        {trackingUrl && (
          <a className="btn outline orders-track-button" href={trackingUrl} target="_blank" rel="noopener noreferrer">
            Track shipment <ArrowUpRight size={15} />
          </a>
        )}
      </div>
      <div className="orders-facts-grid">
        <Fact label="Shipment ID" value={shipment.shipmentId} />
        <Fact label="Shipment type" value={shipment.kind ? humanizeOrderStatus(shipment.kind) : undefined} />
        <Fact label="Tracking number" value={shipment.trackingNumber} />
        <Fact label="Shipped date" value={shipment.shippedAt ? formatOrderDate(shipment.shippedAt) : undefined} />
        <Fact label="Delivered date" value={shipment.deliveredAt ? formatOrderDate(shipment.deliveredAt) : undefined} />
      </div>
      {!trackingUrl && <p className="orders-muted-note">Tracking information is not available for this shipment.</p>}
      <div className="orders-shipment-events">
        <h4>Tracking events</h4>
        {events.length ? (
          <ol className="orders-compact-timeline">
            {events.map((event, index) => (
              <li key={`${event.occurredAt || 'event'}-${index}`}>
                <span className="orders-timeline-dot" />
                <div>
                  <strong>{event.description || humanizeOrderStatus(event.status)}</strong>
                  {event.location && <span>{event.location}</span>}
                  <time>{formatOrderDate(event.occurredAt)}</time>
                </div>
              </li>
            ))}
          </ol>
        ) : <p className="orders-muted-note">No tracking events have been reported yet.</p>}
      </div>
    </article>
  );
}

function Fact({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div className="orders-fact">
      <small>{label}</small>
      <span>{value === undefined || value === null || value === '' ? '—' : value}</span>
    </div>
  );
}

export default function OrderDetailsPage() {
  const params = useParams<{ orderId: string }>();
  const searchParams = useSearchParams();
  const orderId = Array.isArray(params.orderId) ? params.orderId[0] : params.orderId;
  const issueSubmitted = searchParams.get('issueSubmitted') === 'true';
  const { accessToken, logout } = useAuth();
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
      const result = await orderService.getOrderDetails(orderId, accessToken);
      if (requestId === detailRequestId.current) {
        if (!result?.order) throw new Error('The order details response was incomplete.');
        setDetail(result);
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
  const itemCount = items.reduce((total, item) => total + (item.quantity ?? 0), 0);
  const progressStages = [
    { label: 'Paid', statuses: ['PAID'] },
    { label: 'Packed', statuses: ['PACKED', 'PROCESSING'] },
    { label: 'Shipped', statuses: ['SHIPPED', 'IN_TRANSIT'] },
    { label: 'In customs', statuses: ['CUSTOMS_CLEARANCE'] },
    { label: 'Out for delivery', statuses: ['OUT_FOR_DELIVERY'] },
    { label: 'Delivered', statuses: ['DELIVERED'] },
  ];
  const currentStatus = (order?.status || '').toUpperCase();
  const activeStage = progressStages.findIndex((stage) => stage.statuses.includes(currentStatus));
  const trackingShipment = detail?.shipments?.find((shipment) => shipment.trackingNumber || shipment.trackingUrl);
  const paymentStatus = (order?.paymentStatus || '').toUpperCase();
  const invoiceUnavailableMessage = detail?.invoiceAvailable === false
    ? ['UNPAID', 'PENDING', 'PENDING_PAYMENT', 'PAYMENT_PENDING_REVIEW'].includes(paymentStatus)
      ? 'Your invoice will be available once payment is complete.'
      : 'An invoice is not available for this order.'
    : '';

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
    try {
      await orderService.cancelOrder(orderId, reason, accessToken);
      setCancelOpen(false);
      setCancelNotice('Your cancellation was confirmed by the order service.');
      setCancelReason('');
      window.dispatchEvent(new Event(ORDER_LIST_REFRESH_EVENT));
      try {
        const latest = await orderService.getOrderDetails(orderId, accessToken);
        setDetail(latest);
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
      setCancelError(errorMessage(requestError));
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
      if (status === 404 && message === 'Requested resource was not found (404)') {
        setInvoiceError('The invoice for this order could not be found.');
      } else if (status === 422 && message === 'Request failed (422)') {
        setInvoiceError('The invoice is not available for download yet. Please try again later.');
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

  const address = order.shippingAddress;
  const parcel = order.parcel;
  const reportingWindow = issueReportingWindow(detail.reportIssuesUntil);
  const issueReportHref = `/account/orders/${encodeURIComponent(orderId)}/issues/new`;

  return (
    <div className="orders-detail-page">
      <Link className="orders-back-link" href="/account/orders"><ArrowLeft size={16} /> Back to orders</Link>
      <section className="account-card orders-detail-hero">
        <div className="orders-detail-heading">
          <div>
            <p className="orders-eyebrow">My orders</p>
            <h1>Order {order.orderNumber || ''}</h1>
            <p className="muted">
              <CalendarDays size={15} />
              Placed {formatOrderDate(order.createdAt)}
              <span className="orders-detail-inline-status"> · Order: {humanizeOrderStatus(order.status)}</span>
              <span> · Payment: {humanizeOrderStatus(order.paymentStatus)}</span>
              {order.deliveryEstimate?.label && <span> · {order.deliveryEstimate.label}</span>}
            </p>
            <p className="orders-detail-secondary">
              Service level: {order.serviceLevel ? humanizeOrderStatus(order.serviceLevel) : '—'}
              <span aria-hidden="true"> · </span>
              Incoterm: {order.incoterm || '—'}
            </p>
          </div>
          <div className="orders-detail-actions">
            <button className="btn outline orders-detail-refresh" type="button" onClick={() => void loadDetails()} disabled={refreshing} aria-label="Refresh order">
              <RefreshCw size={15} className={refreshing ? 'orders-spinning' : ''} />
            </button>
            {detail.invoiceAvailable === true && (
              <button className="btn outline" type="button" onClick={() => void downloadInvoice()} disabled={invoiceLoading} aria-label="Download Invoice PDF">
                <FileDown size={16} /> {invoiceLoading ? 'Downloading…' : 'Invoice (PDF)'}
              </button>
            )}
            {reportingWindow.canReport ? (
              <Link className="btn orders-report-issue-button" href={issueReportHref}>Report a problem</Link>
            ) : (
              <button className="btn orders-report-issue-button" type="button" disabled title={reportingWindow.label}>
                Report a problem
              </button>
            )}
            {detail.cancellable === true && !cancelNotice && (
              <button className="btn orders-cancel-button" type="button" onClick={() => { setCancelError(''); setCancelOpen(true); }} disabled={refreshing}>
                Cancel order
              </button>
            )}
          </div>
        </div>
        {error && <div className="auth-error orders-inline-error" role="alert">{error}</div>}
        {cancelNotice && <div className="orders-success-note" role="status"><CheckCircle2 size={17} /> {cancelNotice}</div>}
        {invoiceError && <div className="auth-error orders-inline-error" role="alert">{invoiceError}</div>}
        {invoiceMessage && <div className="orders-success-note" role="status"><CheckCircle2 size={17} /> {invoiceMessage}</div>}
        {invoiceUnavailableMessage && <p className="orders-muted-note orders-invoice-note" role="status">{invoiceUnavailableMessage}</p>}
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
                <span>{event?.at ? formatOrderDate(event.at) : ''}</span>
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
      </section>

      <div className="orders-detail-grid">
        <section className="account-card orders-section orders-items-section">
          <div className="orders-section-heading"><Package size={18} /><h2>Items</h2><span>{items.length}</span></div>
          {items.length > 0 ? (
            <div className="orders-items-list">{items.map((item, index) => (
              <OrderItemCard
                key={`${item.productId || item.sku || 'item'}-${index}`}
                item={item}
                imageUrl={item.productId ? productImages[item.productId] : undefined}
              />
            ))}</div>
          ) : <p className="orders-muted-note">No item information is available for this order.</p>}
        </section>

        <aside className="orders-detail-sidebar">
          <section className="account-card orders-section orders-payment-section">
            <div className="orders-section-heading"><h2>Payment</h2></div>
            <PricingBreakdown pricing={order.pricing} total={order.payment?.amount} />
            <OrderStatusBadge value={order.paymentStatus} payment />
          </section>

          <section className="account-card orders-section orders-address-section">
            <div className="orders-section-heading"><MapPin size={18} /><h2>Delivered to</h2></div>
            <div className="orders-address">
              <strong>{address?.fullName || '—'}</strong>
              <Fact label="Phone" value={address?.phone} />
              <Fact label="Address line 1" value={address?.line1} />
              <Fact label="Address line 2" value={address?.line2} />
              <Fact label="City" value={address?.city} />
              <Fact label="State" value={address?.state} />
              <Fact label="ZIP code" value={address?.zip} />
              <Fact label="Country" value={address?.country} />
            </div>
          </section>
          <p className="orders-detail-help">Orders can be cancelled while they are awaiting payment or being prepared. You can report an issue within the eligible period after delivery.</p>
        </aside>

        <section className="account-card orders-section">
          <div className="orders-section-heading"><h2>Parcel information</h2></div>
          {parcel ? (
            <div className="orders-facts-grid">
              <Fact label="Box weight" value={parcel.boxWeightG == null ? undefined : `${parcel.boxWeightG} g`} />
              <Fact label="Items weight" value={parcel.itemsWeightG == null ? undefined : `${parcel.itemsWeightG} g`} />
              <Fact label="Volumetric weight" value={parcel.volumetricWeightG == null ? undefined : `${parcel.volumetricWeightG} g`} />
              <Fact label="Chargeable weight" value={parcel.chargeableWeightG == null ? undefined : `${parcel.chargeableWeightG} g`} />
            </div>
          ) : <p className="orders-muted-note">Parcel weights are not available yet.</p>}
        </section>

        <section className="account-card orders-section">
          <div className="orders-section-heading"><h2>Order timeline</h2></div>
          {timeline.length ? (
            <ol className="orders-timeline">
              {timeline.map((event, index) => (
                <li key={`${event.at || 'status'}-${event.status || index}`}>
                  <span className="orders-timeline-dot" />
                  <div><strong>{humanizeOrderStatus(event.status)}</strong><time>{formatOrderDate(event.at)}</time></div>
                </li>
              ))}
            </ol>
          ) : <p className="orders-muted-note">No order timeline events are available yet.</p>}
        </section>

        <section className="account-card orders-section orders-shipments-section">
          <div className="orders-section-heading"><Truck size={18} /><h2>Shipment tracking</h2></div>
          {detail.shipments?.length ? (
            <div className="orders-shipments-list">
              {detail.shipments.map((shipment, index) => (
                <ShipmentCard key={shipment.shipmentId || `${shipment.kind || 'shipment'}-${index}`} shipment={shipment} />
              ))}
            </div>
          ) : <p className="orders-muted-note">Shipment tracking is not available yet.</p>}
        </section>

        <OrderIssuesSection
          orderId={orderId}
        />
      </div>

      {cancelOpen && detail.cancellable === true && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !cancelLoading) setCancelOpen(false);
        }}>
          <section className="modal orders-cancel-modal" role="dialog" aria-modal="true" aria-labelledby="cancel-order-title">
            <button className="orders-modal-close" type="button" aria-label="Close dialog" onClick={() => setCancelOpen(false)} disabled={cancelLoading}>
              <X size={18} />
            </button>
            <p className="orders-eyebrow">Order cancellation</p>
            <h2 id="cancel-order-title">Cancel this order?</h2>
            <p className="muted">The backend will process any eligible refund. This order will only be cancelled after the request is confirmed.</p>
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
