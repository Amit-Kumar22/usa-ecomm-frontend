'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CalendarClock, Check, ExternalLink, LoaderCircle, Mail, Package, PackageSearch, ReceiptText, Truck } from 'lucide-react';
import { useRateLimitCountdown } from '../../hooks/use-rate-limit-countdown';
import { deliveryEstimateText, shipmentStatusLabel, trackingStatus, trackingSteps } from '../../lib/order-tracking';
import { formatOrderDate, safeTrackingUrl } from '../../lib/orders';
import { publicOrderTrackingService } from '../../services/public/public-order-tracking.service';
import type { GuestOrderTracking } from '../../types/order.types';
import styles from './TrackOrder.module.css';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_MAX = 254;
const ORDER_NUMBER_MAX = 32;
const TIMEOUT_MS = 30_000;

const NOT_FOUND_MESSAGE = 'Is order number aur email se koi order nahi mila.';
const RATE_LIMIT_MESSAGE = 'Thodi der baad try karein. Aapne bahut baar order tracking attempt kiya hai.';
const ORDER_NUMBER_INVALID = 'Enter the order number as it appears in your confirmation email.';
const EMAIL_INVALID = 'Enter a valid email address.';

type FieldErrors = { orderNumber?: string; email?: string };

function validate(orderNumber: string, email: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!orderNumber) errors.orderNumber = 'Enter your order number.';
  else if (orderNumber.length > ORDER_NUMBER_MAX) errors.orderNumber = ORDER_NUMBER_INVALID;
  if (!email) errors.email = 'Enter your email address.';
  else if (email.length > EMAIL_MAX || !EMAIL_PATTERN.test(email)) errors.email = EMAIL_INVALID;
  return errors;
}

/** Which fields a 400 response rejected. The wording is ours; the server's text is never shown. */
function rejectedFields(error: unknown): FieldErrors {
  const list = (error as { data?: { fieldErrors?: unknown } | null } | null)?.data?.fieldErrors;
  const fields = Array.isArray(list) ? list.map((entry) => (entry as { field?: unknown } | null)?.field) : [];
  return {
    ...(fields.includes('orderNumber') ? { orderNumber: ORDER_NUMBER_INVALID } : {}),
    ...(fields.includes('email') ? { email: EMAIL_INVALID } : {}),
  };
}

function errorMessage(error: unknown): string {
  const status = (error as { status?: number } | null)?.status;
  if (status === 404) return NOT_FOUND_MESSAGE;
  if (status === 429) return RATE_LIMIT_MESSAGE;
  if (status === 400) return 'Please check your order number and email address, then try again.';
  if (!status && error instanceof TypeError) return 'We couldn’t connect. Check your internet connection and try again.';
  return 'We couldn’t get your tracking details right now. Please try again in a few minutes.';
}

export default function TrackOrder({ description }: { description: string }) {
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GuestOrderTracking | null>(null);
  const limit = useRateLimitCountdown();
  const request = useRef<AbortController | null>(null);
  const orderNumberRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, []);

  useEffect(() => {
    if (!result) return;
    resultRef.current?.focus({ preventScroll: true });
    resultRef.current?.closest('section')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [result]);

  const showFieldErrors = (errors: FieldErrors) => {
    setFieldErrors(errors);
    if (errors.orderNumber) orderNumberRef.current?.focus();
    else if (errors.email) emailRef.current?.focus();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (request.current || limit.active) return;

    const number = orderNumber.trim().toUpperCase();
    const address = email.trim();
    const errors = validate(number, address);
    setError('');
    showFieldErrors(errors);
    if (errors.orderNumber || errors.email) return;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    request.current = controller;
    limit.reset();
    setResult(null);
    setLoading(true);
    try {
      const order = await publicOrderTrackingService.trackOrder({ email: address, orderNumber: number }, controller.signal);
      if (request.current === controller) setResult(order);
    } catch (err) {
      if (request.current !== controller) return;
      limit.handleError(err);
      if ((err as { status?: number } | null)?.status === 400) showFieldErrors(rejectedFields(err));
      setError(errorMessage(err));
    } finally {
      clearTimeout(timer);
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  };

  return (
    <div className="wrap">
      <div className={styles.page}>
        <section className={styles.card}>
          <header className={styles.intro}>
            <span className={styles.introIcon} aria-hidden="true"><PackageSearch size={22} /></span>
            <div>
              <h1>Track Your Order</h1>
              <p>{description}</p>
            </div>
          </header>

          {/* method="post" keeps the email out of the address bar if the form is sent before the page is ready. */}
          <form className={styles.form} method="post" onSubmit={handleSubmit} noValidate aria-busy={loading}>
            <div className={styles.field}>
              <label htmlFor="track-order-number">Order Number</label>
              <span className={styles.input}>
                <ReceiptText size={16} aria-hidden="true" />
                <input
                  ref={orderNumberRef}
                  id="track-order-number"
                  name="orderNumber"
                  type="text"
                  value={orderNumber}
                  onChange={(e) => { setOrderNumber(e.target.value); setFieldErrors((prev) => ({ ...prev, orderNumber: undefined })); }}
                  placeholder="e.g. ORD-2026-000001"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  readOnly={loading}
                  required
                  aria-invalid={Boolean(fieldErrors.orderNumber)}
                  aria-describedby={fieldErrors.orderNumber ? 'track-order-number-error' : undefined}
                />
              </span>
              {fieldErrors.orderNumber && <small id="track-order-number-error" className={styles.fieldError}>{fieldErrors.orderNumber}</small>}
            </div>
            <div className={styles.field}>
              <label htmlFor="track-order-email">Email Address</label>
              <span className={styles.input}>
                <Mail size={16} aria-hidden="true" />
                <input
                  ref={emailRef}
                  id="track-order-email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setFieldErrors((prev) => ({ ...prev, email: undefined })); }}
                  placeholder="Email used for the order"
                  autoComplete="email"
                  readOnly={loading}
                  required
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'track-order-email-error' : undefined}
                />
              </span>
              {fieldErrors.email && <small id="track-order-email-error" className={styles.fieldError}>{fieldErrors.email}</small>}
            </div>
            <button className={`btn primary ${styles.submit}`} type="submit" disabled={loading || limit.active}>
              {loading && <LoaderCircle className={styles.spin} size={16} aria-hidden="true" />}
              {loading ? 'Tracking…' : 'Track Order'}
            </button>
          </form>

          {error && (
            <div className={styles.error}>
              <AlertCircle size={17} aria-hidden="true" />
              <div>
                <p role="alert">{error}</p>
                {limit.countdownText && <small>{limit.countdownText}</small>}
                {limit.ready && <small role="status">{limit.message}</small>}
              </div>
            </div>
          )}
          <p className={styles.help}>
            Your order number is in your confirmation email. Need help? <a href="#footer-support">Contact support</a>
          </p>
        </section>

        {result && <TrackingResult order={result} headingRef={resultRef} />}
      </div>
    </div>
  );
}

function TrackingResult({ order, headingRef }: { order: GuestOrderTracking; headingRef: React.RefObject<HTMLHeadingElement> }) {
  const status = trackingStatus(order.status);
  const steps = trackingSteps(order);
  const items = order.items ?? [];
  const shipments = order.shipments ?? [];
  const estimate = status.ended ? '' : deliveryEstimateText(order.deliveryEstimate);
  const itemCount = order.itemCount ?? 0;

  return (
    <section className={styles.result} aria-labelledby="track-result-heading">
      <div className={`${styles.card} ${styles.summary}`} data-tone={status.tone}>
        <div className={styles.summaryHead}>
          <div>
            <small>Order number</small>
            <h2 id="track-result-heading" ref={headingRef} tabIndex={-1}>{order.orderNumber}</h2>
            {order.placedAt && <p>Placed <time dateTime={order.placedAt}>{formatOrderDate(order.placedAt)}</time></p>}
          </div>
          <span className={styles.status}>{status.label}</span>
        </div>
        {status.message && <p className={styles.message}>{status.message}</p>}
        {estimate && (
          <p className={styles.estimate}>
            <CalendarClock size={16} aria-hidden="true" />
            <span>Estimated delivery: <b>{estimate}</b></span>
          </p>
        )}
      </div>

      <div className={styles.columns}>
        <div className={styles.card}>
          <h3>Order timeline</h3>
          <ol className={styles.timeline}>
            {steps.map((step) => (
              <li key={step.key} data-state={step.state} data-tone={step.tone} aria-current={step.state === 'current' ? 'step' : undefined}>
                <span className={styles.dot} aria-hidden="true">
                  {(step.state === 'done' || (step.state === 'current' && step.tone === 'success')) && <Check size={12} strokeWidth={3} />}
                </span>
                <div>
                  <b>{step.label}</b>
                  {step.at && <time dateTime={step.at}>{formatOrderDate(step.at)}</time>}
                  {step.state === 'upcoming' && <span className={styles.srOnly}>Not reached yet</span>}
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className={styles.side}>
          {shipments.map((shipment, index) => {
            const url = safeTrackingUrl(shipment.trackingUrl);
            const title = shipment.kind === 'RESHIP' ? 'Replacement parcel' : 'Courier details';
            return (
              <div className={styles.card} key={shipment.shipmentId || index}>
                <h3><Truck size={16} aria-hidden="true" /> {title}</h3>
                <dl className={styles.facts}>
                  <div><dt>Courier</dt><dd>{shipment.carrier?.trim() || 'Not available yet'}</dd></div>
                  <div><dt>Tracking number</dt><dd>{shipment.trackingNumber?.trim() || 'Not available yet'}</dd></div>
                  {shipment.status && <div><dt>Parcel status</dt><dd>{shipmentStatusLabel(shipment.status)}</dd></div>}
                  {shipment.shippedAt && <div><dt>Shipped</dt><dd>{formatOrderDate(shipment.shippedAt)}</dd></div>}
                  {shipment.deliveredAt && <div><dt>Delivered</dt><dd>{formatOrderDate(shipment.deliveredAt)}</dd></div>}
                </dl>
                {url && (
                  <a className={`btn primary ${styles.courierLink}`} href={url} target="_blank" rel="noopener noreferrer">
                    Track Shipment <ExternalLink size={14} aria-hidden="true" /><span className={styles.srOnly}> (opens in a new tab)</span>
                  </a>
                )}
              </div>
            );
          })}

          {items.length > 0 && (
            <div className={styles.card}>
              <h3><Package size={16} aria-hidden="true" /> {itemCount > 0 ? `Items (${itemCount})` : 'Items'}</h3>
              <ul className={styles.items}>
                {items.map((item, index) => (
                  <li key={index}>
                    <span>
                      <b>{item.productName?.trim() || 'Product'}</b>
                      {item.variantName?.trim() && <small>{item.variantName}</small>}
                    </span>
                    {item.quantity != null && <span className={styles.quantity}>Qty {item.quantity}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
