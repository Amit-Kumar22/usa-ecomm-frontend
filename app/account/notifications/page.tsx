'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Mail,
  Package,
  Star,
  Tag,
  Truck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useNotifications } from '../../../context/NotificationContext';
import { notificationService } from '../../../services/notification.service';
import type {
  CustomerNotification,
  CustomerNotificationPage,
} from '../../../types/notification.types';

const PAGE_SIZE = 5;

type NotificationFilter = 'all' | 'unread';

function isUnauthorized(error: unknown): boolean {
  return Boolean(
    error
    && typeof error === 'object'
    && 'status' in error
    && error.status === 401,
  );
}

function notificationIcon(type: string): LucideIcon {
  const normalized = type.trim().toUpperCase();
  if (normalized.includes('SHIP') || normalized.includes('DELIVER')) return Truck;
  if (normalized.includes('ORDER')) return Package;
  if (normalized.includes('EMAIL') || normalized.includes('VERIFY')) return Mail;
  if (normalized.includes('REVIEW')) return Star;
  if (normalized.includes('PROMO') || normalized.includes('MARKETING')) return Tag;
  if (normalized.includes('ISSUE') || normalized.includes('REPORT')) return CircleAlert;
  return Bell;
}

function safeInternalPath(link: string | null | undefined): string | null {
  const value = link?.trim();
  if (!value || value.startsWith('//')) return null;

  try {
    const url = new URL(value, window.location.origin);
    if (
      url.origin !== window.location.origin
      || (url.protocol !== 'http:' && url.protocol !== 'https:')
    ) {
      return null;
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

function formatNotificationDate(value: string): string {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return '';

  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`;
  if (hours < 48) return 'Yesterday';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(timestamp);
}

function formatExactNotificationDate(value: string): string {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return '';
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(timestamp);
}

export default function NotificationsPage() {
  const { accessToken, logout } = useAuth();
  const {
    unreadCount,
    setUnreadCount,
    adjustUnreadCount,
  } = useNotifications();
  const router = useRouter();
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<CustomerNotificationPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const notifications = useMemo(
    () => result?.content ?? [],
    [result?.content],
  );
  const totalPages = result?.totalPages ?? 0;
  const canMarkAll = unreadCount === null
    ? notifications.some((notification) => !notification.read)
    : unreadCount > 0;

  const loadNotifications = useCallback(async (signal: AbortSignal) => {
    if (!accessToken) {
      setLoading(false);
      setError('Please sign in to view your notifications.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = await notificationService.list(
        { unreadOnly: filter === 'unread', page, size: PAGE_SIZE },
        accessToken,
        signal,
      );
      if (signal.aborted) return;
      if (
        !response
        || !Array.isArray(response.content)
        || !Number.isInteger(response.page)
        || response.page < 0
        || !Number.isInteger(response.totalElements)
        || response.totalElements < 0
        || !Number.isInteger(response.totalPages)
        || response.totalPages < 0
      ) {
        throw new Error('The notification service returned an invalid response.');
      }
      setResult(response);
      if (response.page !== page) setPage(response.page);
    } catch (requestError: unknown) {
      if (signal.aborted) return;
      if (isUnauthorized(requestError)) {
        logout();
        return;
      }
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to load your notifications.',
      );
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [accessToken, filter, logout, page]);

  useEffect(() => {
    const controller = new AbortController();
    void loadNotifications(controller.signal);
    return () => controller.abort();
  }, [loadNotifications, reloadKey]);

  const handleNotificationClick = async (
    notification: CustomerNotification,
  ) => {
    const destination = safeInternalPath(notification.link);
    if (notification.read) {
      if (destination) router.push(destination);
      return;
    }
    if (!accessToken || processingId || markingAll) return;

    setProcessingId(notification.id);
    setActionError('');
    setMessage('');
    try {
      const updated = await notificationService.markRead(
        notification.id,
        accessToken,
      );
      if (!updated || updated.read !== true) {
        throw new Error('The notification was not confirmed as read.');
      }

      adjustUnreadCount(-1);
      if (filter === 'unread') {
        setResult((current) => {
          if (!current) return current;
          const nextTotal = Math.max(0, current.totalElements - 1);
          const nextTotalPages = Math.ceil(nextTotal / PAGE_SIZE);
          return {
            ...current,
            content: current.content.filter((item) => item.id !== notification.id),
            totalElements: nextTotal,
            totalPages: nextTotalPages,
          };
        });
        if (result && result.content.length === 1 && page > 0) {
          const nextTotalPages = Math.ceil(
            Math.max(0, result.totalElements - 1) / PAGE_SIZE,
          );
          setPage(Math.min(page, Math.max(0, nextTotalPages - 1)));
        }
        setReloadKey((current) => current + 1);
      } else {
        setResult((current) => current && ({
          ...current,
          content: current.content.map((item) =>
            item.id === notification.id ? { ...item, read: true } : item,
          ),
        }));
      }

      if (destination) {
        router.push(destination);
      } else {
        setMessage('Notification marked as read.');
      }
    } catch (requestError: unknown) {
      if (isUnauthorized(requestError)) {
        logout();
        return;
      }
      setActionError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to mark this notification as read.',
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (!accessToken || markingAll || processingId || !canMarkAll) return;

    setMarkingAll(true);
    setActionError('');
    setMessage('');
    try {
      const response = await notificationService.markAllRead(accessToken);
      if (
        !response
        || !Number.isInteger(response.unread)
        || response.unread < 0
      ) {
        throw new Error('The notification service returned an invalid mark-all response.');
      }
      const markedCount = response.unread;
      setUnreadCount(0);
      if (filter === 'unread') {
        setResult((current) => current && ({
          ...current,
          content: [],
          page: 0,
          totalElements: 0,
          totalPages: 0,
        }));
        setPage(0);
      } else {
        setResult((current) => current && ({
          ...current,
          content: current.content.map((notification) => ({
            ...notification,
            read: true,
          })),
        }));
      }
      setMessage(
        markedCount
          ? `${markedCount} notification${markedCount === 1 ? '' : 's'} marked as read.`
          : 'All notifications are already read.',
      );
    } catch (requestError: unknown) {
      if (isUnauthorized(requestError)) {
        logout();
        return;
      }
      setActionError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to mark all notifications as read.',
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const handleFilterChange = (nextFilter: NotificationFilter) => {
    if (filter === nextFilter || processingId || markingAll) return;
    setFilter(nextFilter);
    setPage(0);
    setMessage('');
    setActionError('');
  };

  return (
    <section className="notifications-page" aria-labelledby="notifications-title">
      <header className="notifications-page-header">
        <div className="notifications-heading-copy">
          <h1 id="notifications-title">Notifications</h1>
          <div className="notifications-subhead">
            <span className="notifications-unread-count">
              {unreadCount === null ? 'Unread count unavailable' : `${unreadCount} unread`}
            </span>
            <div className="notifications-filters" role="group" aria-label="Filter notifications">
              <button
                type="button"
                className={filter === 'all' ? 'active' : ''}
                aria-pressed={filter === 'all'}
                disabled={Boolean(processingId) || markingAll}
                onClick={() => handleFilterChange('all')}
              >
                All
              </button>
              <button
                type="button"
                className={filter === 'unread' ? 'active' : ''}
                aria-pressed={filter === 'unread'}
                disabled={Boolean(processingId) || markingAll}
                onClick={() => handleFilterChange('unread')}
              >
                Unread
              </button>
            </div>
          </div>
        </div>
        <button
          type="button"
          className="notifications-mark-all"
          onClick={() => void handleMarkAllRead()}
          disabled={!canMarkAll || markingAll || Boolean(processingId) || loading}
        >
          {markingAll ? 'Marking…' : 'Mark all as read'}
        </button>
      </header>

      {(actionError || error) && (
        <div className="notifications-feedback error" role="alert">
          <span>{actionError || error}</span>
          {error && (
            <button
              type="button"
              onClick={() => setReloadKey((current) => current + 1)}
              disabled={loading}
            >
              Try again
            </button>
          )}
        </div>
      )}
      {message && !actionError && (
        <p className="notifications-feedback success" role="status">{message}</p>
      )}

      {loading && !result ? (
        <div className="notifications-list" aria-label="Loading notifications">
          {[0, 1, 2].map((item) => (
            <div className="notification-skeleton" key={item} />
          ))}
        </div>
      ) : error && !result ? null : notifications.length === 0 ? (
        <div className="notifications-empty">
          <Bell size={18} aria-hidden="true" />
          <p>
            {filter === 'unread'
              ? 'You have no unread notifications.'
              : 'You have no notifications yet.'}
          </p>
        </div>
      ) : (
        <>
          <div className={`notifications-list ${loading ? 'is-loading' : ''}`}>
            {notifications.map((notification) => {
              const Icon = notificationIcon(notification.type || '');
              const isProcessing = processingId === notification.id;
              const destination = safeInternalPath(notification.link);
              return (
                <button
                  type="button"
                  className={`notification-card ${notification.read ? 'is-read' : 'is-unread'}`}
                  key={notification.id}
                  onClick={() => void handleNotificationClick(notification)}
                  disabled={Boolean(processingId) || markingAll || loading}
                  aria-label={`${notification.read ? 'Read' : 'Unread'} notification: ${notification.title}${destination ? ', open notification' : ''}`}
                  aria-busy={isProcessing}
                >
                  <span className="notification-card-icon" aria-hidden="true">
                    <Icon size={10} />
                  </span>
                  <span className="notification-card-copy">
                    <span className="notification-card-heading">
                      <strong>{notification.title}</strong>
                      <time
                        dateTime={notification.createdAt}
                        title={formatExactNotificationDate(notification.createdAt)}
                      >
                        {formatNotificationDate(notification.createdAt)}
                      </time>
                    </span>
                    <span className="notification-card-body">{notification.body}</span>
                  </span>
                  {isProcessing && <span className="notification-card-loading">Updating…</span>}
                </button>
              );
            })}
          </div>

          {totalPages > 1 && (
            <nav className="notifications-pagination" aria-label="Notification pages">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(0, current - 1))}
                disabled={page <= 0 || loading || Boolean(processingId) || markingAll}
              >
                <ChevronLeft size={12} />
                Previous
              </button>
              <span>
                Page {page + 1} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}
                disabled={page >= totalPages - 1 || loading || Boolean(processingId) || markingAll}
              >
                Next
                <ChevronRight size={12} />
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
