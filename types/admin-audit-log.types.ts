/** One entry from GET /api/v1/admin/audit-logs (ADMIN and SUPER_ADMIN). */
export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE';

export interface AuditLog {
  id: string;
  action?: AuditAction | null;
  /** Entity class, e.g. Product, ProductVariant, CustomerOrder, User. */
  entityType?: string | null;
  /** The entity's public id (database id for the few without one). */
  entityId?: string | null;
  actorId?: string | null;
  /** Null if the user no longer exists. */
  actorEmail?: string | null;
  actorRoles?: string | null;
  /** {field: {before, after}}. Secrets arrive masked as ***. */
  changes?: unknown;
  createdAt?: string | null;
  ipAddress?: string | null;
  requestMethod?: string | null;
  requestPath?: string | null;
  traceId?: string | null;
  userAgent?: string | null;
}

export interface AuditLogPage {
  content: AuditLog[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface AuditLogQuery {
  entityType?: string;
  entityId?: string;
  actorId?: string;
  action?: AuditAction;
  /** Inclusive, ISO-8601 date-time. */
  from?: string;
  /** Exclusive, ISO-8601 date-time. */
  to?: string;
  page?: number;
  /** 1 to 100. */
  size?: number;
}
