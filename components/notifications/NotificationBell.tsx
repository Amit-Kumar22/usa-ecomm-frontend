'use client';

import Link from 'next/link';
import { Bell } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';

export default function NotificationBell() {
  const { accessToken, isAuthenticated, isAdmin, isStaff } = useAuth();
  const { unreadCount, unreadCountError } = useNotifications();

  if (!accessToken || !isAuthenticated || isAdmin || isStaff) return null;

  const label = unreadCount === null
    ? 'Notifications'
    : `Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`;

  return (
    <Link
      href="/account/notifications"
      className="notification-bell-link"
      aria-label={label}
      title={unreadCountError || label}
    >
      <Bell size={19} aria-hidden="true" />
      {unreadCount !== null && unreadCount > 0 && (
        <span className="notification-bell-count" aria-hidden="true">
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      )}
    </Link>
  );
}
