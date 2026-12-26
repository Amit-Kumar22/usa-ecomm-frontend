'use client';

import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import type { Sale } from '../../types/sale.types';
import { countdownParts, salePhase, toTime } from '../../lib/sales';

interface SaleCountdownProps {
  sale: Pick<Sale, 'status' | 'startsAt' | 'endsAt'>;
  /** "compact" is one line for cards; "full" shows day/hour/minute/second boxes. */
  variant?: 'compact' | 'full';
  /** Called once when the sale moves to another phase (starts or ends), e.g. to refetch. */
  onPhaseChange?: (phase: 'upcoming' | 'running' | 'ended') => void;
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Counts down to startsAt (scheduled) or endsAt (running), ticking every second. The time is read
 * only after mount, so server and first client render match (a placeholder until then).
 */
export default function SaleCountdown({ sale, variant = 'compact', onPhaseChange }: SaleCountdownProps) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const phase = now == null ? null : salePhase(sale, now);

  const [lastPhase, setLastPhase] = useState<typeof phase>(null);
  useEffect(() => {
    if (phase == null) return;
    if (lastPhase != null && phase !== lastPhase) onPhaseChange?.(phase);
    if (phase !== lastPhase) setLastPhase(phase);
  }, [phase, lastPhase, onPhaseChange]);

  if (now == null || phase == null) {
    return (
      <div className={`sale-countdown is-${variant} is-pending`} aria-hidden="true">
        <Clock size={variant === 'full' ? 16 : 13} /> <span>&nbsp;</span>
      </div>
    );
  }

  if (phase === 'ended') {
    return (
      <div className={`sale-countdown is-${variant} is-ended`} role="status">
        <Clock size={variant === 'full' ? 16 : 13} /> <span>Sale ended</span>
      </div>
    );
  }

  const target = toTime(phase === 'upcoming' ? sale.startsAt : sale.endsAt);
  const label = phase === 'upcoming' ? 'Sale starts in' : 'Sale ends in';
  const left = Number.isFinite(target) ? target - now : 0;
  const p = countdownParts(left);
  const spoken = `${label} ${p.days ? `${p.days} days ` : ''}${p.hours} hours ${p.minutes} minutes`;

  if (variant === 'full') {
    return (
      <div className={`sale-countdown is-full is-${phase}`}>
        <span className="sale-countdown-label"><Clock size={16} /> {label}</span>
        <span className="sr-only">{spoken}</span>
        <span className="sale-countdown-boxes" aria-hidden="true">
          {p.days > 0 && <span><b>{p.days}</b><small>days</small></span>}
          <span><b>{pad(p.hours)}</b><small>hrs</small></span>
          <span><b>{pad(p.minutes)}</b><small>min</small></span>
          <span><b>{pad(p.seconds)}</b><small>sec</small></span>
        </span>
      </div>
    );
  }

  return (
    <div className={`sale-countdown is-compact is-${phase}`}>
      <Clock size={13} />
      <span className="sr-only">{spoken}</span>
      <span aria-hidden="true">
        {label} <b>{p.days > 0 ? `${p.days}d ` : ''}{pad(p.hours)}:{pad(p.minutes)}:{pad(p.seconds)}</b>
      </span>
    </div>
  );
}
