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
import { useAuth } from './AuthContext';
import { notificationService } from '../services/notification.service';

interface NotificationContextValue {
  unreadCount: number | null;
  unreadCountError: string;
  refreshUnreadCount: () => Promise<void>;
  adjustUnreadCount: (amount: number) => void;
  setUnreadCount: (count: number) => void;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(
  undefined,
);

function isUnauthorized(error: unknown): boolean {
  return Boolean(
    error
    && typeof error === 'object'
    && 'status' in error
    && error.status === 401,
  );
}

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { accessToken, isAuthenticated, isAdmin, isStaff, user, logout } = useAuth();
  const [countState, updateCountState] = useState<{
    owner: string | null;
    count: number | null;
  }>({ owner: null, count: 0 });
  const [unreadCountError, setUnreadCountError] = useState('');
  const currentOwner = isAuthenticated && accessToken && !isAdmin && !isStaff
    ? String(user?.id ?? accessToken)
    : null;
  const unreadCount = currentOwner
    ? countState.owner === currentOwner ? countState.count : null
    : 0;
  const ownerRef = useRef<string | null>(currentOwner);
  const requestRef = useRef<{
    owner: string;
    promise: Promise<void>;
  } | null>(null);

  ownerRef.current = currentOwner;

  const refreshUnreadCount = useCallback(async () => {
    if (!accessToken || !currentOwner) {
      updateCountState({ owner: null, count: 0 });
      setUnreadCountError('');
      return;
    }

    if (requestRef.current?.owner === currentOwner) {
      return requestRef.current.promise;
    }

    const request = notificationService
      .list({ unreadOnly: true, page: 0, size: 1 }, accessToken)
      .then((result) => {
        if (ownerRef.current !== currentOwner) return;
        if (!Number.isInteger(result.totalElements) || result.totalElements < 0) {
          throw new Error('The notification service returned an invalid unread count.');
        }
        updateCountState({
          owner: currentOwner,
          count: Math.max(0, result.totalElements),
        });
        setUnreadCountError('');
      })
      .catch((error: unknown) => {
        if (ownerRef.current !== currentOwner) return;
        updateCountState({ owner: currentOwner, count: null });
        setUnreadCountError(
          error instanceof Error ? error.message : 'Unread count is unavailable.',
        );
        if (isUnauthorized(error)) logout();
      });

    requestRef.current = { owner: currentOwner, promise: request };
    try {
      await request;
    } finally {
      if (requestRef.current?.promise === request) requestRef.current = null;
    }
  }, [accessToken, currentOwner, logout]);

  useEffect(() => {
    updateCountState({ owner: currentOwner, count: currentOwner ? null : 0 });
    setUnreadCountError('');
    if (!currentOwner) return;

    void refreshUnreadCount();
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void refreshUnreadCount();
    };
    window.addEventListener('focus', refreshUnreadCount);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.removeEventListener('focus', refreshUnreadCount);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [currentOwner, refreshUnreadCount]);

  const adjustUnreadCount = useCallback((amount: number) => {
    updateCountState((current) => {
      if (current.owner !== currentOwner || current.count === null) return current;
      return {
        ...current,
        count: Math.max(0, current.count + amount),
      };
    });
  }, [currentOwner]);

  const setUnreadCount = useCallback((count: number) => {
    updateCountState({
      owner: currentOwner,
      count: Math.max(0, Math.floor(count)),
    });
    setUnreadCountError('');
  }, [currentOwner]);

  const value = useMemo(
    () => ({
      unreadCount,
      unreadCountError,
      refreshUnreadCount,
      adjustUnreadCount,
      setUnreadCount,
    }),
    [
      unreadCount,
      unreadCountError,
      refreshUnreadCount,
      adjustUnreadCount,
      setUnreadCount,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
}
