'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { RefreshCw, Zap } from 'lucide-react';
import StoreHeader from '../layout/StoreHeader';
import SaleCard from './SaleCard';
import { publicSaleService } from '../../services/public/public-sale.service';
import { errorMessage } from '../../lib/issues';
import type { Sale } from '../../types/sale.types';

export default function SalesListClient() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError('');
    try {
      const list = await publicSaleService.getPublicSales();
      if (alive.current) setSales(list);
    } catch (err) {
      if (alive.current && !quiet) setError(errorMessage(err, 'Could not load sales. Please try again.'));
    } finally {
      if (alive.current) setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  // When a countdown reaches zero, ask again a moment later so a started/ended sale moves on.
  const refreshTimer = useRef<number | null>(null);
  const handlePhaseChange = useCallback(() => {
    if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => void load(true), 5000);
  }, [load]);
  useEffect(() => () => { if (refreshTimer.current) window.clearTimeout(refreshTimer.current); }, []);

  const running = sales.filter((s) => String(s.status).toUpperCase() === 'RUNNING');
  const upcoming = sales.filter((s) => String(s.status).toUpperCase() !== 'RUNNING');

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
          <h1><Zap size={22} /> Flash Sales</h1>
          <p className="muted">Limited-time prices on Bihari favourites. Prices go back when the timer ends.</p>
        </header>

        {loading ? (
          <div className="sales-grid" aria-busy="true">
            {Array.from({ length: 3 }, (_, i) => <div key={i} className="sale-card is-skeleton"><div className="skeleton sale-card-media" /><div className="sale-card-body"><div className="skeleton" style={{ height: 14, width: '40%' }} /><div className="skeleton" style={{ height: 18, width: '80%' }} /></div></div>)}
          </div>
        ) : error ? (
          <div className="sales-state">
            <p className="auth-error">{error}</p>
            <button type="button" className="btn ghost" onClick={() => void load()}><RefreshCw size={15} /> Try again</button>
          </div>
        ) : sales.length === 0 ? (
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
                <div className="sales-grid">{running.map((s) => <SaleCard key={s.saleId || s.slug} sale={s} onPhaseChange={handlePhaseChange} />)}</div>
              </section>
            )}
            {upcoming.length > 0 && (
              <section className="sales-group" aria-labelledby="sales-upcoming">
                <h2 id="sales-upcoming">Coming soon</h2>
                <div className="sales-grid">{upcoming.map((s) => <SaleCard key={s.saleId || s.slug} sale={s} onPhaseChange={handlePhaseChange} />)}</div>
              </section>
            )}
          </>
        )}
      </section>
    </main>
  );
}
