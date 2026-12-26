'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Zap } from 'lucide-react';
import StoreHeader from '../layout/StoreHeader';
import ProductCard from '../catalog/ProductCard';
import { ProductSkeleton } from '../catalog/ProductGrid';
import SaleCountdown from './SaleCountdown';
import { publicSaleService } from '../../services/public/public-sale.service';
import { resolveSaleProducts } from '../../lib/sale-products';
import { percentOffLabel } from '../../lib/sales';
import type { ProductSummary } from '../../types/product.types';
import type { Sale } from '../../types/sale.types';

const BATCH = 12;

export default function SaleDetailClient({ initialSale }: { initialSale: Sale }) {
  const [sale, setSale] = useState<Sale>(initialSale);
  const [gone, setGone] = useState(false);
  const items = sale.products ?? [];
  const [shown, setShown] = useState(BATCH);
  const [cards, setCards] = useState<Array<ProductSummary | null>>([]);
  const [loadingCards, setLoadingCards] = useState(true);
  const upcoming = String(sale.status).toUpperCase() === 'SCHEDULED';

  useEffect(() => {
    setSale(initialSale);
    setShown(BATCH);
    setCards([]);
    setGone(false);
  }, [initialSale]);

  // Resolve the visible products into full cards (price, image, add to cart).
  const seq = useRef(0);
  useEffect(() => {
    const mine = ++seq.current;
    const slice = items.slice(0, shown);
    if (slice.length === 0) { setLoadingCards(false); return; }
    setLoadingCards(true);
    resolveSaleProducts(slice).then((list) => {
      if (mine !== seq.current) return;
      setCards(list);
      setLoadingCards(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sale, shown]);

  // At zero, re-read the sale: a started sale now shows sale prices; an ended one is gone (404).
  const refreshTimer = useRef<number | null>(null);
  const handlePhaseChange = useCallback(() => {
    if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => {
      publicSaleService.getPublicSaleBySlug(initialSale.slug)
        .then((next) => { if (next?.slug) setSale(next); })
        .catch((err: unknown) => { if ((err as { status?: unknown })?.status === 404) setGone(true); });
    }, 5000);
  }, [initialSale.slug]);
  useEffect(() => () => { if (refreshTimer.current) window.clearTimeout(refreshTimer.current); }, []);

  const visible = cards.filter((c): c is ProductSummary => Boolean(c));
  const pendingCount = Math.min(shown, items.length);

  return (
    <main className="sales-page sale-detail-page">
      <StoreHeader showSubNav />
      <nav className="wrap catalog-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="crumb-sep">/</span>
        <Link href="/sales">Sales</Link>
        <span className="crumb-sep">/</span>
        <span aria-current="page">{sale.name}</span>
      </nav>

      <section className="wrap sales-page-body">
        <header className={`sale-hero${sale.bannerUrl ? ' has-banner' : ''}`}>
          {sale.bannerUrl && (
            <div className="sale-hero-banner">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sale.bannerUrl} alt={sale.name} />
            </div>
          )}
          <div className="sale-hero-text">
            <span className="sale-card-kicker">{gone ? 'Sale ended' : upcoming ? 'Coming soon' : 'Live now'}</span>
            <h1>{sale.name}</h1>
            {percentOffLabel(sale.percentOff) && <span className="sale-hero-off"><Zap size={16} /> {percentOffLabel(sale.percentOff)} selected products</span>}
            {sale.description && <p>{sale.description}</p>}
            {gone ? (
              <div className="sale-countdown is-full is-ended" role="status">Sale ended</div>
            ) : (
              <SaleCountdown sale={sale} variant="full" onPhaseChange={handlePhaseChange} />
            )}
            {upcoming && !gone && <p className="sale-hero-note">Prices shown are today’s; the discount applies once the sale starts.</p>}
            {gone && <p className="sale-hero-note">This sale is over. <Link href="/sales">See other sales</Link></p>}
          </div>
        </header>

        <section className="sales-group" aria-labelledby="sale-products-title">
          <h2 id="sale-products-title">Products in this sale ({items.length})</h2>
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
