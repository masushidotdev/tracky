/// <reference types="vite/client" />
import agentTest from '@convex-dev/agent/test';
import rateLimiterTest from '@convex-dev/rate-limiter/test';
import resendTest from '@convex-dev/resend/test';
import workOSAuthKitTest from '@convex-dev/workos-authkit/test';
import { convexTest } from 'convex-test';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { api, components, internal } from './_generated/api';
import { currentDate } from './banking/planActivity';
import { MCP_ALL_TOOL_NAMES, MCP_SERVER_INSTRUCTIONS } from './mcp/tools';
import { clearJwksCacheForTests } from './mcp/verify';
import schema from './schema';
import type { Jwk } from './mcp/verify';

vi.hoisted(() => {
  process.env.WORKOS_CLIENT_ID ??= 'client_test';
  process.env.WORKOS_API_KEY ??= 'sk_test';
  process.env.WORKOS_WEBHOOK_SECRET ??= 'whsec_test';
});

const ISSUER = 'https://test-authkit.example.authkit.app';
const RESOURCE = 'https://www.trytracky.app/mcp';
// UTC: fixture users have no stored time zone, so their local day is the UTC day (avoids a midnight-in-Rome failure).
const TODAY = currentDate('UTC');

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
  const header = { alg: 'RS256', kid: 'test_kid_p4' };
  const payload = {
    iss: ISSUER,
    aud: RESOURCE,
    sub: 'user_a',
    sid: 'grant_p4_a',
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

async function rpcCall(t: ReturnType<typeof createTestEnv>, token: string, body: unknown) {
  return await t.fetch('/mcp', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

async function seedUserFixtures(t: ReturnType<typeof createTestEnv>, userId: string) {
  const timestamp = '2026-12-18T08:00:00.000Z';
  await t.mutation(components.workOSAuthKit.lib.onWebhookEvent, {
    event: {
      id: `evt_${userId}`,
      createdAt: timestamp,
      event: 'user.created',
      data: {
        object: 'user',
        id: userId,
        email: `${userId}@example.com`,
        firstName: 'Test',
        lastName: userId,
        emailVerified: true,
        profilePictureUrl: null,
        lastSignInAt: null,
        externalId: null,
        metadata: {},
        locale: 'en-US',
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    },
  });

  const now = Date.now();
  return await t.run(async (ctx) => {
    const manualConnId = await ctx.db.insert('providerConnections', {
      userId,
      provider: 'manual',
      displayName: 'Manual',
      status: 'active',
      createdAtMs: now,
      updatedAtMs: now,
    });
    const manualAccountId = await ctx.db.insert('financialAccounts', {
      userId,
      providerConnectionId: manualConnId,
      provider: 'manual',
      providerAccountId: `manual_acc_${userId}`,
      providerAccountHash: `hash_manual_${userId}`,
      name: 'Cash Wallet',
      currency: 'EUR',
      status: 'active',
      syncEnabled: false,
      createdAtMs: now,
      updatedAtMs: now,
    });
    await ctx.db.insert('accountBalances', {
      userId,
      accountId: manualAccountId,
      providerConnectionId: manualConnId,
      provider: 'manual',
      balanceType: 'CLBD',
      amount: { amountMinor: 100000n, currency: 'EUR' },
      referenceDate: TODAY,
      fetchedAtMs: now,
    });

    const linkedConnId = await ctx.db.insert('providerConnections', {
      userId,
      provider: 'enableBanking',
      displayName: 'My Bank',
      status: 'active',
      createdAtMs: now,
      updatedAtMs: now,
    });
    const linkedAccountId = await ctx.db.insert('financialAccounts', {
      userId,
      providerConnectionId: linkedConnId,
      provider: 'enableBanking',
      providerAccountId: `eb_acc_${userId}`,
      providerAccountHash: `hash_eb_${userId}`,
      name: 'Linked Checking',
      currency: 'EUR',
      status: 'active',
      syncEnabled: true,
      createdAtMs: now,
      updatedAtMs: now,
    });

    const categoryId = await ctx.db.insert('categories', {
      userId,
      name: 'Groceries',
      kind: 'expense',
      budgetEligible: true,
      archived: false,
      createdAtMs: now,
      updatedAtMs: now,
    });

    return { manualAccountId, linkedAccountId, categoryId };
  });
}

async function enableGrantWrite(t: ReturnType<typeof createTestEnv>, userId: string, token: string) {
  // Touch grant via a read tool so it's registered
  const res = await rpcCall(t, token, {
    jsonrpc: '2.0',
    id: 'init-grant',
    method: 'tools/call',
    params: { name: 'get_profile', arguments: {} },
  });
  expect(res.status).toBe(200);
  const asUser = t.withIdentity({ subject: userId });
  const listed = await asUser.query(api.mcp.manage.listMyMcpGrants, {});
  expect(listed.grants.length).toBeGreaterThan(0);
  await asUser.mutation(api.mcp.manage.setMcpGrantWriteAccess, {
    grantDocId: listed.grants[0].grantDocId,
    enableWrite: true,
  });
}

beforeAll(async () => {
  keyPair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  const jwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  publicJwk = { ...jwk, kty: jwk.kty ?? 'RSA', kid: 'test_kid_p4', alg: 'RS256', use: 'sig' };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url === `${ISSUER}/oauth2/jwks`) {
      return new Response(JSON.stringify({ keys: [publicJwk] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return await originalFetch(input, init);
  });
});

afterAll(() => {
  globalThis.fetch = originalFetch;
});

beforeEach(() => {
  clearJwksCacheForTests();
  process.env.MCP_ENABLED = 'true';
  process.env.MCP_WRITES_ENABLED = 'true';
  process.env.WORKOS_AUTHKIT_DOMAIN = ISSUER;
  process.env.MCP_ALLOWED_ORIGINS = '';
  process.env.MCP_RESOURCE_URL = RESOURCE;
});


const EXCLUDED_SURFACE_PATTERN =
  /delete|erase|export|bank|link|telegram|analytics|consent|settings|privacy|memory|admin|webhook|confirm|undo/i;

const CURSOR_KEY_PATTERN = /cursor/i;

function collectKeys(value: unknown, keys: Array<string> = []): Array<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, keys);
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      keys.push(key);
      collectKeys(child, keys);
    }
  }
  return keys;
}

function collectAmountValues(value: unknown, out: Array<unknown> = []): Array<unknown> {
  if (Array.isArray(value)) {
    for (const item of value) collectAmountValues(item, out);
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (/minor$/i.test(key)) out.push(child);
      collectAmountValues(child, out);
    }
  }
  return out;
}

async function seedPlan(t: ReturnType<typeof createTestEnv>, userId: string, accountId: string) {
  const now = Date.now();
  return await t.run(async (ctx) => {
    const planId = await ctx.db.insert('plans', {
      userId,
      name: 'Main Plan',
      currency: 'EUR',
      startPeriod: TODAY.slice(0, 7),
      accountIds: [accountId as never],
      isDefault: true,
      sortOrder: 0,
      createdAtMs: now,
      updatedAtMs: now,
    });
    const groupId = await ctx.db.insert('planGroups', {
      userId,
      planId,
      name: 'Everyday',
      sortOrder: 0,
      collapsed: false,
      hidden: false,
      createdAtMs: now,
      updatedAtMs: now,
    });
    const bucketId = await ctx.db.insert('planBuckets', {
      userId,
      planId,
      groupId,
      name: 'Groceries',
      sortOrder: 0,
      hidden: false,
      isUnplanned: false,
      createdAtMs: now,
      updatedAtMs: now,
    });
    await ctx.db.insert('planBuckets', {
      userId,
      planId,
      groupId,
      name: 'Unplanned',
      sortOrder: 1,
      hidden: false,
      isUnplanned: true,
      createdAtMs: now,
      updatedAtMs: now,
    });
    return { planId, bucketId };
  });
}

describe('MCP Phase 4: ADR 0028 test plan gaps (wire format, excluded surfaces, Convex auth)', () => {
  test('excluded surfaces: tools/list with writes enabled is exactly the 12 canonical tools, none excluded, no userId input', async () => {
    const t = createTestEnv();
    await seedUserFixtures(t, 'user_a');
    const token = await mintWorkosToken({ sub: 'user_a' });

    const res = await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'tools/list' });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      result: { tools: Array<{ name: string; inputSchema: { properties?: Record<string, unknown>; additionalProperties?: boolean } }> };
    };
    const tools = body.result.tools;

    expect(tools.map((tool) => tool.name)).toMatchInlineSnapshot(`
      [
        "list_accounts",
        "get_budget",
        "search_transactions",
        "get_cash_forecast",
        "get_long_term_projection",
        "get_profile",
        "list_categories",
        "create_manual_account",
        "add_manual_transaction",
        "assign_to_category",
        "get_proposal",
        "propose_csv_import",
      ]
    `);
    expect(tools.map((tool) => tool.name)).toEqual([...MCP_ALL_TOOL_NAMES]);
    for (const tool of tools) {
      expect(tool.name).not.toMatch(EXCLUDED_SURFACE_PATTERN);
      expect(tool.inputSchema.additionalProperties).toBe(false);
      expect(collectKeys(tool.inputSchema)).not.toContain('userId');
      expect(MCP_SERVER_INSTRUCTIONS).toContain(tool.name);
    }
  });

  test('excluded surfaces: calling excluded function names as tools never executes and returns a bounded error', async () => {
    const t = createTestEnv();
    await seedUserFixtures(t, 'user_a');
    const token = await mintWorkosToken({ sub: 'user_a' });
    for (const name of [
      'delete_account',
      'deleteAccount',
      'export_data',
      'unlink_bank',
      'undo_import',
      'confirm_proposal',
      'update_settings',
    ]) {
      const res = await rpcCall(t, token, {
        jsonrpc: '2.0',
        id: name,
        method: 'tools/call',
        params: { name, arguments: {} },
      });
      const text = await res.text();
      expect(res.status).toBe(200);
      const json = JSON.parse(text) as { error?: { code: number; message: string } };
      expect(json.error?.code).toBe(-32602);
      expect(json.error?.message).toBe('Unknown tool');
      const audited = await t.run(async (ctx) =>
        ctx.db
          .query('mcpAuditLog')
          .withIndex('by_userId_and_grantId_and_createdAtMs', (q) => q.eq('userId', 'user_a'))
          .order('desc')
          .first(),
      );
      expect(audited).toMatchObject({ tool: 'unknown_tool', outcome: 'invalid' });
      expect(new TextEncoder().encode(text).byteLength).toBeLessThanOrEqual(65_536);
    }
  });

  test('Convex auth: MCP tokens are issued by the AuthKit domain, which convex/auth.config.ts never trusts', async () => {
    vi.resetModules();
    const { default: authConfig } = await import('./auth.config');
    const issuers = authConfig.providers.map((provider) => ('issuer' in provider ? provider.issuer : ''));
    expect(issuers.length).toBeGreaterThan(0);
    for (const issuer of issuers) {
      expect(issuer.startsWith('https://api.workos.com/')).toBe(true);
    }
    expect(issuers).not.toContain(ISSUER);
    expect(issuers.some((issuer) => issuer.includes('authkit.app'))).toBe(false);
  });

  test('wire format: every tool result serializes as JSON, money is decimal strings, no cursor keys, under 64 KB', async () => {
    const t = createTestEnv();
    const { manualAccountId, categoryId } = await seedUserFixtures(t, 'user_a');
    const { bucketId } = await seedPlan(t, 'user_a', String(manualAccountId));
    await t.run(async (ctx) => {
      const account = await ctx.db.get('financialAccounts', manualAccountId);
      if (!account?.providerConnectionId) throw new Error('missing seeded account');
      const now = Date.now();
      await ctx.db.insert('transactions', {
        userId: 'user_a',
        accountId: manualAccountId,
        providerConnectionId: account.providerConnectionId,
        provider: 'manual',
        dedupeKey: 'manual|p4-wire-seed',
        status: 'BOOK',
        direction: 'DBIT',
        amount: { amountMinor: 1234n, currency: 'EUR' },
        bookingDate: TODAY,
        description: 'Seeded wire-format row',
        classificationKind: 'expense',
        classificationSource: 'user',
        importedAtMs: now,
        updatedAtMs: now,
      });
    });
    const token = await mintWorkosToken({ sub: 'user_a' });
    await enableGrantWrite(t, 'user_a', token);

    const period = TODAY.slice(0, 7);
    const calls: Array<{ name: string; args: Record<string, unknown> }> = [
      { name: 'list_accounts', args: {} },
      { name: 'get_budget', args: {} },
      { name: 'search_transactions', args: { limit: 50 } },
      { name: 'get_cash_forecast', args: {} },
      { name: 'get_long_term_projection', args: {} },
      { name: 'get_profile', args: {} },
      { name: 'list_categories', args: {} },
      {
        name: 'create_manual_account',
        args: {
          idempotencyKey: 'p4-wire-account-0001',
          name: 'Wire Test Wallet',
          accountType: 'CASH',
          currency: 'EUR',
          initialBalanceMinor: '5000',
        },
      },
      {
        name: 'add_manual_transaction',
        args: {
          idempotencyKey: 'p4-wire-manual-0001',
          accountId: String(manualAccountId),
          direction: 'DBIT',
          amountMinor: '1250',
          currency: 'EUR',
          bookingDate: TODAY,
          description: 'Coffee',
          categoryId: String(categoryId),
        },
      },
      {
        name: 'assign_to_category',
        args: {
          idempotencyKey: 'p4-wire-assign-0001',
          bucketId: String(bucketId),
          period,
          amountMinor: '30000',
          currency: 'EUR',
        },
      },
      {
        name: 'propose_csv_import',
        args: {
          idempotencyKey: 'p4-wire-csv-000001',
          accountId: String(manualAccountId),
          sourceName: 'statement.csv',
          rows: [
            { bookingDate: TODAY, direction: 'DBIT', amountMinor: '450', currency: 'EUR', description: 'Corner Cafe' },
            { bookingDate: TODAY, direction: 'CRDT', amountMinor: '100000', currency: 'EUR', description: 'Salary' },
          ],
        },
      },
    ];

    const proposalIds: Array<string> = [];
    const succeeded: Array<string> = [];
    let id = 100;
    const check = async (name: string, args: Record<string, unknown>) => {
      const res = await rpcCall(t, token, {
        jsonrpc: '2.0',
        id: id++,
        method: 'tools/call',
        params: { name, arguments: args },
      });
      expect(res.status).toBe(200);
      const raw = await res.text();
      expect(new TextEncoder().encode(raw).byteLength).toBeLessThanOrEqual(65_536);
      expect(raw).not.toMatch(/\d+n\b/);
      const json = JSON.parse(raw) as {
        result?: { isError?: boolean; structuredContent?: Record<string, unknown> };
      };
      expect(json.result).toBeDefined();
      expect(collectKeys(json).filter((key) => CURSOR_KEY_PATTERN.test(key))).toEqual([]);
      for (const amount of collectAmountValues(json)) {
        if (amount !== null) {
          expect(typeof amount).toBe('string');
          expect(amount).toMatch(/^-?\d+$/);
        }
      }
      if (json.result?.isError !== true) succeeded.push(name);
      const proposalId = json.result?.structuredContent?.proposalId;
      if (typeof proposalId === 'string') proposalIds.push(proposalId);
      return json;
    };

    for (const call of calls) {
      await check(call.name, call.args);
    }
    expect(proposalIds).toHaveLength(4);
    await check('get_proposal', { proposalId: proposalIds[0] });

    // Populated monetary fields were actually exercised (not only empty lists).
    const searchJson = await check('search_transactions', { limit: 50 });
    const searchAmounts = collectAmountValues(searchJson);
    expect(searchAmounts.length).toBeGreaterThan(0);
    expect(searchAmounts).toContain('1234');
    const accountsJson = await check('list_accounts', {});
    expect(collectAmountValues(accountsJson).length).toBeGreaterThan(0);
    const budgetJson = await check('get_budget', {});
    expect(collectAmountValues(budgetJson).length).toBeGreaterThan(0);

    // Every one of the 11 tools ran successfully at least once (not just an error envelope).
    expect([...new Set(succeeded)].sort()).toEqual([...MCP_ALL_TOOL_NAMES].sort());
  });
});

describe('MCP Phase 4: proposal visibility is scoped to the originating grant', () => {
  test('a second grant of the same user cannot read or replay another grant proposal', async () => {
    const t = createTestEnv();
    const { manualAccountId } = await seedUserFixtures(t, 'user_a');
    const tokenA = await mintWorkosToken({ sub: 'user_a', sid: 'grant_p4_first', client_id: 'client_grok' });
    await enableGrantWrite(t, 'user_a', tokenA);
    const asA = t.withIdentity({ subject: 'user_a' });

    const args = {
      idempotencyKey: 'p4-grant-scope-0001',
      accountId: String(manualAccountId),
      direction: 'DBIT',
      amountMinor: '1250',
      currency: 'EUR',
      bookingDate: TODAY,
      description: 'Coffee',
    };
    const created = await rpcCall(t, tokenA, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'add_manual_transaction', arguments: args },
    });
    const createdJson = (await created.json()) as {
      result: { isError?: boolean; structuredContent: { proposalId: string } };
    };
    expect(createdJson.result.isError).not.toBe(true);
    const proposalId = createdJson.result.structuredContent.proposalId;

    const own = await rpcCall(t, tokenA, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'get_proposal', arguments: { proposalId } },
    });
    const ownJson = (await own.json()) as { result: { isError?: boolean; structuredContent: { status: string } } };
    expect(ownJson.result.isError).not.toBe(true);
    expect(ownJson.result.structuredContent.status).toBe('pending');

    const tokenB = await mintWorkosToken({ sub: 'user_a', sid: 'grant_p4_second', client_id: 'client_muse' });
    const touch = await rpcCall(t, tokenB, {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'get_profile', arguments: {} },
    });
    expect(touch.status).toBe(200);
    const grants = await asA.query(api.mcp.manage.listMyMcpGrants, {});
    expect(grants.grants).toHaveLength(2);
    for (const grant of grants.grants) {
      await asA.mutation(api.mcp.manage.setMcpGrantWriteAccess, { grantDocId: grant.grantDocId, enableWrite: true });
    }

    const other = await rpcCall(t, tokenB, {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'get_proposal', arguments: { proposalId } },
    });
    const otherText = await other.text();
    const otherJson = JSON.parse(otherText) as { result: { isError?: boolean; structuredContent: { code?: string } } };
    expect(otherJson.result.isError).toBe(true);
    expect(otherJson.result.structuredContent.code).toBe('not_found');
    expect(otherText).not.toContain('approvalUrl');
    expect(otherText).not.toContain('Coffee');

    const replay = await rpcCall(t, tokenB, {
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'add_manual_transaction', arguments: args },
    });
    const replayText = await replay.text();
    const replayJson = JSON.parse(replayText) as { result: { isError?: boolean; structuredContent: { code?: string } } };
    expect(replayJson.result.isError).toBe(true);
    expect(replayJson.result.structuredContent.code).toBe('idempotency_conflict');
    expect(replayText).not.toContain(proposalId);

    const sameGrantReplay = await rpcCall(t, tokenA, {
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: { name: 'add_manual_transaction', arguments: args },
    });
    const sameJson = (await sameGrantReplay.json()) as {
      result: { isError?: boolean; structuredContent: { proposalId?: string; replayed?: boolean } };
    };
    expect(sameJson.result.isError).not.toBe(true);
    expect(sameJson.result.structuredContent.proposalId).toBe(proposalId);
  });
});
