import { tokenStorage } from './tokenStorage';
import { normalizeAuthResponse } from './authHelpers';

function validateApiBase(configuredBase: string | undefined, variableName: string) {
  if (!configuredBase) {
    throw new Error(`${variableName} must be configured in the environment.`);
  }

  let base: URL;
  try {
    base = new URL(configuredBase);
  } catch {
    throw new Error(`${variableName} must be a valid origin URL.`);
  }

  if (
    !['http:', 'https:'].includes(base.protocol)
    || base.username
    || base.password
    || base.pathname !== '/'
    || base.search
    || base.hash
  ) {
    throw new Error(`${variableName} must contain only an HTTP(S) origin.`);
  }

  return base.origin;
}

export function getApiBase() {
  return validateApiBase(process.env.API_BASE_URL?.trim(), 'API_BASE_URL');
}

// Optional. When unset, the browser calls same-origin /api/v1/* and the
// Next.js proxy (app/api/v1/[...path]/route.ts) forwards to API_BASE_URL.
function getBrowserApiBase() {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  return configured ? validateApiBase(configured, 'NEXT_PUBLIC_API_BASE_URL') : '';
}

export function buildUrl(path: string) {
  if (path.startsWith('http')) return path;
  const normalizedPath = `${path.startsWith('/') ? '' : '/'}${path}`;
  const base = typeof window === 'undefined' ? getApiBase() : getBrowserApiBase();
  return `${base}${normalizedPath}`;
}

export type ApiError = Error & {
  status?: number;
  data?: unknown;
  details?: string[];
  /** Seconds from the response's Retry-After header (e.g. on 429), when it was valid. */
  retryAfter?: number;
};

/**
 * Parses a Retry-After header: delta-seconds ("30") or an HTTP-date.
 * Returns whole seconds (> 0), or null when the header is missing or invalid.
 */
export function parseRetryAfter(header: string | null | undefined, now: number = Date.now()): number | null {
  if (header == null) return null;
  const value = header.trim();
  if (!value) return null;
  if (/^\d+$/.test(value)) {
    const seconds = Number(value);
    return Number.isSafeInteger(seconds) && seconds > 0 ? seconds : null;
  }
  // Only accept something shaped like an HTTP-date, not any Date.parse-able string.
  if (!/[a-z]/i.test(value)) return null;
  const at = Date.parse(value);
  if (!Number.isFinite(at)) return null;
  const seconds = Math.ceil((at - now) / 1000);
  return seconds > 0 ? seconds : null;
}

/** The Retry-After seconds carried by an API error, or null. */
export function retryAfterSeconds(err: unknown): number | null {
  const value = (err as ApiError | null | undefined)?.retryAfter;
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

export type RefreshResult =
  | { status: 'refreshed'; accessToken: string; raw: unknown }
  /** Another tab already refreshed; its tokens are in storage. */
  | { status: 'superseded'; accessToken: string }
  /** The backend refused the refresh token: the session is over. */
  | { status: 'expired' }
  /** The backend could not be reached; the session may still be valid. */
  | { status: 'unavailable' };

let inFlightRefresh: Promise<RefreshResult> | null = null;
let sessionExpiredListener: (() => void) | null = null;

/** Called when the backend refuses to continue the stored session. */
export function setSessionExpiredListener(listener: (() => void) | null) {
  sessionExpiredListener = listener;
}

async function requestRefresh(): Promise<RefreshResult> {
  const rt = tokenStorage.getRefresh();
  if (!rt) return { status: 'expired' };
  try {
    const res = await fetch(buildUrl('/api/v1/auth/refresh'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: rt }),
      credentials: 'omit',
    });
    // Signed out or refreshed elsewhere while waiting: don't bring the old session back.
    if (tokenStorage.getRefresh() !== rt) {
      const current = tokenStorage.getAccess();
      return current ? { status: 'superseded', accessToken: current } : { status: 'expired' };
    }
    if (res.status === 400 || res.status === 401 || res.status === 403) return { status: 'expired' };
    if (!res.ok) return { status: 'unavailable' };
    const raw: unknown = await res.json();
    const session = normalizeAuthResponse(raw);
    if (!session) return { status: 'unavailable' };
    tokenStorage.set({
      accessToken: session.tokens.accessToken,
      refreshToken: session.tokens.refreshToken ?? undefined,
    });
    return { status: 'refreshed', accessToken: session.tokens.accessToken, raw };
  } catch {
    return { status: 'unavailable' };
  }
}

/**
 * The only place the session is refreshed. Refresh tokens are single use and
 * the backend ends the whole session when one is sent twice, so simultaneous
 * callers share one request, across tabs too where the browser supports locks.
 */
export function refreshStoredSession(): Promise<RefreshResult> {
  if (typeof window === 'undefined') return Promise.resolve({ status: 'unavailable' });
  if (!inFlightRefresh) {
    const before = tokenStorage.getRefresh();
    const run = async (): Promise<RefreshResult> => {
      const access = tokenStorage.getAccess();
      if (access && tokenStorage.getRefresh() !== before) return { status: 'superseded', accessToken: access };
      return requestRefresh();
    };
    const request: Promise<RefreshResult> = navigator.locks
      ? navigator.locks.request('bb-session-refresh', run)
      : run();
    inFlightRefresh = request.finally(() => { inFlightRefresh = null; });
  }
  return inFlightRefresh;
}

async function tryRefreshAccessToken(): Promise<string | null> {
  const result = await refreshStoredSession();
  if (result.status === 'expired') sessionExpiredListener?.();
  return 'accessToken' in result ? result.accessToken : null;
}

/** Sends the request, renewing the access token when the backend rejects it. */
async function fetchWithSession(
  url: string,
  options: RequestInit,
  headers: Record<string, string>,
  token?: string | null,
): Promise<Response> {
  const send = (accessToken?: string | null) => fetch(url, {
    ...options,
    headers: accessToken ? { ...headers, Authorization: `Bearer ${accessToken}` } : headers,
    credentials: 'omit',
  });

  let res = await send(token);
  if (res.status !== 401 || !token) return res;

  // The caller may hold a token that has been refreshed since.
  const stored = tokenStorage.getAccess();
  if (stored && stored !== token) {
    res = await send(stored);
    if (res.status !== 401) return res;
  }
  const renewed = await tryRefreshAccessToken();
  return renewed ? send(renewed) : res;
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

function buildApiError(status: number, data: unknown, headers?: Headers | null): ApiError {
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
  const retryAfter = parseRetryAfter(headers?.get('retry-after'));
  if (retryAfter !== null) err.retryAfter = retryAfter;
  return err;
}

async function parseResponseBody(res: Response): Promise<unknown> {
  let text = await res.text();
  // Server-side calls go straight to the backend; make its absolute URLs
  // relative so rendered pages load media through this site's /media proxy.
  if (typeof window === 'undefined' && text) text = text.split(getApiBase()).join('');
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Like apiFetch, for the few endpoints that also answer through a response header. */
export async function apiFetchWithHeaders<T = unknown>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<{ data: T; headers: Headers }> {
  const url = buildUrl(path);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  const res = await fetchWithSession(url, options, headers, token);

  const data = await parseResponseBody(res);
  if (!res.ok) {
    throw buildApiError(res.status, data, res.headers);
  }
  return { data: data as T, headers: res.headers };
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  return (await apiFetchWithHeaders<T>(path, options, token)).data;
}

export interface ApiFile {
  blob: Blob;
  /** From Content-Disposition, when the server sent (and exposed) one. */
  filename: string | null;
  contentType: string | null;
}

/** Reads the filename from a Content-Disposition header (RFC 6266 / 5987). */
export function filenameFromContentDisposition(header: string | null): string | null {
  if (!header) return null;
  const encoded = /filename\*\s*=\s*([^']*)'[^']*'([^;]+)/i.exec(header);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[2].trim().replace(/^"|"$/g, '')) || null;
    } catch {
      // Fall through to the plain filename parameter.
    }
  }
  const plain = /filename\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([^;]+))/i.exec(header);
  const name = plain ? (plain[1] ?? plain[2] ?? '').replace(/\\(.)/g, '$1').trim() : '';
  // Never let a server-supplied name carry a path.
  return name ? name.split(/[\\/]/).pop() || null : null;
}

/** Like apiFetchBlob, but also returns the server's filename and content type. */
export async function apiFetchFile(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<ApiFile> {
  const url = buildUrl(path);
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };

  const res = await fetchWithSession(url, options, headers, token);

  if (!res.ok) {
    const data = await parseResponseBody(res);
    throw buildApiError(res.status, data, res.headers);
  }
  return {
    blob: await res.blob(),
    filename: filenameFromContentDisposition(res.headers.get('content-disposition')),
    contentType: res.headers.get('content-type'),
  };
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

  const res = await fetchWithSession(url, options, headers, token);

  if (!res.ok) {
    const data = await parseResponseBody(res);
    throw buildApiError(res.status, data, res.headers);
  }
  return res.blob();
}

export async function apiUpload<T = unknown>(path: string, formData: FormData, token?: string | null): Promise<T> {
  const url = buildUrl(path);
  const res = await fetchWithSession(url, { method: 'POST', body: formData }, {}, token);

  const data = await parseResponseBody(res);
  if (!res.ok) {
    throw buildApiError(res.status, data, res.headers);
  }
  return data as T;
}

/** The one XHR response header buildApiError reads, as a Headers object. */
function xhrHeaders(request: XMLHttpRequest): Headers {
  const headers = new Headers();
  const retryAfter = request.getResponseHeader('retry-after');
  if (retryAfter) headers.set('retry-after', retryAfter);
  return headers;
}

export async function apiUploadWithProgress<T = unknown>(
  path: string,
  formData: FormData,
  token: string | null | undefined,
  onProgress: (loaded: number, total: number) => void,
  signal?: AbortSignal,
): Promise<T> {
  const url = buildUrl(path);

  const send = (accessToken?: string | null): Promise<T> => new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    if (signal?.aborted) {
      reject(new DOMException('The upload was cancelled.', 'AbortError'));
      return;
    }
    request.open('POST', url);
    request.responseType = 'text';
    if (accessToken) request.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    const abortRequest = () => request.abort();
    const cleanup = () => signal?.removeEventListener('abort', abortRequest);
    signal?.addEventListener('abort', abortRequest, { once: true });
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded, event.total);
    };
    request.onerror = () => {
      cleanup();
      reject(new Error('The upload could not reach the server.'));
    };
    request.onabort = () => {
      cleanup();
      reject(new DOMException('The upload was cancelled.', 'AbortError'));
    };
    request.onload = async () => {
      cleanup();
      let data: unknown = null;
      if (request.responseText) {
        try {
          data = JSON.parse(request.responseText);
        } catch {
          data = request.responseText;
        }
      }

      if (request.status === 401 && accessToken && !path.includes('/auth/refresh')) {
        const newToken = await tryRefreshAccessToken();
        if (newToken) {
          send(newToken).then(resolve, reject);
          return;
        }
      }

      if (request.status < 200 || request.status >= 300) {
        reject(buildApiError(request.status, data, xhrHeaders(request)));
        return;
      }
      resolve(data as T);
    };
    request.send(formData);
  });

  return send(token);
}
