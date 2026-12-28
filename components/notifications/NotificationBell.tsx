'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, Bell, BellOff, CheckCheck, Loader2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useNotificationChanges, useNotifications } from '../../context/NotificationContext';
import { notificationService } from '../../services/notification.service';
import {
  errorMessage,
  errorStatus,
  formatBadgeCount,
  formatDateTime,
  formatRelativeTime,
  humanizeEnum,
  isNotificationPage,
  notificationVisual,
  notificationDestination,
  sortNewestFirst,
} from '../../lib/notifications';
import type { CustomerNotification } from '../../types/notification.types';
import styles from './Notifications.module.css';

export const NOTIFICATIONS_PAGE_PATH = '/account/notifications';

const DROPDOWN_SIZE = 10;
const PANEL_WIDTH = 372;
const PANEL_GAP = 10;
const VIEWPORT_MARGIN = 12;
const MIN_PANEL_HEIGHT = 220;
const MAX_PANEL_HEIGHT = 480;

type Filter = 'all' | 'unread';

export default function NotificationBell() {
  const { accessToken, isAuthenticated, isAdmin, isStaff } = useAuth();
  const { unreadCount, unreadCountError } = useNotifications();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  // Close when the route changes (link clicked, browser back, etc.).
  useEffect(() => { setOpen(false); }, [pathname]);

  const closeDropdown = useCallback((returnFocus?: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  if (!accessToken || !isAuthenticated || isAdmin || isStaff) return null;

  const count = unreadCount ?? 0;
  const label = unreadCount === null
    ? 'Notifications'
    : `Notifications${count ? `, ${count} unread` : ''}`;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`notification-bell-link ${styles.bell}`}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? 'notification-dropdown' : undefined}
        title={unreadCountError || label}
        onClick={() => setOpen((value) => !value)}
      >
        <span className={styles.bellIcon}>
          <Bell size={19} aria-hidden="true" />
          {count > 0 && (
            <span key={count} className={`notification-bell-count ${styles.badge}`} aria-hidden="true">
              {formatBadgeCount(count)}
            </span>
          )}
        </span>
      </button>
      {open && (
        <NotificationDropdown triggerRef={triggerRef} onClose={closeDropdown} />
      )}
    </>
  );
}

interface DropdownProps {
  triggerRef: React.RefObject<HTMLButtonElement>;
  onClose: (returnFocus?: boolean) => void;
}

function NotificationDropdown({ triggerRef, onClose }: DropdownProps) {
  const { accessToken, logout } = useAuth();
  const {
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    markingAll,
  } = useNotifications();
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [style, setStyle] = useState<React.CSSProperties>({ visibility: 'hidden' });
  const [filter, setFilter] = useState<Filter>('all');
  const [items, setItems] = useState<CustomerNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => { setMounted(true); }, []);

  // Fetch the latest notifications each time the dropdown opens or the tab changes.
  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    notificationService
      .list({ unreadOnly: filter === 'unread', page: 0, size: DROPDOWN_SIZE }, accessToken, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        if (!isNotificationPage(response)) throw new Error('The notification service returned an invalid response.');
        setItems(sortNewestFirst(response.content));
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        if (errorStatus(requestError) === 401) {
          logout();
          return;
        }
        setError(errorMessage(requestError, 'Unable to load notifications.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [accessToken, filter, logout, reloadKey]);

  // Stay in sync with reads made elsewhere (e.g. on the notifications page).
  useNotificationChanges((change) => {
    if (change.kind === 'all-read') {
      setReloadKey((key) => key + 1);
      return;
    }
    if (change.kind === 'removed' || (change.kind === 'read' && filter === 'unread')) {
      setItems((current) => current.filter((item) => item.id !== change.id));
      return;
    }
    setItems((current) => current.map((item) => (item.id === change.id ? { ...item, read: true } : item)));
  });

  const position = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(PANEL_WIDTH, viewportWidth - VIEWPORT_MARGIN * 2);
    const left = Math.min(
      Math.max(rect.right + 8 - width, VIEWPORT_MARGIN),
      viewportWidth - VIEWPORT_MARGIN - width,
    );
    const top = rect.bottom + PANEL_GAP;
    const maxHeight = Math.min(
      MAX_PANEL_HEIGHT,
      Math.max(MIN_PANEL_HEIGHT, viewportHeight - top - VIEWPORT_MARGIN),
    );
    setStyle({ top, left, width, maxHeight });
  }, [triggerRef]);

  useLayoutEffect(() => {
    if (!mounted) return;
    position();
    panelRef.current?.focus({ preventScroll: true });
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, { passive: true });
    window.visualViewport?.addEventListener('resize', position);
    return () => {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position);
      window.visualViewport?.removeEventListener('resize', position);
    };
  }, [mounted, position]);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      onClose();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose(true);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, triggerRef]);

  const { refresh: refreshCart } = useCart();
  const openDestination = (notification: CustomerNotification): boolean => {
    const destination = notificationDestination(notification);
    if (!destination) return false;
    if (destination.kind === 'internal') {
      onClose();
      // The backend added a subscription box: show the cart as it is now.
      if (destination.href === '/cart') void refreshCart();
      router.push(destination.href);
    } else {
      window.open(destination.href, '_blank', 'noopener,noreferrer');
    }
    return true;
  };

  const handleItemClick = async (notification: CustomerNotification) => {
    if (processingId || markingAll) return;
    setNotice('');

    if (!notification.read) {
      setProcessingId(notification.id);
      try {
        const outcome = await markNotificationRead(notification.id);
        if (outcome === 'missing') {
          setNotice('This notification is no longer available.');
          return;
        }
      } catch (requestError: unknown) {
        if (errorStatus(requestError) !== 401) {
          setNotice(errorMessage(requestError, 'Unable to mark this notification as read.'));
        }
        return;
      } finally {
        setProcessingId(null);
      }
    }

    if (!openDestination(notification)) {
      // No usable link: show the full details in place instead of navigating.
      setExpandedId((current) => (current === notification.id ? null : notification.id));
    }
  };

  const changeFilter = (next: Filter) => {
    if (next === filter) return;
    setFilter(next);
    setExpandedId(null);
    setNotice('');
  };

  const hasUnread = unreadCount === null ? items.some((item) => !item.read) : unreadCount > 0;

  if (!mounted) return null;

  return createPortal(
    <div
      ref={panelRef}
      id="notification-dropdown"
      className={`storefront-notification-panel ${styles.panel}`}
      role="dialog"
      aria-label="Notifications"
      tabIndex={-1}
      style={style}
    >
      <div className={styles.panelHead}>
        <div className={styles.panelTitle}>
          <h2>Notifications</h2>
          {unreadCount !== null && unreadCount > 0 && (
            <span className={styles.countPill}>
              {unreadCount}<span className={styles.countPillLabel}> unread</span>
            </span>
          )}
        </div>
        <div className={styles.panelHeadActions}>
          <button
            type="button"
            className={styles.textButton}
            onClick={() => void markAllNotificationsRead()}
            disabled={!hasUnread || markingAll}
          >
            {markingAll
              ? <Loader2 size={13} className={styles.spin} aria-hidden="true" />
              : <CheckCheck size={13} aria-hidden="true" />}
            {markingAll ? 'Marking…' : 'Mark all as read'}
          </button>
          <button
            type="button"
            className={styles.panelClose}
            onClick={() => onClose(true)}
            aria-label="Close notifications"
            title="Close"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="Filter notifications">
        {(['all', 'unread'] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            className={`${styles.tab} ${filter === value ? styles.tabActive : ''}`}
            onClick={() => changeFilter(value)}
          >
            {value === 'all' ? 'All' : 'Unread'}
          </button>
        ))}
      </div>

      {notice && <p className={styles.inlineNotice} role="alert">{notice}</p>}

      <div className={styles.panelBody} aria-busy={loading}>
        {loading && items.length === 0 ? (
          <DropdownSkeleton />
        ) : error ? (
          <div className={`${styles.state} ${styles.stateError}`} role="alert">
            <span className={styles.stateIcon}><AlertCircle size={20} aria-hidden="true" /></span>
            <p>{error}</p>
            <button type="button" className={styles.retry} onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className={styles.state}>
            <span className={styles.stateIcon}><BellOff size={20} aria-hidden="true" /></span>
            <p>{filter === 'unread' ? "You're all caught up." : 'No notifications yet.'}</p>
          </div>
        ) : (
          items.map((notification) => (
            <DropdownItem
              key={notification.id}
              notification={notification}
              expanded={expandedId === notification.id}
              processing={processingId === notification.id}
              disabled={Boolean(processingId) || markingAll}
              onClick={() => void handleItemClick(notification)}
            />
          ))
        )}
      </div>

      <div className={styles.panelFoot}>
        <Link href={NOTIFICATIONS_PAGE_PATH} className={styles.viewAll} onClick={() => onClose()}>
          View all notifications
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </div>,
    document.body,
  );
}

function DropdownItem({
  notification,
  expanded,
  processing,
  disabled,
  onClick,
}: {
  notification: CustomerNotification;
  expanded: boolean;
  processing: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const { icon: Icon, tone } = notificationVisual(notification.type, notification.referenceType);
  const typeLabel = humanizeEnum(notification.type);
  const referenceLabel = humanizeEnum(notification.referenceType);

  return (
    <button
      type="button"
      className={[
        styles.item,
        notification.read ? '' : styles.itemUnread,
        expanded ? styles.itemExpanded : '',
      ].join(' ')}
      onClick={onClick}
      disabled={disabled}
      aria-busy={processing}
      aria-expanded={notificationDestination(notification) ? undefined : expanded}
      aria-label={`${notification.read ? '' : 'Unread: '}${notification.title}`}
    >
      <span className={`${styles.typeIcon} ${styles[`tone-${tone}`]}`} aria-hidden="true">
        {processing ? <Loader2 size={16} className={styles.spin} /> : <Icon size={16} />}
      </span>
      <span className={styles.itemCopy}>
        <span className={styles.itemTop}>
          <span className={styles.itemTitle}>{notification.title}</span>
          {notification.read
            ? null
            : <span className={styles.dot} aria-hidden="true" />}
        </span>
        {notification.body && <span className={styles.itemBody}>{notification.body}</span>}
        {expanded && (referenceLabel || notification.referenceId) && (
          <span className={styles.detailLine}>
            {[referenceLabel, notification.referenceId].filter(Boolean).join(' · ')}
          </span>
        )}
        <span className={styles.itemMeta}>
          {typeLabel && <span className={styles.typeTag}>{typeLabel}</span>}
          <time dateTime={notification.createdAt} title={formatDateTime(notification.createdAt)}>
            {expanded ? formatDateTime(notification.createdAt) : formatRelativeTime(notification.createdAt)}
          </time>
          <span>{notification.read ? 'Read' : 'Unread'}</span>
        </span>
      </span>
    </button>
  );
}

function DropdownSkeleton() {
  return (
    <div aria-label="Loading notifications">
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className={styles.skeleton}>
          <span className={styles.skeletonBlock} />
          <span className={styles.skeletonLines}>
            <span className={styles.skeletonLine} />
            <span className={styles.skeletonLine} />
          </span>
        </div>
      ))}
    </div>
  );
}
