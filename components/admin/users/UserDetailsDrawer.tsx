'use client';

import React, { useEffect } from 'react';
import {
  Activity,
  Ban, LockOpen,
  RefreshCw,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { useAdminUserDetail } from '../../../hooks/use-admin-users';
import {
  formatDateShort,
  formatDateTime,
  userDisplayName,
  userInitials,
  userRoleLabel,
  userRoleTone,
  userStatusLabel,
  userStatusTone,
  type UserPermissions,
} from '../../../lib/admin-users';
import type { AdminUser } from '../../../types/admin-user.types';

interface UserDetailsDrawerProps {
  userId: string | null;
  token: string | null;
  refreshKey?: number;
  permissions: UserPermissions;
  onClose: () => void;
  onManageRoles: (user: AdminUser) => void;
  onBlock: (user: AdminUser) => void;
  onUnblock: (user: AdminUser) => void;
}

function Field({ label, children, mono }: { label: string; children?: React.ReactNode; mono?: boolean }) {
  const empty = children === undefined || children === null || children === '';
  return (
    <div className="kv">
      <label>{label}</label>
      <div className={mono ? 'mono' : undefined}>{empty ? '—' : children}</div>
    </div>
  );
}

function BooleanValue({ value }: { value?: boolean | null }) {
  if (value === true) return <span className="badge green">Yes</span>;
  if (value === false) return <span className="badge gray">No</span>;
  return <>—</>;
}

export default function UserDetailsDrawer({
  userId,
  token,
  refreshKey = 0,
  permissions,
  onClose,
  onManageRoles,
  onBlock,
  onUnblock,
}: UserDetailsDrawerProps) {
  const { user, error, reload } = useAdminUserDetail(userId, refreshKey);

  useEffect(() => {
    if (!userId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [userId, onClose]);

  if (!userId) return null;

  const roles = Array.isArray(user?.roles) ? user?.roles ?? [] : [];
  const isSuperAdmin = roles.includes('SUPER_ADMIN');
  const canManageRoles = permissions.canManageRoles
    && user?.status !== 'DELETED'
    && !isSuperAdmin;
  const canBlock = user ? permissions.canBlockUser(user) : false;
  const canUnblock = user ? permissions.canUnblockUser(user) : false;

  return (
    <div className="payment-drawer-backdrop" onClick={onClose}>
      <aside
        className="payment-drawer user-drawer"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="User details"
      >
        <header className="payment-drawer-head user-drawer-head">
          <div className="user-drawer-identity">
            <span className="user-avatar is-large" aria-hidden="true">
              {user ? userInitials(user) : <UserRound size={20} />}
            </span>
            <div className="user-drawer-title">
              <span className="payment-drawer-eyebrow">User Profile</span>
              <h2>{user ? userDisplayName(user) : 'Loading user…'}</h2>
              <div className="user-drawer-meta">
                <span>{user?.email || '—'}</span>
                {user?.phone && <span>{user.phone}</span>}
              </div>
              {user && (
                <div className="payment-drawer-tags">
                  <span className={`badge ${userStatusTone(user.status)}`}>
                    {userStatusLabel(user.status)}
                  </span>
                  {roles.map((role) => (
                    <span key={role} className={`badge ${userRoleTone(role)}`}>
                      {userRoleLabel(role)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          <button type="button" className="payment-drawer-close" onClick={onClose} aria-label="Close details">
            <X size={18} />
          </button>
        </header>

        <div className="payment-drawer-body">
          {error ? (
            <div className="user-drawer-state">
              <p className="auth-error" style={{ textAlign: 'left' }}>{error}</p>
              <button type="button" className="btn ghost small" onClick={reload}>
                <RefreshCw size={14} /> Try Again
              </button>
            </div>
          ) : !user ? (
            <div className="user-drawer-state">
              <span className="skeleton" style={{ width: 200, height: 18 }} />
              <span className="skeleton is-loading" style={{ width: '100%', height: 84 }} />
              <span className="skeleton is-loading" style={{ width: '100%', height: 120 }} />
            </div>
          ) : (
            <>
              {user.status === 'BLOCKED' && (
                <div className="user-alert">
                  <Ban size={18} />
                  <div>
                    <b>Account blocked</b>
                    <span>{user.blockedReason || 'No block reason was recorded.'}</span>
                  </div>
                </div>
              )}

              {user.status === 'DELETED' && (
                <div className="user-alert is-neutral">
                  <Ban size={18} />
                  <div>
                    <b>Account deleted</b>
                    <span>Deleted users are hidden from the default directory view.</span>
                  </div>
                </div>
              )}

              <section className="payment-section">
                <h4><UserRound size={15} /> Basic Information</h4>
                <div className="payment-kv">
                  <Field label="Full Name">{user.fullName}</Field>
                  <Field label="Email">{user.email}</Field>
                  <Field label="Phone">{user.phone}</Field>
                  <Field label="User ID" mono>{user.publicId}</Field>
                  <Field label="Status">
                    <span className={`badge ${userStatusTone(user.status)}`}>{userStatusLabel(user.status)}</span>
                  </Field>
                  <Field label="Roles">
                    <div className="user-role-chips">
                      {roles.length === 0 ? '—' : roles.map((role) => (
                        <span key={role} className={`badge ${userRoleTone(role)}`}>
                          {userRoleLabel(role)}
                        </span>
                      ))}
                    </div>
                  </Field>
                </div>
              </section>

              <section className="payment-section">
                <h4><ShieldCheck size={15} /> Account Security</h4>
                <div className="payment-kv">
                  <Field label="Email Verified"><BooleanValue value={user.emailVerified} /></Field>
                  <Field label="Verified At">{formatDateTime(user.emailVerifiedAt)}</Field>
                  <Field label="Password Set"><BooleanValue value={user.hasPassword} /></Field>
                  <Field label="Google Linked"><BooleanValue value={user.googleLinked} /></Field>
                  <Field label="Failed Login Attempts">{user.failedLoginAttempts ?? 0}</Field>
                  <Field label="Locked Until">{formatDateTime(user.lockedUntil)}</Field>
                  <Field label="Last Login">{formatDateTime(user.lastLoginAt)}</Field>
                  <Field label="Marketing Opt-in"><BooleanValue value={user.marketingOptIn} /></Field>
                </div>
              </section>

              <section className="payment-section">
                <h4><Activity size={15} /> Account Activity</h4>
                <div className="payment-kv">
                  <Field label="Joined">{formatDateShort(user.createdAt)}</Field>
                  <Field label="Last Updated">{formatDateTime(user.updatedAt)}</Field>
                  <Field label="Deleted At">{formatDateTime(user.deletedAt)}</Field>
                  <Field label="Blocked Reason">{user.blockedReason}</Field>
                </div>
              </section>
            </>
          )}
        </div>

        {user && (
          <footer className="payment-drawer-foot">
            <button type="button" className="btn ghost" onClick={onClose}>Close</button>
            {canManageRoles && (
              <button type="button" className="btn ghost" onClick={() => onManageRoles(user)}>
                <ShieldCheck size={15} /> Manage Roles
              </button>
            )}
            {canBlock && (
              <button type="button" className="btn primary users-danger-btn" onClick={() => onBlock(user)}>
                <Ban size={15} /> Block User
              </button>
            )}
            {canUnblock && (
              <button type="button" className="btn primary" onClick={() => onUnblock(user)}>
                <LockOpen size={15} /> Unblock User
              </button>
            )}
          </footer>
        )}
      </aside>
    </div>
  );
}
