import { tokenStorage } from './tokenStorage';
import { normalizeAuthResponse } from './authHelpers';

export function getApiBase() {
  return (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://76.13.245.49:8090').replace(/\/$/, '');
}

export function buildUrl(path: string) {
  const base = getApiBase();
  return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? '' : '/'}${path}`;
}

export type ApiError = Error & { status?: number; data?: unknown; details?: string[] };

let inFlightRefresh: Promise<string | null> | null = null;

async function tryRefreshAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  if (inFlightRefresh) return inFlightRefresh;
  const rt = tokenStorage.getRefresh();
  if (!rt) return null;

  inFlightRefresh = (async () => {
    try {
      const res = await fetch(buildUrl('/api/v1/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: rt }),
        credentials: 'omit',
      });
      if (!res.ok) return null;
      const raw = await res.json();
      const session = normalizeAuthResponse(raw);
      if (!session?.tokens.accessToken) return null;
      tokenStorage.set({
        accessToken: session.tokens.accessToken,
        refreshToken: session.tokens.refreshToken ?? undefined,
      });
      return session.tokens.accessToken;
    } catch {
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

export function extractErrorDetails(data: unknown): string[] {
  if (!data || typeof data !== 'object') return [];
  const d = data as Record<string, unknown>;
  const details: string[] = [];

  if (Array.isArray(d.errors)) {
    for (const item of d.errors) {
      if (typeof item === 'string') details.push(item);
      else if (item && typeof item === 'object') {
        const o = item as Record<string, unknown>;
        const field = o.field ? `${String(o.field)}: ` : '';
        const msg = o.defaultMessage ?? o.message ?? o.detail;
        if (typeof msg === 'string') details.push(`${field}${msg}`);
      }
    }
  } else if (d.errors && typeof d.errors === 'object') {
    for (const [field, msg] of Object.entries(d.errors as Record<string, unknown>)) {
      if (typeof msg === 'string') details.push(`${field}: ${msg}`);
      else if (Array.isArray(msg)) details.push(`${field}: ${msg.join(', ')}`);
    }
  }

  if (Array.isArray(d.fieldErrors)) {
    for (const item of d.fieldErrors) {
      if (item && typeof item === 'object') {
        const o = item as Record<string, unknown>;
        const field = o.field ? `${String(o.field)}: ` : '';
        const msg = o.message ?? o.defaultMessage;
        if (typeof msg === 'string') details.push(`${field}${msg}`);
      }
    }
  }

  if (Array.isArray(d.violations)) {
    for (const item of d.violations) {
      if (item && typeof item === 'object') {
        const o = item as Record<string, unknown>;
        const field = o.field ? `${String(o.field)}: ` : '';
        const msg = o.message;
        if (typeof msg === 'string') details.push(`${field}${msg}`);
      }
    }
  }

  return details;
}

function buildApiError(status: number, data: unknown): ApiError {
  const details = extractErrorDetails(data);
  const errorData = (data && typeof data === 'object' ? data : null) as Record<string, unknown> | null;
  let message =
    (typeof errorData?.message === 'string' && errorData.message) ||
    (typeof errorData?.detail === 'string' && errorData.detail) ||
    (typeof errorData?.error === 'string' && errorData.error) ||
    (typeof data === 'string' && data.trim()) ||
    '';

  if (!message && details.length > 0) {
    message = details.join('; ');
  } else if (message && details.length > 0 && !details.every((d) => message.includes(d))) {
    message = `${message} (${details.join('; ')})`;
  }

  if (!message) {
    switch (status) {
      case 400:
        message = 'Invalid request or validation failed (400).';
        break;
      case 401:
        message = 'Authentication required. Please log in again (401).';
        break;
      case 403:
        message = 'Access denied. Your account does not have permission for this action (403).';
        break;
      case 409:
        message = 'The resource changed or the requested action conflicts with its current state (409).';
        break;
      case 404:
        message = 'Requested resource was not found (404).';
        break;
      case 500:
        message = 'Internal server error occurred on the backend (500).';
        break;
      default:
        message = `Request failed (${status})`;
    }
  }

  const err: ApiError = new Error(message);
  err.status = status;
  err.data = data;
  err.details = details;
  return err;
}

async function parseResponseBody(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const url = buildUrl(path);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let res = await fetch(url, { ...options, headers, credentials: 'omit' });
  if (res.status === 401 && token && !path.includes('/auth/refresh')) {
    const newToken = await tryRefreshAccessToken();
    if (newToken) {
      headers['Authorization'] = `Bearer ${newToken}`;
      res = await fetch(url, { ...options, headers, credentials: 'omit' });
    }
  }

  const data = await parseResponseBody(res);
  if (!res.ok) {
    throw buildApiError(res.status, data);
  }
  return data as T;
}

export async function apiFetchBlob(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<Blob> {
  const url = buildUrl(path);
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let res = await fetch(url, { ...options, headers, credentials: 'omit' });
  if (res.status === 401 && token && !path.includes('/auth/refresh')) {
    const newToken = await tryRefreshAccessToken();
    if (newToken) {
      headers['Authorization'] = `Bearer ${newToken}`;
      res = await fetch(url, { ...options, headers, credentials: 'omit' });
    }
  }

  if (!res.ok) {
    const data = await parseResponseBody(res);
    throw buildApiError(res.status, data);
  }
  return res.blob();
}

export async function apiUpload<T = unknown>(path: string, formData: FormData, token?: string | null): Promise<T> {
  const url = buildUrl(path);
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let res = await fetch(url, { method: 'POST', body: formData, headers, credentials: 'omit' });
  if (res.status === 401 && token) {
    const newToken = await tryRefreshAccessToken();
    if (newToken) {
      headers['Authorization'] = `Bearer ${newToken}`;
      res = await fetch(url, { method: 'POST', body: formData, headers, credentials: 'omit' });
    }
  }

  const data = await parseResponseBody(res);
  if (!res.ok) {
    throw buildApiError(res.status, data);
  }
  return data as T;
}
