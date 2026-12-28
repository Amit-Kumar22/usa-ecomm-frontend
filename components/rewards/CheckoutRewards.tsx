'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, LoaderCircle, Wallet, X } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext';
import { pointsRange, positiveMoney } from '../../lib/checkout-rewards';
import type { CheckoutRewards as Rewards, PriceBreakdown } from '../../types/checkout.types';

interface Props {
  rewards: Rewards;
  /** Undefined until a delivery option is chosen. */
  pricing?: PriceBreakdown;
  redeemPoints: number;
  useStoreCredit: boolean;
  /** Slider position not yet priced, or null. */
  draftPoints: number | null;
  /** A preview (or coupon) request is running. */
  busy: boolean;
  couponBusy: boolean;
  error: string;
  onSlide: (points: number) => void;
  onPoints: (points: number) => void;
  onStoreCredit: (use: boolean) => void;
}

const num = (n?: number) => (n ?? 0).toLocaleString('en-US');

/** Points slider and store credit for this order. Every limit and amount comes from the preview. */
export default function CheckoutRewards({
  rewards, pricing, redeemPoints, useStoreCredit, draftPoints, busy, couponBusy, error, onSlide, onPoints, onStoreCredit,
}: Props) {
  const { format, formatCharge, formatUsd } = useCurrency();
  const range = pointsRange(rewards);
  const showCredit = rewards.storeCreditEnabled === true && (positiveMoney(rewards.storeCreditBalance) || useStoreCredit);
  if (!rewards.pointsEnabled && !showCredit) return null;

  const updating = busy || draftPoints !== null;
  const selected = draftPoints ?? redeemPoints;
  const used = rewards.pointsRedeemed ?? redeemPoints;

  return (
    <section className="checkout-card checkout-rewards" aria-busy={updating}>
      <div className="checkout-card-head">
        <div className="checkout-card-title">
          <span className="checkout-step-icon"><Wallet size={18} /></span>
          <div>
            <h2>Rewards</h2>
            <p>Use your loyalty points or store credit on this order.</p>
          </div>
        </div>
        {updating && <span className="checkout-reward-updating" role="status"><LoaderCircle size={13} className="orders-spinning" /> Updating…</span>}
      </div>

      {error && <div className="checkout-error checkout-reward-error" role="alert"><AlertCircle size={15} /> {error}</div>}

      {rewards.pointsEnabled && (
        <div className="checkout-reward-block">
          <div className="checkout-reward-line">
            <span><b>Use reward points</b></span>
            <span>Available: <b>{num(rewards.pointsBalance)}</b></span>
          </div>
          {range ? (
            <>
              <p className="checkout-reward-hint">
                {rewards.redeemPointsPerDollar ? <>{num(rewards.redeemPointsPerDollar)} points = {formatUsd(1)} · </> : null}
                up to {num(range.max)} points on this order
              </p>
              <input
                type="range"
                className="checkout-reward-slider"
                min={range.min}
                max={range.max}
                step={1}
                value={Math.min(range.max, Math.max(range.min, selected))}
                onChange={(e) => onSlide(Number(e.target.value))}
                disabled={couponBusy}
                aria-label="Points to redeem"
                aria-valuetext={selected > 0 ? `${num(selected)} points` : 'No points used'}
              />
              <div className="checkout-reward-scale" aria-hidden="true"><span>{num(range.min)}</span><span>{num(range.max)}</span></div>
            </>
          ) : selected === 0 && (
            <p className="checkout-reward-hint">
              {(rewards.pointsBalance ?? 0) < (rewards.minRedeemPoints ?? 0)
                ? `You need at least ${num(rewards.minRedeemPoints)} points to redeem.`
                : 'Points cannot be used on this order.'}
            </p>
          )}
          {selected > 0 ? (
            <div className="coupon-applied">
              <span>
                <CheckCircle2 size={15} /> {num(selected)} points selected
                {!updating && positiveMoney(pricing?.pointsDiscount) && <> (−{format(pricing?.pointsDiscount)})</>}
              </span>
              <button type="button" onClick={() => onPoints(0)} aria-label="Stop using points" disabled={busy || couponBusy}><X size={15} /></button>
            </div>
          ) : range && (
            <div className="checkout-reward-actions">
              <button type="button" className="btn ghost small" onClick={() => onPoints(range.min)} disabled={busy || couponBusy}>Use {num(range.min)} points</button>
              {range.max > range.min && (
                <button type="button" className="btn ghost small" onClick={() => onPoints(range.max)} disabled={busy || couponBusy}>Use maximum</button>
              )}
            </div>
          )}
          {!updating && redeemPoints > 0 && used < redeemPoints && (
            <p className="checkout-reward-hint">Only {num(used)} of the {num(redeemPoints)} points can be used on this order.</p>
          )}
        </div>
      )}

      {showCredit && (
        <div className="checkout-reward-block">
          <label className="checkout-reward-toggle">
            <input
              type="checkbox"
              checked={useStoreCredit}
              disabled={busy || couponBusy}
              onChange={(e) => onStoreCredit(e.target.checked)}
            />
            <span>
              <b>Use store credit</b>
              <small>Balance {formatCharge(rewards.storeCreditBalance)}</small>
            </span>
            {!updating && positiveMoney(pricing?.storeCredit) && <em>−{format(pricing?.storeCredit)}</em>}
          </label>
        </div>
      )}
    </section>
  );
}
