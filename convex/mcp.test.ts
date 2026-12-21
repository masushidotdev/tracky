/// <reference types="vite/client" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import agentTest from '@convex-dev/agent/test';
import rateLimiterTest from '@convex-dev/rate-limiter/test';
import resendTest from '@convex-dev/resend/test';
import workOSAuthKitTest from '@convex-dev/workos-authkit/test';
import { convexTest } from 'convex-test';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { proxyMcpRequest } from '../src/lib/mcp-proxy';
import { internal } from './_generated/api';
import schema from './schema';
import { MCP_PHASE1_TOOL_NAMES, MCP_SERVER_INSTRUCTIONS } from './mcp/tools';
import { clearJwksCacheForTests } from './mcp/verify';
import type { Jwk } from './mcp/verify';

process.env.WORKOS_CLIENT_ID ??= 'client_test';
process.env.WORKOS_API_KEY ??= 'sk_test';
process.env.WORKOS_WEBHOOK_SECRET ??= 'whsec_test';

const ISSUER = 'https://test-authkit.example.authkit.app';
const RESOURCE = 'https://www.trytracky.app/mcp';

const modules = import.meta.glob([
  './_generated/*.js',
  './accountDeletion.ts',
  './accountDeletionActions.ts',
  './accountDeletionBanking.ts',
  './accountDeletionPlanning.ts',
  './analyst/**/*.ts',
  '!./analyst/**/*.test.ts',
  './auth.ts',
  './authProfiles.ts',
  './banking/**/*.ts',
  '!./banking/**/*.test.ts',
  './dataExport.ts',
  './entitlements.ts',
  './forecast/**/*.ts',
  '!./forecast/**/*.test.ts',
  './http.ts',
  './lib/**/*.ts',
  '!./lib/**/*.test.ts',
  './mcp/*.ts',
  '!./mcp/*.test.ts',
  './userSettings.ts',
]);

let keyPair: CryptoKeyPair;
let publicJwk: Jwk;
const originalFetch = globalThis.fetch;

function b64url(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  return Buffer.from(bytes).toString('base64url');
}

async function mintWorkosToken(claims: Record<string, unknown>): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', kid: 'test_kid_1' };
  const payload = {
    iss: ISSUER,
    aud: RESOURCE,
    sub: 'user_a',
    sid: 'app_grant_a',
    client_id: 'client_grok',
    jti: `jti_${Math.random().toString(36).slice(2)}`,
    iat: now,
    auth_time: now,
    exp: now + 300,
    ...claims,
  };
  const h = b64url(JSON.stringify(header));
  const p = b64url(JSON.stringify(payload));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keyPair.privateKey, new TextEncoder().encode(`${h}.${p}`));
  return `${h}.${p}.${b64url(new Uint8Array(sig))}`;
}

function createTestEnv() {
  const t = convexTest(schema, modules);
  workOSAuthKitTest.register(t);
  agentTest.register(t);
  rateLimiterTest.register(t);
  resendTest.register(t);
  return t;
}

async function rpcCall(
  t: ReturnType<typeof createTestEnv>,
  token: string,
  body: unknown,
  extraHeaders: Record<string, string> = {},
) {
  return await t.fetch('/mcp', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  });
}

beforeAll(async () => {
  keyPair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  const exported = (await crypto.subtle.exportKey('jwk', keyPair.publicKey)) as Jwk;
  publicJwk = { kty: 'RSA', kid: 'test_kid_1', alg: 'RS256', use: 'sig', n: exported.n, e: exported.e };

  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url === `${ISSUER}/oauth2/jwks`) {
      return Promise.resolve(
        new Response(JSON.stringify({ keys: [publicJwk] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    }
    return originalFetch(input, init);
  });
});

afterAll(() => {
  vi.unstubAllGlobals();
  delete process.env.MCP_ENABLED;
  delete process.env.WORKOS_AUTHKIT_DOMAIN;
  delete process.env.MCP_RESOURCE_URL;
  delete process.env.MCP_ALLOWED_ORIGINS;
});

beforeEach(() => {
  clearJwksCacheForTests();
  process.env.MCP_ENABLED = 'true';
  process.env.WORKOS_AUTHKIT_DOMAIN = ISSUER;
  process.env.MCP_RESOURCE_URL = RESOURCE;
  process.env.MCP_ALLOWED_ORIGINS = '';
});

describe('MCP Phase 1: flag, metadata, protocol, and security headers', () => {
  test('returns 404 on all MCP and well-known routes when MCP_ENABLED is off', async () => {
    process.env.MCP_ENABLED = 'false';
    const t = createTestEnv();
    expect((await t.fetch('/.well-known/oauth-protected-resource', { method: 'GET' })).status).toBe(404);
    expect((await t.fetch('/.well-known/oauth-protected-resource/mcp', { method: 'GET' })).status).toBe(404);
    expect((await t.fetch('/mcp', { method: 'POST' })).status).toBe(404);

    delete process.env.MCP_ENABLED;
    expect((await t.fetch('/mcp', { method: 'POST' })).status).toBe(404);
  });

  test('serves RFC 9728 metadata on both well-known paths when enabled', async () => {
    const t = createTestEnv();
    for (const path of ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp']) {
      const res = await t.fetch(path, { method: 'GET' });
      expect(res.status).toBe(200);
      const json = (await res.json()) as Record<string, unknown>;
      expect(json).toEqual({
        resource: RESOURCE,
        authorization_servers: [ISSUER],
        bearer_methods_supported: ['header'],
      });
    }
  });

  test('rejects missing bearer, query-string token, and foreign Origin', async () => {
    const t = createTestEnv();
    const unauth = await t.fetch('/mcp', { method: 'POST' });
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get('www-authenticate')).toContain('resource_metadata=');
    expect(unauth.headers.get('cache-control')).toBe('no-store');
    expect(unauth.headers.get('x-content-type-options')).toBe('nosniff');
    expect(unauth.headers.get('access-control-allow-origin')).toBeNull();

    const token = await mintWorkosToken({ sub: 'user_a' });
    const queryTok = await t.fetch(`/mcp?access_token=${token}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
    });
    expect(queryTok.status).toBe(401);

    const foreignOrigin = await rpcCall(
      t,
      token,
      { jsonrpc: '2.0', id: 1, method: 'ping' },
      { Origin: 'https://evil.example' },
    );
    expect(foreignOrigin.status).toBe(403);
  });

  test('initialize advertises the Tracky icons from the configured HTTPS origin', async () => {
    const origin = 'https://budget.example:8443';
    process.env.MCP_RESOURCE_URL = `${origin}/mcp`;
    const token = await mintWorkosToken({ aud: process.env.MCP_RESOURCE_URL });
    const res = await rpcCall(createTestEnv(), token, {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-11-25' },
    });
    expect(await res.json()).toMatchObject({
      result: {
        serverInfo: {
          name: 'tracky',
          title: 'Tracky',
          websiteUrl: origin,
          icons: [
            { src: `${origin}/android-chrome-192x192.png`, mimeType: 'image/png', sizes: ['192x192'] },
            { src: `${origin}/android-chrome-512x512.png`, mimeType: 'image/png', sizes: ['512x512'] },
          ],
        },
      },
    });
  });

  test.each([
    ['2025-06-18', RESOURCE],
    ['2025-11-25', 'http://localhost:3000/mcp'],
  ])('omits icon URLs for %s on %s', async (protocolVersion, resource) => {
    process.env.MCP_RESOURCE_URL = resource;
    const token = await mintWorkosToken({ aud: resource });
    const res = await rpcCall(createTestEnv(), token, {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion },
    });
    const body = await res.json();
    expect(body).toMatchObject({ result: { protocolVersion, serverInfo: { name: 'tracky' } } });
    expect(body).not.toHaveProperty('result.serverInfo.icons');
  });

  test('handles initialize, notifications/initialized, ping, GET/DELETE 405, and unsupported version', async () => {
    const t = createTestEnv();
    const token = await mintWorkosToken({ sub: 'user_a' });

    const initRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-11-25', clientInfo: { name: 'MCP Inspector' } },
    });
    expect(initRes.status).toBe(200);
    expect(initRes.headers.get('mcp-protocol-version')).toBe('2025-11-25');
    const initJson = (await initRes.json()) as { result: { protocolVersion: string; instructions: string } };
    expect(initJson.result.protocolVersion).toBe('2025-11-25');
    expect(initJson.result.instructions).toBe(MCP_SERVER_INSTRUCTIONS);

    const notifRes = await rpcCall(t, token, { jsonrpc: '2.0', method: 'notifications/initialized' });
    expect(notifRes.status).toBe(202);

    const pingRes = await rpcCall(t, token, { jsonrpc: '2.0', id: 2, method: 'ping' });
    expect(pingRes.status).toBe(200);
    expect(await pingRes.json()).toEqual({ jsonrpc: '2.0', id: 2, result: {} });

    const getRes = await t.fetch('/mcp', { method: 'GET', headers: { Authorization: `Bearer ${token}` } });
    expect(getRes.status).toBe(405);

    const badVer = await rpcCall(
      t,
      token,
      { jsonrpc: '2.0', id: 3, method: 'ping' },
      { 'MCP-Protocol-Version': '1999-01-01' },
    );
    expect(badVer.status).toBe(400);
  });
});

const modernMeta = {
  'io.modelcontextprotocol/protocolVersion': '2026-07-28',
  'io.modelcontextprotocol/clientCapabilities': {},
};

function modernHeaders(method: string, name?: string) {
  return {
    'MCP-Protocol-Version': '2026-07-28',
    'Mcp-Method': method,
    ...(name && { 'Mcp-Name': name }),
  };
}

describe('MCP 2026-07-28 stateless requests and legacy compatibility', () => {
  test.each(['2026-07-28', '2025-11-25', '2025-06-18'])(
    'serves the same profile through the Worker and Convex on %s',
    async (version) => {
      const t = createTestEnv();
      const token = await mintWorkosToken({});
      const modern = version === '2026-07-28';
      const method = 'tools/call';
      const name = 'get_profile';
      const params = { name, arguments: {}, ...(modern && { _meta: modernMeta }) };
      const request = new Request(RESOURCE, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          ...(modern ? modernHeaders(method, name) : { 'MCP-Protocol-Version': version }),
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 12, method, params }),
      });
      const res = await proxyMcpRequest(request, {
        envVars: { MCP_ENABLED: 'true', CONVEX_SITE_URL: 'https://test.convex.site' },
        fetchImpl: async (url, init) => {
          expect(url).toBe('https://test.convex.site/mcp');
          return await t.fetch('/mcp', { ...init, body: await new Response(init?.body).text() });
        },
      });
      expect(res.status).toBe(200);
      const response = await res.json();
      expect(response).toMatchObject({ id: 12, result: { isError: false, structuredContent: { plan: 'free' } } });
      if (modern) expect(response).toHaveProperty('result.resultType', 'complete');
      else expect(response).not.toHaveProperty('result.resultType');
    },
  );

  test('discovers the server and lists tools with private, non-cacheable results', async () => {
    const t = createTestEnv();
    const token = await mintWorkosToken({});
    const _meta = {
      ...modernMeta,
      'io.modelcontextprotocol/clientInfo': { name: 'Test assistant', version: '1' },
    };
    for (const method of ['server/discover', 'tools/list']) {
      const body = { jsonrpc: '2.0', id: method, method, params: { _meta } };
      const res = await rpcCall(t, token, body, modernHeaders(method));
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(await res.json()).toMatchObject({
        jsonrpc: '2.0',
        id: method,
        result: {
          resultType: 'complete',
          cacheScope: 'private',
          ttlMs: 0,
          _meta: {
            'io.modelcontextprotocol/serverInfo': {
              name: 'tracky', title: 'Tracky', websiteUrl: 'https://www.trytracky.app',
            },
          },
          ...(method === 'server/discover'
            ? {
                supportedVersions: ['2026-07-28', '2025-11-25', '2025-06-18'],
                instructions: MCP_SERVER_INSTRUCTIONS,
                capabilities: { tools: { listChanged: false } },
              }
            : { tools: expect.arrayContaining([expect.objectContaining({ name: 'get_profile' })]) }),
        },
      });
    }
    const grant = await t.run((ctx) => ctx.db.query('mcpGrants').unique());
    expect(grant?.clientName).toBe('Test assistant');
  });

  test('allows direct calls without discovery and checks revocation on every request', async () => {
    const t = createTestEnv();
    const token = await mintWorkosToken({});
    const params = { _meta: modernMeta, name: 'get_profile', arguments: {} };
    const call = { jsonrpc: '2.0', id: 0, method: 'tools/call', params };
    const headers = modernHeaders(call.method, '=?base64?Z2V0X3Byb2ZpbGU=?=');
    const res = await rpcCall(t, token, call, headers);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      id: 0, result: { resultType: 'complete', isError: false, structuredContent: {} },
    });
    await t.run(async (ctx) => {
      const grant = await ctx.db.query('mcpGrants').unique();
      if (grant) await ctx.db.patch('mcpGrants', grant._id, { revokedAtMs: Date.now() });
    });
    expect((await rpcCall(t, token, call, headers)).status).toBe(401);
    const discover = { jsonrpc: '2.0', id: 1, method: 'server/discover', params: { _meta: modernMeta } };
    expect((await rpcCall(t, token, discover, modernHeaders(discover.method))).status).toBe(401);
  });

  test('rejects conflicting or missing metadata before creating a grant or running a tool', async () => {
    const t = createTestEnv();
    const token = await mintWorkosToken({});
    const params = { _meta: modernMeta, name: 'get_profile' };
    const call = { jsonrpc: '2.0', id: 1, method: 'tools/call', params };
    const valid = modernHeaders(call.method, params.name);
    const invalidHeaders: Array<Record<string, string>> = [
      {},
      { 'MCP-Protocol-Version': '2026-07-28' },
      { ...valid, 'MCP-Protocol-Version': '2025-11-25' },
      modernHeaders('tools/list', params.name),
      modernHeaders(call.method),
      modernHeaders(call.method, 'list_accounts'),
      modernHeaders(call.method, '=?base64?invalid!?='),
    ];
    for (const headers of invalidHeaders) {
      const res = await rpcCall(t, token, call, headers);
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ id: 1, error: { code: -32020 } });
    }
    for (const _meta of [undefined, {}, { ...modernMeta, 'io.modelcontextprotocol/clientCapabilities': [] }]) {
      const res = await rpcCall(t, token, { ...call, params: { ...params, _meta } }, valid);
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ id: 1, error: { code: -32602 } });
    }
    expect(await t.run((ctx) => ctx.db.query('mcpGrants').first())).toBeNull();
    expect(await t.run((ctx) => ctx.db.query('mcpAuditLog').first())).toBeNull();
  });

  test('reports unsupported versions and methods without upgrading initialize clients', async () => {
    const t = createTestEnv();
    const token = await mintWorkosToken({});
    const requested = '2099-01-01';
    const method = 'server/discover';
    const _meta = { ...modernMeta, 'io.modelcontextprotocol/protocolVersion': requested };
    const body = { jsonrpc: '2.0', id: 5, method, params: { _meta } };
    const res = await rpcCall(t, token, body, { ...modernHeaders(method), 'MCP-Protocol-Version': requested });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      id: 5, error: { code: -32022, data: { requested, supported: ['2026-07-28', '2025-11-25', '2025-06-18'] } },
    });
    const unknown = { ...body, method: 'initialize', params: { _meta: modernMeta } };
    const missing = await rpcCall(t, token, unknown, modernHeaders(unknown.method));
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ error: { code: -32601 } });
    const init = await rpcCall(t, token, { ...unknown, params: { protocolVersion: '2026-07-28' } });
    expect(init.headers.get('mcp-protocol-version')).toBe('2025-11-25');
    expect(await init.json()).not.toHaveProperty('result.resultType');
    for (const version of ['2025-11-25', '2025-06-18']) {
      const ping = { jsonrpc: '2.0', id: 6, method: 'ping' };
      const legacy = await rpcCall(t, token, ping, { 'MCP-Protocol-Version': version });
      expect(await legacy.json()).toEqual({ jsonrpc: '2.0', id: 6, result: {} });
    }
  });
});

describe('MCP Phase 1: excluded-surfaces snapshot & tool-name drift', () => {
  test('tools/list exposes ONLY the 7 canonical Phase 1 read-only tools and zero excluded surfaces', async () => {
    const t = createTestEnv();
    const token = await mintWorkosToken({ sub: 'user_a' });

    const res = await rpcCall(t, token, { jsonrpc: '2.0', id: 10, method: 'tools/list' });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      result: { tools: Array<{ name: string; inputSchema: { properties?: Record<string, unknown>; additionalProperties?: boolean } }> };
    };
    const names = body.result.tools.map((tool) => tool.name);

    expect(names).toEqual([
      'list_accounts',
      'get_budget',
      'search_transactions',
      'get_cash_forecast',
      'get_long_term_projection',
      'get_profile',
      'list_categories',
    ]);
    expect(names).toEqual([...MCP_PHASE1_TOOL_NAMES]);

    // Every canonical tool name appears in MCP_SERVER_INSTRUCTIONS (no drift)
    for (const name of names) {
      expect(MCP_SERVER_INSTRUCTIONS).toContain(name);
    }

    // No excluded surface names and no userId input property anywhere
    const forbiddenPattern = /delete|export|bank|telegram|analytics|consent|settings|write|add_manual|assign_to|propose_csv/i;
    for (const tool of body.result.tools) {
      expect(tool.name).not.toMatch(forbiddenPattern);
      expect(tool.inputSchema.additionalProperties).toBe(false);
      expect(Object.keys(tool.inputSchema.properties ?? {})).not.toContain('userId');
    }
  });

  test('rejects unknown keys (including userId) in tool arguments', async () => {
    const t = createTestEnv();
    const token = await mintWorkosToken({ sub: 'user_a' });

    const res = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 11,
      method: 'tools/call',
      params: { name: 'get_profile', arguments: { userId: 'user_b' } },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { result: { isError: boolean; structuredContent: { code: string } } };
    expect(body.result.isError).toBe(true);
    expect(body.result.structuredContent.code).toBe('invalid_arguments');
  });
});

describe('MCP Phase 1: two-user isolation, DTO hygiene, plan gating, revocation, erasure & export', () => {
  test('isolates user A from user B across accounts, categories, transactions, profile, and rejects cross-user IDs', async () => {
    const t = createTestEnv();
    const now = Date.now();

    const seeded = await t.run(async (ctx) => {
      await ctx.db.insert('userProfiles', {
        authUserId: 'user_a',
        email: 'secret-a@example.com',
        name: 'Alice Secret',
        locale: 'it',
        status: 'active',
        createdAtMs: now,
        updatedAtMs: now,
        lastSyncedAtMs: now,
      });
      await ctx.db.insert('userSettings', {
        userId: 'user_a',
        planTier: 'free',
        timeZone: 'Europe/Rome',
        createdAtMs: now,
        updatedAtMs: now,
      });
      await ctx.db.insert('userSettings', {
        userId: 'user_b',
        planTier: 'pro',
        timeZone: 'America/New_York',
        createdAtMs: now,
        updatedAtMs: now,
      });

      const connA = await ctx.db.insert('providerConnections', {
        userId: 'user_a',
        provider: 'manual',
        status: 'active',
        displayName: 'Manual Accounts',
        createdAtMs: now,
        updatedAtMs: now,
      });
      const accA = await ctx.db.insert('financialAccounts', {
        userId: 'user_a',
        providerConnectionId: connA,
        provider: 'manual',
        providerAccountId: 'SECRET_PROVIDER_ACC_A',
        providerAccountHash: 'SECRET_HASH_A',
        name: 'Alice Checking',
        currency: 'EUR',
        status: 'active',
        syncEnabled: false,
        createdAtMs: now,
        updatedAtMs: now,
      });
      await ctx.db.insert('accountBalances', {
        userId: 'user_a',
        accountId: accA,
        providerConnectionId: connA,
        provider: 'manual',
        balanceType: 'CLBD',
        amount: { amountMinor: 123450n, currency: 'EUR' },
        referenceDate: '2026-12-18',
        fetchedAtMs: now,
      });

      const connB = await ctx.db.insert('providerConnections', {
        userId: 'user_b',
        provider: 'manual',
        status: 'active',
        displayName: 'Bob Manual',
        createdAtMs: now,
        updatedAtMs: now,
      });
      const accB = await ctx.db.insert('financialAccounts', {
        userId: 'user_b',
        providerConnectionId: connB,
        provider: 'manual',
        name: 'Bob Secret Vault',
        currency: 'USD',
        status: 'active',
        syncEnabled: false,
        createdAtMs: now,
        updatedAtMs: now,
      });

      const catA = await ctx.db.insert('categories', {
        userId: 'user_a',
        name: 'Groceries',
        kind: 'expense',
        budgetEligible: true,
        archived: false,
        createdAtMs: now,
        updatedAtMs: now,
      });
      const catB = await ctx.db.insert('categories', {
        userId: 'user_b',
        name: 'Bob Private Category',
        kind: 'expense',
        budgetEligible: true,
        archived: false,
        createdAtMs: now,
        updatedAtMs: now,
      });

      await ctx.db.insert('transactions', {
        userId: 'user_a',
        accountId: accA,
        providerConnectionId: connA,
        provider: 'manual',
        dedupeKey: 'manual|tx_a_1',
        bookingDate: '2026-12-17',
        amount: { amountMinor: 1250n, currency: 'EUR' },
        direction: 'DBIT',
        status: 'BOOK',
        description: `Coffee\u202E\u200B${'x'.repeat(200)}`,
        counterpartyName: 'Cafe\u0007Roma',
        remittanceInformation: ['SENSITIVE_REMITTANCE'],
        referenceNumber: 'SENSITIVE_REF',
        note: 'PRIVATE_NOTE_DO_NOT_LEAK',
        categoryId: catA,
        classificationKind: 'expense',
        classificationSource: 'user',
        importedAtMs: now,
        updatedAtMs: now,
      });

      await ctx.db.insert('transactions', {
        userId: 'user_b',
        accountId: accB,
        providerConnectionId: connB,
        provider: 'manual',
        dedupeKey: 'manual|tx_b_1',
        bookingDate: '2026-12-17',
        amount: { amountMinor: 999900n, currency: 'USD' },
        direction: 'DBIT',
        status: 'BOOK',
        description: 'Bob Secret Purchase',
        categoryId: catB,
        classificationKind: 'expense',
        classificationSource: 'user',
        importedAtMs: now,
        updatedAtMs: now,
      });

      return { accA, accB, catA, catB };
    });

    const tokenA = await mintWorkosToken({ sub: 'user_a', sid: 'app_grant_a' });

    // 1. get_profile returns ONLY plan, timeZone, locale (never email/name/userId)
    const profileRes = await rpcCall(t, tokenA, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'get_profile', arguments: {} },
    });
    const profileJson = (await profileRes.json()) as { result: { structuredContent: Record<string, unknown> } };
    expect(profileJson.result.structuredContent).toEqual({
      plan: 'free',
      timeZone: 'Europe/Rome',
      locale: 'it',
    });
    expect(Object.keys(profileJson.result.structuredContent).sort()).toEqual(['locale', 'plan', 'timeZone']);

    // 2. list_accounts returns only User A, decimal string amounts, no provider internals
    const accRes = await rpcCall(t, tokenA, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'list_accounts', arguments: {} },
    });
    const accText = await accRes.text();
    expect(accText).not.toContain('Bob Secret Vault');
    expect(accText).not.toContain('SECRET_PROVIDER_ACC_A');
    expect(accText).not.toContain('SECRET_HASH_A');
    const accJson = JSON.parse(accText) as {
      result: { structuredContent: { accounts: Array<{ name: string; balance: { amountMinor: string; currency: string } }> } };
    };
    expect(accJson.result.structuredContent.accounts).toHaveLength(1);
    expect(accJson.result.structuredContent.accounts[0].balance).toEqual({ amountMinor: '123450', currency: 'EUR' });

    // 3. search_transactions returns only User A, sanitized & truncated, no sensitive fields or cursors
    const txRes = await rpcCall(t, tokenA, {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'search_transactions', arguments: {} },
    });
    const txText = await txRes.text();
    expect(txText).not.toContain('Bob Secret Purchase');
    expect(txText).not.toContain('SENSITIVE_REMITTANCE');
    expect(txText).not.toContain('SENSITIVE_REF');
    expect(txText).not.toContain('PRIVATE_NOTE_DO_NOT_LEAK');
    expect(txText).not.toContain('continueCursor');
    const txJson = JSON.parse(txText) as {
      result: { structuredContent: { rows: Array<{ description: string; counterpartyName: string; amount: { amountMinor: string } }> } };
    };
    expect(txJson.result.structuredContent.rows).toHaveLength(1);
    expect(txJson.result.structuredContent.rows[0].description.length).toBeLessThanOrEqual(140);
    expect(txJson.result.structuredContent.rows[0].description).not.toMatch(/[\u202E\u200B]/);
    expect(txJson.result.structuredContent.rows[0].counterpartyName).toBe('CafeRoma');
    expect(txJson.result.structuredContent.rows[0].amount.amountMinor).toBe('1250');

    // 4. Cross-user accountId / categoryId rejected with generic not_found
    const crossAccRes = await rpcCall(t, tokenA, {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'search_transactions', arguments: { accountId: seeded.accB } },
    });
    const crossAccJson = (await crossAccRes.json()) as { result: { isError: boolean; structuredContent: { code: string } } };
    expect(crossAccJson.result.isError).toBe(true);
    expect(crossAccJson.result.structuredContent.code).toBe('not_found');

    const crossCatRes = await rpcCall(t, tokenA, {
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'search_transactions', arguments: { categoryId: seeded.catB } },
    });
    const crossCatJson = (await crossCatRes.json()) as { result: { isError: boolean; structuredContent: { code: string } } };
    expect(crossCatJson.result.isError).toBe(true);
    expect(crossCatJson.result.structuredContent.code).toBe('not_found');

    // 5. list_categories sees only User A
    const catRes = await rpcCall(t, tokenA, {
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: { name: 'list_categories', arguments: {} },
    });
    const catText = await catRes.text();
    expect(catText).toContain('Groceries');
    expect(catText).not.toContain('Bob Private Category');

    // 6. Plan gating: Free user gets upgrade_required on get_long_term_projection, but succeeds on get_cash_forecast
    const freeProjRes = await rpcCall(t, tokenA, {
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: { name: 'get_long_term_projection', arguments: {} },
    });
    const freeProjJson = (await freeProjRes.json()) as { result: { isError: boolean; structuredContent: { status: string } } };
    expect(freeProjJson.result.isError).toBe(false);
    expect(freeProjJson.result.structuredContent).toEqual({ status: 'upgrade_required' });

    const freeCashRes = await rpcCall(t, tokenA, {
      jsonrpc: '2.0',
      id: 8,
      method: 'tools/call',
      params: { name: 'get_cash_forecast', arguments: {} },
    });
    const freeCashJson = (await freeCashRes.json()) as { result: { isError: boolean; structuredContent: { mode: string } } };
    expect(freeCashJson.result.isError).toBe(false);
    expect(freeCashJson.result.structuredContent.mode).toBe('cycle');

    // Pro user (user_b) is NOT blocked by upgrade_required on get_long_term_projection
    const tokenB = await mintWorkosToken({ sub: 'user_b', sid: 'app_grant_b' });
    const proProjRes = await rpcCall(t, tokenB, {
      jsonrpc: '2.0',
      id: 9,
      method: 'tools/call',
      params: { name: 'get_long_term_projection', arguments: {} },
    });
    const proProjJson = (await proProjRes.json()) as { result: { isError: boolean; structuredContent: { status: string } } };
    expect(proProjJson.result.isError).toBe(false);
    expect(proProjJson.result.structuredContent.status).not.toBe('upgrade_required');

    // 7. Data export includes mcpGrants and mcpAuditLog with no tokens/secrets
    const exportedGrants = await t.query(internal.dataExport.collectExportPage, {
      userId: 'user_a',
      table: 'mcpGrants',
      paginationOpts: { cursor: null, numItems: 50 },
    });
    expect(exportedGrants.page).toHaveLength(1);
    const exportedAudit = await t.query(internal.dataExport.collectExportPage, {
      userId: 'user_a',
      table: 'mcpAuditLog',
      paginationOpts: { cursor: null, numItems: 50 },
    });
    expect(exportedAudit.page.length).toBeGreaterThanOrEqual(5);
    expect(JSON.stringify(exportedAudit.page)).not.toContain('Bearer');

    // 8. Immediate grant revocation -> 401
    await t.run(async (ctx) => {
      const grant = await ctx.db
        .query('mcpGrants')
        .withIndex('by_userId', (q) => q.eq('userId', 'user_a'))
        .unique();
      if (grant) await ctx.db.patch('mcpGrants', grant._id, { revokedAtMs: Date.now() });
    });
    const afterRevoke = await rpcCall(t, tokenA, { jsonrpc: '2.0', id: 10, method: 'ping' });
    expect(afterRevoke.status).toBe(401);

    // 9. Account erasure wipes user_a's mcpGrants & mcpAuditLog while keeping user_b intact
    let done = false;
    while (!done) {
      const step = await t.mutation(internal.accountDeletionPlanning.wipePlanningBatch, {
        userId: 'user_a',
        stage: 'misc',
      });
      done = step.done;
    }
    const remaining = await t.run(async (ctx) => ({
      aGrants: await ctx.db.query('mcpGrants').withIndex('by_userId', (q) => q.eq('userId', 'user_a')).collect(),
      aAudit: await ctx.db.query('mcpAuditLog').withIndex('by_userId', (q) => q.eq('userId', 'user_a')).collect(),
      bGrants: await ctx.db.query('mcpGrants').withIndex('by_userId', (q) => q.eq('userId', 'user_b')).collect(),
    }));
    expect(remaining.aGrants).toHaveLength(0);
    expect(remaining.aAudit).toHaveLength(0);
    expect(remaining.bGrants).toHaveLength(1);

    // 10. Account deletion fence rejects token even for a new sid
    await t.run(async (ctx) => {
      await ctx.db.insert('accountDeletions', {
        userId: 'user_a',
        userHash: 'hash_a',
        status: 'wiping',
        currentStep: 'disconnect',
        requestedAtMs: now,
        updatedAtMs: now,
        attemptCount: 0,
        workosDeleted: false,
      });
    });
    const freshTokenDeletedUser = await mintWorkosToken({ sub: 'user_a', sid: 'app_grant_a_new' });
    const deletedRes = await rpcCall(t, freshTokenDeletedUser, { jsonrpc: '2.0', id: 11, method: 'ping' });
    expect(deletedRes.status).toBe(401);
  });
});

describe('MCP Phase 1: abuse rate limiting', () => {
  test('rate-limited response says "Rate limited, retry later" and never implies business/plan caps', async () => {
    const t = createTestEnv();
    const token = await mintWorkosToken({ sub: 'user_rate', sid: 'app_grant_rate' });

    let limitedBody: { result?: { isError?: boolean; structuredContent?: { code?: string; message?: string } } } | null = null;
    for (let i = 0; i < 65; i += 1) {
      const res = await rpcCall(t, token, {
        jsonrpc: '2.0',
        id: 100 + i,
        method: 'tools/call',
        params: { name: 'get_profile', arguments: {} },
      });
      const json = (await res.json()) as { result?: { isError?: boolean; structuredContent?: { code?: string; message?: string } } };
      if (json.result?.isError && json.result.structuredContent?.code === 'rate_limited') {
        limitedBody = json;
        break;
      }
    }

    expect(limitedBody).not.toBeNull();
    expect(limitedBody?.result?.structuredContent?.message).toBe('Rate limited, retry later');
    expect(limitedBody?.result?.structuredContent?.message?.toLowerCase()).not.toContain('limit reached');
  });
});

describe('MCP Phase 1: architectural invariant', () => {
  test('every Convex function reachable from convex/mcp/tools.ts is an allowlisted *ForUser internal query passing userId', () => {
    const source = readFileSync(join(process.cwd(), 'convex/mcp/tools.ts'), 'utf8');
    const calls = [...source.matchAll(/ctx\.(runQuery|runMutation|runAction)\(\s*([^,]+),\s*\{([\s\S]*?)\}\s*\)/g)];
    expect(calls.length).toBeGreaterThanOrEqual(7);

    const allowedReadQueries = new Set([
      'internal.analyst.queries.accountsOverviewForUser',
      'internal.analyst.queries.userTimeZoneForUser',
      'internal.analyst.queries.planWithProgressForUser',
      'internal.banking.transactions.listTransactionsOffsetPageForUserQuery',
      'internal.banking.planning.getFutureCashflowForUser',
      'internal.banking.planning.getPlanningCashflowViewForUser',
      'internal.forecast.projection.getProjectionForUser',
      'internal.mcp.grants.getProfileForUser',
      'internal.banking.categories.listCategoriesForUser',
      'internal.mcp.proposals.getProposalForUser',
    ]);
    const allowedProposalMutations = new Set([
      'internal.mcp.proposals.createManualAccountProposal',
      'internal.mcp.proposals.createTransactionProposal',
      'internal.mcp.proposals.createAssignmentProposal',
      'internal.mcp.proposals.createCsvImportProposal',
    ]);

    for (const [, kind, rawTarget, argsBlock] of calls) {
      const target = rawTarget.trim();
      if (kind === 'runQuery') {
        expect(allowedReadQueries.has(target)).toBe(true);
      } else if (kind === 'runMutation') {
        // Phase 2: only proposal-creation mutations are reachable from MCP tools — never direct financial writes.
        expect(allowedProposalMutations.has(target)).toBe(true);
      } else {
        throw new Error(`Unexpected Convex call kind in tools.ts: ${kind}`);
      }
      expect(argsBlock).toMatch(/\buserId\b/);
    }
  });
});

describe('MCP Phase 1: Codex review regressions (H1-H4, M3, M4, M7, M11, M12, L1-L6)', () => {
  test('H1 & H2: WorkOS deleted profile is rejected with 401 and recordAuditLog skips insert after deletion', async () => {
    const t = createTestEnv();
    const now = Date.now();
    await t.run(async (ctx) => {
      await ctx.db.insert('userProfiles', {
        authUserId: 'user_deleted_workos',
        status: 'deleted',
        createdAtMs: now,
        updatedAtMs: now,
        lastSyncedAtMs: now,
      });
    });
    const token = await mintWorkosToken({ sub: 'user_deleted_workos', sid: 'app_del' });
    const res = await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'ping' });
    expect(res.status).toBe(401);

    // H2: direct recordAuditLog call after deletion inserts nothing
    await t.mutation(internal.mcp.grants.recordAuditLog, {
      userId: 'user_deleted_workos',
      grantId: 'app_del',
      clientId: 'client_grok',
      tool: 'get_profile',
      outcome: 'ok',
      requestId: 'req_1',
    });
    const rows = await t.run(async (ctx) =>
      ctx.db.query('mcpAuditLog').withIndex('by_userId', (q) => q.eq('userId', 'user_deleted_workos')).collect(),
    );
    expect(rows).toHaveLength(0);
  });

  test('H3: rate-limited unknown 60KB tool name persists bounded unknown_tool and coalesces denials', async () => {
    const t = createTestEnv();
    const token = await mintWorkosToken({ sub: 'user_h3', sid: 'app_h3' });
    for (let i = 0; i < 60; i += 1) {
      await rpcCall(t, token, {
        jsonrpc: '2.0',
        id: i + 1,
        method: 'tools/call',
        params: { name: 'get_profile', arguments: {} },
      });
    }
    const hugeName = 'x'.repeat(50_000);
    await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 999,
      method: 'tools/call',
      params: { name: hugeName, arguments: {} },
    });
    await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 1000,
      method: 'tools/call',
      params: { name: hugeName, arguments: {} },
    });
    const rateLimitedRows = await t.run(async (ctx) => {
      const all = await ctx.db.query('mcpAuditLog').withIndex('by_userId', (q) => q.eq('userId', 'user_h3')).collect();
      return all.filter((r) => r.outcome === 'rate_limited');
    });
    expect(rateLimitedRows).toHaveLength(1);
    expect(rateLimitedRows[0].tool).toBe('unknown_tool');
  });

  test.each(['legacy', 'modern'])('M3: %s response fits 65,536 bytes and marks truncation', async (mode) => {
    const t = createTestEnv();
    const now = Date.now();
    await t.run(async (ctx) => {
      for (let i = 0; i < 200; i += 1) {
        await ctx.db.insert('categories', {
          userId: 'user_m3',
          name: `Category ${String(i).padStart(3, '0')} ${'A'.repeat(45)}`,
          kind: 'expense',
          budgetEligible: true,
          archived: false,
          createdAtMs: now,
          updatedAtMs: now,
        });
      }
    });
    const token = await mintWorkosToken({ sub: 'user_m3', sid: 'app_m3' });
    const modern = mode === 'modern';
    const res = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'list_categories', arguments: { limit: 200 }, ...(modern && { _meta: modernMeta }) },
    }, modern ? modernHeaders('tools/call', 'list_categories') : {});
    const raw = await res.text();
    expect(new TextEncoder().encode(raw).byteLength).toBeLessThanOrEqual(65_536);
    const json = JSON.parse(raw) as { result: { structuredContent: { truncated: boolean } } };
    expect(json.result.structuredContent.truncated).toBe(true);
  });

  // M7 (revised): a token scope claim is an upper bound only when it carries Tracky scopes.
  // WorkOS Connect issues only standard OIDC scopes to CIMD/DCR clients (e.g. ChatGPT),
  // so OIDC-only claims must fall back to the local Path B grant (decision 0028).
  test('M7: token scope claim with only OIDC scopes uses the local Path B grant for tools/call', async () => {
    const t = createTestEnv();
    const token = await mintWorkosToken({ sub: 'user_m7', sid: 'app_m7', scope: 'email openid' });
    const res = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'get_profile', arguments: {} },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { result: { isError?: boolean; structuredContent: { plan: string } } };
    expect(body.result.isError ?? false).toBe(false);
    expect(body.result.structuredContent.plan).toBe('free');
  });

  test('M7: explicit Tracky token scope still acts as an upper bound (tracky:write only denies read)', async () => {
    const t = createTestEnv();
    const token = await mintWorkosToken({ sub: 'user_m7b', sid: 'app_m7b', scope: 'openid tracky:write' });
    const res = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'get_profile', arguments: {} },
    });
    expect(res.status).toBe(403);
    expect(res.headers.get('www-authenticate')).toContain('scope="tracky:read"');
  });

  test('M12: search_transactions never searches private note via any and rejects memo field', async () => {
    const t = createTestEnv();
    const now = Date.now();
    await t.run(async (ctx) => {
      const conn = await ctx.db.insert('providerConnections', {
        userId: 'user_m12',
        provider: 'manual',
        status: 'active',
        displayName: 'Manual',
        createdAtMs: now,
        updatedAtMs: now,
      });
      const acc = await ctx.db.insert('financialAccounts', {
        userId: 'user_m12',
        providerConnectionId: conn,
        provider: 'manual',
        name: 'Cash',
        currency: 'EUR',
        status: 'active',
        syncEnabled: false,
        createdAtMs: now,
        updatedAtMs: now,
      });
      await ctx.db.insert('transactions', {
        userId: 'user_m12',
        accountId: acc,
        providerConnectionId: conn,
        provider: 'manual',
        dedupeKey: 'manual|m12_1',
        bookingDate: '2026-12-17',
        amount: { amountMinor: 500n, currency: 'EUR' },
        direction: 'DBIT',
        status: 'BOOK',
        description: 'Coffee',
        note: 'TOP_SECRET_NOTE_TOKEN',
        classificationKind: 'expense',
        classificationSource: 'user',
        importedAtMs: now,
        updatedAtMs: now,
      });
    });
    const token = await mintWorkosToken({ sub: 'user_m12', sid: 'app_m12' });
    const anyRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'search_transactions', arguments: { textFilters: [{ field: 'any', value: 'TOP_SECRET_NOTE_TOKEN' }] } },
    });
    const anyJson = (await anyRes.json()) as { result: { structuredContent: { rows: Array<unknown> } } };
    expect(anyJson.result.structuredContent.rows).toHaveLength(0);

    const memoRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'search_transactions', arguments: { textFilters: [{ field: 'memo', value: 'TOP_SECRET' }] } },
    });
    const memoJson = (await memoRes.json()) as { result: { isError: boolean; structuredContent: { code: string } } };
    expect(memoJson.result.isError).toBe(true);
    expect(memoJson.result.structuredContent.code).toBe('invalid_arguments');
  });

  test('L1-L4 & L6: protocol, header, date, timezone, and bidi sanitization regressions', async () => {
    const t = createTestEnv();
    const now = Date.now();
    await t.run(async (ctx) => {
      await ctx.db.insert('userSettings', {
        userId: 'user_l4',
        planTier: 'free',
        timeZone: 'Invalid/Timezone',
        createdAtMs: now,
        updatedAtMs: now,
      });
    });
    const token = await mintWorkosToken({ sub: 'user_l4', sid: 'app_l4' });

    // L1: null and float IDs rejected
    expect((await rpcCall(t, token, { jsonrpc: '2.0', id: null, method: 'ping' })).status).toBe(400);
    expect((await rpcCall(t, token, { jsonrpc: '2.0', id: 1.5, method: 'ping' })).status).toBe(400);

    // L3: empty Origin, application/jsonp, empty MCP-Protocol-Version rejected
    expect((await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'ping' }, { Origin: '' })).status).toBe(403);
    expect(
      (await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'ping' }, { 'Content-Type': 'application/jsonp' })).status,
    ).toBe(415);
    expect(
      (await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'ping' }, { 'MCP-Protocol-Version': '' })).status,
    ).toBe(400);

    // L4: invalid calendar dates and periods rejected; invalid stored timeZone resolves to UTC
    const badPeriod = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'get_budget', arguments: { period: '2026-13' } },
    });
    expect(((await badPeriod.json()) as { result: { isError: boolean } }).result.isError).toBe(true);

    const badDate = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'get_cash_forecast', arguments: { horizonDate: '2026-02-31' } },
    });
    expect(((await badDate.json()) as { result: { isError: boolean } }).result.isError).toBe(true);

    const profileRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'get_profile', arguments: {} },
    });
    const profileJson = (await profileRes.json()) as { result: { structuredContent: { timeZone: string } } };
    expect(profileJson.result.structuredContent.timeZone).toBe('UTC');
  });
});
