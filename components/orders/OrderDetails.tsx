'use client';

import React, { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  Gift,
  History,
  MapPin,
  Package,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  StickyNote,
  Truck,
  UserRound,
  X,
} from 'lucide-react';
import { useAdminOrderDetail, useAdminOrderItemExtras } from '../../hooks/use-admin-orders';
import { formatMoney, formatDateTime, reviewReasonLabel, type OrderPermissions } from '../../lib/admin-orders';
import { safeTrackingUrl } from '../../lib/orders';
import OrderStatusBadge from './OrderStatusBadge';
import OrderItems, { formatSaving, hasSaving } from './OrderItems';
import OrderTimeline from './OrderTimeline';
import OrderNotes from './OrderNotes';
import OrderActions from './OrderActions';
import OrderRiskAssessment from './OrderRiskAssessment';
import type {
  AdminOrder,
  Money,
  OrderPricingBreakdown,
  OrderShipment,
} from '../../types/admin-orders.types';

interface OrderDetailsProps {
  orderId: string | null;
  token: string | null;
  permissions: OrderPermissions;
  onClose: () => void;
  onChanged: (message: string, ok: boolean) => void;
  asPage?: boolean;
}

function Field({ label, children, mono }: { label: string; children?: React.ReactNode; mono?: boolean }) {
  const empty = children === undefined || children === null || children === '';
  return (
    <div className="kv">
      <label>{label}</label>
      <div className={mono ? 'mono' : undefined}>{empty ? '—' : children}</div>
    </div>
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

function AmountRow({ label, value, total = false, discount = false }: { label: string; value?: Money | null; total?: boolean; discount?: boolean }) {
  const shown = discount ? formatSaving(value) : formatMoney(value);
  return (
    <div className={`orders-amount-row ${total ? 'orders-amount-total' : ''}${discount && shown.startsWith('−') ? ' orders-amount-discount' : ''}`}>
      <span>{label}</span>
      <strong>{shown}</strong>
    </div>
  );
}

/**
 * The backend's own figures. Its formula:
 * total = itemsSubtotal - itemDiscount - comboDiscount - couponDiscount + shippingFee + packagingFee
 *       + importDuties + customsFees + salesTax - pointsDiscount - storeCredit.
 * Discounts are listed first and only when above zero; charges are always listed.
 * Nothing is recalculated here; Final total is pricing.total.
 */
function PricingBreakdown({ pricing, total }: { pricing?: OrderPricingBreakdown | null; total?: Money | null }) {
  const rows: Array<[string, Money | null | undefined, boolean]> = ([
    ['Items subtotal', pricing?.itemsSubtotal, false],
    ['Item discount', pricing?.itemDiscount, true],
    ['Coupon discount', pricing?.couponDiscount, true],
    ['Combo discount', pricing?.comboDiscount, true],
    ['Loyalty points discount', pricing?.pointsDiscount, true],
    ['Store credit', pricing?.storeCredit, true],
    ['Shipping fee', pricing?.shippingFee, false],
    ['Packaging fee', pricing?.packagingFee, false],
    ['Import duties', pricing?.importDuties, false],
    ['Customs fees', pricing?.customsFees, false],
    ['Sales tax', pricing?.salesTax, false],
  ] as Array<[string, Money | null | undefined, boolean]>).filter(([, amount, discount]) => !discount || hasSaving(amount));

  return (
    <div className="orders-pricing-list">
      {rows.map(([label, amount, discount]) => <AmountRow key={label} label={label} value={amount} discount={discount} />)}
      {typeof pricing?.freeShippingApplied === 'boolean' && (
        <div className="orders-amount-row">
          <span>Free shipping applied</span>
          <strong>{pricing.freeShippingApplied ? 'Yes' : 'No'}</strong>
        </div>
      )}
      <AmountRow label="Final total" value={pricing?.total ?? total} total />
    </div>
  );
}

function ShipmentCard({ shipment }: { shipment: OrderShipment }) {
  const trackingUrl = safeTrackingUrl(shipment.trackingUrl);
  const events = Array.isArray(shipment.events) ? shipment.events : [];

  return (
    <article className="orders-shipment">
      <div className="orders-shipment-head">
        <div className="orders-section-icon"><Truck size={18} /></div>
        <div className="orders-shipment-title">
          <h3>{shipment.carrier || 'Shipment'}</h3>
          <OrderStatusBadge value={shipment.status} kind="shipment" />
        </div>
        {trackingUrl && (
          <a className="btn outline orders-track-button" href={trackingUrl} target="_blank" rel="noopener noreferrer">
            Track shipment <ArrowUpRight size={15} />
          </a>
        )}
      </div>
      <div className="orders-facts-grid">
        <Fact label="Shipment ID" value={shipment.shipmentId} />
        <Fact label="Shipment type" value={shipment.kind} />
        <Fact label="Tracking number" value={shipment.trackingNumber} />
        <Fact label="Shipped date" value={shipment.shippedAt ? formatDateTime(shipment.shippedAt) : undefined} />
        <Fact label="Delivered date" value={shipment.deliveredAt ? formatDateTime(shipment.deliveredAt) : undefined} />
      </div>
      {events.length > 0 && (
        <div className="orders-shipment-events">
          <h4>Tracking events</h4>
          <ol className="orders-compact-timeline">
            {events.map((event, index) => (
              <li key={`${event.occurredAt || 'event'}-${index}`}>
                <span className="orders-timeline-dot" />
                <div>
                  <strong>{event.description || event.status || 'Update'}</strong>
                  {event.location && <span>{event.location}</span>}
                  <time>{formatDateTime(event.occurredAt)}</time>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </article>
  );
}

export default function OrderDetails({ orderId, token, permissions, onClose, onChanged, asPage = false }: OrderDetailsProps) {
  const { order, loading, error, reload, setOrder } = useAdminOrderDetail(orderId);
  const { preorders, images } = useAdminOrderItemExtras(order);

  useEffect(() => {
    if (!orderId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [orderId, onClose]);

  if (!orderId) return null;

  function handleUpdated(updated: AdminOrder, message: string) {
    // Show the order the API returned, then read it again so history, notes, parcels and
    // shipments are exactly the backend's latest state.
    if (updated && typeof updated === 'object' && 'order' in updated) setOrder(updated);
    reload();
    onChanged(message, true);
  }

  const o = order?.order;
  const address = o?.shippingAddress;
  const parcel = o?.parcel;
  const itemCount = (o?.items ?? []).reduce((sum, item) => sum + (item.quantity ?? 0), 0);
  const shipments = Array.isArray(order?.shipments) ? order?.shipments ?? [] : [];

  return (
    <div
      className={`payment-drawer-backdrop order-details-backdrop ${asPage ? 'order-details-page-backdrop' : ''}`}
      onClick={asPage ? undefined : onClose}
    >
      <aside
        className={`payment-drawer order-details-drawer ${asPage ? 'order-details-page' : ''}`}
        onClick={asPage ? undefined : (event) => event.stopPropagation()}
        role={asPage ? undefined : 'dialog'}
        aria-modal={asPage ? undefined : true}
        aria-label="Order details"
      >
        <header className="payment-drawer-head order-details-head">
          <div>
            {/* As a full page, the admin header's common back icon replaces this. */}
            {!asPage && <button type="button" className="order-details-back" onClick={onClose}>← Orders</button>}
            <h2>{o?.orderNumber || order?.order?.publicId || 'Order'}</h2>
            <div className="payment-drawer-tags">
              <OrderStatusBadge value={o?.status} kind="order" />
              <OrderStatusBadge value={o?.paymentStatus} kind="payment" />
              {order?.reviewReason && <span className="badge red">Flagged</span>}
            </div>
          </div>
          {order && o && (
            <div className="order-details-header-actions">
              <OrderActions
                orderId={orderId}
                order={order}
                token={token}
                permissions={permissions}
                onUpdated={handleUpdated}
              />
              <button type="button" className="payment-drawer-close" onClick={onClose} aria-label="Close details">
                <X size={18} />
              </button>
            </div>
          )}
        </header>

        {order && order.reviewReason === 'FRAUD_RISK' && (
          <div className="order-fraud-banner" role="alert">
            <ShieldAlert size={20} aria-hidden="true" />
            <div>
              <b>Fraud check ne hold kiya – check karke Resume ya Cancel karein</b>
              <span>This order requires fraud risk review before processing.</span>
            </div>
            <OrderActions
              orderId={orderId}
              order={order}
              token={token}
              permissions={permissions}
              onUpdated={handleUpdated}
              reviewOnly
            />
          </div>
        )}

        <div className="payment-drawer-body order-details-body">
          {loading && !order && (
            <div className="order-details-skeleton" role="status" aria-label="Loading order details">
              {[90, 60, 75, 45, 80].map((width) => (
                <span key={width} className="skeleton" style={{ width: `${width}%`, height: 13 }} />
              ))}
            </div>
          )}

          {error && (
            <div className="review-alert">
              <AlertTriangle size={18} />
              <div>
                <b>Unable to load order</b>
                <span>{error}</span>
              </div>
            </div>
          )}

          {/* A fraud hold has its own banner above. */}
          {order?.reviewReason && order.reviewReason !== 'FRAUD_RISK' && (
            <div className="review-alert">
              <AlertTriangle size={18} />
              <div>
                <b>Order requires review</b>
                <span>{reviewReasonLabel(order.reviewReason)}</span>
              </div>
            </div>
          )}

          {order && o && (
            <>
              <section className="payment-section order-card-actions">
                <h4><SlidersHorizontal size={15} /> Order Actions</h4>
                <OrderActions
                  orderId={orderId}
                  order={order}
                  token={token}
                  permissions={permissions}
                  onUpdated={handleUpdated}
                />
              </section>

              <OrderRiskAssessment score={order.riskScore} signals={order.riskSignals} />

              <section className="payment-section order-card-customer">
                <h4><UserRound size={15} /> Customer &amp; Order</h4>
                <div className="payment-kv">
                  <Field label="Customer">{order.customerName || address?.fullName}</Field>
                  <Field label="Email">{order.customerEmail}</Field>
                  <Field label="Customer ID" mono>{order.customerId != null ? String(order.customerId) : ''}</Field>
                  <Field label="Order Number">{o.orderNumber}</Field>
                  <Field label="Order ID" mono>{o.publicId}</Field>
                  <Field label="Order Status"><OrderStatusBadge value={o.status} kind="order" /></Field>
                  <Field label="Payment Status"><OrderStatusBadge value={o.paymentStatus} kind="payment" /></Field>
                  <Field label="Service Level">{o.serviceLevel || ''}</Field>
                  <Field label="Incoterm">{o.incoterm || ''}</Field>
                  <Field label="Coupon Code">{o.couponCode || ''}</Field>
                  <Field label="Items">{itemCount}</Field>
                  <Field label="Delivery Estimate">{o.deliveryEstimate?.label || ''}</Field>
                </div>
              </section>

              <section className="payment-section order-card-dates">
                <h4><CalendarDays size={15} /> Key Dates</h4>
                <div className="payment-kv">
                  <Field label="Placed">{formatDateTime(o.createdAt)}</Field>
                  <Field label="Paid">{formatDateTime(order.paidAt)}</Field>
                  <Field label="Shipped">{formatDateTime(order.shippedAt)}</Field>
                  <Field label="Delivered">{formatDateTime(order.deliveredAt)}</Field>
                  <Field label="Cancelled">{formatDateTime(order.cancelledAt)}</Field>
                  <Field label="Held From">{order.heldFrom ? order.heldFrom.replace(/_/g, ' ') : ''}</Field>
                  <Field label="Cancel Reason">{order.cancelReason || ''}</Field>
                  <Field label="Review Flagged At">{formatDateTime(order.reviewFlaggedAt)}</Field>
                </div>
              </section>

              <section className="payment-section order-card-items">
                <h4><Package size={15} /> Items <span className="payment-count">{(o.items ?? []).length}</span></h4>
                <OrderItems items={o.items} preorders={preorders} images={images} />
              </section>

              {o.gift && (
                <section className="payment-section order-gift">
                  <h4><Gift size={15} /> Gift</h4>
                  <div className="payment-kv">
                    <Field label="Gift Wrapping">{o.gift.wrap === true ? 'Yes' : 'No'}</Field>
                    <Field label="Gift Message"><span className="order-gift-message">{o.gift.message?.trim() || '—'}</span></Field>
                  </div>
                </section>
              )}

              <section className="payment-section order-card-pricing">
                <h4>Pricing Breakdown</h4>
                <PricingBreakdown pricing={o.pricing} total={o.payment?.amount} />
              </section>

              <section className="payment-section order-card-address">
                <h4><MapPin size={15} /> Shipping Address</h4>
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

              <section className="payment-section order-card-parcel">
                <h4>Parcel Information</h4>
                {parcel ? (
                  <div className="orders-facts-grid">
                    <Fact label="Box weight" value={parcel.boxWeightG == null ? undefined : `${parcel.boxWeightG} g`} />
                    <Fact label="Items weight" value={parcel.itemsWeightG == null ? undefined : `${parcel.itemsWeightG} g`} />
                    <Fact label="Volumetric weight" value={parcel.volumetricWeightG == null ? undefined : `${parcel.volumetricWeightG} g`} />
                    <Fact label="Chargeable weight" value={parcel.chargeableWeightG == null ? undefined : `${parcel.chargeableWeightG} g`} />
                  </div>
                ) : <p className="orders-muted-note">Parcel weights are not available.</p>}
              </section>

              <section className="payment-section order-card-shipments">
                <h4><Truck size={15} /> Shipments <span className="payment-count">{shipments.length}</span></h4>
                {shipments.length > 0 ? (
                  <div className="orders-shipments-list">
                    {shipments.map((shipment, index) => (
                      <ShipmentCard key={shipment.shipmentId || `${shipment.kind || 'shipment'}-${index}`} shipment={shipment} />
                    ))}
                  </div>
                ) : <p className="orders-muted-note">No shipments have been created for this order yet.</p>}
              </section>

              <section className="payment-section order-card-history">
                <h4><History size={15} /> Status History <span className="payment-count">{(order.history ?? []).length}</span></h4>
                <OrderTimeline entries={order.history} />
              </section>

              <section className="payment-section order-card-notes">
                <h4><StickyNote size={15} /> Internal Notes <span className="payment-count">{(order.notes ?? []).length}</span></h4>
                <OrderNotes
                  orderId={orderId}
                  notes={order.notes}
                  token={token}
                  canAddNote={permissions.canAddNote}
                  onUpdated={handleUpdated}
                />
              </section>
            </>
          )}
        </div>

        <footer className="payment-drawer-foot">
          <button type="button" className="btn ghost small" onClick={reload} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
          </button>
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
        </footer>
      </aside>
    </div>
  );
}
