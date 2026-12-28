import React from 'react';
import Link from 'next/link';
import type { Sale } from '../../types/sale.types';
import { percentOffLabel, saleHref } from '../../lib/sales';
import SaleCountdown from './SaleCountdown';

/** The running sale a product is in, shown above its price and linking to the sale. */
export default function ProductSaleBanner({ sale }: { sale: Sale }) {
  return (
    <Link className="product-sale-banner" href={saleHref(sale.slug)}>
      <span className="product-sale-name">
        <strong><span aria-hidden="true">🔥 </span>{sale.name}</strong>
        <span className="sale-off">{percentOffLabel(sale.percentOff)}</span>
      </span>
      <SaleCountdown sale={sale} />
    </Link>
  );
}
