/// <reference types="vite/client" />
import agentTest from '@convex-dev/agent/test';
import rateLimiterTest from '@convex-dev/rate-limiter/test';
import resendTest from '@convex-dev/resend/test';
import workOSAuthKitTest from '@convex-dev/workos-authkit/test';
import { convexTest } from 'convex-test';
import { describe, expect, test, vi } from 'vitest';
import schema from './schema';

import { createManualTransactionCore } from './banking/manualTransactions';

vi.hoisted(() => {
  process.env.WORKOS_CLIENT_ID ??= 'client_test';
  process.env.WORKOS_API_KEY ??= 'sk_test';
  process.env.WORKOS_WEBHOOK_SECRET ??= 'whsec_test';
});

const modules = import.meta.glob([
  './_generated/*.js',
  './banking/**/*.ts',
  '!./banking/**/*.test.ts',
  './lib/**/*.ts',
  '!./lib/**/*.test.ts',
  './userSettings.ts',
]);

function createTestEnv() {
  const t = convexTest(schema, modules);
  workOSAuthKitTest.register(t);
  agentTest.register(t);
  resendTest.register(t);
  rateLimiterTest.register(t);
  return t;
}

describe('Phase 2 TDD: createManualTransactionCore idempotency & manual-only enforcement', () => {
  test('retrying with the same dedupeKey inserts only one transaction and applies balance delta once', async () => {
    const t = createTestEnv();
    const { accountId } = await t.run(async (ctx) => {
      const now = Date.now();
      const connId = await ctx.db.insert('providerConnections', {
        userId: 'user_tdd',
        provider: 'manual',
        displayName: 'Manual',
        status: 'active',
        createdAtMs: now,
        updatedAtMs: now,
      });
      const accId = await ctx.db.insert('financialAccounts', {
        userId: 'user_tdd',
        providerConnectionId: connId,
        provider: 'manual',
        providerAccountId: 'manual-cash-1',
        providerAccountHash: 'hash-cash-1',
        name: 'Cash',
        currency: 'EUR',
        status: 'active',
        syncEnabled: false,
        createdAtMs: now,
        updatedAtMs: now,
      });
      await ctx.db.insert('accountBalances', {
        userId: 'user_tdd',
        accountId: accId,
        providerConnectionId: connId,
        provider: 'manual',
        balanceType: 'CLBD',
        amount: { amountMinor: 10000n, currency: 'EUR' },
        referenceDate: '2026-12-18',
        fetchedAtMs: now,
      });
      return { accountId: accId };
    });

    const dedupeKey = 'manual|mcp|prop_idempotent_1';
    const [first, second] = await t.run(async (ctx) => {
      const r1 = await createManualTransactionCore(ctx, {
        userId: 'user_tdd',
        accountId,
        direction: 'DBIT',
        amount: { amountMinor: 1250n, currency: 'EUR' },
        bookingDate: '2026-12-18',
        description: 'Coffee',
        dedupeKey,
        manualAccountOnly: true,
      });
      const r2 = await createManualTransactionCore(ctx, {
        userId: 'user_tdd',
        accountId,
        direction: 'DBIT',
        amount: { amountMinor: 1250n, currency: 'EUR' },
        bookingDate: '2026-12-18',
        description: 'Coffee',
        dedupeKey,
        manualAccountOnly: true,
      });
      return [r1, r2];
    });

    expect(first.transactionId).toBe(second.transactionId);
    expect(first.deduplicated).toBe(false);
    expect(second.deduplicated).toBe(true);

    const { txCount, balanceMinor } = await t.run(async (ctx) => {
      const txs = await ctx.db
        .query('transactions')
        .withIndex('by_accountId_and_dedupeKey', (q) => q.eq('accountId', accountId).eq('dedupeKey', dedupeKey))
        .collect();
      const bal = await ctx.db
        .query('accountBalances')
        .withIndex('by_accountId_and_fetchedAtMs', (q) => q.eq('accountId', accountId)).order('desc')
        .first();
      return { txCount: txs.length, balanceMinor: bal?.amount.amountMinor };
    });

    expect(txCount).toBe(1);
    expect(balanceMinor).toBe(8750n); // 10000 - 1250 applied ONCE, not 7500
  });

  test('manualAccountOnly rejects linked bank accounts even for future booking dates (SCHD)', async () => {
    const t = createTestEnv();
    const { linkedAccountId } = await t.run(async (ctx) => {
      const now = Date.now();
      const connId = await ctx.db.insert('providerConnections', {
        userId: 'user_tdd',
        provider: 'enableBanking',
        displayName: 'My Bank',
        status: 'active',
        createdAtMs: now,
        updatedAtMs: now,
      });
      const accId = await ctx.db.insert('financialAccounts', {
        userId: 'user_tdd',
        providerConnectionId: connId,
        provider: 'enableBanking',
        providerAccountId: 'bank-1',
        providerAccountHash: 'hash-bank-1',
        name: 'Checking',
        currency: 'EUR',
        status: 'active',
        syncEnabled: true,
        createdAtMs: now,
        updatedAtMs: now,
      });
      return { linkedAccountId: accId };
    });

    await expect(
      t.run(async (ctx) => {
        await createManualTransactionCore(ctx, {
          userId: 'user_tdd',
          accountId: linkedAccountId,
          direction: 'DBIT',
          amount: { amountMinor: 500n, currency: 'EUR' },
          bookingDate: '2026-12-25', // future date -> SCHD
          description: 'Scheduled attempt on linked bank',
          dedupeKey: 'manual|mcp|prop_linked_reject',
          manualAccountOnly: true,
        });
      }),
    ).rejects.toThrow(/manual accounts/i);
  });
});
