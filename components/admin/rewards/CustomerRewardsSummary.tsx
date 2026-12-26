'use client';

import React from 'react';
import { Coins, Gift, Users, Wallet } from 'lucide-react';
import { formatPoints } from '../../../lib/admin-rewards';
import { formatCharge } from '../../../lib/currency';
import { formatReturnDate } from '../../../lib/returns';
import type { CustomerRewards } from '../../../types/admin-rewards.types';

const onOff = (v?: boolean | null) => <span className={`badge ${v ? 'green' : 'gray'}`}>{v ? 'Enabled' : 'Disabled'}</span>;
const money = (m?: Parameters<typeof formatCharge>[0]) => (m ? formatCharge(m) || '—' : '—');

/** Balances exactly as the API returns them; money in its own currency. */
export default function CustomerRewardsSummary({ rewards }: { rewards: CustomerRewards }) {
  const ref = rewards.referral;
  return (
    <div className="adm-rw-cards">
      <section className="adm-rw-card is-points">
        <header><Coins size={16} /><h4>Loyalty points</h4>{onOff(rewards.pointsEnabled)}</header>
        <p className="adm-rw-big">{formatPoints(rewards.pointsBalance ?? 0)}</p>
        <p className="adm-rw-sub">Worth {money(rewards.pointsValue)} at checkout</p>
        <dl>
          <div><dt>Expires</dt><dd>{rewards.pointsExpireAt ? formatReturnDate(rewards.pointsExpireAt, true) : 'Never'}</dd></div>
          <div><dt>Minimum to redeem</dt><dd>{formatPoints(rewards.minRedeemPoints)}</dd></div>
          <div><dt>Earn per $1</dt><dd>{formatPoints(rewards.earnPointsPerDollar)}</dd></div>
          <div><dt>Points worth $1</dt><dd>{formatPoints(rewards.redeemPointsPerDollar)}</dd></div>
          <div><dt>Max of order</dt><dd>{rewards.maxRedeemPercent ?? '—'}%</dd></div>
        </dl>
      </section>
      <section className="adm-rw-card is-credit">
        <header><Wallet size={16} /><h4>Store credit</h4>{onOff(rewards.storeCreditEnabled)}</header>
        <p className="adm-rw-big">{money(rewards.storeCreditBalance)}</p>
        <p className="adm-rw-sub">Separate from points</p>
      </section>
      <section className="adm-rw-card is-referral">
        <header><Users size={16} /><h4>Referral</h4>{onOff(ref?.enabled)}</header>
        <p className="adm-rw-big adm-rw-code">{ref?.code || '—'}</p>
        <p className="adm-rw-sub">{ref?.referred ? <><Gift size={12} /> Joined with a friend’s code</> : 'Did not join with a code'}</p>
        <dl>
          <div><dt>Friends rewarded</dt><dd>{ref?.friendsRewarded ?? 0}</dd></div>
          <div><dt>Referrer reward</dt><dd>{formatPoints(ref?.referrerRewardPoints)}</dd></div>
          <div><dt>Friend reward</dt><dd>{formatPoints(ref?.refereeRewardPoints)}</dd></div>
          <div><dt>Friend’s min. order</dt><dd>{money(ref?.minOrder)}</dd></div>
        </dl>
      </section>
    </div>
  );
}
