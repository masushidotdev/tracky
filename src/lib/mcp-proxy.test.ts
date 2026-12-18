// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { isMcpPath, proxyMcpRequest, resolveConvexSiteUrl } from './mcp-proxy';

describe('mcp-proxy (Worker passthrough)', () => {
  test('returns 404 when MCP_ENABLED is unset or false', async () => {
    for (const path of ['/mcp', '/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp']) {
      const req = new Request(`https://www.trytracky.app${path}`, { method: path === '/mcp' ? 'POST' : 'GET' });
      const resUnset = await proxyMcpRequest(req, { envVars: {} });
      const resFalse = await proxyMcpRequest(req, { envVars: { MCP_ENABLED: 'false' } });
      expect(resUnset.status).toBe(404);
      expect(resFalse.status).toBe(404);
    }
  });

  test('refuses non-canonical apex host when APP_PUBLIC_URL is www.*', async () => {
    const req = new Request('https://trytracky.app/mcp', { method: 'POST' });
    const res = await proxyMcpRequest(req, {
      envVars: {
        MCP_ENABLED: 'true',
        APP_PUBLIC_URL: 'www.trytracky.app',
        CONVEX_SITE_URL: 'https://example.convex.site',
      },
    });
    expect(res.status).toBe(404);
  });

  test('forwards only allowlisted headers and preserves WWW-Authenticate on 401', async () => {
    let capturedUrl = '';
    let capturedHeaders = new Headers();
    const fakeFetch: typeof fetch = (input, init) => {
      capturedUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      capturedHeaders = new Headers(init?.headers);
      return Promise.resolve(
        new Response(JSON.stringify({ error: 'unauthorized' }), {
          status: 401,
          headers: {
            'Content-Type': 'application/json',
            'WWW-Authenticate': 'Bearer resource_metadata="https://www.trytracky.app/.well-known/oauth-protected-resource/mcp"',
          },
        }),
      );
    };

    const req = new Request('https://www.trytracky.app/mcp', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer test-token',
        'Content-Type': 'application/json',
        'MCP-Protocol-Version': '2025-11-25',
        Cookie: 'session=should-not-be-forwarded',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
    });

    const res = await proxyMcpRequest(req, {
      envVars: {
        MCP_ENABLED: 'true',
        APP_PUBLIC_URL: 'www.trytracky.app',
        VITE_CONVEX_URL: 'https://happy-otter-123.convex.cloud',
      },
      fetchImpl: fakeFetch,
    });

    expect(capturedUrl).toBe('https://happy-otter-123.convex.site/mcp');
    expect(capturedHeaders.get('authorization')).toBe('Bearer test-token');
    expect(capturedHeaders.get('mcp-protocol-version')).toBe('2025-11-25');
    expect(capturedHeaders.get('cookie')).toBeNull();
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate')).toContain('resource_metadata=');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });

  test('resolves CONVEX_SITE_URL and identifies MCP paths', () => {
    expect(resolveConvexSiteUrl({ CONVEX_SITE_URL: 'https://custom.convex.site/' })).toBe('https://custom.convex.site');
    expect(resolveConvexSiteUrl({ VITE_CONVEX_URL: 'https://abc.convex.cloud' })).toBe('https://abc.convex.site');
    expect(isMcpPath('/mcp')).toBe(true);
    expect(isMcpPath('/.well-known/oauth-protected-resource')).toBe(true);
    expect(isMcpPath('/.well-known/oauth-protected-resource/mcp')).toBe(true);
    expect(isMcpPath('/app')).toBe(false);
  });
});
