'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import OpenAtTop from '../common/OpenAtTop';
import StoreHeader from '../layout/StoreHeader';
import ProductCard from '../catalog/ProductCard';
import { ProductSkeleton } from '../catalog/ProductGrid';
import SaleBanner from './SaleBanner';
import SaleCelebration from './SaleCelebration';
import { SaleBadge } from './SaleCard';
import SaleCountdown, { SaleDates } from './SaleCountdown';
import { useSale } from '../../hooks/use-sales';
import { resolveSaleProducts } from '../../lib/sale-products';
import { isNewYearSale, percentOffLabel, saleCountLabel, salePhase } from '../../lib/sales';
import type { ProductSummary } from '../../types/product.types';
import type { Sale } from '../../types/sale.types';
import './sale-detail.css';

const BATCH = 12;

export default function SaleDetailClient({ initialSale }: { initialSale: Sale }) {
  const { sale, gone: removed } = useSale(initialSale);
  const phase = salePhase(sale);
  const gone = removed || phase === 'ended';
  const items = sale.products ?? [];
  const [shown, setShown] = useState(BATCH);
  const [cards, setCards] = useState<Array<ProductSummary | null>>([]);
  const [loadingCards, setLoadingCards] = useState(true);
  const off = gone ? '' : percentOffLabel(sale.percentOff);
  const newYear = isNewYearSale(sale);
  const upcoming = phase === 'upcoming';
  // Product prices follow the sale's state, so cards are fetched again when any of this changes.
  const version = [sale.saleId, gone ? 'ENDED' : sale.status, sale.percentOff].join(':');

  useEffect(() => {
    setShown(BATCH);
    setCards([]);
  }, [initialSale]);

  // Resolve the visible products into full cards (price, image, add to cart).
  const seq = useRef(0);
  useEffect(() => {
    const mine = ++seq.current;
    const slice = items.slice(0, shown);
    if (slice.length === 0) { setLoadingCards(false); return; }
    setLoadingCards(true);
    resolveSaleProducts(slice, version).then((list) => {
      if (mine !== seq.current) return;
      setCards(list);
      setLoadingCards(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sale, version, shown]);

  useEffect(() => () => { seq.current += 1; }, []);

  const visible = cards.filter((c): c is ProductSummary => Boolean(c));
  const pendingCount = Math.min(shown, items.length);

  return (
    <main className="sales-page sale-detail-page">
      <OpenAtTop />
      <StoreHeader showSubNav />
      <nav className="wrap catalog-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="crumb-sep">/</span>
        <Link href="/sales">Sales</Link>
        <span className="crumb-sep">/</span>
        <span aria-current="page">{sale.name}</span>
      </nav>

      <section className="wrap sales-page-body">
        {!gone && <SaleCelebration saleId={sale.saleId || sale.slug} newYear={newYear} soft={upcoming} />}
        <header className={`sale-hero is-${gone ? 'ended' : phase}${sale.bannerUrl ? ' has-banner' : ''}${newYear && !gone ? ' is-new-year' : ''}`}>
          {sale.bannerUrl && <div className="sale-hero-banner"><SaleBanner src={sale.bannerUrl} alt={sale.name} /></div>}
          <div className="sale-hero-text">
            <div className="sale-hero-title">
              <h1>{!gone && !upcoming && <span aria-hidden="true">{newYear ? '🎉' : '🔥'} </span>}<span className="sale-hero-name">{sale.name}</span></h1>
              <SaleBadge phase={gone ? 'ended' : phase} />
            </div>
            {sale.description && <p>{sale.description}</p>}
            <SaleDates sale={sale} />
            {upcoming && !gone && <p className="sale-hero-note">Prices shown are today’s; the discount applies once the sale starts.</p>}
            {gone && <p className="sale-hero-note">This sale is over. <Link href="/sales">See other sales</Link></p>}
          </div>
          {!gone && (
            <div className="sale-hero-side">
              {off && <span className="sale-off is-big">{off}</span>}
              <SaleCountdown sale={sale} />
            </div>
          )}
        </header>

        <section className="sales-group" aria-labelledby="sale-products-title">
          <div className="sale-products-head">
            <h2 id="sale-products-title">{gone ? 'Products from this sale' : upcoming ? 'Coming to this sale' : 'Shop Deals'}</h2>
            <span>{saleCountLabel(sale)}</span>
          </div>
          {items.length === 0 ? (
            <p className="muted">Products will be added soon.</p>
          ) : (
            <>
              <div className="product-grid sale-product-grid">
                {visible.map((p) => <ProductCard key={p.publicId || p.slug} product={p} />)}
                {loadingCards && Array.from({ length: Math.max(0, pendingCount - visible.length) }, (_, i) => <ProductSkeleton key={`s${i}`} />)}
              </div>
              {!loadingCards && visible.length === 0 && <p className="muted">These products are not available right now.</p>}
              {shown < items.length && (
                <div className="sale-more">
                  <button type="button" className="btn ghost" onClick={() => setShown((n) => n + BATCH)} disabled={loadingCards}>
                    {loadingCards ? 'Loading…' : `Show more (${items.length - shown} more)`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </section>
    </main>
  );
}
