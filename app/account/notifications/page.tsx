'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowUpRight,
  BellOff,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useCart } from '../../../context/CartContext';
import { useNotificationChanges, useNotifications } from '../../../context/NotificationContext';
import { notificationService } from '../../../services/notification.service';
import {
  errorMessage,
  errorStatus,
  formatDateTime,
  formatRelativeTime,
  humanizeEnum,
  isNotificationPage,
  notificationVisual,
  notificationDestination,
  sortNewestFirst,
} from '../../../lib/notifications';
import type { CustomerNotification, CustomerNotificationPage } from '../../../types/notification.types';
import styles from '../../../components/notifications/Notifications.module.css';

const PAGE_SIZE = 10;
const REVISIT_REFRESH_MS = 15_000;

type Filter = 'all' | 'unread';

export default function NotificationsPage() {
  const { accessToken, logout } = useAuth();
  const { unreadCount, markNotificationRead, markAllNotificationsRead, markingAll } = useNotifications();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<CustomerNotificationPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const lastLoadedAt = useRef(0);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      setError('Please sign in to view your notifications.');
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    notificationService
      .list({ unreadOnly: filter === 'unread', page, size: PAGE_SIZE }, accessToken, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        if (!isNotificationPage(response)) throw new Error('The notification service returned an invalid response.');
        lastLoadedAt.current = Date.now();
        // The current page can empty out after reads; step back to the last page that has data.
        if (response.content.length === 0 && page > 0 && response.totalPages > 0 && page >= response.totalPages) {
          setPage(response.totalPages - 1);
          return;
        }
        setResult({ ...response, content: sortNewestFirst(response.content) });
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        if (errorStatus(requestError) === 401) {
          logout();
          return;
        }
        setError(errorMessage(requestError, 'Unable to load your notifications.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [accessToken, filter, logout, page, reloadKey]);

  // Refresh when the customer comes back to this tab after a while.
  useEffect(() => {
    const refreshOnReturn = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastLoadedAt.current < REVISIT_REFRESH_MS) return;
      reload();
    };
    window.addEventListener('focus', refreshOnReturn);
    document.addEventListener('visibilitychange', refreshOnReturn);
    return () => {
      window.removeEventListener('focus', refreshOnReturn);
      document.removeEventListener('visibilitychange', refreshOnReturn);
    };
  }, [reload]);

  // Keep in sync with reads from the navbar dropdown or this page.
  useNotificationChanges((change) => {
    if (change.kind === 'read' && filter === 'all') {
      setResult((current) => current && ({
        ...current,
        content: current.content.map((item) => (item.id === change.id ? { ...item, read: true } : item)),
      }));
      return;
    }
    // Unread view, mark-all or a removed item changes the server-side page: refetch it.
    reload();
  });

  const { refresh: refreshCart } = useCart();
  const openDestination = (notification: CustomerNotification) => {
    const destination = notificationDestination(notification);
    if (!destination) return;
    // The backend added a subscription box: show the cart as it is now.
    if (destination.kind === 'internal' && destination.href === '/cart') void refreshCart();
    if (destination.kind === 'internal') router.push(destination.href);
    else window.open(destination.href, '_blank', 'noopener,noreferrer');
  };

  /** Marks the notification read (if needed); returns false when it could not be. */
  const markRead = async (notification: CustomerNotification): Promise<boolean> => {
    if (notification.read) return true;
    if (processingId) return false;
    setProcessingId(notification.id);
    setNotice('');
    try {
      const outcome = await markNotificationRead(notification.id);
      if (outcome === 'missing') {
        setNotice('This notification is no longer available.');
        return false;
      }
      return true;
    } catch (requestError: unknown) {
      if (errorStatus(requestError) !== 401) {
        setNotice(errorMessage(requestError, 'Unable to mark this notification as read.'));
      }
      return false;
    } finally {
      setProcessingId(null);
    }
  };

  const handleOpen = async (notification: CustomerNotification) => {
    if (await markRead(notification)) openDestination(notification);
  };

  const changeFilter = (next: Filter) => {
    if (next === filter) return;
    setFilter(next);
    setPage(0);
    setNotice('');
  };

  const notifications = result?.content ?? [];
  const totalPages = result?.totalPages ?? 0;
  const totalElements = result?.totalElements ?? 0;
  const hasUnread = unreadCount === null ? notifications.some((item) => !item.read) : unreadCount > 0;
  const busy = Boolean(processingId) || markingAll;

  return (
    <section className={styles.page} aria-labelledby="notifications-title">
      <header className={styles.pageHeader}>
        <div>
          <h1 id="notifications-title">Notifications</h1>
          <p className={styles.pageSub}>
            {unreadCount === null
              ? 'Order, delivery, payment and account updates.'
              : unreadCount > 0
                ? <>You have <strong>{unreadCount} unread</strong> notification{unreadCount === 1 ? '' : 's'}.</>
                : "You're all caught up."}
          </p>
        </div>
        <div className={styles.pageActions}>
          <div className={styles.pageTabs} role="tablist" aria-label="Filter notifications">
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'all'}
              className={`${styles.tab} ${filter === 'all' ? styles.tabActive : ''}`}
              onClick={() => changeFilter('all')}
            >
              All notifications
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'unread'}
              className={`${styles.tab} ${filter === 'unread' ? styles.tabActive : ''}`}
              onClick={() => changeFilter('unread')}
            >
              Unread
              {unreadCount !== null && unreadCount > 0 && (
                <span className={styles.tabCount}>{unreadCount > 99 ? '99+' : unreadCount}</span>
              )}
            </button>
          </div>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => void markAllNotificationsRead()}
            disabled={!hasUnread || busy}
          >
            {markingAll
              ? <Loader2 size={15} className={styles.spin} aria-hidden="true" />
              : <CheckCheck size={15} aria-hidden="true" />}
            {markingAll ? 'Marking…' : 'Mark all as read'}
          </button>
        </div>
      </header>

      {notice && (
        <div className={`${styles.feedback} ${styles.feedbackInfo}`} role="status">
          <span>{notice}</span>
          <button type="button" className={styles.retry} onClick={() => setNotice('')}>Dismiss</button>
        </div>
      )}

      {error && result && (
        <div className={`${styles.feedback} ${styles.feedbackError}`} role="alert">
          <span>{error}</span>
          <button type="button" className={styles.retry} onClick={reload} disabled={loading}>Try again</button>
        </div>
      )}

      {loading && !result ? (
        <div className={styles.list} aria-label="Loading notifications">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className={`${styles.skeleton} ${styles.pageSkeleton}`}>
              <span className={styles.skeletonBlock} />
              <span className={styles.skeletonLines}>
                <span className={styles.skeletonLine} />
                <span className={styles.skeletonLine} />
                <span className={styles.skeletonLine} />
              </span>
            </div>
          ))}
        </div>
      ) : error && !result ? (
        <div className={`${styles.state} ${styles.stateError} ${styles.emptyCard}`} role="alert">
          <span className={styles.stateIcon}><AlertCircle size={22} aria-hidden="true" /></span>
          <p>{error}</p>
          <button type="button" className={styles.retry} onClick={reload} disabled={loading}>Try again</button>
        </div>
      ) : notifications.length === 0 ? (
        <div className={`${styles.state} ${styles.emptyCard}`}>
          <span className={styles.stateIcon}><BellOff size={22} aria-hidden="true" /></span>
          <p>{filter === 'unread' ? 'You have no unread notifications.' : 'You have no notifications yet.'}</p>
        </div>
      ) : (
        <>
          <div className={`${styles.list} ${loading ? styles.listLoading : ''}`} aria-busy={loading}>
            {notifications.map((notification) => (
              <NotificationCard
                key={notification.id}
                notification={notification}
                processing={processingId === notification.id}
                disabled={busy || loading}
                onOpen={() => void handleOpen(notification)}
                onMarkRead={() => void markRead(notification)}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <nav className={styles.pagination} aria-label="Notification pages">
              <button
                type="button"
                className={styles.actionButton}
                onClick={() => setPage((current) => Math.max(0, current - 1))}
                disabled={page <= 0 || loading || busy}
              >
                <ChevronLeft size={15} aria-hidden="true" />
                Previous
              </button>
              <span>
                Page {page + 1} of {totalPages} · {totalElements} notification{totalElements === 1 ? '' : 's'}
              </span>
              <button
                type="button"
                className={styles.actionButton}
                onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}
                disabled={page >= totalPages - 1 || loading || busy}
              >
                Next
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}

      <p className={styles.retention}>Notifications are kept for 180 days.</p>
    </section>
  );
}

function NotificationCard({
  notification,
  processing,
  disabled,
  onOpen,
  onMarkRead,
}: {
  notification: CustomerNotification;
  processing: boolean;
  disabled: boolean;
  onOpen: () => void;
  onMarkRead: () => void;
}) {
  const { icon: Icon, tone } = notificationVisual(notification.type, notification.referenceType);
  const typeLabel = humanizeEnum(notification.type);
  const referenceLabel = humanizeEnum(notification.referenceType);
  const destination = notificationDestination(notification);

  return (
    <article
      className={`${styles.card} ${notification.read ? '' : styles.cardUnread}`}
      aria-label={`${notification.read ? 'Read' : 'Unread'} notification: ${notification.title}`}
    >
      <span className={`${styles.typeIcon} ${styles[`tone-${tone}`]}`} aria-hidden="true">
        {processing ? <Loader2 size={17} className={styles.spin} /> : <Icon size={17} />}
      </span>
      <div className={styles.cardMain}>
        <div className={styles.cardTop}>
          <h2 className={styles.cardTitle}>{notification.title}</h2>
          <time
            className={styles.cardTime}
            dateTime={notification.createdAt}
            title={formatRelativeTime(notification.createdAt)}
          >
            {formatDateTime(notification.createdAt)}
          </time>
        </div>
        {notification.body && <p className={styles.cardBody}>{notification.body}</p>}
        <div className={styles.cardMeta}>
          <span className={`${styles.chip} ${notification.read ? styles.statusRead : styles.statusUnread}`}>
            {notification.read ? 'Read' : 'Unread'}
          </span>
          {typeLabel && <span className={styles.chip}>{typeLabel}</span>}
          {referenceLabel && (
            <span className={styles.chip}>
              {referenceLabel}
              {notification.referenceId && <b>{notification.referenceId}</b>}
            </span>
          )}
          {!referenceLabel && notification.referenceId && (
            <span className={styles.chip}>Ref <b>{notification.referenceId}</b></span>
          )}
        </div>
        {(destination || !notification.read) && (
          <div className={styles.cardActions}>
            {destination && (
              <button
                type="button"
                className={`${styles.actionButton} ${styles.actionPrimary}`}
                onClick={onOpen}
                disabled={disabled}
              >
                {referenceLabel ? `View ${referenceLabel.toLowerCase()}` : 'View details'}
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            )}
            {!notification.read && (
              <button type="button" className={styles.actionButton} onClick={onMarkRead} disabled={disabled}>
                {processing
                  ? <Loader2 size={14} className={styles.spin} aria-hidden="true" />
                  : <Check size={14} aria-hidden="true" />}
                {processing ? 'Updating…' : 'Mark as read'}
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
