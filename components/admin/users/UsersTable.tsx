'use client';

import React from 'react';
import {
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  MinusCircle,
  ShieldCheck,
  Users,
} from 'lucide-react';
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
import type {
  AdminUser,
  AdminUserSortField,
  UserSortDirection,
} from '../../../types/admin-user.types';

const COLUMN_COUNT = 8;

interface UsersTableProps {
  users: AdminUser[];
  loading: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  sortField: AdminUserSortField;
  sortDirection: UserSortDirection;
  permissions: UserPermissions;
  onSort: (field: AdminUserSortField) => void;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (user: AdminUser) => void;
  onManageRoles: (user: AdminUser) => void;
  onBlock: (user: AdminUser) => void;
}

function SortHeader({
  label,
  field,
  activeField,
  direction,
  onSort,
}: {
  label: string;
  field: AdminUserSortField;
  activeField: AdminUserSortField;
  direction: UserSortDirection;
  onSort: (field: AdminUserSortField) => void;
}) {
  const active = activeField === field;
  return (
    <button
      type="button"
      className={`users-sort ${active ? 'is-active' : ''}`}
      onClick={() => onSort(field)}
      aria-label={`Sort by ${label}${active ? `, currently ${direction === 'DESC' ? 'descending' : 'ascending'}` : ''}`}
    >
      {label}
      {active ? (
        direction === 'DESC' ? <ChevronDown size={13} /> : <ChevronUp size={13} />
      ) : (
        <span className="users-sort-idle" aria-hidden="true" />
      )}
    </button>
  );
}

export default function UsersTable({
  users,
  loading,
  page,
  size,
  totalElements,
  totalPages,
  sortField,
  sortDirection,
  permissions,
  onSort,
  onPageChange,
  onSizeChange,
  onView,
  onManageRoles,
  onBlock,
}: UsersTableProps) {
  return (
    <>
      <div className="table-wrap users-table-wrap">
        <table className="data-table users-table">
          <thead>
            <tr>
              <th>
                <SortHeader
                  label="User"
                  field="fullName"
                  activeField={sortField}
                  direction={sortDirection}
                  onSort={onSort}
                />
              </th>
              <th>
                <SortHeader
                  label="Email"
                  field="email"
                  activeField={sortField}
                  direction={sortDirection}
                  onSort={onSort}
                />
              </th>
              <th>Roles</th>
              <th>
                <SortHeader
                  label="Status"
                  field="status"
                  activeField={sortField}
                  direction={sortDirection}
                  onSort={onSort}
                />
              </th>
              <th>Verified</th>
              <th>
                <SortHeader
                  label="Last Login"
                  field="lastLoginAt"
                  activeField={sortField}
                  direction={sortDirection}
                  onSort={onSort}
                />
              </th>
              <th>
                <SortHeader
                  label="Joined"
                  field="createdAt"
                  activeField={sortField}
                  direction={sortDirection}
                  onSort={onSort}
                />
              </th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 7 }).map((_, row) => (
                <tr key={`user-skeleton-${row}`}>
                  {Array.from({ length: COLUMN_COUNT }).map((__, column) => (
                    <td key={column}>
                      <span
                        className="skeleton"
                        style={{
                          width: column === 0 ? 150 : column === 2 ? 110 : 64,
                          height: 11,
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={COLUMN_COUNT}>
                  <div className="payment-empty">
                    <span className="payment-empty-icon"><Users size={22} /></span>
                    <b>No users found</b>
                    <span>Try adjusting your search, status, or role filters.</span>
                  </div>
                </td>
              </tr>
            ) : (
              users.map((user) => {
                const roles = Array.isArray(user.roles) ? user.roles : [];
                const canManageRoles = permissions.canManageRoles
                  && user.status !== 'DELETED'
                  && !roles.includes('SUPER_ADMIN');
                const canBlock = permissions.canBlockUser(user);

                return (
                  <tr key={user.publicId}>
                    <td>
                      <div className="user-cell">
                        <span className="user-avatar" aria-hidden="true">{userInitials(user)}</span>
                        <div className="user-cell-copy">
                          <strong>{userDisplayName(user)}</strong>
                          <span>{user.phone || user.publicId}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="user-email" title={user.email || undefined}>
                        {user.email || '—'}
                      </span>
                    </td>
                    <td>
                      <div className="user-role-chips">
                        {roles.length === 0 ? (
                          <span className="muted">—</span>
                        ) : roles.map((role) => (
                          <span key={role} className={`badge ${userRoleTone(role)}`}>
                            {userRoleLabel(role)}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${userStatusTone(user.status)}`}>
                        {userStatusLabel(user.status)}
                      </span>
                    </td>
                    <td>
                      {user.emailVerified ? (
                        <span className="user-verified is-verified" title="Email verified">
                          <CheckCircle2 size={16} /> Verified
                        </span>
                      ) : (
                        <span className="user-verified" title="Email not verified">
                          <MinusCircle size={16} /> Pending
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="user-date">
                        {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Never'}
                      </span>
                    </td>
                    <td>
                      <span className="user-date">{formatDateShort(user.createdAt)}</span>
                    </td>
                    <td>
                      <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onView(user)}
                          title="View user details"
                          aria-label={`View ${userDisplayName(user)}`}
                        >
                          <Eye size={14} />
                        </button>
                        {canManageRoles && (
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => onManageRoles(user)}
                            title="Manage roles"
                            aria-label={`Manage roles for ${userDisplayName(user)}`}
                          >
                            <ShieldCheck size={14} />
                          </button>
                        )}
                        {canBlock && (
                          <button
                            type="button"
                            className="icon-btn danger"
                            onClick={() => onBlock(user)}
                            title="Block user"
                            aria-label={`Block ${userDisplayName(user)}`}
                          >
                            <Ban size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="payment-pagination users-pagination">
        <div>
          Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b>
          {' '}({totalElements} total user{totalElements === 1 ? '' : 's'})
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select value={size} onChange={(event) => onSizeChange(Number(event.target.value))} aria-label="Rows per page">
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>
          <button
            type="button"
            className="btn ghost small"
            disabled={page <= 0 || loading}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft size={14} /> Prev
          </button>
          <button
            type="button"
            className="btn ghost small"
            disabled={page + 1 >= totalPages || loading}
            onClick={() => onPageChange(page + 1)}
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </>
  );
}
