const MCP_PATHS = new Set([
  '/mcp',
  '/.well-known/oauth-protected-resource',
  '/.well-known/oauth-protected-resource/mcp',
]);

const FORWARDED_REQUEST_HEADERS = [
  'authorization',
  'content-type',
  'accept',
  'mcp-protocol-version',
  'mcp-method',
  'mcp-name',
  'origin',
  'content-length',
] as const;

const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'www-authenticate',
  'mcp-protocol-version',
  'retry-after',
  'allow',
  'cache-control',
  'x-content-type-options',
] as const;

export function isMcpPath(pathname: string): boolean {
  return MCP_PATHS.has(pathname);
}

export function resolveConvexSiteUrl(envVars: Record<string, string | undefined>): string | null {
  const explicit = envVars.CONVEX_SITE_URL?.trim() || envVars.CONVEX_SITE_ORIGIN?.trim();
  if (explicit) {
    return explicit.replace(/\/+$/, '');
  }
  const convexUrl = envVars.VITE_CONVEX_URL?.trim();
  if (!convexUrl) return null;
  const trimmed = convexUrl.replace(/\/+$/, '');
  if (trimmed.endsWith('.convex.cloud')) {
    return trimmed.slice(0, -'.convex.cloud'.length) + '.convex.site';
  }
  return null;
}

function readWorkerEnv(): Record<string, string | undefined> {
  const fromProcess = typeof process !== 'undefined' ? process.env : {};
  const viteConvexUrl =
    typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_CONVEX_URL;
  return {
    ...fromProcess,
    ...(viteConvexUrl && !fromProcess.VITE_CONVEX_URL ? { VITE_CONVEX_URL: viteConvexUrl } : {}),
  };
}

function notFoundResponse(): Response {
  return new Response('Not Found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function isNonCanonicalApexHost(requestUrl: URL, appPublicUrl: string | undefined): boolean {
  const configured = appPublicUrl?.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!configured || !configured.startsWith('www.')) return false;
  const apex = configured.slice(4);
  return requestUrl.host.toLowerCase() === apex;
}

export type ProxyMcpOptions = {
  envVars?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
};

export async function proxyMcpRequest(request: Request, options: ProxyMcpOptions = {}): Promise<Response> {
  const envVars = options.envVars ?? readWorkerEnv();
  if (envVars.MCP_ENABLED !== 'true') {
    return notFoundResponse();
  }

  const requestUrl = new URL(request.url);
  if (!isMcpPath(requestUrl.pathname)) {
    return notFoundResponse();
  }

  if (isNonCanonicalApexHost(requestUrl, envVars.APP_PUBLIC_URL)) {
    return notFoundResponse();
  }

  // Reject query-string tokens at the Worker edge before forwarding upstream (L5).
  if (requestUrl.searchParams.has('access_token') || requestUrl.searchParams.has('token')) {
    return new Response(JSON.stringify({ error: 'invalid_token' }), {
      status: 401,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const upstreamBase = resolveConvexSiteUrl(envVars);
  if (!upstreamBase) {
    return new Response('MCP upstream not configured', {
      status: 503,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  // Drop query strings on these three routes so arbitrary parameters never cross into upstream URLs (L5).
  const upstreamUrl = `${upstreamBase}${requestUrl.pathname}`;
  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) {
      headers.set(name, value);
    }
  }
  // Streamable HTTP intermediaries must pass through mirrored tool parameters.
  request.headers.forEach((value, name) => {
    if (name.startsWith('mcp-param-')) headers.set(name, value);
  });

  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const fetchImpl = options.fetchImpl ?? fetch;

  const upstreamResponse = await fetchImpl(upstreamUrl, {
    method,
    headers,
    body: hasBody ? request.body : undefined,
    redirect: 'manual',
  });

  const responseHeaders = new Headers();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstreamResponse.headers.get(name);
    if (value !== null) {
      responseHeaders.set(name, value);
    }
  }
  responseHeaders.set('Cache-Control', 'no-store');
  responseHeaders.set('X-Content-Type-Options', 'nosniff');

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}
