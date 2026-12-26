'use client';

import { useEffect, useMemo, useState } from 'react';
import { publicProductService } from '../services/public/public-product.service';
import type { PublicPreorder } from '../types/product.types';

/**
 * Pre-order entries by variantId for the given product slugs, from
 * GET /api/v1/public/preorders. A failed request leaves that product without entries,
 * so nothing is offered for pre-order on a guess.
 */
export function usePreorders(slugs: Array<string | null | undefined>, enabled = true) {
  const key = useMemo(
    () => Array.from(new Set(slugs.map((slug) => slug?.trim()).filter((slug): slug is string => Boolean(slug)))).sort().join('|'),
    [slugs],
  );
  const [byVariant, setByVariant] = useState<Map<string, PublicPreorder>>(() => new Map());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled || !key) {
      setByVariant(new Map());
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.all(key.split('|').map((slug) => publicProductService.preorders(slug).catch(() => [] as PublicPreorder[])))
      .then((lists) => {
        if (!active) return;
        const next = new Map<string, PublicPreorder>();
        for (const entry of lists.flat()) if (entry.variantId) next.set(entry.variantId, entry);
        setByVariant(next);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [key, enabled]);

  return { byVariant, loading };
}

/** "Mar 15, 2027" from a YYYY-MM-DD ships-on date, without a time-zone shift. */
export function formatShipsOn(value?: string | null): string {
  if (!value) return '';
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** "10 Jan 2027" from a YYYY-MM-DD ships-on date (read as a calendar date, no time-zone shift). */
export function formatShipsAround(value?: string | null): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
  if (!match) return value ? formatShipsOn(value) : '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[Number(match[2]) - 1];
  return month ? `${Number(match[3])} ${month} ${match[1]}` : value || '';
}

/** Units left to pre-order, or null when the API gave no usable number. */
export function preorderRemaining(entry?: { remaining?: number | null } | null): number | null {
  return typeof entry?.remaining === 'number' && Number.isFinite(entry.remaining) ? Math.max(0, Math.floor(entry.remaining)) : null;
}
