'use client';

import React from 'react';
import { Info, RefreshCw } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext';
import { chargedShippingFee } from '../../lib/returns';
import type { ReturnSettings } from '../../types/return.types';

interface ReturnPolicySummaryProps {
  policy: ReturnSettings | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
}

/** The store's return rules, exactly as GET /public/returns/policy sends them. */
export default function ReturnPolicySummary({ policy, loading, error, onRetry }: ReturnPolicySummaryProps) {
  const { formatCharge } = useCurrency();

  if (loading && !policy) {
    return <div className="returns-policy is-loading" aria-label="Loading the return policy"><div className="orders-skeleton" /></div>;
  }
  if (error && !policy) {
    return (
      <div className="returns-policy">
        <p className="auth-error returns-policy-error" role="alert">
          <span>The return policy could not be loaded.</span>
          <button type="button" className="btn ghost" onClick={onRetry}><RefreshCw size={13} /> Try again</button>
        </p>
      </div>
    );
  }
  if (!policy) return null;

  if (policy.enabled !== true) {
    return (
      <div className="returns-policy is-off" role="note">
        <Info size={15} aria-hidden="true" />
        <p>Returns are currently not available. Requests you already made are still shown below.</p>
      </div>
    );
  }

  const shipping = chargedShippingFee(policy);
  const restock = Number(policy.restockingFeePercent) || 0;
  const types = [policy.foodReturnable ? 'Food' : '', policy.apparelReturnable ? 'Clothing' : ''].filter(Boolean);

  return (
    <section className="returns-policy" aria-labelledby="returns-policy-title">
      <h2 id="returns-policy-title">Return policy</h2>
      <dl className="returns-policy-grid">
        {typeof policy.windowDays === 'number' && <div><dt>Return window</dt><dd>{policy.windowDays} day{policy.windowDays === 1 ? '' : 's'} after delivery</dd></div>}
        <div><dt>Eligible products</dt><dd>{types.length ? types.join(' and ') : 'None at the moment'}</dd></div>
        <div>
          <dt>Return shipping</dt>
          <dd>{policy.customerPaysReturnShipping === true ? (shipping ? `${formatCharge(shipping)}, taken from your refund` : 'Paid by you') : 'Free'}</dd>
        </div>
        <div><dt>Restocking fee</dt><dd>{restock > 0 ? `${restock}% of the items’ value` : 'None'}</dd></div>
        <div><dt>Refund options</dt><dd>{policy.storeCreditAllowed === true ? 'Original payment or store credit' : 'Original payment'}</dd></div>
      </dl>
      {policy.instructions && <p className="returns-policy-instructions"><Info size={13} aria-hidden="true" /> {policy.instructions}</p>}
      <p className="returns-policy-note">Damaged, wrong or missing items, or need another size? Use <b>Report a problem</b> on the order instead.</p>
    </section>
  );
}
