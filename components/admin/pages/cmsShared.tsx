'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, LogIn, ShieldAlert } from 'lucide-react';
import { loginUrlWithRedirect } from '../../../lib/safeRedirect';

/** HTTP status carried by an ApiError, if any. */
export function getApiStatus(err: unknown): number | undefined {
  if (err && typeof err === 'object' && 'status' in err) {
    const status = (err as { status?: unknown }).status;
    return typeof status === 'number' ? status : undefined;
  }
  return undefined;
}

export function getApiMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export function formatCmsDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Same body clean-up the public /pages/[slug] route applies before rendering. */
export function normalizePageBody(body?: string | null): string {
  return (body ?? '').replace(/•\s*/g, '\n- ').replace(/^\n+/, '');
}

type ToastState = { type: 'success' | 'error'; message: string } | null;

/** Fixed-position toast using the admin `.toast` styles. */
export function useCmsToast() {
  const [toast, setToast] = useState<ToastState>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ type, message });
    timer.current = setTimeout(() => setToast(null), type === 'error' ? 6000 : 4000);
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const toastNode = toast ? (
    <div className={`toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
      {toast.type === 'success'
        ? <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
        : <AlertCircle size={16} style={{ flexShrink: 0 }} />}
      <span>{toast.message}</span>
    </div>
  ) : null;

  return { showToast, toastNode };
}

/** Sends the admin to the login flow (with a return path) when the API answers 401. */
export function useLoginRedirect() {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(() => {
    router.replace(loginUrlWithRedirect(pathname || '/admin/pages'));
  }, [router, pathname]);
}

/** Panel shown instead of the module when the API answers 401 or 403. */
export function CmsAccessBlocked({ status }: { status: 401 | 403 }) {
  const toLogin = useLoginRedirect();

  useEffect(() => {
    if (status === 401) toLogin();
  }, [status, toLogin]);

  return (
    <div className="panel cms-blocked" role="alert">
      <ShieldAlert size={22} />
      <div>
        <b>{status === 401 ? 'Session expired' : 'Access denied'}</b>
        <span>
          {status === 401
            ? 'Your admin session has expired. Redirecting you to sign in…'
            : 'Content pages can only be managed by ADMIN or SUPER_ADMIN accounts. Ask an administrator if you need access.'}
        </span>
      </div>
      {status === 401 && (
        <button type="button" className="btn primary small" onClick={toLogin}>
          <LogIn size={14} /> Sign in again
        </button>
      )}
    </div>
  );
}
