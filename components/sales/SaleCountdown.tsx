'use client';

import React, { useEffect, useState } from 'react';
import { CalendarDays, Clock } from 'lucide-react';
import type { Sale } from '../../types/sale.types';
import { countdownParts, formatSaleDateTime, salePhase, saleTargetTime } from '../../lib/sales';

type SaleTimes = Pick<Sale, 'status' | 'startsAt' | 'endsAt'>;

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Counts down to startsAt (scheduled) or endsAt (running), ticking every second. At zero it waits for
 * the API to change the status (hooks/use-sales.ts refetches). The time is read only after mount, so
 * server and first client render match (a placeholder until then).
 */
export default function SaleCountdown({ sale }: { sale: SaleTimes }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const phase = salePhase(sale);
  const className = `sale-countdown is-${phase}`;

  if (phase === 'ended') return <div className={className} role="status"><span className="sale-countdown-label"><Clock size={13} /> Sale ended</span></div>;

  const label = phase === 'upcoming' ? 'Starts in' : 'Ends in';
  const left = now === null ? null : saleTargetTime(sale) - now;
  if (left !== null && !(left > 0)) {
    return <div className={className} role="status"><span className="sale-countdown-label"><Clock size={13} /> {phase === 'upcoming' ? 'Starting now…' : 'Ending now…'}</span></div>;
  }

  const p = left === null ? null : countdownParts(left);
  const boxes: Array<[string, string]> = [
    ...(p && p.days === 0 ? [] : [['days', p ? pad(p.days) : '--'] as [string, string]]),
    ['hrs', p ? pad(p.hours) : '--'],
    ['min', p ? pad(p.minutes) : '--'],
    ['sec', p ? pad(p.seconds) : '--'],
  ];
  return (
    <div className={className}>
      <span className="sale-countdown-label"><Clock size={13} /> {label}</span>
      {p && <span className="sr-only">{p.days ? `${p.days} days ` : ''}{p.hours} hours {p.minutes} minutes</span>}
      <span className="sale-countdown-boxes" aria-hidden="true">
        {/* A new key per value replays the short slide-in on just the number that changed. */}
        {boxes.map(([unit, value]) => <span key={unit}><b key={value}>{value}</b><small>{unit}</small></span>)}
      </span>
    </div>
  );
}

/** Start and end in the viewer's time zone (after mount, so the server's zone never shows). */
export function SaleDates({ sale }: { sale: SaleTimes }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <span className="sale-dates">
      <CalendarDays size={13} aria-hidden="true" />
      {ready ? <span>{formatSaleDateTime(sale.startsAt)} – {formatSaleDateTime(sale.endsAt)}</span> : <span>&nbsp;</span>}
    </span>
  );
}
