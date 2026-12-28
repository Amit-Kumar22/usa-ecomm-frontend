'use client';

import { useEffect, useMemo, useState } from 'react';
import { findVariantImage, findVariants, type VariantInfo } from '../../../lib/admin-variant-info';

export interface VariantLookup {
  loading: boolean;
  /** Undefined while loading; null when the id was not found or could not be looked up. */
  get: (variantId: string) => VariantInfo | null | undefined;
}

/** Product and variant names for the ids; each id is looked up once while the page is open. */
export function useVariantInfo(ids: string[], token: string | null): VariantLookup {
  const [known, setKnown] = useState<Record<string, VariantInfo | null>>({});
  const missing = useMemo(() => Array.from(new Set(ids)).filter((id) => !(id in known)).sort().join('|'), [ids, known]);

  useEffect(() => {
    if (!missing || !token) return undefined;
    let stale = false;
    const wanted = missing.split('|');
    const finish = (found: Map<string, VariantInfo>) => {
      if (!stale) setKnown((prev) => ({ ...prev, ...Object.fromEntries(wanted.map((id) => [id, found.get(id) ?? null])) }));
    };
    findVariants(wanted, token, () => stale).then(finish, () => finish(new Map()));
    return () => { stale = true; };
  }, [missing, token]);

  return { loading: Boolean(missing), get: (id) => known[id] };
}

/** Images for a plan's variants, only while its form or details are open. */
export function useVariantImages(items: { variantId: string; sku?: string }[], token: string | null): Record<string, string | null> {
  const [images, setImages] = useState<Record<string, string | null>>({});
  const key = items.filter((item) => item.sku && !(item.variantId in images)).map((item) => `${item.variantId}|${item.sku}`).join('\n');

  useEffect(() => {
    if (!key || !token) return undefined;
    let stale = false;
    const queue = key.split('\n').map((line) => line.split('|'));
    const found: Record<string, string | null> = {};
    const worker = async () => {
      for (let next = queue.shift(); next && !stale; next = queue.shift()) {
        const [variantId, ...sku] = next;
        found[variantId] = await findVariantImage(variantId, sku.join('|'), token);
      }
    };
    void Promise.all([worker(), worker(), worker()]).then(() => { if (!stale) setImages((prev) => ({ ...prev, ...found })); });
    return () => { stale = true; };
  }, [key, token]);

  return images;
}
