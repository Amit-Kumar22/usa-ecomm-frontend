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
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../../../../context/AuthContext';
import OrderIssuesSection from '../../../../components/orders/issues/OrderIssuesSection';
import { issueReportingWindow } from '../../../../lib/issues';
import { humanizeOrderStatus, safeTrackingUrl } from '../../../../lib/orders';
import { useCurrency } from '../../../../context/CurrencyContext';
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

function AmountRow({ label, value, total = false }: { label: string; value?: Money | null; total?: boolean }) {
  const { format } = useCurrency();
  return (
    <div className={`orders-amount-row ${total ? 'orders-amount-total' : ''}`}>
      <span>{label}</span>
      <strong>{format(value) || '—'}</strong>
    </div>
  );
}

function hasNonZeroAmount(value?: Money | null): boolean {
  if (!value) return false;
  const amountMinor = Number(value.amountMinor);
  return Number.isFinite(amountMinor) && amountMinor !== 0;
}

function PricingBreakdown({
  pricing,
  total,
  totalLabel,
}: {
  pricing?: OrderPricingBreakdown | null;
  total?: Money | null;
  totalLabel: string;
}) {
  const { formatCharge, isConverted, option } = useCurrency();
  const rows = [
    { label: 'Items', value: pricing?.itemsSubtotal, showZero: true },
    { label: 'Shipping', value: pricing?.shippingFee, showZero: true },
    { label: 'Item discount', value: pricing?.itemDiscount },
    { label: 'Coupon discount', value: pricing?.couponDiscount },
    { label: 'Packaging', value: pricing?.packagingFee },
    { label: 'Import duty', value: pricing?.importDuties },
    { label: 'Customs fees', value: pricing?.customsFees },
    { label: 'Sales tax', value: pricing?.salesTax },
  ].filter((row) => row.value && (row.showZero || hasNonZeroAmount(row.value)));
  const grandTotal = pricing?.total ?? total;

  return (
    <div className="orders-pricing-list">
      {rows.map(({ label, value }) => <AmountRow key={label} label={label} value={value} />)}
      <AmountRow label={totalLabel} value={grandTotal} total />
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
}: {
  item: OrderItem;
  imageUrl?: string;
  canReview: boolean;
}) {
  const { format } = useCurrency();
  const reviewHref = item.productId
    ? `/account/reviews?${new URLSearchParams({
      productId: item.productId,
      productName: item.productName || 'Product',
    }).toString()}`
    : '';
  const itemFacts = [
    item.variantName,
    item.quantity == null ? null : `Qty ${item.quantity}`,
  ].filter(Boolean).join(' · ');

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
          </div>
          <div className="orders-item-purchase">
            <strong>{format(item.netAmount) || '—'}</strong>
            {canReview && reviewHref && (
              <Link className="orders-item-review" href={reviewHref}>Write review</Link>
            )}
          </div>
        </div>
        <div className="orders-item-facts">
          <span>{itemFacts || '—'}</span>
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
  const addressLines = Array.from(new Set([
    address?.line1,
    address?.line2,
    [address?.city, address?.state, address?.zip].filter(Boolean).join(', '),
    address?.country,
  ].filter((line): line is string => Boolean(line?.trim()))));
  const reportingWindow = issueReportingWindow(detail.reportIssuesUntil);
  const issueReportHref = `/account/orders/${encodeURIComponent(orderId)}/issues/new`;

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
              <span className="orders-detail-inline-status"> · {humanizeOrderStatus(order.paymentStatus)}</span>
              <span> · {humanizeOrderStatus(order.status)}</span>
              {order.deliveryEstimate?.label && <span> · {order.deliveryEstimate.label}</span>}
            </p>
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
            {detail.cancellable === true && !cancelNotice && (
              <button className="btn orders-cancel-button" type="button" onClick={() => { setCancelError(''); setCancelOpen(true); }} disabled={refreshing}>
                Cancel order
              </button>
            )}
          </div>
        </div>
        {error && <div className="auth-error orders-inline-error" role="alert">{error}</div>}
        {reportingWindow.expired && (
          <p className="orders-report-closed-note" id="order-report-closed" role="note">
            <AlertCircle size={13} aria-hidden="true" /> {reportingWindow.label}
          </p>
        )}
        {cancelNotice && <div className="orders-success-note" role="status"><CheckCircle2 size={17} /> {cancelNotice}</div>}
        {invoiceError && <div className="auth-error orders-inline-error" role="alert">{invoiceError}</div>}
        {invoiceMessage && <div className="orders-success-note" role="status"><CheckCircle2 size={17} /> {invoiceMessage}</div>}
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
          />
        </section>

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
