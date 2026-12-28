'use client';

import React from 'react';
import Link from 'next/link';
import { RefreshCw, Zap } from 'lucide-react';
import StoreHeader from '../layout/StoreHeader';
import SaleCard, { SaleCardSkeleton } from './SaleCard';
import { useSales } from '../../context/SaleContext';
import { salePhase } from '../../lib/sales';

export default function SalesListClient() {
  const { sales, loading, error, reload } = useSales();
  const running = sales.filter((s) => salePhase(s) === 'running');
  const upcoming = sales.filter((s) => salePhase(s) === 'upcoming');

  return (
    <main className="sales-page">
      <StoreHeader showSubNav />
      <nav className="wrap catalog-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="crumb-sep">/</span>
        <span aria-current="page">Sales</span>
      </nav>

      <section className="wrap sales-page-body">
        <header className="sales-page-head">
          <h1><span aria-hidden="true">🔥</span> Live Deals &amp; Offers</h1>
          <p className="muted">Limited-time prices on Bihari favourites. Prices go back when the timer ends.</p>
        </header>

        {loading ? (
          <div className="sales-grid" aria-busy="true">
            {[0, 1, 2].map((i) => <SaleCardSkeleton key={i} />)}
          </div>
        ) : error ? (
          <div className="sales-state">
            <p className="auth-error">{error}</p>
            <button type="button" className="btn ghost" onClick={() => void reload()}><RefreshCw size={15} /> Try again</button>
          </div>
        ) : running.length + upcoming.length === 0 ? (
          <div className="sales-state">
            <Zap size={30} />
            <h2>No sales right now</h2>
            <p className="muted">Check back soon for festival deals.</p>
            <Link href="/products" className="btn primary">Shop all products</Link>
          </div>
        ) : (
          <>
            {running.length > 0 && (
              <section className="sales-group" aria-labelledby="sales-live">
                <h2 id="sales-live">Live now</h2>
                <div className="sales-grid">{running.map((s) => <SaleCard key={s.saleId || s.slug} sale={s} />)}</div>
              </section>
            )}
            {upcoming.length > 0 && (
              <section className="sales-group" aria-labelledby="sales-upcoming">
                <h2 id="sales-upcoming">Coming soon</h2>
                <div className="sales-grid">{upcoming.map((s) => <SaleCard key={s.saleId || s.slug} sale={s} />)}</div>
              </section>
            )}
          </>
        )}
      </section>
    </main>
  );
}
