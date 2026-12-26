'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BellRing, ChevronDown, Loader2, TrendingDown } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useCurrency } from '../../context/CurrencyContext';
import { priceAlertService } from '../../services/price-alert.service';
import { rememberPriceAlert, usePriceAlertForVariant } from '../../hooks/use-price-alert-for-variant';
import { PRICE_ALERT_QUERY, formatAlertDate, moneyAmount, priceAlertErrorMessage, validateTargetPrice } from '../../lib/price-alerts';
import { loginUrlWithRedirect } from '../../lib/safeRedirect';
import type { Money } from '../../types/category.types';

type Mode = 'target' | 'any';

/** A request saved across the trip to the login page: the variant and 'any' or the typed target. */
export interface PendingPriceAlert {
  variantId: string;
  target: string;
}

interface PriceDropAlertProps {
  /** The selected variant's publicId: the alert is always for this one. */
  variantId: string;
  variantName?: string | null;
  productName: string;
  /** /products/<slug>: where a guest comes back to after signing in. */
  productPath: string;
  /** The selected variant's price (as charged, USD). */
  currentPrice?: Money | null;
  /** Finish this request once signed in (after coming back from the login page). */
  pending?: PendingPriceAlert | null;
  onPendingHandled?: () => void;
}

export const SUCCESS_TEXT = "Your price alert has been set successfully. We'll notify you when the price drops.";

export default function PriceDropAlert({
  variantId,
  variantName,
  productName,
  productPath,
  currentPrice,
  pending,
  onPendingHandled,
}: PriceDropAlertProps) {
  const router = useRouter();
  const { accessToken, isAuthenticated, loading: authLoading } = useAuth();
  const { notify } = useCart();
  const { formatCharge } = useCurrency();
  const { alert, loading: alertLoading } = usePriceAlertForVariant(accessToken, variantId);

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>('target');
  const [target, setTarget] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const pendingHandled = useRef(false);

  // Everything typed belongs to the variant it was typed for.
  useEffect(() => {
    setError('');
    setFeedback(null);
    setTarget('');
    setMode('target');
  }, [variantId]);

  const current = moneyAmount(currentPrice);
  const suggestion = current !== null && current > 0.02 ? (Math.floor(current * 90) / 100).toFixed(2) : '9.99';
  const label = variantName ? `${productName} (${variantName})` : productName;

  const submit = async (nextMode: Mode, typed: string) => {
    if (busyRef.current) return;
    setError('');
    setFeedback(null);
    let targetPrice: number | undefined;
    if (nextMode === 'target') {
      const check = validateTargetPrice(typed, currentPrice);
      if (check.error) { setError(check.error); setOpen(true); return; }
      targetPrice = check.target ?? undefined;
    }
    if (!isAuthenticated || !accessToken) {
      const q = new URLSearchParams({ [PRICE_ALERT_QUERY.variant]: variantId, [PRICE_ALERT_QUERY.target]: nextMode === 'any' ? 'any' : typed.trim() });
      router.push(loginUrlWithRedirect(`${productPath}?${q.toString()}`));
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const saved = await priceAlertService.createPriceAlert({ variantId, targetPrice }, accessToken);
      if (saved?.variantId) rememberPriceAlert(accessToken, saved);
      setFeedback({ tone: 'success', text: SUCCESS_TEXT });
      notify(SUCCESS_TEXT);
      setOpen(false);
      setTarget('');
    } catch (err) {
      if ((err as { status?: unknown })?.status === 401) {
        router.push(loginUrlWithRedirect(productPath));
        return;
      }
      const text = priceAlertErrorMessage(err, 'create');
      setFeedback({ tone: 'error', text });
      setOpen(true);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  // Back from the login page: finish the request for the same variant once the session is ready.
  useEffect(() => {
    if (!pending || pending.variantId !== variantId || pendingHandled.current || authLoading || !isAuthenticated) return;
    pendingHandled.current = true;
    onPendingHandled?.();
    const nextMode: Mode = pending.target === 'any' ? 'any' : 'target';
    setMode(nextMode);
    setTarget(nextMode === 'target' ? pending.target : '');
    setOpen(true);
    void submit(nextMode, pending.target);
    // submit reads the latest state; this runs once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, variantId, authLoading, isAuthenticated]);

  const status = String(alert?.status || '').toUpperCase();
  const targetText = alert?.targetPrice ? formatCharge(alert.targetPrice) : '';

  return (
    <section className={`price-drop-alert${open ? ' is-open' : ''}`} aria-labelledby={`price-alert-${variantId}`}>
      <button
        type="button"
        className="price-drop-toggle"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={`price-alert-form-${variantId}`}
      >
        <span className="price-drop-icon" aria-hidden="true">{alert && status === 'ACTIVE' ? <BellRing size={16} /> : <TrendingDown size={16} />}</span>
        <span className="price-drop-copy">
          <b id={`price-alert-${variantId}`}>{alert && status === 'ACTIVE' ? 'Price alert set' : 'Want a lower price?'}</b>
          <small>
            {alertLoading && !alert
              ? 'Checking your alerts…'
              : alert && status === 'ACTIVE'
                ? <>We&apos;ll notify you {targetText ? <>when it reaches <b>{targetText}</b></> : 'on any price drop'}.</>
                : alert && status === 'NOTIFIED'
                  ? <>We notified you of a drop{alert.notifiedAt ? ` on ${formatAlertDate(alert.notifiedAt)}` : ''}. Set it again to keep watching.</>
                  : "Get notified when this product's price drops."}
          </small>
        </span>
        <ChevronDown size={16} className="price-drop-chevron" aria-hidden="true" />
      </button>

      {open && (
        <form
          id={`price-alert-form-${variantId}`}
          className="price-drop-form"
          noValidate
          onSubmit={(e) => { e.preventDefault(); void submit(mode, target); }}
        >
          {variantName && <p className="price-drop-variant">For: <b>{variantName}</b>{currentPrice ? <> · now {formatCharge(currentPrice)}</> : null}</p>}
          <div className="price-drop-modes" role="radiogroup" aria-label="When should we notify you?">
            <label className={mode === 'target' ? 'is-selected' : ''}>
              <input type="radio" name={`price-alert-mode-${variantId}`} checked={mode === 'target'} onChange={() => { setMode('target'); setError(''); }} disabled={busy} />
              At my target price
            </label>
            <label className={mode === 'any' ? 'is-selected' : ''}>
              <input type="radio" name={`price-alert-mode-${variantId}`} checked={mode === 'any'} onChange={() => { setMode('any'); setError(''); }} disabled={busy} />
              Any price drop
            </label>
          </div>
          <div className="price-drop-row">
            {mode === 'target' && (
              <label className="price-drop-input">
                <span className="sr-only">Target price in US dollars</span>
                <span aria-hidden="true">$</span>
                <input
                  inputMode="decimal"
                  autoComplete="off"
                  value={target}
                  onChange={(e) => { setTarget(e.target.value.replace(/[^\d.]/g, '').slice(0, 10)); setError(''); }}
                  placeholder={suggestion}
                  disabled={busy}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? `price-alert-error-${variantId}` : undefined}
                />
                <small aria-hidden="true">USD</small>
              </label>
            )}
            <button type="submit" className="btn primary price-drop-submit" disabled={busy} aria-label={`Notify me when the price of ${label} drops`}>
              {busy ? <><Loader2 size={15} className="spin" /> Saving…</> : alert ? 'Set again' : 'Notify Me'}
            </button>
          </div>
          {error && <p className="price-drop-error" id={`price-alert-error-${variantId}`} role="alert">{error}</p>}
          <p className="price-drop-hint">
            Prices are checked every 15 minutes. You&apos;ll get one email, push and inbox message.
            {alert ? ' Setting it again restarts the alert from today’s price.' : ''}
            {isAuthenticated && <> <Link href="/account/price-alerts">My price alerts</Link></>}
          </p>
        </form>
      )}

      {feedback && (
        <p className={`price-drop-feedback is-${feedback.tone}`} role={feedback.tone === 'error' ? 'alert' : 'status'}>
          {feedback.text}
        </p>
      )}
    </section>
  );
}
