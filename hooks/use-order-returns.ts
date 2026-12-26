'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { returnService } from '../services/return.service';
import type { ReturnEligibility, ReturnRequestRecord, ReturnSettings } from '../types/return.types';

function errorStatus(error: unknown): number | undefined {
  const status = error && typeof error === 'object' ? (error as { status?: unknown }).status : undefined;
  return typeof status === 'number' ? status : undefined;
}

export interface OrderReturnsState {
  /** Public return rules; null until loaded or when they could not be read. */
  policy: ReturnSettings | null;
  /** Only requested while returns are enabled. */
  eligibility: ReturnEligibility | null;
  /** This order's returns, newest first. */
  returns: ReturnRequestRecord[];
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
}

/**
 * B8 return state for one order. Returns made earlier stay visible even when
 * returns have since been switched off; eligibility is only asked while they are on.
 */
export function useOrderReturns(
  orderId: string | undefined,
  token: string | null | undefined,
  onUnauthorized: () => void,
): OrderReturnsState {
  const [policy, setPolicy] = useState<ReturnSettings | null>(null);
  const [eligibility, setEligibility] = useState<ReturnEligibility | null>(null);
  const [returns, setReturns] = useState<ReturnRequestRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const seq = useRef(0);
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const unauthorizedRef = useRef(onUnauthorized);
  unauthorizedRef.current = onUnauthorized;
  const hasToken = Boolean(token);

  const refresh = useCallback(async () => {
    const authToken = tokenRef.current;
    if (!orderId || !authToken) return;
    const current = ++seq.current;
    setLoading(true);
    setError('');
    const [policyResult, returnsResult] = await Promise.allSettled([
      returnService.getReturnPolicy(true),
      returnService.getMyReturns(0, 100, authToken),
    ]);
    if (current !== seq.current) return;

    const nextPolicy = policyResult.status === 'fulfilled' ? policyResult.value : null;
    setPolicy(nextPolicy);
    if (returnsResult.status === 'fulfilled') {
      setReturns(returnsResult.value.content.filter((entry) => entry.orderId === orderId));
    } else if (errorStatus(returnsResult.reason) === 401) {
      unauthorizedRef.current();
      return;
    }

    if (nextPolicy?.enabled === true) {
      try {
        const result = await returnService.getReturnEligibility(orderId, authToken);
        if (current !== seq.current) return;
        setEligibility(result);
      } catch (eligibilityError) {
        if (current !== seq.current) return;
        const status = errorStatus(eligibilityError);
        if (status === 401) {
          unauthorizedRef.current();
          return;
        }
        setEligibility(null);
        if (status !== 404) {
          setError(eligibilityError instanceof Error ? eligibilityError.message : 'Return options could not be loaded.');
        }
      }
    } else {
      setEligibility(null);
    }
    if (current === seq.current) setLoading(false);
  }, [orderId]);

  useEffect(() => {
    if (!hasToken) return undefined;
    void refresh();
    return () => { seq.current += 1; };
  }, [hasToken, refresh]);

  return { policy, eligibility, returns, loading, error, refresh };
}
