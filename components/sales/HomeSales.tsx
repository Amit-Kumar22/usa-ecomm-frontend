'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import SaleCard, { SaleBadge, SaleCardSkeleton } from './SaleCard';
import { salePhase } from '../../lib/sales';
import type { Sale } from '../../types/sale.types';
import './home-sales.css';

const MORE_SHOWN = 3;

/**
 * Homepage sales as compact cards in one row: running sales first (the one ending soonest leads), then
 * upcoming ones. Each card opens the sale's page, which lists its products. Renders nothing when there are
 * no sales or they could not be loaded.
 */
export default function HomeSales({ sales, loading }: { sales: Sale[]; loading: boolean }) {
  const running = sales
    .filter((s) => salePhase(s) === 'running')
    .sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt));
  const upcoming = sales.filter((s) => salePhase(s) === 'upcoming');
  const [featured, ...others] = [...running, ...upcoming];
  const shown = Boolean(featured) || loading;
  const more = others.slice(0, MORE_SHOWN);

  // Plays the entrance once, when the section first scrolls into view.
  const ref = useRef<HTMLElement | null>(null);
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!shown || entered || !el) return;
    if (!('IntersectionObserver' in window)) { setEntered(true); return; }
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setEntered(true); }, { threshold: 0.08 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [shown, entered]);

  if (!shown) return null;

  return (
    <section ref={ref} className={`section home-sales-section${entered ? ' is-in' : ''}`} aria-labelledby="home-sales-title" aria-busy={!featured}>
      <div className="wrap">
        <div className="section-head">
          <div className="home-sales-title">
            <h2 id="home-sales-title"><span aria-hidden="true">🔥</span> Live Deals &amp; Offers</h2>
            {running.length > 0 && <SaleBadge phase="running" />}
          </div>
          {featured && <Link className="text-link section-link" href="/sales">View All <ArrowRight size={15} /></Link>}
        </div>
        <div className="home-sale-stage" data-count={1 + more.length}>
          <div className="home-sale-cell">{featured ? <SaleCard sale={featured} featured /> : <SaleCardSkeleton featured />}</div>
          {more.map((s) => <div key={s.saleId || s.slug} className="home-sale-cell"><SaleCard sale={s} /></div>)}
        </div>
      </div>
    </section>
  );
}
