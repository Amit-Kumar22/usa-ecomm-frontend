import type {
  AdminIssue,
  Issue,
  IssueExchange,
  IssueItem,
  IssuePage,
  IssueStatus,
  IssueType,
} from '../types/issue.types';

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

export function unwrapIssueData(value: unknown): unknown {
  if (isRecord(value) && 'data' in value) return value.data;
  if (isRecord(value) && 'result' in value) return value.result;
  return value;
}

function optionalText(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

/** Missing, null or empty exchange objects all become null so the UI never shows blanks. */
export function normalizeIssueExchange(raw: any): IssueExchange | null {
  if (!isRecord(raw)) return null;
  const exchange: IssueExchange = {
    sku: optionalText(raw.sku),
    variantId: optionalText(raw.variantId),
    variantName: optionalText(raw.variantName),
  };
  return exchange.sku || exchange.variantId || exchange.variantName ? exchange : null;
}

export function normalizeIssueItem(raw: any): IssueItem {
  return {
    exchange: normalizeIssueExchange(raw?.exchange),
    productName: String(raw?.productName ?? ''),
    quantity: Number(raw?.quantity ?? 0),
    sku: String(raw?.sku ?? ''),
    variantId: String(raw?.variantId ?? ''),
    variantName: String(raw?.variantName ?? ''),
  };
}

export function normalizeIssue(raw: any): Issue {
  return {
    createdAt: String(raw?.createdAt ?? ''),
    decidedAt: raw?.decidedAt ? String(raw.decidedAt) : null,
    description: String(raw?.description ?? ''),
    items: Array.isArray(raw?.items) ? raw.items.map(normalizeIssueItem) : [],
    photoIds: Array.isArray(raw?.photoIds) ? raw.photoIds.map((id: unknown) => String(id)) : [],
    publicId: String(raw?.publicId ?? ''),
    resolutionNote: raw?.resolutionNote ? String(raw.resolutionNote) : null,
    status: String(raw?.status ?? 'OPEN') as IssueStatus,
    type: String(raw?.type ?? 'DAMAGED') as IssueType,
  };
}

export function unwrapIssue(raw: unknown): Issue {
  const source = unwrapIssueData(raw) as any;
  return normalizeIssue(source?.issue ?? source);
}

export function normalizeAdminIssue(raw: any): AdminIssue {
  return {
    customerEmail: raw?.customerEmail ? String(raw.customerEmail) : null,
    customerId: raw?.customerId ? String(raw.customerId) : null,
    customerName: raw?.customerName ? String(raw.customerName) : null,
    decidedBy: raw?.decidedBy ? String(raw.decidedBy) : null,
    issue: normalizeIssue(raw?.issue),
    orderId: String(raw?.orderId ?? ''),
    orderNumber: String(raw?.orderNumber ?? ''),
  };
}

export function unwrapAdminIssue(raw: unknown): AdminIssue {
  return normalizeAdminIssue(unwrapIssueData(raw));
}

export function normalizeIssuePage(
  raw: unknown,
  fallbackPage: number,
  fallbackSize: number,
): IssuePage {
  const source = unwrapIssueData(raw) as any;
  return {
    content: Array.isArray(source?.content) ? source.content.map(normalizeAdminIssue) : [],
    page: typeof source?.page === 'number' ? source.page : fallbackPage,
    size: typeof source?.size === 'number' ? source.size : fallbackSize,
    totalElements: typeof source?.totalElements === 'number' ? source.totalElements : 0,
    totalPages: typeof source?.totalPages === 'number' ? source.totalPages : 0,
  };
}

export function normalizeIssueList(raw: unknown): Issue[] {
  const source = unwrapIssueData(raw);
  return Array.isArray(source) ? source.map(normalizeIssue) : [];
}

export function normalizeIssuePhoto(raw: unknown): string {
  const source = unwrapIssueData(raw) as any;
  return String(source?.photoId ?? '');
}
