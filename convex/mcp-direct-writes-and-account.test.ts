/// <reference types="vite/client" />
import agentTest from '@convex-dev/agent/test';
import rateLimiterTest from '@convex-dev/rate-limiter/test';
import resendTest from '@convex-dev/resend/test';
import workOSAuthKitTest from '@convex-dev/workos-authkit/test';
import { convexTest } from 'convex-test';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { api, components } from './_generated/api';
import { handleMcpRequest } from './mcp/http';
import schema from './schema';
import type { Id } from './_generated/dataModel';

vi.hoisted(() => {
  process.env.WORKOS_CLIENT_ID ??= 'client_test';
  process.env.WORKOS_API_KEY ??= 'sk_test';
  process.env.WORKOS_WEBHOOK_SECRET ??= 'whsec_test';
});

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
  './forecast/**/*.ts',
  '!./forecast/**/*.test.ts',
  './lib/**/*.ts',
  '!./lib/**/*.test.ts',
  './mcp/**/*.ts',
  '!./mcp/**/*.test.ts',
  './notifications.ts',
  './subscriptions.ts',
  './userSettings.ts',
]);

function createTestEnv() {
  const t = convexTest(schema, modules);
  workOSAuthKitTest.register(t);
  agentTest.register(t);
  rateLimiterTest.register(t);
  resendTest.register(t);
  return t;
}


const ISSUER = 'https://auth.trytracky.test';
const RESOURCE_URL = 'https://www.trytracky.app/mcp';
const TODAY = new Date().toISOString().slice(0, 10);
const CURRENT_PERIOD = TODAY.slice(0, 7);

let privateKey: CryptoKey;
let publicJwk: Record<string, unknown>;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  publicJwk = { ...(await exportJWK(pair.publicKey)), kid: 'mcp-direct-key', alg: 'RS256', use: 'sig' };
});

async function mintToken(overrides: {
  sub?: string;
  cid?: string;
  sid?: string;
  scope?: string;
} = {}) {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: Record<string, unknown> = {
    sub: overrides.sub ?? 'user_a',
    client_id: overrides.cid ?? 'client_chatgpt',
    sid: overrides.sid ?? 'grant_direct_1',
    jti: crypto.randomUUID(),
  };
  if (overrides.scope !== undefined) {
    payload.scope = overrides.scope;
  }
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'RS256', kid: 'mcp-direct-key' })
    .setIssuer(ISSUER)
    .setAudience(RESOURCE_URL)
    .setIssuedAt(nowSec)
    .setExpirationTime(nowSec + 600)
    .sign(privateKey);
}

function asHttpActionCtx(t: ReturnType<typeof createTestEnv>) {
  return {
    runQuery: t.query.bind(t),
    runMutation: t.mutation.bind(t),
    runAction: t.action.bind(t),
  } as unknown as Parameters<typeof handleMcpRequest>[0];
}

async function rpcCall(
  t: ReturnType<typeof createTestEnv>,
  token: string,
  body: Record<string, unknown>,
) {
  const request = new Request(RESOURCE_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  });
  return await handleMcpRequest(asHttpActionCtx(t), request, {
    getKeys: () => Promise.resolve([publicJwk] as never),
  });
}

async function seedFixtures(t: ReturnType<typeof createTestEnv>, userId = 'user_a') {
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
        emailVerified: true,
        firstName: 'Test',
        lastName: 'User',
        createdAt: timestamp,
        updatedAt: timestamp,
        profilePictureUrl: null,
        lastSignInAt: null,
        externalId: null,
        metadata: {},
        locale: 'en-US',
      },
    },
  });
  const now = Date.now();
  return await t.run(async (ctx) => {
    const connId = await ctx.db.insert('providerConnections', {
      userId,
      provider: 'manual',
      status: 'active',
      displayName: 'Manual',
      createdAtMs: now,
      updatedAtMs: now,
    });
    const manualAccountId = await ctx.db.insert('financialAccounts', {
      userId,
      providerConnectionId: connId,
      provider: 'manual',
      name: 'Wallet EUR',
      accountType: 'CASH',
      accountSubtype: 'PRIV',
      currency: 'EUR',
      status: 'active',
      syncEnabled: false,
      createdAtMs: now,
      updatedAtMs: now,
    });
    await ctx.db.insert('accountBalances', {
      userId,
      accountId: manualAccountId,
      providerConnectionId: connId,
      provider: 'manual',
      balanceType: 'closingBooked',
      amount: { amountMinor: 0n, currency: 'EUR' },
      referenceDate: TODAY,
      fetchedAtMs: now,
    });
    const planId = await ctx.db.insert('plans', {
      userId,
      name: 'Main Plan',
      currency: 'EUR',
      accountIds: [manualAccountId],
      startPeriod: CURRENT_PERIOD,
      isDefault: true,
      sortOrder: 0,
      createdAtMs: now,
      updatedAtMs: now,
    });
    const groupId = await ctx.db.insert('planGroups', {
      userId,
      planId,
      name: 'Essentials',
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
    return { connId, manualAccountId, planId, bucketId };
  });
}

async function initGrantAndSetLevel(
  t: ReturnType<typeof createTestEnv>,
  userId: string,
  token: string,
  accessLevel: 'read_only' | 'write_proposals' | 'direct_writes',
) {
  await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'ping' });
  const authed = t.withIdentity({ subject: userId });
  const list = await authed.query(api.mcp.manage.listMyMcpGrants, {});
  const grantDocId = list.grants[0].grantDocId;
  await authed.mutation(api.mcp.manage.setMcpGrantAccessLevel, { grantDocId, accessLevel });
  return grantDocId;
}

const savedEnv = {
  MCP_ENABLED: process.env.MCP_ENABLED,
  MCP_WRITES_ENABLED: process.env.MCP_WRITES_ENABLED,
  WORKOS_AUTHKIT_DOMAIN: process.env.WORKOS_AUTHKIT_DOMAIN,
  MCP_RESOURCE_URL: process.env.MCP_RESOURCE_URL,
};

beforeEach(() => {
  process.env.MCP_ENABLED = 'true';
  process.env.MCP_WRITES_ENABLED = 'true';
  process.env.WORKOS_AUTHKIT_DOMAIN = ISSUER;
  process.env.MCP_RESOURCE_URL = RESOURCE_URL;
});

afterEach(() => {
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe('MCP: create_manual_account + Direct writes + Manual<->CSV dedupe + all_rows_duplicates', () => {
  test('3-level grant switching (read_only <-> write_proposals <-> direct_writes) and tokenScopes narrowing', async () => {
    const t = createTestEnv();
    await seedFixtures(t, 'user_a');
    const oidcToken = await mintToken({ sub: 'user_a', scope: 'openid profile email offline_access' });

    // New grants start strictly read-only
    await rpcCall(t, oidcToken, { jsonrpc: '2.0', id: 1, method: 'ping' });
    const authed = t.withIdentity({ subject: 'user_a' });
    let list = await authed.query(api.mcp.manage.listMyMcpGrants, {});
    expect(list.grants[0].scopes).toEqual(['tracky:read']);

    const grantDocId = list.grants[0].grantDocId;
    await authed.mutation(api.mcp.manage.setMcpGrantAccessLevel, {
      grantDocId,
      accessLevel: 'write_proposals',
    });
    list = await authed.query(api.mcp.manage.listMyMcpGrants, {});
    expect(list.grants[0].scopes).toEqual(['tracky:read', 'tracky:write']);

    await authed.mutation(api.mcp.manage.setMcpGrantAccessLevel, {
      grantDocId,
      accessLevel: 'direct_writes',
    });
    list = await authed.query(api.mcp.manage.listMyMcpGrants, {});
    expect(list.grants[0].scopes).toEqual(['tracky:read', 'tracky:write', 'tracky:direct_write']);

    // Token with explicit tracky:write (without tracky:direct_write) narrows back to Write proposals
    const narrowedToken = await mintToken({ sub: 'user_a', scope: 'tracky:read tracky:write' });
    const narrowedRes = await rpcCall(t, narrowedToken, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'create_manual_account',
        arguments: {
          idempotencyKey: 'narrowed-account-0001',
          name: 'Narrowed Savings',
          accountType: 'SVGS',
          currency: 'EUR',
        },
      },
    });
    const narrowedJson = (await narrowedRes.json()) as {
      result: { isError?: boolean; structuredContent: { status: string; approvalUrl?: string; requiresUserApproval: boolean } };
    };
    expect(narrowedJson.result.isError).toBeFalsy();
    expect(narrowedJson.result.structuredContent.status).toBe('pending');
    expect(narrowedJson.result.structuredContent.requiresUserApproval).toBe(true);
    expect(narrowedJson.result.structuredContent.approvalUrl).toContain('/app/mcp/approve/');

    // Switching back to read_only blocks writes with 403 insufficient_scope
    await authed.mutation(api.mcp.manage.setMcpGrantAccessLevel, {
      grantDocId,
      accessLevel: 'read_only',
    });
    const deniedRes = await rpcCall(t, oidcToken, {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'create_manual_account',
        arguments: {
          idempotencyKey: 'denied-account-0001',
          name: 'Should Fail',
          accountType: 'CASH',
          currency: 'EUR',
        },
      },
    });
    expect(deniedRes.status).toBe(403);
  });

  test('create_manual_account under Write proposals: propose -> getMcpProposalForApproval -> approve -> idempotent re-approve', async () => {
    const t = createTestEnv();
    await seedFixtures(t, 'user_a');
    const token = await mintToken({ sub: 'user_a' });
    await initGrantAndSetLevel(t, 'user_a', token, 'write_proposals');

    const res = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: {
        name: 'create_manual_account',
        arguments: {
          idempotencyKey: 'prop-acct-create-0001',
          name: 'Travel Cash',
          accountType: 'CASH',
          currency: 'USD',
          alias: 'Trip USD',
          initialBalanceMinor: '15000',
        },
      },
    });
    const body = (await res.json()) as {
      result: {
        isError?: boolean;
        structuredContent: {
          proposalId: string;
          status: string;
          approvalUrl: string;
          requiresUserApproval: boolean;
        };
      };
    };
    expect(body.result.isError).toBeFalsy();
    expect(body.result.structuredContent.status).toBe('pending');
    expect(body.result.structuredContent.requiresUserApproval).toBe(true);

    const proposalId = body.result.structuredContent.proposalId;
    const authed = t.withIdentity({ subject: 'user_a' });

    const approvalView = await authed.query(api.mcp.manage.getMcpProposalForApproval, { proposalId });
    expect(approvalView.found).toBe(true);
    if (!approvalView.found) throw new Error('expected found');
    expect(approvalView.kind).toBe('create_manual_account');
    expect(approvalView.accountDetails).toEqual({
      name: 'Travel Cash',
      accountType: 'CASH',
      currency: 'USD',
      alias: 'Trip USD',
      initialBalanceFormatted: '150.00 USD',
    });

    const approved = await authed.mutation(api.mcp.manage.approveMcpProposal, { proposalId });
    expect(approved.ok).toBe(true);
    if (!approved.ok) throw new Error('expected ok');
    expect(approved.kind).toBe('create_manual_account');

    // Verify account + opening balance exist
    const createdAccount = await t.run(async (ctx) => {
      const acct = await ctx.db.get('financialAccounts', approved.resultEntityId as Id<'financialAccounts'>);
      const allBalances = await ctx.db.query('accountBalances').collect();
      const balances = allBalances.filter(
        (b) => String(b.accountId) === approved.resultEntityId,
      );
      return { acct, balances };
    });
    expect(createdAccount.acct?.name).toBe('Travel Cash');
    expect(createdAccount.acct?.currency).toBe('USD');
    expect(createdAccount.acct?.alias).toBe('Trip USD');
    expect(createdAccount.balances[0]?.amount.amountMinor).toBe(15000n);

    // Second approval is idempotent
    const secondApprove = await authed.mutation(api.mcp.manage.approveMcpProposal, { proposalId });
    expect(secondApprove.ok).toBe(true);
    if (secondApprove.ok) {
      expect(secondApprove.replayed).toBe(true);
      expect(secondApprove.resultEntityId).toBe(approved.resultEntityId);
    }
  });

  test('Direct writes: all 4 write tools execute immediately, respect idempotency, and CSV import remains undoable', async () => {
    const t = createTestEnv();
    const { manualAccountId, bucketId } = await seedFixtures(t, 'user_a');
    const token = await mintToken({ sub: 'user_a', scope: 'openid profile email offline_access' });
    await initGrantAndSetLevel(t, 'user_a', token, 'direct_writes');

    // 1) create_manual_account direct
    const acctRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 20,
      method: 'tools/call',
      params: {
        name: 'create_manual_account',
        arguments: {
          idempotencyKey: 'direct-acct-00000001',
          name: 'Direct Visa Card',
          accountType: 'CARD',
          currency: 'EUR',
          initialBalanceMinor: '-2500',
        },
      },
    });
    const acctBody = (await acctRes.json()) as {
      result: {
        isError?: boolean;
        structuredContent: {
          status: string;
          requiresUserApproval: boolean;
          approvalUrl?: string;
          accountId: string;
          account: { name: string; accountType: string; currency: string; initialBalanceMinor: string };
          replayed: boolean;
        };
      };
    };
    expect(acctBody.result.isError).toBeFalsy();
    expect(acctBody.result.structuredContent.status).toBe('executed');
    expect(acctBody.result.structuredContent.requiresUserApproval).toBe(false);
    expect(acctBody.result.structuredContent.approvalUrl).toBeUndefined();
    expect(acctBody.result.structuredContent.account).toMatchObject({
      name: 'Direct Visa Card',
      accountType: 'CARD',
      currency: 'EUR',
      initialBalanceMinor: '-2500',
    });

    // Replay same idempotencyKey -> no duplicate account
    const acctReplayRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 21,
      method: 'tools/call',
      params: {
        name: 'create_manual_account',
        arguments: {
          idempotencyKey: 'direct-acct-00000001',
          name: 'Direct Visa Card',
          accountType: 'CARD',
          currency: 'EUR',
          initialBalanceMinor: '-2500',
        },
      },
    });
    const acctReplayBody = (await acctReplayRes.json()) as {
      result: { structuredContent: { accountId: string; replayed: boolean } };
    };
    expect(acctReplayBody.result.structuredContent.replayed).toBe(true);
    expect(acctReplayBody.result.structuredContent.accountId).toBe(acctBody.result.structuredContent.accountId);

    // 2) add_manual_transaction direct
    const txRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 22,
      method: 'tools/call',
      params: {
        name: 'add_manual_transaction',
        arguments: {
          idempotencyKey: 'direct-tx-0000000001',
          accountId: String(manualAccountId),
          direction: 'CRDT',
          amountMinor: '123',
          currency: 'EUR',
          bookingDate: TODAY,
          description: 'TEST MCP - Entrata di prova',
        },
      },
    });
    const txBody = (await txRes.json()) as {
      result: { isError?: boolean; structuredContent: { status: string; requiresUserApproval: boolean; resultEntityId: string } };
    };
    expect(txBody.result.isError).toBeFalsy();
    expect(txBody.result.structuredContent.status).toBe('executed');
    expect(txBody.result.structuredContent.requiresUserApproval).toBe(false);

    // 3) assign_to_category direct
    const assignRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 23,
      method: 'tools/call',
      params: {
        name: 'assign_to_category',
        arguments: {
          idempotencyKey: 'direct-assign-000001',
          bucketId: String(bucketId),
          period: CURRENT_PERIOD,
          amountMinor: '40000',
          currency: 'EUR',
        },
      },
    });
    const assignBody = (await assignRes.json()) as {
      result: { isError?: boolean; structuredContent: { status: string; requiresUserApproval: boolean } };
    };
    expect(assignBody.result.isError).toBeFalsy();
    expect(assignBody.result.structuredContent.status).toBe('executed');
    expect(assignBody.result.structuredContent.requiresUserApproval).toBe(false);

    // 4) propose_csv_import direct — includes a duplicate of the manual tx above + 1 new row!
    const csvRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 24,
      method: 'tools/call',
      params: {
        name: 'propose_csv_import',
        arguments: {
          idempotencyKey: 'direct-csv-000000001',
          accountId: String(manualAccountId),
          sourceName: 'direct-test.csv',
          rows: [
            {
              bookingDate: TODAY,
              direction: 'CRDT',
              amountMinor: '123',
              currency: 'EUR',
              description: 'TEST MCP - Entrata di prova',
            },
            {
              bookingDate: TODAY,
              direction: 'DBIT',
              amountMinor: '500',
              currency: 'EUR',
              description: 'Espresso Bar',
            },
          ],
        },
      },
    });
    const csvBody = (await csvRes.json()) as {
      result: {
        isError?: boolean;
        structuredContent: {
          status: string;
          requiresUserApproval: boolean;
          importBatchId: string;
          importedCount: number;
          duplicatesSkipped: number;
        };
      };
    };
    expect(csvBody.result.isError).toBeFalsy();
    expect(csvBody.result.structuredContent.status).toBe('executed');
    expect(csvBody.result.structuredContent.requiresUserApproval).toBe(false);
    expect(csvBody.result.structuredContent.importedCount).toBe(1);
    expect(csvBody.result.structuredContent.duplicatesSkipped).toBe(1);
    expect(csvBody.result.structuredContent.importBatchId).toBeTruthy();

    // Verify Undo import works on the direct CSV batch!
    const authed = t.withIdentity({ subject: 'user_a' });
    const undoRes = await authed.mutation(api.banking.csvImport.undoCsvImport, {
      importBatchId: csvBody.result.structuredContent.importBatchId as Id<'csvImports'>,
    });
    expect(undoRes.deletedCount).toBe(1);

    // Manual transaction must STILL exist untouched after Undo import
    const remainingTxs = await t.run(async (ctx) =>
      ctx.db
        .query('transactions')
        .withIndex('by_userId_and_accountId_and_bookingDate', (q) =>
          q.eq('userId', 'user_a').eq('accountId', manualAccountId).eq('bookingDate', TODAY),
        )
        .collect(),
    );
    expect(remainingTxs).toHaveLength(1);
    expect(remainingTxs[0].description).toBe('TEST MCP - Entrata di prova');
  });

  test('Manual <-> CSV deduplication and dedicated all_rows_duplicates code', async () => {
    const t = createTestEnv();
    const { manualAccountId } = await seedFixtures(t, 'user_a');
    const token = await mintToken({ sub: 'user_a' });
    await initGrantAndSetLevel(t, 'user_a', token, 'direct_writes');

    // Insert a manual transaction first
    await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 30,
      method: 'tools/call',
      params: {
        name: 'add_manual_transaction',
        arguments: {
          idempotencyKey: 'dedupe-manual-tx-001',
          accountId: String(manualAccountId),
          direction: 'CRDT',
          amountMinor: '123',
          currency: 'EUR',
          bookingDate: TODAY,
          description: 'TEST MCP - Entrata di prova',
        },
      },
    });

    // Importing a CSV with only that same row (even with extra whitespace / different case) returns all_rows_duplicates
    const dupRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 31,
      method: 'tools/call',
      params: {
        name: 'propose_csv_import',
        arguments: {
          idempotencyKey: 'dedupe-csv-all-dup-1',
          accountId: String(manualAccountId),
          rows: [
            {
              bookingDate: TODAY,
              direction: 'CRDT',
              amountMinor: '123',
              currency: 'EUR',
              description: '  test mcp -  entrata di prova ',
            },
          ],
        },
      },
    });
    const dupBody = (await dupRes.json()) as {
      result: { isError: boolean; structuredContent: { code: string; message: string } };
    };
    expect(dupBody.result.isError).toBe(true);
    expect(dupBody.result.structuredContent.code).toBe('all_rows_duplicates');

    // Also verify MCP_WRITES_ENABLED=false blocks direct_writes
    process.env.MCP_WRITES_ENABLED = 'false';
    const disabledRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 32,
      method: 'tools/call',
      params: {
        name: 'create_manual_account',
        arguments: {
          idempotencyKey: 'disabled-direct-0001',
          name: 'Blocked Account',
          accountType: 'CASH',
          currency: 'EUR',
        },
      },
    });
    const disabledBody = (await disabledRes.json()) as {
      result: { isError: boolean; structuredContent: { code: string } };
    };
    expect(disabledBody.result.isError).toBe(true);
    expect(disabledBody.result.structuredContent.code).toBe('writes_disabled');
  });
});
