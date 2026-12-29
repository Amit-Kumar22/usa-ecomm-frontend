'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { isSuccessfulOrder } from '../lib/orders';
import { ORDER_LIST_REFRESH_EVENT, orderService } from '../services/order.service';

const PAGE_SIZE = 20;

/** Reads the order history, newest first, until a successful order turns up. */
async function findSuccessfulOrder(token: string): Promise<boolean> {
  for (let page = 0; ; page += 1) {
    const result = await orderService.getOrders(page, PAGE_SIZE, token);
    if (result.content.some(isSuccessfulOrder)) return true;
    if (!result.content.length || page + 1 >= result.totalPages) return false;
  }
}

/**
 * Whether the signed-in customer already has a successful order: 'yes', 'no',
 * 'unknown' when the history could not be read, or null while checking.
 * Checked again when the customer returns to the tab, so an order paid elsewhere counts.
 */
export function useHasSuccessfulOrder(enabled: boolean): 'yes' | 'no' | 'unknown' | null {
  const { accessToken, user } = useAuth();
  const userId = user?.id != null ? String(user.id) : '';
  const [result, setResult] = useState<{ userId: string; value: 'yes' | 'no' | 'unknown' } | null>(null);
  const seq = useRef(0);
  const value = result && result.userId === userId ? result.value : null;
  // A successful order stays one: nothing left to check.
  const active = enabled && Boolean(accessToken) && value !== 'yes';

  const check = useCallback(async () => {
    if (!accessToken) return;
    const current = ++seq.current;
    try {
      const found = await findSuccessfulOrder(accessToken);
      if (current === seq.current) setResult({ userId, value: found ? 'yes' : 'no' });
    } catch {
      // Keep an earlier answer for this customer if there is one.
      if (current === seq.current) setResult((prev) => (prev?.userId === userId ? prev : { userId, value: 'unknown' }));
    }
  }, [accessToken, userId]);

  useEffect(() => {
    if (!active) return;
    const onVisible = () => { if (document.visibilityState === 'visible') void check(); };
    void check();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(ORDER_LIST_REFRESH_EVENT, check);
    return () => {
      seq.current += 1;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(ORDER_LIST_REFRESH_EVENT, check);
    };
  }, [active, check]);

  return value;
}
