'use client';

import { useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { pageSlugKey } from '../../types/page.types';
import type { PublicPageSummary } from '../../types/store.types';
import './info-pages.css';

/** The one set of tabs above every information page. Scrolls sideways when the tabs do not fit. */
export default function PageTabs({ pages, failed }: { pages: PublicPageSummary[]; failed: boolean }) {
  const active = pageSlugKey(decodeURIComponent(usePathname()?.split('/')[2] ?? ''));
  const scroller = useRef<HTMLDivElement>(null);
  const shown = useRef(false);

  /** Fades the edges that have more tabs behind them. */
  const markEdges = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    el.classList.toggle('more-before', el.scrollLeft > 4);
    el.classList.toggle('more-after', el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    markEdges();
    window.addEventListener('resize', markEdges);
    return () => window.removeEventListener('resize', markEdges);
  }, [markEdges]);

  // Keeps the current tab in view on small screens, without moving the page itself.
  useEffect(() => {
    const el = scroller.current;
    const tab = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!el || !tab) return;
    const left = tab.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2;
    const smooth = shown.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' });
    shown.current = true;
  }, [active]);

  return (
    <nav className="page-tabs" aria-label="Published information pages">
      <div className="page-tabs-scroll" ref={scroller} onScroll={markEdges}>
        {!pages.some((page) => pageSlugKey(page.slug) === 'about') && <span className="page-tabs-label">About us</span>}
        {pages.map((page) => (
          <Link
            key={page.slug}
            href={`/pages/${encodeURIComponent(page.slug)}`}
            data-title={page.title}
            aria-current={pageSlugKey(page.slug) === active ? 'page' : undefined}
          >
            {page.title}
          </Link>
        ))}
        {failed && <span className="page-tabs-message">Other pages are temporarily unavailable.</span>}
      </div>
    </nav>
  );
}
