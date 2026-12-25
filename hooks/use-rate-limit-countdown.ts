'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { retryAfterSeconds } from '../lib/api';

type RateLimitState =
  /** No rate limit in effect. */
  | { phase: 'idle' }
  /** 429 with a valid Retry-After: counting down to `until` (epoch ms). */
  | { phase: 'waiting'; until: number; total: number }
  /** 429 without a usable Retry-After: no duration is invented. */
  | { phase: 'limited' }
  /** The countdown ran out; the user may try again (nothing is retried for them). */
  | { phase: 'ready' };

export interface RateLimitCountdown {
  /** True while the action must stay disabled. */
  active: boolean;
  /** True once a countdown has run out ("You can try again now."). */
  ready: boolean;
  /** Whole seconds left in the countdown, 0 when not counting. */
  secondsLeft: number;
  /** The text to show, or '' when there is nothing to say. */
  message: string;
  /** The live line ("Please wait N seconds."), or '' when not counting. */
  countdownText: string;
  /**
   * Call from a catch block. Starts the countdown and returns true when `err`
   * is a 429; returns false for anything else so the caller's own handling runs.
   */
  handleError: (err: unknown) => boolean;
  /** Clears the countdown and its message. */
  reset: () => void;
}

function seconds(n: number) {
  return `${n} second${n === 1 ? '' : 's'}`;
}

function remainingSeconds(until: number, now: number) {
  return Math.max(0, Math.ceil((until - now) / 1000));
}

function isTooManyRequests(err: unknown) {
  return (err as { status?: unknown } | null | undefined)?.status === 429;
}

export interface RateLimitCountdownOptions {
  /** Replaces "Too many attempts. Please try again after N seconds." */
  limitedMessage?: (seconds: string) => string;
}

/**
 * One countdown per action (call the hook once for each button). The duration
 * always comes from the response's Retry-After header. Changing `resetKey`
 * (e.g. the signed-in user or the email) clears any countdown in progress.
 */
export function useRateLimitCountdown(resetKey?: string | null, options?: RateLimitCountdownOptions): RateLimitCountdown {
  const [state, setState] = useState<RateLimitState>({ phase: 'idle' });
  const [now, setNow] = useState(() => Date.now());
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    stopTimer();
    setState({ phase: 'idle' });
  }, [stopTimer]);

  const handleError = useCallback((err: unknown) => {
    if (!isTooManyRequests(err)) return false;
    stopTimer();
    const wait = retryAfterSeconds(err);
    if (wait === null) {
      setState({ phase: 'limited' });
      return true;
    }
    const start = Date.now();
    setNow(start);
    setState({ phase: 'waiting', until: start + wait * 1000, total: wait });
    return true;
  }, [stopTimer]);

  // Tick against the wall clock, so a throttled background tab stays accurate.
  useEffect(() => {
    if (state.phase !== 'waiting') return undefined;
    const { until } = state;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current >= until) {
        stopTimer();
        setState({ phase: 'ready' });
      }
    };
    timerRef.current = setInterval(tick, 250);
    return stopTimer;
  }, [state, stopTimer]);

  // A different user/email starts clean.
  useEffect(() => {
    reset();
  }, [resetKey, reset]);

  useEffect(() => stopTimer, [stopTimer]);

  const secondsLeft = state.phase === 'waiting' ? remainingSeconds(state.until, now) : 0;
  const active = state.phase === 'waiting' && secondsLeft > 0;

  let message = '';
  let countdownText = '';
  if (state.phase === 'waiting') {
    message = options?.limitedMessage
      ? options.limitedMessage(seconds(state.total))
      : `Too many attempts. Please try again after ${seconds(state.total)}.`;
    countdownText = active ? `Please wait ${seconds(secondsLeft)}.` : '';
  } else if (state.phase === 'limited') {
    message = 'Too many attempts. Please wait a moment and try again.';
  } else if (state.phase === 'ready') {
    message = 'You can try again now.';
  }

  return { active, ready: state.phase === 'ready', secondsLeft, message, countdownText, handleError, reset };
}
