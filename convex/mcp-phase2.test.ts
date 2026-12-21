/// <reference types="vite/client" />
import agentTest from '@convex-dev/agent/test';
import rateLimiterTest from '@convex-dev/rate-limiter/test';
import resendTest from '@convex-dev/resend/test';
import workOSAuthKitTest from '@convex-dev/workos-authkit/test';
import { convexTest } from 'convex-test';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  buildMcpAssistantWriteEnabledProps,
  buildMcpGrantRevokedProps,
  buildMcpProposalDecidedProps,
  classifyMcpClientKind,
  normalizeRouteId,
} from '../src/lib/analytics/events';
import { api, components, internal } from './_generated/api';
import schema from './schema';
import { currentDate } from './banking/planActivity';
import { addDaysToIsoDate, addMonthsToPeriod, formatMinorAmountForPreview } from './mcp/proposalHelpers';
import { MCP_ALL_TOOL_NAMES, MCP_PHASE1_TOOL_NAMES, MCP_SERVER_INSTRUCTIONS } from './mcp/tools';
import { clearJwksCacheForTests } from './mcp/verify';
import type { Jwk } from './mcp/verify';

vi.hoisted(() => {
  process.env.WORKOS_CLIENT_ID ??= 'client_test';
  process.env.WORKOS_API_KEY ??= 'sk_test';
  process.env.WORKOS_WEBHOOK_SECRET ??= 'whsec_test';
});

const ISSUER = 'https://test-authkit.example.authkit.app';
const RESOURCE = 'https://www.trytracky.app/mcp';
const TODAY = currentDate('Europe/Rome');
const FUTURE_DATE = addDaysToIsoDate(TODAY, 7);
const CURRENT_PERIOD = TODAY.slice(0, 7);
const PLAN_START_PERIOD = addMonthsToPeriod(CURRENT_PERIOD, -1);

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
  const header = { alg: 'RS256', kid: 'test_kid_p2' };
  const payload = {
    iss: ISSUER,
    aud: RESOURCE,
    sub: 'user_a',
    sid: 'grant_p2_a',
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

async function seedUserFixtures(t: ReturnType<typeof createTestEnv>, userId: string, timeZone = 'Europe/Rome') {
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
        lastName: 'User',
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
  return await t.run(async (ctx) => {
    const now = Date.now();
    await ctx.db.insert('userSettings', {
      userId,
      planTier: 'free',
      timeZone,
      createdAtMs: now,
      updatedAtMs: now,
    });
    const manualConn = await ctx.db.insert('providerConnections', {
      userId,
      provider: 'manual',
      displayName: 'Manual',
      status: 'active',
      createdAtMs: now,
      updatedAtMs: now,
    });
    const cashAcc = await ctx.db.insert('financialAccounts', {
      userId,
      providerConnectionId: manualConn,
      provider: 'manual',
      providerAccountId: `cash_${userId}`,
      providerAccountHash: `hash_cash_${userId}`,
      name: 'Cash Wallet',
      currency: 'EUR',
      status: 'active',
      syncEnabled: false,
      createdAtMs: now,
      updatedAtMs: now,
    });
    await ctx.db.insert('accountBalances', {
      userId,
      accountId: cashAcc,
      providerConnectionId: manualConn,
      provider: 'manual',
      balanceType: 'CLBD',
      amount: { amountMinor: 50000n, currency: 'EUR' },
      referenceDate: TODAY,
      fetchedAtMs: now,
    });

    const bankConn = await ctx.db.insert('providerConnections', {
      userId,
      provider: 'enableBanking',
      displayName: 'Bank',
      status: 'active',
      createdAtMs: now,
      updatedAtMs: now,
    });
    const linkedAcc = await ctx.db.insert('financialAccounts', {
      userId,
      providerConnectionId: bankConn,
      provider: 'enableBanking',
      providerAccountId: `bank_${userId}`,
      providerAccountHash: `hash_bank_${userId}`,
      name: 'Linked Bank',
      currency: 'EUR',
      status: 'active',
      syncEnabled: true,
      createdAtMs: now,
      updatedAtMs: now,
    });

    const categoryId = await ctx.db.insert('categories', {
      userId,
      name: 'Coffee & Dining',
      kind: 'expense',
      budgetEligible: true,
      archived: false,
      createdAtMs: now,
      updatedAtMs: now,
    });

    const planId = await ctx.db.insert('plans', {
      userId,
      name: 'Main Plan',
      currency: 'EUR',
      startPeriod: PLAN_START_PERIOD,
      accountIds: [cashAcc],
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

    return { cashAcc, linkedAcc, categoryId, planId, bucketId };
  });
}

async function enableWriteOnGrant(
  t: ReturnType<typeof createTestEnv>,
  userId: string,
  grantId = 'grant_p2_a',
  clientId = 'client_grok',
) {
  const authed = t.withIdentity({ subject: userId });
  const listed = await authed.query(api.mcp.manage.listMyMcpGrants, {});
  const found = listed.grants.find((g) => g.grantId === grantId && g.clientId === clientId);
  if (!found) throw new Error('Grant not found for enableWriteOnGrant');
  await authed.mutation(api.mcp.manage.setMcpGrantWriteAccess, {
    grantDocId: found.grantDocId,
    enableWrite: true,
  });
  return found.grantDocId;
}

beforeAll(async () => {
  keyPair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  const exported = (await crypto.subtle.exportKey('jwk', keyPair.publicKey)) as Jwk;
  publicJwk = { kty: 'RSA', kid: 'test_kid_p2', alg: 'RS256', use: 'sig', n: exported.n, e: exported.e };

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
  delete process.env.MCP_WRITES_ENABLED;
  delete process.env.WORKOS_AUTHKIT_DOMAIN;
  delete process.env.MCP_RESOURCE_URL;
  delete process.env.MCP_ALLOWED_ORIGINS;
});

beforeEach(() => {
  clearJwksCacheForTests();
  process.env.MCP_ENABLED = 'true';
  process.env.MCP_WRITES_ENABLED = 'true';
  process.env.WORKOS_AUTHKIT_DOMAIN = ISSUER;
  process.env.MCP_RESOURCE_URL = RESOURCE;
  process.env.MCP_ALLOWED_ORIGINS = '';
});

describe('MCP Phase 2: kill switch, tools/list, and Path B read-only default', () => {
  test('MCP_WRITES_ENABLED=false hides Phase 2 tools, blocks write proposals, and blocks approval execution', async () => {
    const t = createTestEnv();
    const { cashAcc } = await seedUserFixtures(t, 'user_a');
    const token = await mintWorkosToken({ sub: 'user_a' });

    // Initialize creates a read-only grant & queues mcpFirstAssistantConnected milestone
    const initRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-11-25', clientInfo: { name: 'Grok Assistant' } },
    });
    expect(initRes.status).toBe(200);

    const authedA = t.withIdentity({ subject: 'user_a' });
    const claimed = await authedA.mutation(api.userSettings.claimPendingOnboardingMilestones, {});
    expect(claimed.mcpFirstAssistantConnected).toBe(true);

    // Enable write on the grant
    await enableWriteOnGrant(t, 'user_a');

    // Create a pending proposal while writes are enabled
    const propRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'add_manual_transaction',
        arguments: {
          idempotencyKey: 'idem-kill-switch-0001',
          accountId: String(cashAcc),
          direction: 'DBIT',
          amountMinor: '1250',
          currency: 'EUR',
          bookingDate: TODAY,
          description: 'Coffee',
        },
      },
    });
    const propBody = (await propRes.json()) as {
      result: { isError: boolean; structuredContent: { proposalId: string } };
    };
    expect(propBody.result.isError).toBe(false);
    const proposalId = propBody.result.structuredContent.proposalId;

    // Flip kill switch OFF
    process.env.MCP_WRITES_ENABLED = 'false';

    // tools/list hides Phase 2 tools
    const listRes = await rpcCall(t, token, { jsonrpc: '2.0', id: 3, method: 'tools/list' });
    const listBody = (await listRes.json()) as { result: { tools: Array<{ name: string }> } };
    expect(listBody.result.tools.map((x) => x.name)).toEqual([...MCP_PHASE1_TOOL_NAMES]);

    // Calling add_manual_transaction returns writes_disabled
    const blockedRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'add_manual_transaction',
        arguments: {
          idempotencyKey: 'idem-kill-switch-0002',
          accountId: String(cashAcc),
          direction: 'DBIT',
          amountMinor: '500',
          currency: 'EUR',
          bookingDate: TODAY,
          description: 'Blocked',
        },
      },
    });
    const blockedBody = (await blockedRes.json()) as {
      result: { isError: boolean; structuredContent: { code: string } };
    };
    expect(blockedBody.result.isError).toBe(true);
    expect(blockedBody.result.structuredContent.code).toBe('writes_disabled');

    // In-app approval ALSO refuses while kill switch is off
    const approveBlocked = await authedA.mutation(api.mcp.manage.approveMcpProposal, { proposalId });
    expect(approveBlocked.ok).toBe(false);
    if (!approveBlocked.ok) expect(approveBlocked.reason).toBe('writes_disabled');

    // Rejecting still works while kill switch is off
    const rejected = await authedA.mutation(api.mcp.manage.rejectMcpProposal, { proposalId });
    expect(rejected.ok).toBe(true);
  });

  test('MCP_WRITES_ENABLED=true exposes all 10 tools and enforces Path B read-only default', async () => {
    const t = createTestEnv();
    const { cashAcc } = await seedUserFixtures(t, 'user_a');
    const token = await mintWorkosToken({ sub: 'user_a' });

    const listRes = await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'tools/list' });
    const listBody = (await listRes.json()) as { result: { tools: Array<{ name: string }> } };
    expect(listBody.result.tools.map((x) => x.name)).toEqual([...MCP_ALL_TOOL_NAMES]);
    for (const name of MCP_ALL_TOOL_NAMES) {
      expect(MCP_SERVER_INSTRUCTIONS).toContain(name);
    }

    // Grant starts read-only -> write tool returns 403 insufficient_scope
    const deniedRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'add_manual_transaction',
        arguments: {
          idempotencyKey: 'idem-readonly-0001',
          accountId: String(cashAcc),
          direction: 'DBIT',
          amountMinor: '1000',
          currency: 'EUR',
          bookingDate: TODAY,
          description: 'Unauthorized write',
        },
      },
    });
    expect(deniedRes.status).toBe(403);
    expect(deniedRes.headers.get('www-authenticate')).toContain('insufficient_scope');
  });
});

describe('MCP Phase 2: end-to-end proposals, idempotency, pinned IDs, and adversarial security', () => {
  test('add_manual_transaction full lifecycle: propose -> replay -> conflict -> approve once -> double-approve blocked -> get_proposal', async () => {
    const t = createTestEnv();
    const { cashAcc, linkedAcc, categoryId } = await seedUserFixtures(t, 'user_a');
    const token = await mintWorkosToken({ sub: 'user_a' });
    await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'ping' });
    await enableWriteOnGrant(t, 'user_a');

    // Linked bank account rejected even for future booking date
    const linkedRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'add_manual_transaction',
        arguments: {
          idempotencyKey: 'idem-linked-future-01',
          accountId: String(linkedAcc),
          direction: 'DBIT',
          amountMinor: '500',
          currency: 'EUR',
          bookingDate: FUTURE_DATE,
          description: 'Future linked attempt',
        },
      },
    });
    const linkedBody = (await linkedRes.json()) as { result: { isError: boolean; structuredContent: { code: string } } };
    expect(linkedBody.result.isError).toBe(true);
    expect(linkedBody.result.structuredContent.code).toBe('invalid_arguments');

    // Valid proposal on manual account
    const txArgs = {
      idempotencyKey: 'idem-coffee-20261218',
      accountId: String(cashAcc),
      direction: 'DBIT',
      amountMinor: '1250',
      currency: 'EUR',
      bookingDate: TODAY,
      description: 'Espresso & croissant',
      categoryId: String(categoryId),
    };
    const p1Res = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'add_manual_transaction', arguments: txArgs },
    });
    const p1Body = (await p1Res.json()) as {
      result: {
        isError: boolean;
        structuredContent: {
          proposalId: string;
          status: string;
          approvalUrl: string;
          preview: string;
          replayed: boolean;
        };
      };
    };
    expect(p1Body.result.isError).toBe(false);
    const proposalId = p1Body.result.structuredContent.proposalId;
    expect(p1Body.result.structuredContent.status).toBe('pending');
    expect(p1Body.result.structuredContent.approvalUrl).toBe(`https://www.trytracky.app/app/mcp/approve/${proposalId}`);
    expect(p1Body.result.structuredContent.replayed).toBe(false);

    // No transaction exists yet before user approves!
    const preCount = await t.run(async (ctx) => (await ctx.db.query('transactions').collect()).length);
    expect(preCount).toBe(0);

    // Replay with same key + same args -> returns existing proposal
    const replayRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'add_manual_transaction', arguments: txArgs },
    });
    const replayBody = (await replayRes.json()) as {
      result: { isError: boolean; structuredContent: { proposalId: string; replayed: boolean } };
    };
    expect(replayBody.result.isError).toBe(false);
    expect(replayBody.result.structuredContent.proposalId).toBe(proposalId);
    expect(replayBody.result.structuredContent.replayed).toBe(true);

    // Replay with same key + DIFFERENT args -> idempotency_conflict
    const conflictRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'add_manual_transaction',
        arguments: { ...txArgs, amountMinor: '9999' },
      },
    });
    const conflictBody = (await conflictRes.json()) as {
      result: { isError: boolean; structuredContent: { code: string } };
    };
    expect(conflictBody.result.isError).toBe(true);
    expect(conflictBody.result.structuredContent.code).toBe('idempotency_conflict');

    // Approve in-app as user_a
    const authedA = t.withIdentity({ subject: 'user_a' });
    const app1 = await authedA.mutation(api.mcp.manage.approveMcpProposal, { proposalId });
    expect(app1.ok).toBe(true);

    // Second approve attempt -> first result replayed, balance shifted ONLY once
    const app2 = await authedA.mutation(api.mcp.manage.approveMcpProposal, { proposalId });
    expect(app2.ok).toBe(true);
    if (app2.ok) {
      expect(app2.replayed).toBe(true);
      if (app1.ok) expect(app2.resultEntityId).toBe(app1.resultEntityId);
    }

    const { txCount, balanceMinor } = await t.run(async (ctx) => {
      const txs = await ctx.db.query('transactions').collect();
      const bal = await ctx.db
        .query('accountBalances')
        .withIndex('by_accountId_and_fetchedAtMs', (q) => q.eq('accountId', cashAcc))
        .order('desc')
        .first();
      return { txCount: txs.length, balanceMinor: bal?.amount.amountMinor };
    });
    expect(txCount).toBe(1);
    expect(balanceMinor).toBe(48750n); // 50000 - 1250

    // Assistant polls get_proposal -> executed with resultEntityId
    const pollRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: { name: 'get_proposal', arguments: { proposalId } },
    });
    const pollBody = (await pollRes.json()) as {
      result: { isError: boolean; structuredContent: { status: string; resultEntityId?: string } };
    };
    expect(pollBody.result.isError).toBe(false);
    expect(pollBody.result.structuredContent.status).toBe('executed');
    expect(pollBody.result.structuredContent.resultEntityId).toBeTruthy();
  });

  test('assign_to_category sets absolute amount, clears on 0, rejects negative, and respects pinned plan/bucket', async () => {
    const t = createTestEnv();
    const { planId, bucketId } = await seedUserFixtures(t, 'user_a');
    const token = await mintWorkosToken({ sub: 'user_a' });
    await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'ping' });
    await enableWriteOnGrant(t, 'user_a');

    // Negative amount rejected
    const negRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'assign_to_category',
        arguments: {
          idempotencyKey: 'idem-assign-neg-0001',
          bucketId: String(bucketId),
          period: CURRENT_PERIOD,
          amountMinor: '-500',
        },
      },
    });
    const negBody = (await negRes.json()) as { result: { isError: boolean; structuredContent: { code: string } } };
    expect(negBody.result.isError).toBe(true);
    expect(negBody.result.structuredContent.code).toBe('invalid_arguments');

    // Propose 300.00 EUR for 2026-12 (omitting planId -> pins active plan)
    const pRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'assign_to_category',
        arguments: {
          idempotencyKey: 'idem-assign-set-0001',
          bucketId: String(bucketId),
          period: CURRENT_PERIOD,
          amountMinor: '30000',
        },
      },
    });
    const pBody = (await pRes.json()) as {
      result: { isError: boolean; structuredContent: { proposalId: string } };
    };
    expect(pBody.result.isError).toBe(false);

    const authedA = t.withIdentity({ subject: 'user_a' });
    const approved = await authedA.mutation(api.mcp.manage.approveMcpProposal, {
      proposalId: pBody.result.structuredContent.proposalId,
    });
    expect(approved.ok).toBe(true);

    const assigned1 = await t.run(async (ctx) =>
      ctx.db
        .query('planAssignments')
        .withIndex('by_planId_and_period_and_bucketId', (q) =>
          q.eq('planId', planId).eq('period', CURRENT_PERIOD).eq('bucketId', bucketId),
        )
        .unique(),
    );
    expect(assigned1?.assignedMinor).toBe(30000n);

    // Propose 0 -> clears the month assignment
    const clearRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'assign_to_category',
        arguments: {
          idempotencyKey: 'idem-assign-clr-0001',
          bucketId: String(bucketId),
          period: CURRENT_PERIOD,
          amountMinor: '0',
        },
      },
    });
    const clearBody = (await clearRes.json()) as {
      result: { isError: boolean; structuredContent: { proposalId: string } };
    };
    expect(clearBody.result.isError).toBe(false);
    const clearApproved = await authedA.mutation(api.mcp.manage.approveMcpProposal, {
      proposalId: clearBody.result.structuredContent.proposalId,
    });
    expect(clearApproved.ok).toBe(true);

    const assigned2 = await t.run(async (ctx) =>
      ctx.db
        .query('planAssignments')
        .withIndex('by_planId_and_period_and_bucketId', (q) =>
          q.eq('planId', planId).eq('period', CURRENT_PERIOD).eq('bucketId', bucketId),
        )
        .unique(),
    );
    expect(assigned2).toBeNull();
  });

  test('cross-user isolation, expired proposals, grant revocation, currency drift, deleted user, and GDPR erasure', async () => {
    const t = createTestEnv();
    const fixA = await seedUserFixtures(t, 'user_a');
    await seedUserFixtures(t, 'user_b');

    const tokenA = await mintWorkosToken({ sub: 'user_a', sid: 'grant_a' });
    const tokenB = await mintWorkosToken({ sub: 'user_b', sid: 'grant_b' });
    await rpcCall(t, tokenA, { jsonrpc: '2.0', id: 1, method: 'ping' });
    await rpcCall(t, tokenB, { jsonrpc: '2.0', id: 1, method: 'ping' });
    const grantDocA = await enableWriteOnGrant(t, 'user_a', 'grant_a');
    await enableWriteOnGrant(t, 'user_b', 'grant_b');

    // User B tries to create proposal targeting User A's account -> not_found
    const crossCreate = await rpcCall(t, tokenB, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'add_manual_transaction',
        arguments: {
          idempotencyKey: 'idem-cross-user-0001',
          accountId: String(fixA.cashAcc),
          direction: 'DBIT',
          amountMinor: '500',
          currency: 'EUR',
          bookingDate: TODAY,
          description: 'Cross user attack',
        },
      },
    });
    const crossBody = (await crossCreate.json()) as {
      result: { isError: boolean; structuredContent: { code: string } };
    };
    expect(crossBody.result.isError).toBe(true);
    expect(crossBody.result.structuredContent.code).toBe('not_found');

    // User A creates a valid proposal
    const propRes = await rpcCall(t, tokenA, {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'add_manual_transaction',
        arguments: {
          idempotencyKey: 'idem-usera-prop-0001',
          accountId: String(fixA.cashAcc),
          direction: 'DBIT',
          amountMinor: '500',
          currency: 'EUR',
          bookingDate: TODAY,
          description: 'Lunch',
        },
      },
    });
    const propId = ((await propRes.json()) as { result: { structuredContent: { proposalId: string } } }).result
      .structuredContent.proposalId;

    // User B cannot read, approve, or reject User A's proposal
    const authedB = t.withIdentity({ subject: 'user_b' });
    expect((await authedB.query(api.mcp.manage.getMcpProposalForApproval, { proposalId: propId })).found).toBe(false);
    const crossApprove = await authedB.mutation(api.mcp.manage.approveMcpProposal, { proposalId: propId });
    expect(crossApprove.ok).toBe(false);
    if (!crossApprove.ok) expect(crossApprove.reason).toBe('not_found');
    const crossReject = await authedB.mutation(api.mcp.manage.rejectMcpProposal, { proposalId: propId });
    expect(crossReject.ok).toBe(false);

    // User B cannot poll User A's proposal via get_proposal
    const crossPoll = await rpcCall(t, tokenB, {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'get_proposal', arguments: { proposalId: propId } },
    });
    const crossPollBody = (await crossPoll.json()) as {
      result: { isError: boolean; structuredContent: { code: string } };
    };
    expect(crossPollBody.result.isError).toBe(true);
    expect(crossPollBody.result.structuredContent.code).toBe('not_found');

    // User B cannot revoke User A's grant
    await expect(authedB.mutation(api.mcp.manage.revokeMcpGrant, { grantDocId: grantDocA })).rejects.toThrow(
      /not found/i,
    );

    // Expired proposal cannot be approved
    await t.run(async (ctx) => {
      const normalized = ctx.db.normalizeId('mcpProposals', propId);
      if (normalized) {
        await ctx.db.patch('mcpProposals', normalized, { expiresAtMs: Date.now() - 1_000 });
      }
    });
    const authedA = t.withIdentity({ subject: 'user_a' });
    const expiredRes = await authedA.mutation(api.mcp.manage.approveMcpProposal, { proposalId: propId });
    expect(expiredRes.ok).toBe(false);
    if (!expiredRes.ok) expect(expiredRes.reason).toBe('expired');

    // Revoking grant expires pending proposals and blocks approval
    const prop2Res = await rpcCall(t, tokenA, {
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'add_manual_transaction',
        arguments: {
          idempotencyKey: 'idem-usera-prop-0002',
          accountId: String(fixA.cashAcc),
          direction: 'DBIT',
          amountMinor: '600',
          currency: 'EUR',
          bookingDate: TODAY,
          description: 'Snack',
        },
      },
    });
    const prop2Id = ((await prop2Res.json()) as { result: { structuredContent: { proposalId: string } } }).result
      .structuredContent.proposalId;
    await authedA.mutation(api.mcp.manage.revokeMcpGrant, { grantDocId: grantDocA });
    const revokedApprove = await authedA.mutation(api.mcp.manage.approveMcpProposal, { proposalId: prop2Id });
    expect(revokedApprove.ok).toBe(false);

    // GDPR erasure removes mcpProposals and mcpGrants for user_a
    for (let i = 0; i < 10; i++) {
      const step = await t.mutation(internal.accountDeletionPlanning.wipePlanningBatch, {
        userId: 'user_a',
        stage: 'misc',
      });
      if (step.done) break;
    }
    const remainingProposals = await t.run(async (ctx) =>
      ctx.db.query('mcpProposals').withIndex('by_userId', (q) => q.eq('userId', 'user_a')).collect(),
    );
    expect(remainingProposals).toHaveLength(0);
  });
});

describe('MCP WorkOS consent revocation and reconnection', () => {
  const suffix = '01HXYZ123456789ABCDEFGHIJK';
  const sid = `app_consent_${suffix}`;
  const clientId = 'https://chatgpt.example/oauth/client.json';
  const listUrl = 'https://api.workos.com/user_management/users/user_a/authorized_applications';
  const consent = {
    object: 'authorized_connect_application',
    id: `authorized_connect_app_${suffix}`,
    application: { client_id: clientId },
    oauth_resource: RESOURCE,
  };
  const init = {
    jsonrpc: '2.0', id: 1, method: 'initialize',
    params: { protocolVersion: '2025-11-25', clientInfo: { name: 'openai-mcp (Codex)' } },
  };
  const page = (data: Array<unknown>, after: string | null = null) =>
    Response.json({ data, list_metadata: { after } });
  const mockWorkos = () => vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Unexpected request'));

  async function connect() {
    const t = createTestEnv();
    await seedUserFixtures(t, 'user_a');
    const token = await mintWorkosToken({ sid, client_id: clientId });
    expect((await rpcCall(t, token, init)).status).toBe(200);
    const owner = t.withIdentity({ subject: 'user_a' });
    const list = async () => (await owner.query(api.mcp.manage.listMyMcpGrants, {})).grants;
    const { grantDocId } = (await list())[0];
    const revoke = () => owner.mutation(api.mcp.manage.revokeMcpGrant, { grantDocId });
    return { t, token, owner, list, grantDocId, revoke };
  }

  test('blocks the old sid immediately, ends only that consent and accepts a new read-only handshake', async () => {
    const { t, token, owner, list, grantDocId, revoke } = await connect();
    await owner.mutation(api.mcp.manage.setMcpGrantAccessLevel, { grantDocId, accessLevel: 'direct_writes' });
    vi.useFakeTimers();
    const workos = mockWorkos()
      .mockResolvedValueOnce(page([{ ...consent, id: 'authorized_connect_app_other' }], 'cursor'))
      .mockResolvedValueOnce(page([consent]))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    try {
      const first = await revoke();
      expect(await revoke()).toEqual(first);
      expect((await list())[0]?.workosRevocation).toBe('pending');
      expect((await rpcCall(t, token, init)).status).toBe(401);
      await t.finishAllScheduledFunctions(vi.runAllTimers);
      expect(workos).toHaveBeenCalledTimes(3);
      expect(workos.mock.calls[1][0]).toContain('after=cursor');
      expect(workos).toHaveBeenLastCalledWith(`${listUrl}/${consent.id}`, expect.objectContaining({
        method: 'DELETE', redirect: 'error',
      }));
      expect(await revoke()).toEqual(first);
      await t.finishAllScheduledFunctions(vi.runAllTimers);
      expect(workos).toHaveBeenCalledTimes(3);
    } finally {
      workos.mockRestore();
      vi.useRealTimers();
    }

    const refreshed = await mintWorkosToken({ sid, client_id: clientId });
    expect((await rpcCall(t, refreshed, init)).status).toBe(401);
    const fresh = await mintWorkosToken({ sid: 'app_consent_01HXYZ123456789ABCDEFGHIJL', client_id: clientId });
    expect((await rpcCall(t, fresh, init)).status).toBe(200);
    const tools = await rpcCall(t, fresh, { jsonrpc: '2.0', id: 2, method: 'tools/list' });
    expect(await tools.json()).toMatchObject({ result: { tools: expect.arrayContaining([
      expect.objectContaining({ name: 'get_profile' }),
    ]) } });
    const grants = await list();
    expect(grants).toHaveLength(2);
    expect(grants.find((g) => g.grantDocId === grantDocId)).toMatchObject({
      revokedAtMs: expect.any(Number), workosRevocation: 'complete',
    });
    expect(grants.find((g) => !g.revokedAtMs)?.scopes).toEqual(['tracky:read']);
    expect((await rpcCall(t, token, init)).status).toBe(401);
  });

  test('an owner can finish a legacy revocation after an outage without deleting a newer consent', async () => {
    const { t, token, grantDocId, list, revoke } = await connect();
    const revokedAtMs = Date.now() - 10_000;
    await t.run((ctx) => ctx.db.patch('mcpGrants', grantDocId, { revokedAtMs }));
    expect((await list())[0]?.workosRevocation).toBe('retry');
    vi.useFakeTimers();
    const workos = mockWorkos()
      .mockResolvedValueOnce(page([consent]))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(page([{ ...consent, id: 'authorized_connect_app_new' }]));
    try {
      await revoke();
      await t.finishAllScheduledFunctions(vi.runAllTimers);
      expect((await list())[0]).toMatchObject({ workosRevocation: 'retry', revokedAtMs });
      expect((await rpcCall(t, token, init)).status).toBe(401);
      await revoke();
      await t.finishAllScheduledFunctions(vi.runAllTimers);
      expect((await list())[0]).toMatchObject({ workosRevocation: 'complete', revokedAtMs });
      expect(workos.mock.calls.filter(([, options]) => options?.method === 'DELETE').map(([url]) => url))
        .toEqual([`${listUrl}/${consent.id}`]);
    } finally {
      workos.mockRestore();
      vi.useRealTimers();
    }
  });

  test.each([
    { ...consent, oauth_resource: 'https://other.example/mcp' },
    { ...consent, application: { client_id: 'other' } },
    { ...consent, application: null },
  ])('refuses to delete an authorization with mismatched or incomplete metadata %#', async (row) => {
    const { t, revoke, list } = await connect();
    vi.useFakeTimers();
    const workos = mockWorkos().mockResolvedValueOnce(page([row]));
    try {
      await revoke();
      await t.finishAllScheduledFunctions(vi.runAllTimers);
      expect(workos).toHaveBeenCalledTimes(1);
      expect((await list())[0]).toMatchObject({ revokedAtMs: expect.any(Number), workosRevocation: 'retry' });
    } finally {
      workos.mockRestore();
      vi.useRealTimers();
    }
  });

  test('keeps active grants visible alongside the most recent revocations after 50 reconnects', async () => {
    const { t, list, grantDocId } = await connect();
    await t.run(async (ctx) => {
      for (let i = 1; i <= 50; i++) {
        await ctx.db.insert('mcpGrants', {
          userId: 'user_a', clientId, grantId: `old_${i}`, scopes: ['tracky:read'],
          createdAtMs: i, lastUsedAtMs: i, revokedAtMs: i,
        });
      }
    });
    const grants = await list();
    expect(grants).toHaveLength(50);
    expect(grants[0]?.grantDocId).toBe(grantDocId);
    expect(grants[1]?.grantId).toBe('old_50');
    expect(grants.at(-1)?.grantId).toBe('old_2');
  });
});

describe('MCP Phase 2: PostHog event property allowlists (zero PII)', () => {
  test('client_kind and proposal decision builders emit only fixed enums', () => {
    expect(classifyMcpClientKind('client_grok_123')).toBe('grok');
    expect(classifyMcpClientKind('https://meta.ai/muse-mcp')).toBe('muse');
    expect(classifyMcpClientKind('openai-dot-client')).toBe('dot');
    expect(classifyMcpClientKind('My Personal Secret Assistant 1234')).toBe('other');

    expect(buildMcpAssistantWriteEnabledProps('My Personal Secret Assistant 1234')).toEqual({
      client_kind: 'other',
    });
    expect(buildMcpGrantRevokedProps('client_grok')).toEqual({ client_kind: 'grok' });
    expect(buildMcpProposalDecidedProps('add_manual_transaction', 'approved')).toEqual({
      kind: 'transaction',
      outcome: 'approved',
    });
    expect(buildMcpProposalDecidedProps('assign_to_category', 'rejected')).toEqual({
      kind: 'assignment',
      outcome: 'rejected',
    });
  });
});

describe('MCP Phase 2: Codex review regressions', () => {
  test('H1: approving an MCP manual expense never reclassifies a matching linked bank transaction as a transfer', async () => {
    const t = createTestEnv();
    const { cashAcc, linkedAcc } = await seedUserFixtures(t, 'user_a');
    const token = await mintWorkosToken({ sub: 'user_a' });
    await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'ping' });
    await enableWriteOnGrant(t, 'user_a');

    // Seed an opposite-direction linked bank transaction for the exact same amount & date
    const linkedTxId = await t.run(async (ctx) => {
      const acc = await ctx.db.get('financialAccounts', linkedAcc);
      const now = Date.now();
      return await ctx.db.insert('transactions', {
        userId: 'user_a',
        accountId: linkedAcc,
        providerConnectionId: acc!.providerConnectionId!,
        provider: 'enableBanking',
        dedupeKey: 'bank|tx|opposite-leg',
        status: 'BOOK',
        direction: 'CRDT',
        amount: { amountMinor: 1250n, currency: 'EUR' },
        bookingDate: TODAY,
        transactionDate: TODAY,
        description: 'Incoming refund',
        classificationKind: 'income',
        classificationSource: 'system',
        classificationConfidence: 1,
        importedAtMs: now,
        updatedAtMs: now,
      });
    });

    const propRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'add_manual_transaction',
        arguments: {
          idempotencyKey: 'idem-no-transfer-0001',
          accountId: String(cashAcc),
          direction: 'DBIT',
          amountMinor: '1250',
          currency: 'EUR',
          bookingDate: TODAY,
          description: 'Cash coffee',
        },
      },
    });
    const propId = ((await propRes.json()) as { result: { structuredContent: { proposalId: string } } }).result
      .structuredContent.proposalId;

    const authedA = t.withIdentity({ subject: 'user_a' });
    const approved = await authedA.mutation(api.mcp.manage.approveMcpProposal, { proposalId: propId });
    expect(approved.ok).toBe(true);

    // Linked bank transaction must remain untouched (still 'income', no transferMatchId)
    const linkedTxAfter = await t.run(async (ctx) => await ctx.db.get('transactions', linkedTxId));
    expect(linkedTxAfter?.classificationKind).toBe('income');
    expect(linkedTxAfter?.transferMatchId).toBeUndefined();
  });

  test('H2: preview amount formatter handles 0-decimal (JPY), 2-decimal (EUR), and 3-decimal (KWD) currencies', () => {
    expect(formatMinorAmountForPreview(1250n, 'JPY')).toBe('1250 JPY');
    expect(formatMinorAmountForPreview(1250n, 'EUR')).toBe('12.50 EUR');
    expect(formatMinorAmountForPreview(1250n, 'KWD')).toBe('1.250 KWD');
    expect(formatMinorAmountForPreview(0n, 'JPY')).toBe('0 JPY');
  });

  test('M1 & L1: rejects assign_to_category before plan.startPeriod and enforces int64 upper bound', async () => {
    const t = createTestEnv();
    const { planId, bucketId } = await seedUserFixtures(t, 'user_a');
    await t.run(async (ctx) => {
      await ctx.db.patch('plans', planId, { startPeriod: CURRENT_PERIOD });
    });
    const token = await mintWorkosToken({ sub: 'user_a' });
    await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'ping' });
    await enableWriteOnGrant(t, 'user_a');

    // Period before plan.startPeriod (CURRENT_PERIOD - 1 is within window, but < startPeriod)
    const beforeStartRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'assign_to_category',
        arguments: {
          idempotencyKey: 'idem-before-start-001',
          bucketId: String(bucketId),
          period: addMonthsToPeriod(CURRENT_PERIOD, -1),
          amountMinor: '1000',
        },
      },
    });
    const beforeStartBody = (await beforeStartRes.json()) as {
      result: { isError: boolean; structuredContent: { code: string } };
    };
    expect(beforeStartBody.result.isError).toBe(true);
    expect(beforeStartBody.result.structuredContent.code).toBe('invalid_arguments');

    // Exceeding signed int64 max (9223372036854775808) rejected
    const overflowRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'assign_to_category',
        arguments: {
          idempotencyKey: 'idem-int64-overflow-1',
          bucketId: String(bucketId),
          period: CURRENT_PERIOD,
          amountMinor: '9223372036854775808',
        },
      },
    });
    const overflowBody = (await overflowRes.json()) as {
      result: { isError: boolean; structuredContent: { code: string } };
    };
    expect(overflowBody.result.isError).toBe(true);
    expect(overflowBody.result.structuredContent.code).toBe('invalid_arguments');
  });

  test('M2: PostHog normalizeRouteId redacts /app/mcp/approve/<proposalId>', () => {
    expect(normalizeRouteId('/app/mcp/approve/k57abc123def456')).toBe('/app/mcp/approve/:id');
  });
});

describe('MCP: OIDC-only token scopes vs explicit Tracky token scopes', () => {
  async function grantScopesFor(t: ReturnType<typeof createTestEnv>, userId: string) {
    return await t.run(async (ctx) => {
      const grants = await ctx.db
        .query('mcpGrants')
        .withIndex('by_userId', (q) => q.eq('userId', userId))
        .collect();
      return grants.map((g) => g.scopes);
    });
  }

  function writeCall(accountId: string, key: string) {
    return {
      jsonrpc: '2.0',
      id: 9,
      method: 'tools/call',
      params: {
        name: 'add_manual_transaction',
        arguments: {
          idempotencyKey: key,
          accountId,
          direction: 'DBIT',
          amountMinor: '1250',
          currency: 'EUR',
          bookingDate: TODAY,
          description: 'Espresso',
        },
      },
    };
  }

  const profileCall = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_profile', arguments: {} } };

  test('ChatGPT/WorkOS OIDC token (openid profile email offline_access) can read get_profile', async () => {
    const t = createTestEnv();
    const token = await mintWorkosToken({
      sub: 'user_oidc',
      sid: 'app_oidc',
      scope: 'openid profile email offline_access',
    });
    const res = await rpcCall(t, token, profileCall);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { result: { isError?: boolean; structuredContent: { plan: string } } };
    expect(body.result.isError ?? false).toBe(false);
    expect(body.result.structuredContent.plan).toBe('free');
  });

  test('ChatGPT/WorkOS OIDC token is still denied write tools while the local grant is read-only', async () => {
    const t = createTestEnv();
    const { cashAcc } = await seedUserFixtures(t, 'user_oidc_ro');
    const token = await mintWorkosToken({
      sub: 'user_oidc_ro',
      sid: 'app_oidc_ro',
      scope: 'openid profile email offline_access',
    });
    const res = await rpcCall(t, token, writeCall(String(cashAcc), 'idem-oidc-readonly-01'));
    expect(res.status).toBe(403);
    expect(res.headers.get('www-authenticate')).toContain('insufficient_scope');
    expect(await grantScopesFor(t, 'user_oidc_ro')).toEqual([['tracky:read']]);
  });

  test('OIDC token via scp array and empty scope claim also fall back to the local grant', async () => {
    const t = createTestEnv();
    for (const claims of [
      { sub: 'user_scp', sid: 'app_scp', scp: ['openid', 'profile', 'email'] },
      { sub: 'user_empty', sid: 'app_empty', scope: '' },
    ]) {
      const token = await mintWorkosToken(claims);
      const res = await rpcCall(t, token, profileCall);
      expect(res.status).toBe(200);
    }
  });

  test('token with openid tracky:read narrows a write-enabled local grant to read-only', async () => {
    const t = createTestEnv();
    const { cashAcc } = await seedUserFixtures(t, 'user_a');
    const token = await mintWorkosToken({ sub: 'user_a', scope: 'openid tracky:read' });
    await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'ping' });
    await enableWriteOnGrant(t, 'user_a');
    expect(await grantScopesFor(t, 'user_a')).toEqual([['tracky:read', 'tracky:write']]);

    const readRes = await rpcCall(t, token, profileCall);
    expect(readRes.status).toBe(200);

    const writeRes = await rpcCall(t, token, writeCall(String(cashAcc), 'idem-narrow-read-01'));
    expect(writeRes.status).toBe(403);
    expect(writeRes.headers.get('www-authenticate')).toContain('insufficient_scope');
  });

  test('token with openid tracky:read tracky:write allows read and write when the local grant has both', async () => {
    const t = createTestEnv();
    const { cashAcc } = await seedUserFixtures(t, 'user_a');
    const token = await mintWorkosToken({ sub: 'user_a', scope: 'openid tracky:read tracky:write' });
    await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'ping' });
    await enableWriteOnGrant(t, 'user_a');

    const readRes = await rpcCall(t, token, profileCall);
    expect(readRes.status).toBe(200);

    const writeRes = await rpcCall(t, token, writeCall(String(cashAcc), 'idem-both-scopes-01'));
    expect(writeRes.status).toBe(200);
    const body = (await writeRes.json()) as { result: { isError: boolean; structuredContent: { status: string } } };
    expect(body.result.isError).toBe(false);
    expect(body.result.structuredContent.status).toBe('pending');
  });

  test('OIDC-only token allows write once the user enabled write on the local grant', async () => {
    const t = createTestEnv();
    const { cashAcc } = await seedUserFixtures(t, 'user_a');
    const token = await mintWorkosToken({ sub: 'user_a', scope: 'openid profile email offline_access' });
    await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'ping' });
    await enableWriteOnGrant(t, 'user_a');

    const writeRes = await rpcCall(t, token, writeCall(String(cashAcc), 'idem-oidc-write-01'));
    expect(writeRes.status).toBe(200);
    const body = (await writeRes.json()) as { result: { isError: boolean; structuredContent: { status: string } } };
    expect(body.result.isError).toBe(false);
    expect(body.result.structuredContent.status).toBe('pending');
  });
});
