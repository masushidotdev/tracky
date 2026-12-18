/// <reference types="vite/client" />
import agentTest from '@convex-dev/agent/test';
import rateLimiterTest from '@convex-dev/rate-limiter/test';
import resendTest from '@convex-dev/resend/test';
import workOSAuthKitTest from '@convex-dev/workos-authkit/test';
import { convexTest } from 'convex-test';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  buildCsvImportUndoneProps,
  buildMcpProposalDecidedProps,
} from '../src/lib/analytics/events';
import { api, components, internal } from './_generated/api';
import { currentDate } from './banking/planActivity';
import { computeDedupeKey } from './lib/csvDedupe';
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
const TODAY = currentDate('Europe/Rome');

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
  const header = { alg: 'RS256', kid: 'test_kid_p3' };
  const payload = {
    iss: ISSUER,
    aud: RESOURCE,
    sub: 'user_a',
    sid: 'grant_p3_a',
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
  publicJwk = { ...jwk, kty: jwk.kty ?? 'RSA', kid: 'test_kid_p3', alg: 'RS256', use: 'sig' };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.startsWith(ISSUER)) {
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

describe('MCP Phase 3: CSV import proposal & Undo import', () => {
  test('tool catalog includes propose_csv_import (11 total) and respects MCP_WRITES_ENABLED kill switch', async () => {
    expect(MCP_ALL_TOOL_NAMES).toHaveLength(11);
    expect(MCP_ALL_TOOL_NAMES).toContain('propose_csv_import');
    expect(MCP_SERVER_INSTRUCTIONS).toContain('propose_csv_import');

    const t = createTestEnv();
    const { manualAccountId } = await seedUserFixtures(t, 'user_a');
    const token = await mintWorkosToken({ sub: 'user_a' });
    await enableGrantWrite(t, 'user_a', token);

    process.env.MCP_WRITES_ENABLED = 'false';
    const listDisabled = await rpcCall(t, token, { jsonrpc: '2.0', id: 1, method: 'tools/list' });
    const listDisabledJson = (await listDisabled.json()) as { result: { tools: Array<{ name: string }> } };
    expect(listDisabledJson.result.tools.map((x) => x.name)).not.toContain('propose_csv_import');

    const callDisabled = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'propose_csv_import',
        arguments: {
          idempotencyKey: 'csv-disabled-key-0001',
          accountId: manualAccountId,
          rows: [{ bookingDate: TODAY, direction: 'DBIT', amountMinor: '500', currency: 'EUR', description: 'Coffee' }],
        },
      },
    });
    const callDisabledJson = (await callDisabled.json()) as {
      result: { isError: boolean; structuredContent: { code: string } };
    };
    expect(callDisabledJson.result.isError).toBe(true);
    expect(callDisabledJson.result.structuredContent.code).toBe('writes_disabled');

    process.env.MCP_WRITES_ENABLED = 'true';
    const listEnabled = await rpcCall(t, token, { jsonrpc: '2.0', id: 3, method: 'tools/list' });
    const listEnabledJson = (await listEnabled.json()) as { result: { tools: Array<{ name: string }> } };
    expect(listEnabledJson.result.tools).toHaveLength(11);
    expect(listEnabledJson.result.tools.map((x) => x.name)).toContain('propose_csv_import');
  });

  test('propose_csv_import -> approval -> balance delta -> cross-surface dedupe -> idempotent re-approval -> undo', async () => {
    const t = createTestEnv();
    const { manualAccountId } = await seedUserFixtures(t, 'user_a');
    const token = await mintWorkosToken({ sub: 'user_a' });
    await enableGrantWrite(t, 'user_a', token);
    const asA = t.withIdentity({ subject: 'user_a' });

    // Pre-import 1 row via web to verify web <-> MCP deduplication
    const webDedupeKey = await computeDedupeKey({
      bookingDate: TODAY,
      direction: 'DBIT',
      amountMinor: 450n,
      currency: 'EUR',
      description: 'Corner Café',
    });
    const webBatch = await asA.mutation(api.banking.csvImport.importManualTransactionsBatch, {
      accountId: manualAccountId,
      sourceName: 'web-export.csv',
      rows: [
        {
          bookingDate: TODAY,
          direction: 'DBIT',
          amount: { amountMinor: 450n, currency: 'EUR' },
          description: 'Corner Café',
          dedupeKey: webDedupeKey,
        },
      ],
    });
    expect(webBatch.imported).toBe(1);
    expect(webBatch.importBatchId).toBeDefined();

    // Propose CSV import via MCP with 1 duplicate (matches web row), 2 new rows (1 debit, 1 credit), and 1 in-batch duplicate
    const proposeRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 'csv-1',
      method: 'tools/call',
      params: {
        name: 'propose_csv_import',
        arguments: {
          idempotencyKey: 'csv-import-key-0001',
          accountId: manualAccountId,
          sourceName: 'november.csv',
          rows: [
            { bookingDate: TODAY, direction: 'DBIT', amountMinor: '450', currency: 'EUR', description: '  corner   café ' },
            { bookingDate: TODAY, direction: 'DBIT', amountMinor: '1250', currency: 'EUR', description: 'Supermarket', counterpartyName: 'Esselunga' },
            { bookingDate: TODAY, direction: 'DBIT', amountMinor: '1250', currency: 'EUR', description: 'Supermarket' },
            { bookingDate: TODAY, direction: 'CRDT', amountMinor: '5000', currency: 'EUR', description: '=SUM(A1:A2) Refund' },
          ],
        },
      },
    });
    const proposeJson = (await proposeRes.json()) as {
      result: {
        isError: boolean;
        structuredContent: {
          proposalId: string;
          kind: string;
          status: string;
          approvalUrl: string;
          csvPreview: {
            totalRows: number;
            validCount: number;
            duplicateCount: number;
            errorCount: number;
            totalCreditsMinor: string;
            totalDebitsMinor: string;
          };
        };
      };
    };
    expect(proposeJson.result.isError).toBe(false);
    const { proposalId, csvPreview } = proposeJson.result.structuredContent;
    expect(csvPreview).toMatchObject({
      totalRows: 4,
      validCount: 2,
      duplicateCount: 2,
      errorCount: 0,
      totalCreditsMinor: '5000',
      totalDebitsMinor: '1250',
    });

    // Idempotent replay with same key & args returns same proposalId
    const replayRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 'csv-1-replay',
      method: 'tools/call',
      params: {
        name: 'propose_csv_import',
        arguments: {
          idempotencyKey: 'csv-import-key-0001',
          accountId: manualAccountId,
          sourceName: 'november.csv',
          rows: [
            { bookingDate: TODAY, direction: 'DBIT', amountMinor: '450', currency: 'EUR', description: '  corner   café ' },
            { bookingDate: TODAY, direction: 'DBIT', amountMinor: '1250', currency: 'EUR', description: 'Supermarket', counterpartyName: 'Esselunga' },
            { bookingDate: TODAY, direction: 'DBIT', amountMinor: '1250', currency: 'EUR', description: 'Supermarket' },
            { bookingDate: TODAY, direction: 'CRDT', amountMinor: '5000', currency: 'EUR', description: '=SUM(A1:A2) Refund' },
          ],
        },
      },
    });
    const replayJson = (await replayRes.json()) as {
      result: { structuredContent: { proposalId: string; replayed: boolean } };
    };
    expect(replayJson.result.structuredContent.proposalId).toBe(proposalId);
    expect(replayJson.result.structuredContent.replayed).toBe(true);

    // Different args with same idempotencyKey -> idempotency_conflict
    const conflictRes = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 'csv-1-conflict',
      method: 'tools/call',
      params: {
        name: 'propose_csv_import',
        arguments: {
          idempotencyKey: 'csv-import-key-0001',
          accountId: manualAccountId,
          rows: [{ bookingDate: TODAY, direction: 'DBIT', amountMinor: '999', currency: 'EUR', description: 'Other' }],
        },
      },
    });
    const conflictJson = (await conflictRes.json()) as {
      result: { isError: boolean; structuredContent: { code: string } };
    };
    expect(conflictJson.result.isError).toBe(true);
    expect(conflictJson.result.structuredContent.code).toBe('idempotency_conflict');

    // In-app approval page query shows full preview & rows
    const details = await asA.query(api.mcp.manage.getMcpProposalForApproval, { proposalId });
    expect(details.found).toBe(true);
    if (details.found) {
      expect(details.kind).toBe('propose_csv_import');
      expect(details.csvImportDetails?.validCount).toBe(2);
      expect(details.csvImportDetails?.rows).toHaveLength(2);
      expect(details.csvImportDetails?.rows[1]?.description).toBe('=SUM(A1:A2) Refund');
    }

    // Approve proposal
    const approved = await asA.mutation(api.mcp.manage.approveMcpProposal, { proposalId });
    expect(approved.ok).toBe(true);
    if (!approved.ok) throw new Error('expected approval ok');
    expect(approved.kind).toBe('propose_csv_import');
    const mcpBatchId = approved.resultEntityId;

    // Second approval is refused as already_executed and does NOT duplicate rows
    const secondApprove = await asA.mutation(api.mcp.manage.approveMcpProposal, { proposalId });
    expect(secondApprove.ok).toBe(false);
    if (!secondApprove.ok) {
      expect(secondApprove.reason).toBe('already_executed');
      expect(secondApprove.resultEntityId).toBe(mcpBatchId);
    }

    // Check balance: 100000 - 450 (web) - 1250 + 5000 (mcp) = 103300
    const balanceAfterImport = await t.run(async (ctx) =>
      ctx.db
        .query('accountBalances')
        .withIndex('by_accountId_and_fetchedAtMs', (q) => q.eq('accountId', manualAccountId))
        .order('desc')
        .first(),
    );
    expect(balanceAfterImport?.amount.amountMinor).toBe(103300n);

    // List CSV imports shows both web and mcp batches
    const batches = await asA.query(api.banking.csvImport.listCsvImports, {});
    expect(batches).toHaveLength(2);
    expect(batches.map((b) => b.source).sort()).toEqual(['mcp', 'web']);

    // Simulate background system triage updating one MCP row -> Undo should STILL work!
    const mcpBatchDoc = batches.find((b) => b.source === 'mcp')!;
    await t.run(async (ctx) => {
      const rows = await ctx.db
        .query('transactions')
        .withIndex('by_userId_and_importBatchId', (q) =>
          q.eq('userId', 'user_a').eq('importBatchId', mcpBatchDoc._id),
        )
        .collect();
      expect(rows).toHaveLength(2);
      const triageNow = Date.now() + 5000;
      await ctx.db.patch('transactions', rows[0]._id, {
        classificationConfidence: 0.72,
        lastSystemTriageAtMs: triageNow,
        updatedAtMs: triageNow,
      });
    });

    // Undo MCP import -> removes exactly its 2 rows, restores balance to 99550 (100000 - 450)
    const undo1 = await asA.mutation(api.banking.csvImport.undoCsvImport, {
      importBatchId: mcpBatchDoc._id,
    });
    expect(undo1).toMatchObject({ status: 'undone', deletedCount: 2, source: 'mcp', rowCount: 2 });

    const balanceAfterUndo = await t.run(async (ctx) =>
      ctx.db
        .query('accountBalances')
        .withIndex('by_accountId_and_fetchedAtMs', (q) => q.eq('accountId', manualAccountId))
        .order('desc')
        .first(),
    );
    expect(balanceAfterUndo?.amount.amountMinor).toBe(99550n);

    // Second undo is an idempotent no-op
    const undo2 = await asA.mutation(api.banking.csvImport.undoCsvImport, {
      importBatchId: mcpBatchDoc._id,
    });
    expect(undo2).toMatchObject({ status: 'already_undone', deletedCount: 0, source: 'mcp', rowCount: 2 });
  });

  test('rejects >100 rows, over-long descriptions (no truncation), bidi/control chars, and linked accounts', async () => {
    const t = createTestEnv();
    const { manualAccountId, linkedAccountId } = await seedUserFixtures(t, 'user_a');
    const token = await mintWorkosToken({ sub: 'user_a' });
    await enableGrantWrite(t, 'user_a', token);

    // 101 rows -> rejected
    const rows101 = Array.from({ length: 101 }, (_, i) => ({
      bookingDate: TODAY,
      direction: 'DBIT',
      amountMinor: String(100 + i),
      currency: 'EUR',
      description: `Row ${i}`,
    }));
    const res101 = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 'cap-101',
      method: 'tools/call',
      params: {
        name: 'propose_csv_import',
        arguments: { idempotencyKey: 'csv-cap-101-key-0001', accountId: manualAccountId, rows: rows101 },
      },
    });
    const json101 = (await res101.json()) as { result: { isError: boolean; structuredContent: { code: string; message: string } } };
    expect(json101.result.isError).toBe(true);
    expect(json101.result.structuredContent.code).toBe('invalid_arguments');
    expect(json101.result.structuredContent.message).toContain('100');

    // Over-long description (>200 chars) -> rejected, never truncated
    const resLong = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 'long-desc',
      method: 'tools/call',
      params: {
        name: 'propose_csv_import',
        arguments: {
          idempotencyKey: 'csv-long-desc-key-01',
          accountId: manualAccountId,
          rows: [{ bookingDate: TODAY, direction: 'DBIT', amountMinor: '500', currency: 'EUR', description: 'A'.repeat(201) }],
        },
      },
    });
    const jsonLong = (await resLong.json()) as { result: { isError: boolean; structuredContent: { code: string; message: string } } };
    expect(jsonLong.result.isError).toBe(true);
    expect(jsonLong.result.structuredContent.code).toBe('invalid_arguments');
    expect(jsonLong.result.structuredContent.message).toContain('200');

    // Bidi override character -> rejected
    const resBidi = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 'bidi-desc',
      method: 'tools/call',
      params: {
        name: 'propose_csv_import',
        arguments: {
          idempotencyKey: 'csv-bidi-desc-key-01',
          accountId: manualAccountId,
          rows: [{ bookingDate: TODAY, direction: 'DBIT', amountMinor: '500', currency: 'EUR', description: 'Coffee \u202Eattack' }],
        },
      },
    });
    const jsonBidi = (await resBidi.json()) as { result: { isError: boolean; structuredContent: { code: string } } };
    expect(jsonBidi.result.isError).toBe(true);
    expect(jsonBidi.result.structuredContent.code).toBe('invalid_arguments');

    // Linked bank account -> rejected (manual accounts only)
    const resLinked = await rpcCall(t, token, {
      jsonrpc: '2.0',
      id: 'linked-acc',
      method: 'tools/call',
      params: {
        name: 'propose_csv_import',
        arguments: {
          idempotencyKey: 'csv-linked-acc-key-1',
          accountId: linkedAccountId,
          rows: [{ bookingDate: TODAY, direction: 'DBIT', amountMinor: '500', currency: 'EUR', description: 'Coffee' }],
        },
      },
    });
    const jsonLinked = (await resLinked.json()) as { result: { isError: boolean; structuredContent: { code: string } } };
    expect(jsonLinked.result.isError).toBe(true);
    expect(jsonLinked.result.structuredContent.code).toBe('not_found');
  });

  test('undo import refuses edited, reclassified, deleted rows, cross-user attempts, and deleted profiles; supports multi-batch web undo', async () => {
    const t = createTestEnv();
    const { manualAccountId, categoryId } = await seedUserFixtures(t, 'user_a');
    await seedUserFixtures(t, 'user_b');
    const asA = t.withIdentity({ subject: 'user_a' });
    const asB = t.withIdentity({ subject: 'user_b' });

    // 1. Multi-batch web import sharing one importBatchId
    const dk1 = await computeDedupeKey({ bookingDate: TODAY, direction: 'DBIT', amountMinor: 1000n, currency: 'EUR', description: 'Batch 1 Row' });
    const dk2 = await computeDedupeKey({ bookingDate: TODAY, direction: 'DBIT', amountMinor: 2000n, currency: 'EUR', description: 'Batch 2 Row' });
    const b1 = await asA.mutation(api.banking.csvImport.importManualTransactionsBatch, {
      accountId: manualAccountId,
      sourceName: 'multi.csv',
      rows: [{ bookingDate: TODAY, direction: 'DBIT', amount: { amountMinor: 1000n, currency: 'EUR' }, description: 'Batch 1 Row', dedupeKey: dk1 }],
    });
    const b2 = await asA.mutation(api.banking.csvImport.importManualTransactionsBatch, {
      accountId: manualAccountId,
      importBatchId: b1.importBatchId,
      rows: [{ bookingDate: TODAY, direction: 'DBIT', amount: { amountMinor: 2000n, currency: 'EUR' }, description: 'Batch 2 Row', dedupeKey: dk2 }],
    });
    expect(b2.importBatchId).toBe(b1.importBatchId);

    // Cross-user undo refused
    await expect(
      asB.mutation(api.banking.csvImport.undoCsvImport, { importBatchId: b1.importBatchId! }),
    ).rejects.toThrow('CSV import batch not found');

    // Undo multi-batch web import removes BOTH rows and restores balance to 100000
    const undoneMulti = await asA.mutation(api.banking.csvImport.undoCsvImport, {
      importBatchId: b1.importBatchId!,
    });
    expect(undoneMulti).toMatchObject({ status: 'undone', deletedCount: 2, source: 'web', rowCount: 2 });

    // 2. Reclassified row blocks undo
    const dk3 = await computeDedupeKey({ bookingDate: TODAY, direction: 'DBIT', amountMinor: 1500n, currency: 'EUR', description: 'Reclass Row' });
    const bReclass = await asA.mutation(api.banking.csvImport.importManualTransactionsBatch, {
      accountId: manualAccountId,
      rows: [{ bookingDate: TODAY, direction: 'DBIT', amount: { amountMinor: 1500n, currency: 'EUR' }, description: 'Reclass Row', dedupeKey: dk3 }],
    });
    const txReclass = await t.run(async (ctx) =>
      ctx.db
        .query('transactions')
        .withIndex('by_userId_and_importBatchId', (q) =>
          q.eq('userId', 'user_a').eq('importBatchId', bReclass.importBatchId),
        )
        .unique(),
    );
    // Ensure updatedAtMs advances beyond importedAtMs
    await t.run(async (ctx) => {
      await ctx.db.patch('transactions', txReclass!._id, { importedAtMs: txReclass!.importedAtMs - 1000 });
    });
    await asA.mutation(api.banking.transactions.setCategory, {
      transactionId: txReclass!._id,
      categoryId,
    });
    await expect(
      asA.mutation(api.banking.csvImport.undoCsvImport, { importBatchId: bReclass.importBatchId! }),
    ).rejects.toThrow('edited or reclassified');

    // 3. Deleted row blocks undo
    const dk4 = await computeDedupeKey({ bookingDate: TODAY, direction: 'DBIT', amountMinor: 700n, currency: 'EUR', description: 'Del Row 1' });
    const dk5 = await computeDedupeKey({ bookingDate: TODAY, direction: 'DBIT', amountMinor: 800n, currency: 'EUR', description: 'Del Row 2' });
    const bDel = await asA.mutation(api.banking.csvImport.importManualTransactionsBatch, {
      accountId: manualAccountId,
      rows: [
        { bookingDate: TODAY, direction: 'DBIT', amount: { amountMinor: 700n, currency: 'EUR' }, description: 'Del Row 1', dedupeKey: dk4 },
        { bookingDate: TODAY, direction: 'DBIT', amount: { amountMinor: 800n, currency: 'EUR' }, description: 'Del Row 2', dedupeKey: dk5 },
      ],
    });
    const delRows = await t.run(async (ctx) =>
      ctx.db
        .query('transactions')
        .withIndex('by_userId_and_importBatchId', (q) =>
          q.eq('userId', 'user_a').eq('importBatchId', bDel.importBatchId),
        )
        .collect(),
    );
    await asA.mutation(api.banking.manualTransactions.deleteManualTransaction, {
      transactionId: delRows[0]._id,
    });
    await expect(
      asA.mutation(api.banking.csvImport.undoCsvImport, { importBatchId: bDel.importBatchId! }),
    ).rejects.toThrow('already deleted');

    // 4. Deleted user profile blocks undo
    await t.run(async (ctx) => {
      await ctx.db.insert('userProfiles', {
        authUserId: 'user_a',
        email: 'user_a@example.com',
        status: 'deleted',
        lastSyncedAtMs: Date.now(),
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      });
    });
    await expect(
      asA.mutation(api.banking.csvImport.undoCsvImport, { importBatchId: bDel.importBatchId! }),
    ).rejects.toThrow('Account is no longer active');
  });

  test('GDPR data export includes csvImports and account erasure wipes user_a csvImports while preserving user_b', async () => {
    const t = createTestEnv();
    const { manualAccountId: accA } = await seedUserFixtures(t, 'user_a');
    const { manualAccountId: accB } = await seedUserFixtures(t, 'user_b');
    const asA = t.withIdentity({ subject: 'user_a' });
    const asB = t.withIdentity({ subject: 'user_b' });

    const dkA = await computeDedupeKey({ bookingDate: TODAY, direction: 'DBIT', amountMinor: 500n, currency: 'EUR', description: 'User A CSV' });
    const dkB = await computeDedupeKey({ bookingDate: TODAY, direction: 'DBIT', amountMinor: 600n, currency: 'EUR', description: 'User B CSV' });
    await asA.mutation(api.banking.csvImport.importManualTransactionsBatch, {
      accountId: accA,
      rows: [{ bookingDate: TODAY, direction: 'DBIT', amount: { amountMinor: 500n, currency: 'EUR' }, description: 'User A CSV', dedupeKey: dkA }],
    });
    await asB.mutation(api.banking.csvImport.importManualTransactionsBatch, {
      accountId: accB,
      rows: [{ bookingDate: TODAY, direction: 'DBIT', amount: { amountMinor: 600n, currency: 'EUR' }, description: 'User B CSV', dedupeKey: dkB }],
    });

    const exported = await t.query(internal.dataExport.collectExportPage, {
      userId: 'user_a',
      table: 'csvImports',
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(exported.page).toHaveLength(1);

    // Run misc wipe step for user_a
    const res = await t.mutation(internal.accountDeletionPlanning.wipePlanningBatch, {
      userId: 'user_a',
      stage: 'misc',
    });
    // Loop until done
    if (!res.done) {
      await t.mutation(internal.accountDeletionPlanning.wipePlanningBatch, {
        userId: 'user_a',
        stage: 'misc',
      });
    }

    const remaining = await t.run(async (ctx) => ({
      a: await ctx.db.query('csvImports').withIndex('by_userId', (q) => q.eq('userId', 'user_a')).collect(),
      b: await ctx.db.query('csvImports').withIndex('by_userId', (q) => q.eq('userId', 'user_b')).collect(),
    }));
    expect(remaining.a).toHaveLength(0);
    expect(remaining.b).toHaveLength(1);
  });

  test('PostHog analytics helpers map propose_csv_import and csv_import_undone buckets accurately', () => {
    expect(buildMcpProposalDecidedProps('propose_csv_import', 'approved')).toEqual({
      kind: 'csv_import',
      outcome: 'approved',
    });
    expect(buildCsvImportUndoneProps('web', 5)).toEqual({ source: 'web', rows_bucket: '1-10' });
    expect(buildCsvImportUndoneProps('mcp', 25)).toEqual({ source: 'mcp', rows_bucket: '11-50' });
    expect(buildCsvImportUndoneProps('mcp', 100)).toEqual({ source: 'mcp', rows_bucket: '51-100' });
    expect(buildCsvImportUndoneProps('web', 150)).toEqual({ source: 'web', rows_bucket: '100+' });
  });
});
