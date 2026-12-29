'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Gift, RefreshCw } from 'lucide-react';
import ComboCard from './ComboCard';
import HomeSectionHead from '../catalog/HomeSectionHead';
import { publicComboService } from '../../services/public/public-combo.service';
import { errorMessage } from '../../lib/issues';
import type { Combo } from '../../types/combo.types';

/**
 * Placeholder with the same structure and box sizes as ComboCard (media, two-line name,
 * price, saving, − / + and Add row) so the real cards replace it without a layout jump.
 */
function ComboCardSkeleton() {
  return (
    <div className="cmb-card is-skeleton" aria-hidden="true">
      <div className="cmb-card-media"><span className="skeleton cmb-skel-fill" /></div>
      <div className="cmb-card-body">
        <div className="cmb-skel-title">
          <span className="skeleton cmb-skel-line" />
          <span className="skeleton cmb-skel-line is-short" />
        </div>
        <span className="skeleton cmb-skel-line is-price" />
        <span className="skeleton cmb-skel-line is-save" />
        <div className="cmb-mini-row">
          <span className="skeleton cmb-skel-stepper" />
          <span className="skeleton cmb-skel-btn" />
        </div>
      </div>
    </div>
  );
}

function SkeletonGrid({ count, label }: { count: number; label: string }) {
  return (
    <div className="cmb-grid" aria-busy="true" aria-label={label} role="status">
      {Array.from({ length: count }, (_, i) => <ComboCardSkeleton key={i} />)}
    </div>
  );
}

/**
 * Live, active combos from GET /public/combos, in the backend's order. Each request has a
 * number and only the latest may update state: an unmount, a remount (React Strict Mode runs
 * effects twice in development) or a retry makes older answers ignored, so loading always
 * ends with the answer to the request still on screen.
 */
function useLiveCombos() {
  const [combos, setCombos] = useState<Combo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const seq = useRef(0);

  const load = useCallback(async () => {
    const id = ++seq.current;
    setLoading(true);
    setError('');
    try {
      const list = await publicComboService.getCombos();
      if (id !== seq.current) return;
      // Never show an inactive combo as an offer.
      setCombos(list.filter((c) => c.active === true));
    } catch (err) {
      if (id !== seq.current) return;
      setCombos([]);
      setError(errorMessage(err, 'We couldn’t load combo offers.'));
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => { seq.current += 1; };
  }, [load]);

  return { combos, loading, error, load };
}

function ErrorState({ onRetry, compact = false }: { onRetry: () => void; compact?: boolean }) {
  return (
    <div className={`cmb-state ${compact ? 'is-compact' : ''}`} role="alert">
      <p className="auth-error">We couldn’t load combo offers right now. Please check your connection and try again.</p>
      <button type="button" className="btn ghost" onClick={onRetry}><RefreshCw size={15} /> Try again</button>
    </div>
  );
}

function EmptyState({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`cmb-state ${compact ? 'is-compact' : ''}`}>
      <Gift size={compact ? 24 : 30} aria-hidden="true" />
      <h3>No combo offers right now</h3>
      <p className="muted">Check back soon for festival bundles.</p>
      <Link href="/products" className="btn primary">Shop all products</Link>
    </div>
  );
}

/** Homepage "Combo Offers": skeletons while loading, then the cards, empty or error state. */
export function HomeComboOffers({ limit = 5 }: { limit?: number }) {
  const { combos, loading, error, load } = useLiveCombos();
  const shown = combos.slice(0, limit);
  return (
    <section className="section home-combos" aria-labelledby="home-combos-title" aria-busy={loading}>
      <div className="wrap">
        <HomeSectionHead
          id="home-combos-title"
          eyebrow="More together, save more"
          title="Combo Offers"
          href="/combos"
          linkLabel="Explore Combos"
        />
        {loading ? (
          <SkeletonGrid count={limit} label="Loading combo offers" />
        ) : error ? (
          <ErrorState compact onRetry={() => void load()} />
        ) : combos.length === 0 ? (
          <EmptyState compact />
        ) : (
          <div className="cmb-grid">{shown.map((c) => <ComboCard key={c.comboId} combo={c} />)}</div>
        )}
      </div>
    </section>
  );
}

/** Body of /combos: every live combo with loading, error and empty states. */
export function CombosListBody() {
  const { combos, loading, error, load } = useLiveCombos();
  if (loading) return <SkeletonGrid count={5} label="Loading combo offers" />;
  if (error) return <ErrorState onRetry={() => void load()} />;
  if (combos.length === 0) return <EmptyState />;
  return <div className="cmb-grid">{combos.map((c) => <ComboCard key={c.comboId} combo={c} />)}</div>;
}
