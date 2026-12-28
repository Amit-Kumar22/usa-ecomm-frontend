import React from 'react';
import Link from 'next/link';
import { ArrowRight, Zap } from 'lucide-react';
import type { Sale } from '../../types/sale.types';
import { percentOffLabel, saleCountLabel, saleHref, salePhase, type SalePhase } from '../../lib/sales';
import SaleBanner from './SaleBanner';
import SaleCountdown, { SaleDates } from './SaleCountdown';

const BADGE: Record<SalePhase, string> = { running: 'Live', upcoming: 'Upcoming', ended: 'Ended' };

/** LIVE (with a pulsing dot), UPCOMING or ENDED, from the API's status. */
export function SaleBadge({ phase }: { phase: SalePhase }) {
  return <span className={`sale-badge is-${phase}`}><i aria-hidden="true" />{BADGE[phase]}</span>;
}

/** A sale as a link to its page. `featured` is the wide homepage banner. */
export default function SaleCard({ sale, featured = false }: { sale: Sale; featured?: boolean }) {
  const phase = salePhase(sale);
  const off = percentOffLabel(sale.percentOff);
  return (
    <Link href={saleHref(sale.slug)} className={`sale-card is-${phase}${featured ? ' is-featured' : ''}`}>
      <div className="sale-card-media">
        {sale.bannerUrl ? <SaleBanner src={sale.bannerUrl} lazy={!featured} /> : <span className="sale-card-media-empty"><Zap size={30} /></span>}
        {off && !featured && <span className="sale-off">{off}</span>}
      </div>
      <div className="sale-card-info">
        <div className="sale-card-top">
          <SaleBadge phase={phase} />
          <span className="sale-card-count">{saleCountLabel(sale)}</span>
        </div>
        <h3>{sale.name}</h3>
        {sale.description && <p className="sale-card-desc">{sale.description}</p>}
        {off && featured && <span className="sale-off is-big">{off}</span>}
        {featured && <SaleDates sale={sale} />}
      </div>
      <div className="sale-card-action">
        <SaleCountdown sale={sale} />
        {!featured && <SaleDates sale={sale} />}
        <span className="sale-cta">{phase === 'upcoming' ? 'Preview Sale' : 'Shop Sale'} <ArrowRight size={14} /></span>
      </div>
    </Link>
  );
}

export function SaleCardSkeleton({ featured = false }: { featured?: boolean }) {
  return (
    <div className={`sale-card is-skeleton${featured ? ' is-featured' : ''}`} aria-hidden="true">
      <div className="skeleton sale-card-media" />
      <div className="sale-card-info">
        <div className="skeleton" style={{ height: 14, width: '40%' }} />
        <div className="skeleton" style={{ height: 20, width: '80%' }} />
        <div className="skeleton" style={{ height: 14, width: '60%' }} />
      </div>
      <div className="sale-card-action"><div className="skeleton" style={{ height: 44, width: '100%' }} /></div>
    </div>
  );
}
