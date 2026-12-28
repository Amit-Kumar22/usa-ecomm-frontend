import { normalizeRole } from './authHelpers';
import { humanizeStatus } from './payments';
import type {
  AdminUser,
  AdminUserRole,
  AdminUserSortField,
  AdminUserStatus,
  InviteUserRole,
  ManageableUserRole,
  UserFilterValues,
} from '../types/admin-user.types';

export { formatDateShort, formatDateTime, humanizeStatus, shortId } from './payments';

export const EMPTY_USER_FILTERS: UserFilterValues = {
  q: '',
  status: '',
  role: '',
};

export const USER_STATUS_OPTIONS: { value: AdminUserStatus; label: string }[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PENDING_VERIFICATION', label: 'Pending Verification' },
  { value: 'BLOCKED', label: 'Blocked' },
  { value: 'DELETED', label: 'Deleted' },
];

export const USER_ROLE_OPTIONS: { value: AdminUserRole; label: string }[] = [
  { value: 'CUSTOMER', label: 'Customer' },
  { value: 'ADMIN', label: 'Admin' },
  { value: 'SUPER_ADMIN', label: 'Super Admin' },
  { value: 'WAREHOUSE_STAFF', label: 'Warehouse Staff' },
  { value: 'SUPPORT', label: 'Support' },
];

export const INVITE_ROLE_OPTIONS: { value: InviteUserRole; label: string; description: string }[] = [
  { value: 'ADMIN', label: 'Admin', description: 'Full operational access to the admin panel.' },
  { value: 'WAREHOUSE_STAFF', label: 'Warehouse Staff', description: 'Warehouse app only: pick, pack and ship.' },
  { value: 'SUPPORT', label: 'Support', description: 'Customer care: orders and users (view), problem reports, returns, reviews and questions.' },
];

export const MANAGEABLE_ROLE_OPTIONS: { value: ManageableUserRole; label: string; description: string }[] = [
  { value: 'CUSTOMER', label: 'Customer', description: 'Storefront account with customer-only access.' },
  ...INVITE_ROLE_OPTIONS,
];

export const USER_SORT_OPTIONS: { value: AdminUserSortField; label: string }[] = [
  { value: 'createdAt', label: 'Created Date' },
  { value: 'email', label: 'Email' },
  { value: 'fullName', label: 'Full Name' },
  { value: 'lastLoginAt', label: 'Last Login' },
  { value: 'status', label: 'Status' },
];

const STATUS_LABELS: Record<string, string> = Object.fromEntries(
  USER_STATUS_OPTIONS.map((option) => [option.value, option.label]),
);

const ROLE_LABELS: Record<string, string> = Object.fromEntries(
  USER_ROLE_OPTIONS.map((option) => [option.value, option.label]),
);

const STAFF_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'WAREHOUSE_STAFF', 'SUPPORT']);

export function userStatusLabel(value?: string | null): string {
  if (!value) return '—';
  return STATUS_LABELS[value] ?? humanizeStatus(value);
}

export function userRoleLabel(value?: string | null): string {
  if (!value) return '—';
  return ROLE_LABELS[value] ?? humanizeStatus(value);
}

export function userStatusTone(value?: string | null): 'green' | 'saffron' | 'red' | 'gray' {
  switch (value) {
    case 'ACTIVE':
      return 'green';
    case 'PENDING_VERIFICATION':
      return 'saffron';
    case 'BLOCKED':
      return 'red';
    default:
      return 'gray';
  }
}

export function userRoleTone(value?: string | null): 'green' | 'saffron' | 'red' | 'blue' | 'gray' {
  switch (value) {
    case 'SUPER_ADMIN':
      return 'blue';
    case 'ADMIN':
      return 'green';
    case 'SUPPORT':
      return 'blue';
    case 'WAREHOUSE_STAFF':
      return 'saffron';
    case 'CUSTOMER':
    default:
      return 'gray';
  }
}

export function userDisplayName(user: Pick<AdminUser, 'fullName' | 'email'>): string {
  return user.fullName?.trim() || user.email?.trim() || 'Unnamed user';
}

export function userInitials(user: Pick<AdminUser, 'fullName' | 'email'>): string {
  const name = userDisplayName(user);
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function isStaffUser(user: Pick<AdminUser, 'roles'>): boolean {
  return (user.roles ?? []).some((role) => STAFF_ROLES.has(normalizeRole(role)));
}

export function hasRole(user: Pick<AdminUser, 'roles'>, role: AdminUserRole): boolean {
  return (user.roles ?? []).some((value) => normalizeRole(value) === role);
}

export function validateEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function validatePhone(value: string): boolean {
  if (!value.trim()) return true;
  return /^\+[1-9]\d{7,14}$/.test(value.trim());
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function errorStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error && typeof (error as { status?: unknown }).status === 'number') {
    return (error as { status: number }).status;
  }
  return undefined;
}

export interface UserPermissions {
  canView: boolean;
  canInvite: boolean;
  canManageRoles: boolean;
  canBlockUser: (user: Pick<AdminUser, 'roles' | 'status'>) => boolean;
  canUnblockUser: (user: Pick<AdminUser, 'roles' | 'status'>) => boolean;
}

export function getUserPermissions(role: unknown): UserPermissions {
  const current = normalizeRole(role);
  const isSuperAdmin = current === 'SUPER_ADMIN' || current === 'SUPERADMIN';
  const isAdmin = current === 'ADMIN';
  const isSupport = current === 'SUPPORT';
  const canView = isAdmin || isSuperAdmin || isSupport;

  return {
    canView,
    canInvite: isSuperAdmin,
    canManageRoles: isSuperAdmin,
    canBlockUser: (user) => {
      if (!isAdmin && !isSuperAdmin) return false;
      if (user.status === 'BLOCKED' || user.status === 'DELETED') return false;
      if (hasRole(user, 'SUPER_ADMIN')) return false;
      if (isStaffUser(user)) return isSuperAdmin;
      return isAdmin || isSuperAdmin;
    },
    canUnblockUser: (user) => user.status === 'BLOCKED' && (isSuperAdmin || (isAdmin && !isStaffUser(user))),
  };
}
