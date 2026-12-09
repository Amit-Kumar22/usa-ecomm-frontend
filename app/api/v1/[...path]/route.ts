import type { NextRequest } from 'next/server';

const hopByHopHeaders = [
  'connection',
  'content-encoding',
  'content-length',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'set-cookie',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
];

function configurationError(message: string, status: number): Response {
  return Response.json({ message }, { status });
}

async function proxyApiRequest(request: NextRequest): Promise<Response> {
  const configuredBase = process.env.API_BASE_URL?.trim();
  if (!configuredBase) {
    return configurationError('The API server is not configured.', 503);
  }

  let base: URL;
  try {
    base = new URL(configuredBase);
  } catch {
    return configurationError('The API server origin is invalid.', 500);
  }

  if (
    !['http:', 'https:'].includes(base.protocol)
    || base.username
    || base.password
    || base.pathname !== '/'
    || base.search
    || base.hash
  ) {
    return configurationError('API_BASE_URL must contain only an HTTP(S) origin.', 500);
  }
  if (process.env.NODE_ENV === 'production' && base.protocol !== 'https:') {
    return configurationError('API_BASE_URL must use HTTPS in production.', 500);
  }

  const upstreamUrl = new URL(
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
    base.origin,
  );
  const headers = new Headers(request.headers);
  ['connection', 'content-length', 'cookie', 'host', 'accept-encoding'].forEach((header) => {
    headers.delete(header);
  });
  if (request.nextUrl.pathname.startsWith('/api/v1/auth/')) {
    headers.delete('origin');
  }

  const body = request.method === 'GET' || request.method === 'HEAD'
    ? undefined
    : await request.arrayBuffer();
  const upstreamResponse = await fetch(upstreamUrl, {
    method: request.method,
    headers,
    body,
    cache: 'no-store',
    signal: request.signal,
  });

  const responseHeaders = new Headers(upstreamResponse.headers);
  hopByHopHeaders.forEach((header) => responseHeaders.delete(header));
  responseHeaders.set('cache-control', 'no-store');

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    headers: responseHeaders,
  });
}

export {
  proxyApiRequest as DELETE,
  proxyApiRequest as GET,
  proxyApiRequest as HEAD,
  proxyApiRequest as OPTIONS,
  proxyApiRequest as PATCH,
  proxyApiRequest as POST,
  proxyApiRequest as PUT,
};
