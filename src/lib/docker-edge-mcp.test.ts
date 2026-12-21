// @vitest-environment node
import { spawn } from 'node:child_process';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { isBlockedEdgePath } from '../../docker/edge-path.mjs';

const EDGE_SCRIPT = fileURLToPath(new URL('../../docker/edge.mjs', import.meta.url));

type Seen = { method: string; url: string; headers: http.IncomingHttpHeaders; body: string };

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
  let upstream: http.Server | undefined;
  let edge: ReturnType<typeof spawn> | undefined;
  let edgePort = 0;

  beforeAll(async () => {
    const upstreamServer = http.createServer((req, res) => {
      const chunks: Array<Buffer> = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        seen.push({
          method: req.method ?? '',
          url: req.url ?? '',
          headers: req.headers,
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
    await new Promise<void>((resolve, reject) => {
      upstreamServer.once('error', reject);
      upstreamServer.listen(0, '127.0.0.1', resolve);
    });
    upstream = upstreamServer;
    const upstreamAddress = upstreamServer.address();
    const upstreamPort = typeof upstreamAddress === 'object' && upstreamAddress ? upstreamAddress.port : 0;

    // Port 0 lets the OS assign a free port, avoiding the allocate-then-rebind race.
    const child = spawn(process.execPath, [EDGE_SCRIPT], {
      env: {
        ...process.env,
        EDGE_HOST: '127.0.0.1',
        EDGE_PORT: '0',
        UPSTREAM_HOST: '127.0.0.1',
        UPSTREAM_PORT: String(upstreamPort),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    edge = child;

    edgePort = await new Promise<number>((resolve, reject) => {
      let output = '';
      const timer = setTimeout(() => reject(new Error(`edge proxy did not start: ${output}`)), 10_000);
      child.once('error', (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.once('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`edge proxy exited early (${String(code)}): ${output}`));
      });
      child.stdout.on('data', (chunk: Buffer) => {
        output += chunk.toString('utf8');
        const match = /listening on http:\/\/127\.0\.0\.1:(\d+)/.exec(output);
        if (match) {
          clearTimeout(timer);
          resolve(Number(match[1]));
        }
      });
      child.stderr.on('data', (chunk: Buffer) => {
        output += chunk.toString('utf8');
      });
    });

    // Readiness requires the upstream echo, so a foreign listener cannot satisfy it.
    const probe = await request(edgePort, 'GET', '/edge-readiness-probe', { 'x-mcp-enabled': 'true' });
    if (probe.status !== 200 || probe.body !== JSON.stringify({ path: '/edge-readiness-probe' })) {
      throw new Error(`unexpected edge readiness response: ${probe.status} ${probe.body}`);
    }
  }, 20_000);

  beforeEach(() => {
    seen.length = 0;
  });

  afterAll(async () => {
    const child = edge;
    if (child && child.exitCode === null) {
      const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));
      child.kill('SIGTERM');
      await exited;
    }
    const server = upstream;
    if (server?.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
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
    const mcpHeaders = {
      authorization: 'Bearer test-token',
      'mcp-protocol-version': '2026-07-28',
      'mcp-method': 'tools/call',
      'mcp-name': 'get_profile',
    };
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_profile' } });
    const post = await request(
      edgePort,
      'POST',
      '/mcp',
      { ...mcpHeaders, 'content-type': 'application/json', 'x-mcp-enabled': 'true' },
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
    expect(seen[0]).toMatchObject({ headers: mcpHeaders, body });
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
