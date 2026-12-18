// @vitest-environment node
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { isBlockedEdgePath } from '../../docker/edge-path.mjs';

const EDGE_SCRIPT = fileURLToPath(new URL('../../docker/edge.mjs', import.meta.url));

type Seen = { method: string; url: string; authorization?: string; body: string };

async function freePort(): Promise<number> {
  return await new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const address = srv.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

async function request(
  port: number,
  method: string,
  path: string,
  headers: Record<string, string> = {},
  body?: string,
): Promise<{ status: number; body: string; headers: http.IncomingHttpHeaders }> {
  return await new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path, headers }, (res) => {
      const chunks: Array<Buffer> = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () =>
        resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8'), headers: res.headers }),
      );
    });
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

describe('self-host edge proxy (docker/edge.mjs) MCP routing', () => {
  const seen: Array<Seen> = [];
  let upstream: http.Server;
  let edge: ReturnType<typeof spawn>;
  let edgePort = 0;

  beforeAll(async () => {
    upstream = http.createServer((req, res) => {
      const chunks: Array<Buffer> = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        seen.push({
          method: req.method ?? '',
          url: req.url ?? '',
          authorization: typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined,
          body: Buffer.concat(chunks).toString('utf8'),
        });
        // Stand-in for the Worker: MCP disabled -> 404, otherwise echo.
        if (req.headers['x-mcp-enabled'] !== 'true') {
          res.writeHead(404, { 'content-type': 'text/plain' });
          res.end('Not Found');
          return;
        }
        const needsToken = (req.url ?? '').startsWith('/mcp');
        res.writeHead(!needsToken || req.headers.authorization ? 200 : 401, {
          'content-type': 'application/json',
          'www-authenticate': 'Bearer resource_metadata="https://example.test/.well-known/oauth-protected-resource/mcp"',
        });
        res.end(JSON.stringify({ path: req.url }));
      });
    });
    const upstreamPort = await freePort();
    await new Promise<void>((resolve) => upstream.listen(upstreamPort, '127.0.0.1', resolve));

    edgePort = await freePort();
    edge = spawn(process.execPath, [EDGE_SCRIPT], {
      env: {
        ...process.env,
        EDGE_HOST: '127.0.0.1',
        EDGE_PORT: String(edgePort),
        UPSTREAM_HOST: '127.0.0.1',
        UPSTREAM_PORT: String(upstreamPort),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const deadline = Date.now() + 10_000;
    for (;;) {
      try {
        await request(edgePort, 'GET', '/health-probe');
        break;
      } catch (error) {
        if (Date.now() > deadline) throw error;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
  }, 20_000);

  beforeEach(() => {
    seen.length = 0;
  });

  afterAll(async () => {
    edge.kill('SIGTERM');
    await new Promise<void>((resolve) => upstream.close(() => resolve()));
  });

  test('edge path filter never blocks MCP or protected-resource metadata paths', () => {
    for (const path of [
      '/mcp',
      '/mcp?x=1',
      '/.well-known/oauth-protected-resource',
      '/.well-known/oauth-protected-resource/mcp',
    ]) {
      expect(isBlockedEdgePath(path)).toBe(false);
    }
  });

  test('forwards /mcp and both well-known paths to the Worker with method, body, and Authorization intact', async () => {
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    const post = await request(
      edgePort,
      'POST',
      '/mcp',
      { authorization: 'Bearer test-token', 'content-type': 'application/json', 'x-mcp-enabled': 'true' },
      body,
    );
    expect(post.status).toBe(200);
    expect(JSON.parse(post.body)).toEqual({ path: '/mcp' });

    const noToken = await request(edgePort, 'POST', '/mcp', { 'content-type': 'application/json', 'x-mcp-enabled': 'true' }, body);
    expect(noToken.status).toBe(401);
    expect(noToken.headers['www-authenticate']).toContain('resource_metadata=');

    for (const path of ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp']) {
      const res = await request(edgePort, 'GET', path, { 'x-mcp-enabled': 'true' });
      expect(res.status).toBe(200);
      expect(JSON.parse(res.body)).toEqual({ path });
    }

    expect(seen.map((entry) => [entry.method, entry.url])).toEqual([
      ['POST', '/mcp'],
      ['POST', '/mcp'],
      ['GET', '/.well-known/oauth-protected-resource'],
      ['GET', '/.well-known/oauth-protected-resource/mcp'],
    ]);
    expect(seen[0]).toMatchObject({ authorization: 'Bearer test-token', body });
  });

  test('passes the Worker 404 through unchanged when MCP is disabled', async () => {
    for (const [method, path] of [
      ['POST', '/mcp'],
      ['GET', '/.well-known/oauth-protected-resource'],
      ['GET', '/.well-known/oauth-protected-resource/mcp'],
    ] as const) {
      const res = await request(edgePort, method, path);
      expect(res.status).toBe(404);
    }
    expect(seen).toHaveLength(3);
  });

  test('keeps /cdn-cgi/* blocked at the edge, including encoded variants, without reaching the Worker', async () => {
    for (const path of ['/cdn-cgi/', '/cdn-cgi/trace', '/CDN-CGI/local', '/%63dn-cgi/trace', '/foo/../cdn-cgi/x']) {
      const res = await request(edgePort, 'GET', path, { 'x-mcp-enabled': 'true' });
      expect(res.status).toBe(404);
    }
    expect(seen).toHaveLength(0);
  });
});
