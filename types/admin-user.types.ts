export type AdminUserStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'BLOCKED' | 'DELETED';

export type AdminUserRole = 'CUSTOMER' | 'ADMIN' | 'SUPER_ADMIN' | 'WAREHOUSE_STAFF' | 'SUPPORT';

export type InviteUserRole = 'ADMIN' | 'WAREHOUSE_STAFF' | 'SUPPORT';

export type ManageableUserRole = 'CUSTOMER' | 'ADMIN' | 'WAREHOUSE_STAFF' | 'SUPPORT';

export type AdminUserSortField = 'createdAt' | 'email' | 'fullName' | 'lastLoginAt' | 'status';

export type UserSortDirection = 'ASC' | 'DESC';

export interface AdminUser {
  publicId: string;
  email?: string | null;
  fullName?: string | null;
  phone?: string | null;
  status?: AdminUserStatus | null;
  roles?: AdminUserRole[] | null;
  emailVerified?: boolean | null;
  emailVerifiedAt?: string | null;
  hasPassword?: boolean | null;
  googleLinked?: boolean | null;
  marketingOptIn?: boolean | null;
  failedLoginAttempts?: number | null;
  lockedUntil?: string | null;
  lastLoginAt?: string | null;
  blockedReason?: string | null;
  deletedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface UserFilterValues {
  q: string;
  status: AdminUserStatus | '';
  role: AdminUserRole | '';
}

export interface AdminUserListQuery {
  q?: string;
  status?: AdminUserStatus | '';
  role?: AdminUserRole | '';
  page?: number;
  size?: number;
  sort?: string[];
}

export interface CreateStaffUserRequest {
  email: string;
  fullName: string;
  phone?: string;
  roles: InviteUserRole[];
}

export interface BlockUserRequest {
  reason: string;
}

export interface UpdateUserRolesRequest {
  roles: ManageableUserRole[];
}

export interface UserSummaryCounts {
  total: number;
  active: number;
  pending: number;
  blocked: number;
}
