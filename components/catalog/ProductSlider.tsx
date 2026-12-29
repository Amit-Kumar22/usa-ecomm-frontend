'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from './ProductCard';
import { ProductSkeleton } from './ProductGrid';
import type { ProductSummary } from '../../types/product.types';

interface ProductSliderProps {
  id: string;
  title: string;
  subtitle: string;
  /** null while loading. Shown in the order given. */
  products: ProductSummary[] | null;
  showDescription?: boolean;
  showViewLink?: boolean;
  /** Shown beside the arrows, e.g. a "View all" link. */
  action?: React.ReactNode;
}

/** Product page row of cards that scrolls sideways. */
export default function ProductSlider({ id, title, subtitle, products, showDescription = false, showViewLink = false, action }: ProductSliderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateArrows = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || !products) return;
    el.scrollLeft = 0;
    updateArrows();
    el.addEventListener('scroll', updateArrows, { passive: true });
    window.addEventListener('resize', updateArrows);
    return () => {
      el.removeEventListener('scroll', updateArrows);
      window.removeEventListener('resize', updateArrows);
    };
  }, [products, updateArrows]);

  const scrollByPage = (direction: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(200, el.clientWidth * 0.9), behavior: 'smooth' });
  };

  // Shares the related-section class for the same compact card styling; the
  // bought-together-* rules turn its grid into a horizontal slider.
  return (
    <section className="section wrap related-section bought-together-section" aria-labelledby={id} aria-busy={!products}>
      <div className="section-head bought-together-head">
        <div>
          <h2 id={id}>{title}</h2>
          <p className="bought-together-sub">{subtitle}</p>
        </div>
        {(action || (products && (canPrev || canNext))) && (
          <div className="bought-together-arrows">
            {action}
            {products && (canPrev || canNext) && (
              <>
                <button type="button" className="bought-together-arrow" onClick={() => scrollByPage(-1)} disabled={!canPrev} aria-label="Previous products">
                  <ChevronLeft size={18} />
                </button>
                <button type="button" className="bought-together-arrow" onClick={() => scrollByPage(1)} disabled={!canNext} aria-label="Next products">
                  <ChevronRight size={18} />
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {!products ? (
        <div className="bought-together-track is-loading" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="bought-together-slide"><ProductSkeleton /></div>
          ))}
        </div>
      ) : (
        <div ref={trackRef} className="bought-together-track" role="list">
          {products.map((product) => (
            <div key={product.publicId || product.slug} className="bought-together-slide" role="listitem">
              <ProductCard product={product} showDescription={showDescription} showViewLink={showViewLink} showStock />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
