'use client';

import React from 'react';
import Link from 'next/link';
import { Coins, Info, Wallet } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext';
import { pointsExpiryText, pointsShown, pointsText, pointsToMinimum, rewardRuleLines, storeCreditShown } from '../../lib/rewards';
import type { MyRewards } from '../../types/rewards.types';

const ZERO_USD = { amount: '0.00', amountMinor: 0, currency: 'USD' };

/** Points and store credit balances; each card only while its feature is switched on. */
export function RewardsBalanceCards({ rewards }: { rewards: MyRewards }) {
  const { formatCharge } = useCurrency();
  const showPoints = pointsShown(rewards);
  const showCredit = storeCreditShown(rewards);
  const expiry = pointsExpiryText(rewards);
  const toMinimum = pointsToMinimum(rewards);
  const balance = rewards.pointsBalance ?? 0;

  return (
    <div className={`rw-cards ${showPoints && showCredit ? 'is-two' : ''}`}>
      {showPoints && (
        <article className="rw-card is-points">
          <header><span className="rw-card-icon"><Coins size={17} aria-hidden="true" /></span><h2>Points balance</h2></header>
          <p className="rw-card-value">{pointsText(balance)}</p>
          <p className="rw-card-sub">Worth <b>{formatCharge(rewards.pointsValue ?? ZERO_USD)}</b> at checkout</p>
          <ul className="rw-card-facts">
            {expiry && <li>{expiry}</li>}
            {(rewards.minRedeemPoints ?? 0) > 0 && (
              <li>
                {toMinimum > 0
                  ? <>Earn {pointsText(toMinimum)} more to start using them (minimum {pointsText(rewards.minRedeemPoints)})</>
                  : <>Ready to use at checkout (minimum {pointsText(rewards.minRedeemPoints)})</>}
              </li>
            )}
          </ul>
        </article>
      )}
      {showCredit && (
        <article className="rw-card is-credit">
          <header><span className="rw-card-icon"><Wallet size={17} aria-hidden="true" /></span><h2>Available store credit</h2></header>
          <p className="rw-card-value">{formatCharge(rewards.storeCreditBalance ?? ZERO_USD)}</p>
          <p className="rw-card-sub">{rewards.storeCreditBalance?.currency || 'USD'} · use it at checkout</p>
          <ul className="rw-card-facts">
            <li>Refunds and redeemed gift cards are added here. <Link href="/account/gift-cards">Redeem a gift card</Link></li>
          </ul>
        </article>
      )}
    </div>
  );
}

/** "How rewards work", from the store's rules in the same response. */
export function RewardsRules({ rewards }: { rewards: MyRewards }) {
  const { formatCharge } = useCurrency();
  const lines = rewardRuleLines(rewards, formatCharge);
  if (lines.length === 0) return null;
  return (
    <section className="rw-section rw-rules" aria-labelledby="rw-rules-title">
      <h2 id="rw-rules-title"><Info size={15} aria-hidden="true" /> How rewards work</h2>
      <ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul>
    </section>
  );
}
