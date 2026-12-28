'use client';

import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { useAuth } from '../context/AuthContext';
import { toRoleRefundLimit, type RoleRefundLimit } from '../lib/refund-limit';
import { adminPaymentService } from '../services/admin/admin-payment.service';

export interface RefundLimitState {
  /** Refunds may be submitted only while this is 'ready'. */
  status: 'loading' | 'ready' | 'denied' | 'error';
  limit: RoleRefundLimit | null;
  message: string;
}

interface StoredLimit extends RefundLimitState {
  /** The person this answer belongs to. */
  owner: string;
  loadedAt: number;
}

/** How long one answer is reused before the next refund form asks again. */
const REUSE_MS = 5 * 60 * 1000;
const LOADING: RefundLimitState = { status: 'loading', limit: null, message: '' };

// One answer shared by every refund form, so opening them does not repeat the request.
let stored: StoredLimit | null = null;
const listeners = new Set<() => void>();

function store(next: StoredLimit) {
  stored = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function load(owner: string, token: string | null, force = false) {
  if (!force && stored?.owner === owner) {
    if (stored.status === 'loading') return;
    if (stored.status === 'ready' && Date.now() - stored.loadedAt < REUSE_MS) return;
  }
  const request: StoredLimit = { ...LOADING, owner, loadedAt: 0 };
  store(request);
  const finish = (state: RefundLimitState) => {
    // A newer request, or another person signing in, has replaced this one.
    if (stored === request) store({ ...state, owner, loadedAt: Date.now() });
  };
  adminPaymentService.myRefundLimit(token)
    .then((response) => {
      const limit = toRoleRefundLimit(response);
      finish(limit
        ? { status: 'ready', limit, message: '' }
        : { status: 'error', limit: null, message: 'Your refund approval limit could not be read.' });
    })
    .catch((error: unknown) => {
      const status = (error as { status?: unknown } | null)?.status;
      if (status === 403) finish({ status: 'denied', limit: null, message: 'You do not have permission to approve refunds.' });
      // apiFetch has already tried to renew the session and signs out when it is over.
      else if (status === 401) finish({ status: 'error', limit: null, message: 'Your session has expired. Please sign in again.' });
      else finish({ status: 'error', limit: null, message: 'Your refund approval limit could not be loaded.' });
    });
}

/** The most the signed-in person may refund at a time, as the API reports it, while a refund form is open. */
export function useRefundLimit(active: boolean): RefundLimitState & { reload: () => void } {
  const { accessToken, user } = useAuth();
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;
  const owner = accessToken && user ? `${user.id}|${user.email}|${user.role}` : '';
  const current = useSyncExternalStore(subscribe, () => stored, () => null);

  useEffect(() => {
    if (active && owner) load(owner, tokenRef.current);
  }, [active, owner]);

  const reload = useCallback(() => {
    if (owner) load(owner, tokenRef.current, true);
  }, [owner]);

  const state = owner && current?.owner === owner ? current : LOADING;
  return { status: state.status, limit: state.limit, message: state.message, reload };
}
