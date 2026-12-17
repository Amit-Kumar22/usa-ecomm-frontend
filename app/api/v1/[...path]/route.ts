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

  const upstreamUrl = new URL(
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
    base.origin,
  );
  const headers = new Headers(request.headers);
  ['connection', 'content-length', 'cookie', 'host', 'accept-encoding', 'origin', 'referer'].forEach((header) => {
    headers.delete(header);
  });

  const body = request.method === 'GET' || request.method === 'HEAD'
    ? undefined
    : await request.arrayBuffer();
  let upstreamResponse: Response;
  try {
    upstreamResponse = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body,
      cache: 'no-store',
      signal: request.signal,
    });
  } catch {
    return Response.json(
      { message: 'The API server is unreachable.' },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers(upstreamResponse.headers);
  hopByHopHeaders.forEach((header) => responseHeaders.delete(header));
  responseHeaders.set('cache-control', 'no-store');

  // The backend returns absolute URLs on its own (HTTP) origin, e.g. for media.
  // Make them relative so the browser loads them through this site's proxy
  // instead of hitting the backend directly (blocked as mixed content on HTTPS).
  if (responseHeaders.get('content-type')?.includes('json')) {
    const text = (await upstreamResponse.text()).split(base.origin).join('');
    return new Response(text, {
      status: upstreamResponse.status,
      headers: responseHeaders,
    });
  }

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
