'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  UserPlus,
  Users as UsersIcon,
} from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import UsersFilters from '../../../components/admin/users/UsersFilters';
import UsersTable from '../../../components/admin/users/UsersTable';
import UserDetailsDrawer from '../../../components/admin/users/UserDetailsDrawer';
import InviteUserModal from '../../../components/admin/users/InviteUserModal';
import BlockUserModal from '../../../components/admin/users/BlockUserModal';
import UnblockUserModal from '../../../components/admin/users/UnblockUserModal';
import ManageRolesModal from '../../../components/admin/users/ManageRolesModal';
import { useAuth } from '../../../context/AuthContext';
import { useAdminUsers, useAdminUserSummary } from '../../../hooks/use-admin-users';
import { getUserPermissions } from '../../../lib/admin-users';
import type { AdminUser } from '../../../types/admin-user.types';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

function UsersInner() {
  const { accessToken, user } = useAuth();
  const permissions = useMemo(() => getUserPermissions(user?.role), [user?.role]);
  const list = useAdminUsers(20);
  const summaryState = useAdminUserSummary();

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [rolesTarget, setRolesTarget] = useState<AdminUser | null>(null);
  const [unblockTarget, setUnblockTarget] = useState<AdminUser | null>(null);
  const [blockTarget, setBlockTarget] = useState<AdminUser | null>(null);
  const [detailRefreshKey, setDetailRefreshKey] = useState(0);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const refreshEverything = useCallback(() => {
    list.refresh();
    summaryState.refresh();
  }, [list, summaryState]);

  const handleResult = useCallback((message: string, ok: boolean) => {
    showToast(ok ? 'success' : 'error', message);
    if (ok) {
      refreshEverything();
      setDetailRefreshKey((key) => key + 1);
    }
  }, [refreshEverything, showToast]);

  const handleBlockResult = useCallback((message: string, ok: boolean) => {
    handleResult(message, ok);
    if (ok) setBlockTarget(null);
  }, [handleResult]);

  const closeUnblock = useCallback(() => setUnblockTarget(null), []);
  const handleUnblockResult = useCallback((message: string, ok: boolean) => {
    handleResult(message, ok);
    if (ok) setUnblockTarget(null);
  }, [handleResult]);

  const handleRolesResult = useCallback((message: string, ok: boolean) => {
    handleResult(message, ok);
    if (ok) setRolesTarget(null);
  }, [handleResult]);

  const summaryCards = [
    { label: 'Total Users', value: summaryState.summary.total, color: 'var(--green-dark)' },
    { label: 'Active', value: summaryState.summary.active, color: 'var(--green)' },
    { label: 'Pending Verification', value: summaryState.summary.pending, color: 'var(--saffron)' },
    { label: 'Blocked', value: summaryState.summary.blocked, color: '#b42318' },
  ];

  return (
    <>
      <div className="users-page-head">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Search accounts, review access, invite staff and keep customer accounts secure.
          </p>
        </div>
        <div className="users-page-actions">
          <button
            type="button"
            className="btn ghost small"
            onClick={refreshEverything}
            disabled={list.loading}
          >
            <RefreshCw size={14} className={list.loading ? 'spin' : undefined} /> Refresh
          </button>
          {permissions.canInvite && (
            <button type="button" className="btn primary small" onClick={() => setInviteOpen(true)}>
              <UserPlus size={14} /> Invite User
            </button>
          )}
        </div>
      </div>

      <div className="kpi-grid users-kpis">
        {summaryCards.map((card) => (
          <div className="kpi-card" key={card.label}>
            <div className="kpi-label">{card.label}</div>
            <div className="kpi-value" style={{ color: card.color }}>
              {summaryState.loading ? (
                <span className="skeleton" style={{ width: 46, height: 24, verticalAlign: 'middle' }} />
              ) : card.value}
            </div>
          </div>
        ))}
      </div>

      {list.error && (
        <div className="auth-error users-error" role="alert">
          <AlertCircle size={16} />
          <span>{list.error}</span>
          <button type="button" className="btn ghost small" onClick={list.refresh}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      <div className="panel users-panel">
        <div className="panel-head">
          <h3>
            <UsersIcon size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            User Directory
          </h3>
          <span className="muted" style={{ fontSize: 13 }}>{list.meta.totalElements} total</span>
        </div>

        <UsersFilters
          values={list.draft}
          onChange={list.setDraft}
          onApply={list.applyFilters}
          onClear={list.clearFilters}
          loading={list.loading}
          sortField={list.sortField}
          sortDirection={list.sortDirection}
          onSortFieldChange={list.setSortField}
          onSortDirectionChange={list.setSortDirection}
        />

        <UsersTable
          users={list.users}
          loading={list.loading}
          page={list.meta.page}
          size={list.meta.size}
          totalElements={list.meta.totalElements}
          totalPages={list.meta.totalPages}
          sortField={list.sortField}
          sortDirection={list.sortDirection}
          permissions={permissions}
          onSort={list.toggleSort}
          onPageChange={list.setPage}
          onSizeChange={list.setSize}
          onView={(selected) => setSelectedUserId(selected.publicId)}
          onManageRoles={(selected) => setRolesTarget(selected)}
          onBlock={(selected) => setBlockTarget(selected)}
          onUnblock={setUnblockTarget}
        />
      </div>

      <UserDetailsDrawer
        userId={selectedUserId}
        token={accessToken}
        refreshKey={detailRefreshKey}
        permissions={permissions}
        onClose={() => setSelectedUserId(null)}
        onManageRoles={(selected) => {
          setRolesTarget(selected);
          setSelectedUserId(null);
        }}
        onBlock={(selected) => {
          setBlockTarget(selected);
          setSelectedUserId(null);
        }}
        onUnblock={(selected) => {
          setUnblockTarget(selected);
          setSelectedUserId(null);
        }}
      />

      <InviteUserModal
        open={inviteOpen}
        token={accessToken}
        onClose={() => setInviteOpen(false)}
        onResult={handleResult}
      />

      <ManageRolesModal
        user={rolesTarget}
        token={accessToken}
        onClose={() => setRolesTarget(null)}
        onResult={handleRolesResult}
      />

      <BlockUserModal
        user={blockTarget}
        token={accessToken}
        onClose={() => setBlockTarget(null)}
        onResult={handleBlockResult}
      />

      <UnblockUserModal user={unblockTarget} token={accessToken} onClose={closeUnblock} onResult={handleUnblockResult} />

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.type === 'success'
            ? <CheckCircle2 size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            : <AlertCircle size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />}
          {toast.message}
        </div>
      )}
    </>
  );
}

export default function AdminUsersPage() {
  return (
    <AdminLayout>
      <UsersInner />
    </AdminLayout>
  );
}
