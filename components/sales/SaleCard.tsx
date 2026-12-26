import React from 'react';
import Link from 'next/link';
import { Zap } from 'lucide-react';
import type { Sale } from '../../types/sale.types';
import { percentOffLabel, saleHref } from '../../lib/sales';
import SaleCountdown from './SaleCountdown';

export default function SaleCard({ sale, onPhaseChange }: { sale: Sale; onPhaseChange?: () => void }) {
  const count = sale.products?.length ?? 0;
  const upcoming = String(sale.status).toUpperCase() === 'SCHEDULED';
  return (
    <Link href={saleHref(sale.slug)} className={`sale-card${upcoming ? ' is-upcoming' : ''}`}>
      <div className="sale-card-media">
        {sale.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sale.bannerUrl} alt="" loading="lazy" />
        ) : (
          <span className="sale-card-media-empty"><Zap size={28} /></span>
        )}
        {percentOffLabel(sale.percentOff) && <span className="sale-card-off">{percentOffLabel(sale.percentOff)}</span>}
      </div>
      <div className="sale-card-body">
        <span className="sale-card-kicker">{upcoming ? 'Coming soon' : 'Live now'}</span>
        <h3>{sale.name}</h3>
        {sale.description && <p className="sale-card-desc">{sale.description}</p>}
        <SaleCountdown sale={sale} onPhaseChange={onPhaseChange} />
        <span className="sale-card-meta">{count} product{count === 1 ? '' : 's'} · View sale →</span>
      </div>
    </Link>
  );
}
