'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Package, Truck, Zap } from 'lucide-react';
import { publicProductService } from '../../services/public/public-product.service';
import { usStateService } from '../../services/public/us-state.service';
import { formatCharge } from '../../lib/currency';
import {
  DELIVERY_QUOTE_MAX_QTY,
  US_STATE_CODE_PATTERN,
  US_ZIP_PATTERN,
  businessDaysText,
  formatArrivalRange,
  isUsAddressCountry,
  quoteFieldErrors,
  serviceLevelLabel,
} from '../../lib/delivery-quote';
import type { Address } from '../../types/address.types';
import type { DeliveryQuote } from '../../types/delivery-quote.types';
import type { UsState } from '../../types/us-state.types';

/**
 * The shopper's chosen delivery location, kept in memory for this visit so every product page
 * uses it (no new storage or backend). A manual choice wins over the default address.
 */
let rememberedLocation: { state: string; zip: string } | null = null;

type QuoteState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; quote: DeliveryQuote; key: string }
  | { status: 'error'; message: string; fieldErrors: Record<string, string> };

interface DeliveryEstimateProps {
  variantId: string | null;
  quantity: number;
  /** The signed-in shopper's default address, when loaded. */
  defaultAddress: Address | null;
  /** True while the default address may still arrive (so the state is not guessed yet). */
  addressPending: boolean;
}

export default function DeliveryEstimate({ variantId, quantity, defaultAddress, addressPending }: DeliveryEstimateProps) {
  const id = useId();
  const [states, setStates] = useState<UsState[] | null>(null);
  const [statesFailed, setStatesFailed] = useState(false);
  const [stateCode, setStateCode] = useState(rememberedLocation?.state ?? '');
  const [zipInput, setZipInput] = useState(rememberedLocation?.zip ?? '');
  const [zip, setZip] = useState(rememberedLocation?.zip ?? '');
  const [quote, setQuote] = useState<QuoteState>({ status: 'idle' });
  const touchedRef = useRef(Boolean(rememberedLocation));

  useEffect(() => {
    let cancelled = false;
    usStateService.list()
      .then((list) => {
        if (cancelled) return;
        const clean = list
          .filter((s) => s?.code && s?.name && US_STATE_CODE_PATTERN.test(s.code.trim()))
          .map((s) => ({ ...s, code: s.code.trim().toUpperCase() }))
          .sort((a, b) => a.name.localeCompare(b.name));
        setStates(clean);
      })
      .catch(() => { if (!cancelled) setStatesFailed(true); });
    return () => { cancelled = true; };
  }, []);

  // Prefill from the default address once, only when it is a US address with a real US state code.
  useEffect(() => {
    if (touchedRef.current || !defaultAddress) return;
    if (!isUsAddressCountry(defaultAddress.country)) return;
    const code = (defaultAddress.state || '').trim().toUpperCase();
    if (!US_STATE_CODE_PATTERN.test(code)) return;
    if (states && !states.some((s) => s.code === code)) return;
    if (!states && !statesFailed) return; // wait for the list to check the code
    const addrZip = (defaultAddress.zip || '').trim();
    setStateCode(code);
    setZipInput(addrZip);
    setZip(US_ZIP_PATTERN.test(addrZip) ? addrZip : '');
  }, [defaultAddress, states, statesFailed]);

  // ZIP is optional: wait for the shopper to stop typing, and only send a valid one.
  const zipInvalid = zipInput.trim() !== '' && !US_ZIP_PATTERN.test(zipInput.trim());
  useEffect(() => {
    const value = zipInput.trim();
    const next = value && US_ZIP_PATTERN.test(value) ? value : '';
    if (next === zip) return;
    const t = setTimeout(() => setZip(next), value ? 500 : 0);
    return () => clearTimeout(t);
  }, [zipInput, zip]);

  const tooMany = quantity > DELIVERY_QUOTE_MAX_QTY;
  const qty = Math.max(1, Math.floor(quantity || 1));
  const requestKey = variantId && stateCode && !tooMany ? `${variantId}|${qty}|${stateCode}|${zip}` : '';

  useEffect(() => {
    if (!requestKey || !variantId) {
      setQuote({ status: 'idle' });
      return;
    }
    // Never show the previous variant's, state's or quantity's estimate.
    setQuote({ status: 'loading' });
    const controller = new AbortController();
    const t = setTimeout(() => {
      publicProductService
        .deliveryQuote({ variantId, quantity: qty, state: stateCode, zip: zip || undefined }, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          setQuote({
            status: 'ready',
            key: requestKey,
            quote: { state: res?.state || stateCode, options: Array.isArray(res?.options) ? res.options : [], freeShippingThreshold: res?.freeShippingThreshold ?? null },
          });
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          const status = (err as { status?: number } | null)?.status;
          const fieldErrors = status === 400 ? quoteFieldErrors(err) : {};
          const message = status === 404
            ? 'Delivery can’t be estimated for this option right now.'
            : status === 400
              ? (fieldErrors.state ? 'Choose a valid US state.' : fieldErrors.zip ? 'Check the ZIP code.' : fieldErrors.quantity ? 'This quantity can’t be quoted. Delivery is shown at checkout.' : 'Check your state and ZIP code.')
              : status === undefined
                ? 'Couldn’t reach the store to estimate delivery.'
                : 'Couldn’t estimate delivery right now.';
          setQuote({ status: 'error', message, fieldErrors });
        });
    }, 250);
    return () => { controller.abort(); clearTimeout(t); };
  }, [requestKey, variantId, qty, stateCode, zip]);

  const chooseState = (code: string) => {
    touchedRef.current = true;
    setStateCode(code);
    rememberedLocation = { state: code, zip: zipInput.trim() };
  };
  const changeZip = (value: string) => {
    touchedRef.current = true;
    const cleaned = value.replace(/[^\d-]/g, '').slice(0, 10);
    setZipInput(cleaned);
    rememberedLocation = { state: stateCode, zip: cleaned };
  };

  const stateName = useMemo(() => states?.find((s) => s.code === stateCode)?.name ?? stateCode, [states, stateCode]);
  const fieldErrors = quote.status === 'error' ? quote.fieldErrors : {};

  let body: React.ReactNode;
  if (!variantId) {
    body = <p className="pdp-estimate-note">Select an option to see delivery dates and fees.</p>;
  } else if (!stateCode) {
    body = (
      <p className="pdp-estimate-note">
        {addressPending ? 'Checking your saved address…' : 'Choose your US state to see delivery dates and shipping fees.'}
      </p>
    );
  } else if (tooMany) {
    body = <p className="pdp-estimate-note">Delivery for more than {DELIVERY_QUOTE_MAX_QTY} units is shown at checkout.</p>;
  } else if (quote.status === 'loading' || quote.status === 'idle') {
    body = (
      <div className="pdp-estimate-loading" aria-busy="true" aria-label="Loading delivery estimate">
        <span className="pdp-delivery-skeleton" />
        <span className="pdp-delivery-skeleton short" />
      </div>
    );
  } else if (quote.status === 'error') {
    body = <p className="pdp-estimate-note is-error" role="alert">{quote.message}</p>;
  } else if (quote.quote.options.length === 0) {
    body = <p className="pdp-estimate-note is-warning" role="status">Sorry, delivery is currently unavailable in this state.</p>;
  } else {
    const { options, freeShippingThreshold } = quote.quote;
    body = (
      <>
        <ul className="pdp-estimate-options">
          {options.map((option, index) => {
            const range = formatArrivalRange(option.arrivesFrom, option.arrivesBy);
            const days = businessDaysText(option);
            const fee = option.fee ? formatCharge(option.fee) : '';
            const Icon = option.serviceLevel === 'EXPRESS' ? Zap : Truck;
            return (
              <li key={`${option.serviceLevel}-${index}`} className="pdp-estimate-option">
                <span className="pdp-estimate-option-icon" aria-hidden="true"><Icon size={14} /></span>
                <span className="pdp-estimate-option-main">
                  <strong>{range ? `Delivery by ${range}` : serviceLevelLabel(option.serviceLevel)}</strong>
                  <small>{[serviceLevelLabel(option.serviceLevel), days].filter(Boolean).join(' · ')}</small>
                </span>
                {fee && <span className="pdp-estimate-fee">{option.fee?.amountMinor === 0 ? 'Free' : fee}</span>}
              </li>
            );
          })}
        </ul>
        <p className="pdp-estimate-foot">
          {freeShippingThreshold ? <>Free shipping on orders from <b>{formatCharge(freeShippingThreshold)}</b> at checkout. </> : null}
          Fees are for this item alone; your cart total may ship for less.
        </p>
      </>
    );
  }

  return (
    <div className="pdp-delivery-row pdp-estimate" aria-live="polite">
      <span className="pdp-delivery-icon"><Package size={18} /></span>
      <div className="pdp-delivery-body pdp-estimate-body">
        <div className="pdp-estimate-head">
          <strong>Delivery estimate</strong>
          {stateCode && quote.status === 'ready' && (
            <small>Delivery to: {stateName}{zip ? `, ${zip}` : ''}</small>
          )}
        </div>
        <div className="pdp-estimate-inputs">
          <label className="pdp-estimate-field">
            <span className="sr-only">US state</span>
            {statesFailed ? (
              <input
                value={stateCode}
                onChange={(e) => chooseState(e.target.value.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase())}
                placeholder="State (e.g. NJ)"
                aria-label="Two-letter US state code"
                aria-invalid={Boolean(fieldErrors.state)}
                maxLength={2}
              />
            ) : (
              <select
                value={stateCode}
                onChange={(e) => chooseState(e.target.value)}
                aria-label="US state"
                aria-invalid={Boolean(fieldErrors.state)}
                disabled={!states}
              >
                <option value="">{states ? 'Select state' : 'Loading states…'}</option>
                {(states ?? []).map((s) => <option key={s.code} value={s.code}>{s.name} ({s.code})</option>)}
              </select>
            )}
          </label>
          <label className="pdp-estimate-field is-zip">
            <span className="sr-only">ZIP code (optional)</span>
            <input
              id={`${id}-zip`}
              value={zipInput}
              onChange={(e) => changeZip(e.target.value)}
              inputMode="numeric"
              autoComplete="postal-code"
              placeholder="ZIP (optional)"
              aria-label="ZIP code (optional)"
              aria-invalid={zipInvalid || Boolean(fieldErrors.zip)}
              aria-describedby={zipInvalid || fieldErrors.zip ? `${id}-zip-error` : undefined}
            />
          </label>
        </div>
        {(zipInvalid || fieldErrors.zip) && (
          <small id={`${id}-zip-error`} className="pdp-estimate-field-error">Enter a 5-digit ZIP code (or ZIP+4). The estimate uses your state until then.</small>
        )}
        {fieldErrors.state && <small className="pdp-estimate-field-error">Choose a valid US state.</small>}
        {body}
      </div>
    </div>
  );
}
