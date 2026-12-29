'use client';

import { useEffect, useLayoutEffect } from 'react';

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** True after Back / Forward until the next click: those keep the position the browser restores. */
let viaHistory = false;
/** The path whose loading screen already went to the top, so a visitor scrolling meanwhile is not moved again. */
let doneFor: string | null = null;
let firstMount = true;

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => { viaHistory = true; });
  document.addEventListener('click', () => { viaHistory = false; }, true);
}

/** This page was refreshed (and not reached by a link afterwards). */
function isRefresh(): boolean {
  const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  return entry?.type === 'reload' && new URL(entry.name).pathname === window.location.pathname;
}

/**
 * Opens a page at its top. Next.js resets the scroll once per navigation, but not on routes with a loading.tsx,
 * which kept the previous page's position. Render it in both the loading screen (`loading`) and the page.
 */
export default function OpenAtTop({ loading = false }: { loading?: boolean }) {
  useBrowserLayoutEffect(() => {
    const refreshed = firstMount && isRefresh();
    firstMount = false;
    const path = window.location.pathname;
    const done = doneFor === path;
    doneFor = loading ? path : null;
    if (viaHistory || done) return;
    // "instant" because the site scrolls smoothly by default.
    const toTop = () => window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    toTop();
    if (!refreshed) return;
    // After a refresh the browser puts the old position back while the page loads: off until it has loaded.
    window.history.scrollRestoration = 'manual';
    const finish = () => { window.setTimeout(() => { window.history.scrollRestoration = 'auto'; }, 0); };
    if (document.readyState === 'complete') finish();
    else window.addEventListener('load', finish, { once: true });
  }, [loading]);
  return null;
}
