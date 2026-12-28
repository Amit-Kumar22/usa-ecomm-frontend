'use client';

import React from 'react';
import { AlertTriangle, Loader2, ShieldCheck, ShieldX } from 'lucide-react';
import type { RefundLimitState } from '../../../hooks/use-refund-limit';
import { formatRefundLimit } from '../../../lib/refund-limit';

/** The signed-in person's refund approval limit, shown beside the amount in every refund form. */
export default function RefundLimitNotice({ state }: { state: RefundLimitState & { reload: () => void } }) {
  const { status, limit, message, reload } = state;
  if (status === 'loading') {
    return (
      <div className="refund-limit-note" role="status">
        <Loader2 size={15} className="spin" aria-hidden="true" />
        <span>Checking your refund approval limit…</span>
      </div>
    );
  }
  if (status === 'ready' && limit) {
    return (
      <div className="refund-limit-note is-ready" role="status">
        <ShieldCheck size={15} aria-hidden="true" />
        <span>
          {limit.minor === null
            ? 'You have unlimited refund approval access.'
            : <>Your refund approval limit: <b>{formatRefundLimit(limit)}</b></>}
        </span>
      </div>
    );
  }
  if (status === 'denied') {
    return (
      <div className="refund-limit-note is-denied" role="alert">
        <ShieldX size={15} aria-hidden="true" />
        <span>{message}</span>
      </div>
    );
  }
  return (
    <div className="refund-limit-note is-error" role="alert">
      <AlertTriangle size={15} aria-hidden="true" />
      <span>{message} Refunds cannot be submitted until it loads.</span>
      <button type="button" onClick={reload}>Retry</button>
    </div>
  );
}
