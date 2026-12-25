'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from './AuthContext';
import { notificationService } from '../services/notification.service';
import { errorStatus } from '../lib/notifications';
import type { NotificationChange } from '../types/notification.types';

type ChangeListener = (change: NotificationChange) => void;

interface NotificationToast {
  type: 'success' | 'error';
  message: string;
}

export type MarkReadOutcome = 'read' | 'missing';

interface NotificationContextValue {
  /** null while unknown (loading or failed). */
  unreadCount: number | null;
  unreadCountError: string;
  /** True when a customer (not admin/staff) is signed in. */
  enabled: boolean;
  refreshUnreadCount: () => Promise<void>;
  adjustUnreadCount: (amount: number) => void;
  setUnreadCount: (count: number) => void;
  /** Marks one notification read. Resolves 'missing' on 404. Concurrent calls share one request. */
  markNotificationRead: (id: string) => Promise<MarkReadOutcome>;
  /** Marks everything read. Skips the request when the count is already zero. */
  markAllNotificationsRead: () => Promise<boolean>;
  markingAll: boolean;
  subscribe: (listener: ChangeListener) => () => void;
  showToast: (type: NotificationToast['type'], message: string) => void;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

const TOAST_MS = 3200;

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, isAuthenticated, isAdmin, isStaff, user, logout } = useAuth();
  const [countState, updateCountState] = useState<{ owner: string | null; count: number | null }>(
    { owner: null, count: 0 },
  );
  const [unreadCountError, setUnreadCountError] = useState('');
  const [markingAll, setMarkingAll] = useState(false);
  const [toast, setToast] = useState<NotificationToast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Scope state to the signed-in customer so a different user never sees stale counts.
  const currentOwner = isAuthenticated && accessToken && !isAdmin && !isStaff
    ? String(user?.id ?? accessToken)
    : null;
  const unreadCount = currentOwner
    ? countState.owner === currentOwner ? countState.count : null
    : 0;

  const ownerRef = useRef<string | null>(currentOwner);
  ownerRef.current = currentOwner;
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;
  const unreadRef = useRef(unreadCount);
  unreadRef.current = unreadCount;

  const countRequest = useRef<{ owner: string; promise: Promise<void> } | null>(null);
  const readRequests = useRef(new Map<string, Promise<MarkReadOutcome>>());
  const markAllRequest = useRef<Promise<boolean> | null>(null);
  const listeners = useRef(new Set<ChangeListener>());

  const emit = useCallback((change: NotificationChange) => {
    listeners.current.forEach((listener) => listener(change));
  }, []);

  const subscribe = useCallback((listener: ChangeListener) => {
    listeners.current.add(listener);
    return () => { listeners.current.delete(listener); };
  }, []);

  const showToast = useCallback((type: NotificationToast['type'], message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ type, message });
    toastTimer.current = setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, TOAST_MS);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    const accessToken = tokenRef.current;
    if (!accessToken || !currentOwner) {
      updateCountState({ owner: null, count: 0 });
      setUnreadCountError('');
      return;
    }
    if (countRequest.current?.owner === currentOwner) return countRequest.current.promise;

    const request = notificationService
      .unreadCount(accessToken)
      .then((result) => {
        if (ownerRef.current !== currentOwner) return;
        const unread = result?.unread;
        if (typeof unread !== 'number' || !Number.isFinite(unread) || unread < 0) {
          throw new Error('The notification service returned an invalid unread count.');
        }
        updateCountState({ owner: currentOwner, count: Math.floor(unread) });
        setUnreadCountError('');
      })
      .catch((error: unknown) => {
        if (ownerRef.current !== currentOwner) return;
        if (errorStatus(error) === 401) {
          logout();
          return;
        }
        // Keep the last known count visible; just flag the failure.
        setUnreadCountError(error instanceof Error ? error.message : 'Unread count is unavailable.');
      });

    countRequest.current = { owner: currentOwner, promise: request };
    try {
      await request;
    } finally {
      if (countRequest.current?.promise === request) countRequest.current = null;
    }
  }, [currentOwner, logout]);

  // Fetch on sign-in, and again when the customer comes back to the tab.
  useEffect(() => {
    updateCountState({ owner: currentOwner, count: currentOwner ? null : 0 });
    setUnreadCountError('');
    readRequests.current.clear();
    if (!currentOwner) return;

    void refreshUnreadCount();
    let lastRefresh = Date.now();
    const refreshWhenVisible = () => {
      if (document.visibilityState !== 'visible') return;
      // Focus and visibilitychange often fire together; refresh at most every 15s.
      if (Date.now() - lastRefresh < 15_000) return;
      lastRefresh = Date.now();
      void refreshUnreadCount();
    };
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [currentOwner, refreshUnreadCount]);

  const adjustUnreadCount = useCallback((amount: number) => {
    updateCountState((current) => {
      if (current.owner !== currentOwner || current.count === null) return current;
      return { ...current, count: Math.max(0, current.count + amount) };
    });
  }, [currentOwner]);

  const setUnreadCount = useCallback((count: number) => {
    updateCountState({ owner: currentOwner, count: Math.max(0, Math.floor(count)) });
    setUnreadCountError('');
  }, [currentOwner]);

  const markNotificationRead = useCallback((id: string): Promise<MarkReadOutcome> => {
    const token = tokenRef.current;
    if (!token || !ownerRef.current) return Promise.reject(new Error('Please sign in to manage notifications.'));

    const pending = readRequests.current.get(id);
    if (pending) return pending;

    const owner = ownerRef.current;
    const request = (async (): Promise<MarkReadOutcome> => {
      try {
        await notificationService.markRead(id, token);
        if (ownerRef.current !== owner) return 'read';
        adjustUnreadCount(-1);
        emit({ kind: 'read', id });
        return 'read';
      } catch (error: unknown) {
        const status = errorStatus(error);
        if (status === 401) {
          logout();
          throw error;
        }
        if (status === 404) {
          emit({ kind: 'removed', id });
          return 'missing';
        }
        throw error;
      } finally {
        readRequests.current.delete(id);
        // Re-sync with the server; the optimistic -1 may not match (e.g. already read elsewhere).
        if (ownerRef.current === owner) void refreshUnreadCount();
      }
    })();

    readRequests.current.set(id, request);
    return request;
  }, [adjustUnreadCount, emit, logout, refreshUnreadCount]);

  const markAllNotificationsRead = useCallback((): Promise<boolean> => {
    if (markAllRequest.current) return markAllRequest.current;
    const token = tokenRef.current;
    if (!token || !ownerRef.current) return Promise.resolve(false);
    if (unreadRef.current === 0) {
      showToast('success', 'You have no unread notifications.');
      return Promise.resolve(false);
    }

    const owner = ownerRef.current;
    setMarkingAll(true);
    const request = (async () => {
      try {
        const result = await notificationService.markAllRead(token);
        if (ownerRef.current !== owner) return false;
        // The response's unread count is authoritative (it can be above 0 if new ones arrived).
        const remaining = typeof result?.unread === 'number' && Number.isFinite(result.unread) && result.unread >= 0
          ? Math.floor(result.unread)
          : null;
        if (remaining !== null) setUnreadCount(remaining);
        emit({ kind: 'all-read' });
        showToast('success', remaining && remaining > 0
          ? `Notifications marked as read. ${remaining} new unread notification${remaining === 1 ? '' : 's'} arrived since.`
          : 'All notifications marked as read.');
        // Re-read the badge from GET /unread-count either way.
        void refreshUnreadCount();
        return true;
      } catch (error: unknown) {
        if (errorStatus(error) === 401) {
          logout();
          return false;
        }
        showToast('error', error instanceof Error ? error.message : 'Unable to mark all notifications as read.');
        return false;
      } finally {
        markAllRequest.current = null;
        setMarkingAll(false);
      }
    })();

    markAllRequest.current = request;
    return request;
  }, [emit, logout, refreshUnreadCount, setUnreadCount, showToast]);

  const value = useMemo<NotificationContextValue>(() => ({
    unreadCount,
    unreadCountError,
    enabled: Boolean(currentOwner),
    refreshUnreadCount,
    adjustUnreadCount,
    setUnreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    markingAll,
    subscribe,
    showToast,
  }), [
    unreadCount,
    unreadCountError,
    currentOwner,
    refreshUnreadCount,
    adjustUnreadCount,
    setUnreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    markingAll,
    subscribe,
    showToast,
  ]);

  return (
    <NotificationContext.Provider value={value}>
      {children}
      {toast && (
        <div className={`toast ${toast.type} notification-toast`} role="status" aria-live="polite">
          {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{toast.message}</span>
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used within NotificationProvider');
  return context;
}

/** Subscribes to read/mark-all/removed events from any notification view. */
export function useNotificationChanges(listener: ChangeListener) {
  const { subscribe } = useNotifications();
  const listenerRef = useRef(listener);
  listenerRef.current = listener;
  useEffect(() => subscribe((change) => listenerRef.current(change)), [subscribe]);
}
