'use client';

import { useCallback, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { giftCardCodeError, giftCardErrorStatus, INVALID_CODE_MESSAGE } from '../lib/gift-cards';
import { giftCardService } from '../services/gift-card.service';
import type { GiftCardCheck, GiftCardRedeemed } from '../types/gift-card.types';
import { useRateLimitCountdown } from './use-rate-limit-countdown';

type Kind = 'check' | 'redeem';

/**
 * One gift card code field: check it or redeem it, one request at a time and only when asked.
 * Used by the account page and checkout. Each action waits out its own rate limit.
 */
export function useGiftCardCode(onUnauthorized?: () => void) {
  const { accessToken, user } = useAuth();
  const sessionKey = String(user?.id ?? user?.email ?? '');
  const checkLimit = useRateLimitCountdown(sessionKey);
  const redeemLimit = useRateLimitCountdown(sessionKey);
  const [code, setCodeState] = useState('');
  const [busy, setBusy] = useState<Kind | null>(null);
  const busyRef = useRef(false);
  const [error, setError] = useState('');
  const [checked, setChecked] = useState<GiftCardCheck | null>(null);
  const [redeemed, setRedeemed] = useState<GiftCardRedeemed | null>(null);

  const setCode = useCallback((value: string) => {
    setCodeState(value.toUpperCase());
    setError('');
    setChecked(null);
    setRedeemed(null);
  }, []);

  async function run<T>(kind: Kind, request: (code: string, token: string) => Promise<T>): Promise<T | null> {
    const limit = kind === 'check' ? checkLimit : redeemLimit;
    if (busyRef.current || limit.active) return null;
    const value = code.replace(/\s+/g, '');
    setChecked(null);
    setRedeemed(null);
    // Caught here so a typing slip does not use up one of the limited tries.
    if (!value) { setError('Enter a gift card code.'); return null; }
    if (!/^[A-Z0-9-]+$/.test(value)) { setError(INVALID_CODE_MESSAGE); return null; }
    if (!accessToken) { setError('Please sign in again.'); return null; }
    busyRef.current = true;
    setBusy(kind);
    setError('');
    limit.reset();
    try {
      return await request(value, accessToken);
    } catch (err: unknown) {
      if (limit.handleError(err)) return null;
      setError(giftCardCodeError(err, kind));
      if (giftCardErrorStatus(err) === 401) onUnauthorized?.();
      return null;
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  const check = async () => {
    const result = await run('check', giftCardService.check);
    if (result) setChecked(result);
  };

  /** Resolves to the API's answer once the full value is in store credit, else null. */
  const redeem = async (): Promise<GiftCardRedeemed | null> => {
    const result = await run('redeem', async (value, token) => (await giftCardService.redeem(value, token)) ?? {});
    if (result) {
      setCodeState('');
      setRedeemed(result);
    }
    return result;
  };

  return { code, setCode, busy, error, checked, redeemed, checkLimit, redeemLimit, check, redeem };
}
