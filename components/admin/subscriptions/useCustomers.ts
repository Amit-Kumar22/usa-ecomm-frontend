'use client';

import { useEffect, useMemo, useState } from 'react';
import { adminUserService } from '../../../services/admin/admin-user.service';

export interface CustomerInfo { name: string; email: string }

/**
 * Names and emails for the customer ids on the page: the subscriptions API returns only the id.
 * Kept in memory while the page is open. Undefined while loading; null when the lookup failed.
 */
export function useCustomers(ids: (string | null | undefined)[], token: string | null): (id?: string | null) => CustomerInfo | null | undefined {
  const [known, setKnown] = useState<Record<string, CustomerInfo | null>>({});
  const missing = useMemo(() => Array.from(new Set(ids.filter((id): id is string => Boolean(id)))).filter((id) => !(id in known)).sort().join('|'), [ids, known]);

  useEffect(() => {
    if (!missing || !token) return undefined;
    const controller = new AbortController();
    const queue = missing.split('|');
    const found: Record<string, CustomerInfo | null> = {};
    const worker = async () => {
      for (let id = queue.shift(); id && !controller.signal.aborted; id = queue.shift()) {
        const user = await adminUserService.getById(id, token, controller.signal).catch(() => null);
        found[id] = user?.fullName || user?.email ? { name: user.fullName?.trim() ?? '', email: user.email?.trim() ?? '' } : null;
      }
    };
    void Promise.all(Array.from({ length: 6 }, worker)).then(() => { if (!controller.signal.aborted) setKnown((prev) => ({ ...prev, ...found })); });
    return () => controller.abort();
  }, [missing, token]);

  return (id) => (id ? known[id] : null);
}
