'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from './ProductCard';
import { ProductSkeleton } from './ProductGrid';
import { publicProductService } from '../../services/public/public-product.service';
import type { ProductSummary } from '../../types/product.types';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; products: ProductSummary[] }
  | { status: 'hidden' };

/**
 * "Frequently Bought Together" slider for the product page, from
 * GET /public/catalog/products/{slug}/bought-together. It renders nothing when
 * the list is empty (no paid orders pair this product yet) or the request fails,
 * so the page's existing Related products section is what customers see then.
 */
export default function BoughtTogetherSection({ slug }: { slug: string }) {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  useEffect(() => {
    // One request per slug; navigating to another product aborts the old one,
    // so a late answer can never show the previous product's list.
    const controller = new AbortController();
    setState({ status: 'loading' });
    publicProductService
      .boughtTogether(slug, controller.signal)
      .then((list) => {
        if (controller.signal.aborted) return;
        const products = list.filter((p) => p && p.slug && p.slug !== slug).slice(0, 8);
        setState(products.length > 0 ? { status: 'ready', products } : { status: 'hidden' });
      })
      .catch(() => {
        // 404, network or server error: hide the section; the rest of the page is unaffected.
        if (!controller.signal.aborted) setState({ status: 'hidden' });
      });
    return () => controller.abort();
  }, [slug]);

  const updateArrows = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || state.status !== 'ready') return;
    el.scrollLeft = 0;
    updateArrows();
    el.addEventListener('scroll', updateArrows, { passive: true });
    window.addEventListener('resize', updateArrows);
    return () => {
      el.removeEventListener('scroll', updateArrows);
      window.removeEventListener('resize', updateArrows);
    };
  }, [state, updateArrows]);

  const scrollByPage = (direction: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(200, el.clientWidth * 0.9), behavior: 'smooth' });
  };

  if (state.status === 'hidden') return null;

  // Shares the related-section class for the same compact card styling; the
  // bought-together-* rules turn its grid into a horizontal slider.
  return (
    <section className="section wrap related-section bought-together-section" aria-labelledby="bought-together-title" aria-busy={state.status === 'loading'}>
      <div className="section-head bought-together-head">
        <div>
          <h2 id="bought-together-title">Frequently Bought Together</h2>
          <p className="bought-together-sub">Customers often buy these products together.</p>
        </div>
        {state.status === 'ready' && (canPrev || canNext) && (
          <div className="bought-together-arrows">
            <button type="button" className="bought-together-arrow" onClick={() => scrollByPage(-1)} disabled={!canPrev} aria-label="Previous products">
              <ChevronLeft size={18} />
            </button>
            <button type="button" className="bought-together-arrow" onClick={() => scrollByPage(1)} disabled={!canNext} aria-label="Next products">
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>

      {state.status === 'loading' ? (
        <div className="bought-together-track is-loading" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="bought-together-slide"><ProductSkeleton /></div>
          ))}
        </div>
      ) : (
        <div ref={trackRef} className="bought-together-track" role="list">
          {state.products.map((product) => (
            <div key={product.publicId || product.slug} className="bought-together-slide" role="listitem">
              <ProductCard product={product} showDescription showStock />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
