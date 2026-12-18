/// <reference types="vite/client" />

import { convexTest } from 'convex-test';
import workOSAuthKitTest from '@convex-dev/workos-authkit/test';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { api, components, internal } from './_generated/api';
import schema from './schema';

process.env.WORKOS_CLIENT_ID ??= 'client_test';
process.env.WORKOS_API_KEY ??= 'sk_test';
process.env.WORKOS_WEBHOOK_SECRET ??= 'whsec_test';

const modules = import.meta.glob(['./_generated/*.js', './auth.ts', './banking/*.ts', './lib/*.ts', './userSettings.ts']);

function createTest() {
  const t = convexTest(schema, modules);
  workOSAuthKitTest.register(t);
  return t;
}

type TestHarness = ReturnType<typeof createTest>;

async function seedAuthKitUser(t: TestHarness, userId: string, timeZone: string) {
  const timestamp = '2026-01-01T00:00:00.000Z';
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
  await t.run(async (ctx) => {
    const now = Date.now();
    await ctx.db.insert('userSettings', {
      userId,
      timeZone,
      createdAtMs: now,
      updatedAtMs: now,
    });
  });
}

describe('banking server date producers respect user time zones (decision 0027)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test('manualAccounts writes opening and updated balance referenceDate in user local time', async () => {
    const t = createTest();
    await seedAuthKitUser(t, 'user_rome', 'Europe/Rome');
    await seedAuthKitUser(t, 'user_la', 'America/Los_Angeles');

    // 2026-12-31T23:30:00Z => 2027-01-01 in Europe/Rome, 2026-12-31 in America/Los_Angeles
    vi.useFakeTimers({ now: new Date('2026-12-31T23:30:00.000Z') });

    const romeAccountId = await t
      .withIdentity({ subject: 'user_rome' })
      .mutation(api.banking.manualAccounts.createManualAccount, {
        name: 'Rome Cash',
        accountType: 'CASH',
        currency: 'EUR',
      });
    const laAccountId = await t
      .withIdentity({ subject: 'user_la' })
      .mutation(api.banking.manualAccounts.createManualAccount, {
        name: 'LA Cash',
        accountType: 'CASH',
        currency: 'USD',
      });

    await t
      .withIdentity({ subject: 'user_rome' })
      .mutation(api.banking.manualAccounts.setManualAccountBalance, {
        accountId: romeAccountId,
        amount: { amountMinor: 5000n, currency: 'EUR' },
      });
    await t
      .withIdentity({ subject: 'user_la' })
      .mutation(api.banking.manualAccounts.setManualAccountBalance, {
        accountId: laAccountId,
        amount: { amountMinor: 5000n, currency: 'USD' },
      });

    const romeBalances = await t.run(async (ctx) =>
      ctx.db
        .query('accountBalances')
        .withIndex('by_accountId_and_fetchedAtMs', (q) => q.eq('accountId', romeAccountId))
        .collect(),
    );
    const laBalances = await t.run(async (ctx) =>
      ctx.db
        .query('accountBalances')
        .withIndex('by_accountId_and_fetchedAtMs', (q) => q.eq('accountId', laAccountId))
        .collect(),
    );

    expect(romeBalances.map((b) => b.referenceDate)).toEqual(['2027-01-01', '2027-01-01']);
    expect(laBalances.map((b) => b.referenceDate)).toEqual(['2026-12-31', '2026-12-31']);
  });

  test('accounts.getBalanceHistory buckets balances without referenceDate in user local time', async () => {
    const t = createTest();
    await seedAuthKitUser(t, 'user_rome_bh', 'Europe/Rome');
    await seedAuthKitUser(t, 'user_la_bh', 'America/Los_Angeles');

    const instantMs = new Date('2027-01-01T02:00:00.000Z').getTime(); // 2027-01-01 in Rome, 2026-12-31 in LA

    const [romeAccountId, laAccountId] = await t.run(async (ctx) => {
      const romeConn = await ctx.db.insert('providerConnections', {
        userId: 'user_rome_bh',
        provider: 'manual',
        displayName: 'Manual',
        status: 'active',
        createdAtMs: instantMs,
        updatedAtMs: instantMs,
      });
      const romeAcc = await ctx.db.insert('financialAccounts', {
        userId: 'user_rome_bh',
        providerConnectionId: romeConn,
        provider: 'manual',
        providerAccountId: 'rome_1',
        name: 'Rome Checking',
        accountType: 'CACC',
        currency: 'EUR',
        status: 'active',
        syncEnabled: false,
        createdAtMs: instantMs,
        updatedAtMs: instantMs,
      });
      await ctx.db.insert('accountBalances', {
        userId: 'user_rome_bh',
        accountId: romeAcc,
        providerConnectionId: romeConn,
        provider: 'manual',
        balanceType: 'closingBooked',
        amount: { amountMinor: 10000n, currency: 'EUR' },
        fetchedAtMs: instantMs,
      });

      const laConn = await ctx.db.insert('providerConnections', {
        userId: 'user_la_bh',
        provider: 'manual',
        displayName: 'Manual',
        status: 'active',
        createdAtMs: instantMs,
        updatedAtMs: instantMs,
      });
      const laAcc = await ctx.db.insert('financialAccounts', {
        userId: 'user_la_bh',
        providerConnectionId: laConn,
        provider: 'manual',
        providerAccountId: 'la_1',
        name: 'LA Checking',
        accountType: 'CACC',
        currency: 'USD',
        status: 'active',
        syncEnabled: false,
        createdAtMs: instantMs,
        updatedAtMs: instantMs,
      });
      await ctx.db.insert('accountBalances', {
        userId: 'user_la_bh',
        accountId: laAcc,
        providerConnectionId: laConn,
        provider: 'manual',
        balanceType: 'closingBooked',
        amount: { amountMinor: 10000n, currency: 'USD' },
        fetchedAtMs: instantMs,
      });

      return [romeAcc, laAcc] as const;
    });

    const romeHistory = await t
      .withIdentity({ subject: 'user_rome_bh' })
      .query(api.banking.accounts.getBalanceHistory, { accountId: romeAccountId });
    const laHistory = await t
      .withIdentity({ subject: 'user_la_bh' })
      .query(api.banking.accounts.getBalanceHistory, { accountId: laAccountId });

    expect(romeHistory.map((row) => row.date)).toEqual(['2027-01-01']);
    expect(laHistory.map((row) => row.date)).toEqual(['2026-12-31']);
  });

  test('autoCloseDueUsageCycles evaluates close boundary in each facility owner time zone', async () => {
    const t = createTest();
    await seedAuthKitUser(t, 'user_rome_cc', 'Europe/Rome');
    await seedAuthKitUser(t, 'user_la_cc', 'America/Los_Angeles');

    // 2026-12-31T23:30:00Z => 2027-01-01 in Rome (past 2026-12-31 boundary),
    // 2026-12-31 in LA (on boundary, NOT past it yet).
    vi.useFakeTimers({ now: new Date('2026-12-31T23:30:00.000Z') });

    const [romeFacilityId, laFacilityId] = await t.run(async (ctx) => {
      const now = Date.now();
      const romeFac = await ctx.db.insert('creditFacilities', {
        userId: 'user_rome_cc',
        source: 'manual',
        provider: 'manual',
        name: 'Rome Card',
        facilityType: 'cardCreditLine',
        repaymentType: 'statementBalance',
        limitAmount: { amountMinor: 200000n, currency: 'EUR' },
        usedAmount: { amountMinor: 50000n, currency: 'EUR' },
        statementDayOfMonth: 31,
        paymentDayOfMonth: 15,
        status: 'active',
        createdAtMs: now,
        updatedAtMs: now,
      });
      await ctx.db.insert('creditFacilityUsageCycles', {
        userId: 'user_rome_cc',
        creditFacilityId: romeFac,
        cycleMonth: '2026-12',
        dueDate: '2027-01-15',
        trackedAmount: { amountMinor: 50000n, currency: 'EUR' },
        status: 'open',
        createdAtMs: now,
        updatedAtMs: now,
      });

      const laFac = await ctx.db.insert('creditFacilities', {
        userId: 'user_la_cc',
        source: 'manual',
        provider: 'manual',
        name: 'LA Card',
        facilityType: 'cardCreditLine',
        repaymentType: 'statementBalance',
        limitAmount: { amountMinor: 200000n, currency: 'USD' },
        usedAmount: { amountMinor: 50000n, currency: 'USD' },
        statementDayOfMonth: 31,
        paymentDayOfMonth: 15,
        status: 'active',
        createdAtMs: now,
        updatedAtMs: now,
      });
      await ctx.db.insert('creditFacilityUsageCycles', {
        userId: 'user_la_cc',
        creditFacilityId: laFac,
        cycleMonth: '2026-12',
        dueDate: '2027-01-15',
        trackedAmount: { amountMinor: 50000n, currency: 'USD' },
        status: 'open',
        createdAtMs: now,
        updatedAtMs: now,
      });

      return [romeFac, laFac] as const;
    });

    const result = await t.mutation(internal.banking.credit.autoCloseDueUsageCycles, { limit: 20 });
    expect(result.closed).toBe(1);

    const [romeCycles, laCycles] = await t.run(async (ctx) => {
      const r = await ctx.db
        .query('creditFacilityUsageCycles')
        .withIndex('by_creditFacilityId_and_cycleMonth', (q) =>
          q.eq('creditFacilityId', romeFacilityId).eq('cycleMonth', '2026-12'),
        )
        .collect();
      const l = await ctx.db
        .query('creditFacilityUsageCycles')
        .withIndex('by_creditFacilityId_and_cycleMonth', (q) =>
          q.eq('creditFacilityId', laFacilityId).eq('cycleMonth', '2026-12'),
        )
        .collect();
      return [r, l] as const;
    });

    expect(romeCycles[0]?.status).toBe('scheduled');
    expect(laCycles[0]?.status).toBe('open');
  });

  test('payDown.getPayDownOverview computes debtFreeDate from user local today', async () => {
    const t = createTest();
    await seedAuthKitUser(t, 'user_rome_pd', 'Europe/Rome');
    await seedAuthKitUser(t, 'user_la_pd', 'America/Los_Angeles');

    // 2027-03-14T23:30:00Z => 2027-03-15 in Rome, 2027-03-14 in LA
    vi.useFakeTimers({ now: new Date('2027-03-14T23:30:00.000Z') });

    await t.run(async (ctx) => {
      const now = Date.now();
      for (const [userId, currency] of [
        ['user_rome_pd', 'EUR'],
        ['user_la_pd', 'USD'],
      ] as const) {
        const facId = await ctx.db.insert('creditFacilities', {
          userId,
          source: 'manual',
          provider: 'manual',
          name: 'Personal Loan',
          facilityType: 'personalLoan',
          repaymentType: 'installmentPlan',
          limitAmount: { amountMinor: 100000n, currency },
          usedAmount: { amountMinor: 100000n, currency },
          annualNominalRateBps: 0,
          minimumPaymentAmount: { amountMinor: 50000n, currency },
          status: 'active',
          createdAtMs: now,
          updatedAtMs: now,
        });
        await ctx.db.insert('creditFacilityInstallmentPlans', {
          userId,
          creditFacilityId: facId,
          name: 'Personal Loan',
          principalAmount: { amountMinor: 100000n, currency },
          outstandingAmount: { amountMinor: 100000n, currency },
          monthlyPaymentAmount: { amountMinor: 50000n, currency },
          installmentCount: 2,
          remainingInstallments: 2,
          startDate: '2026-12-01',
          nextPaymentDate: '2027-01-01',
          endDate: '2027-02-01',
          status: 'active',
          createdAtMs: now,
          updatedAtMs: now,
        });
      }
    });

    const romeOverview = await t
      .withIdentity({ subject: 'user_rome_pd' })
      .query(api.banking.payDown.getPayDownOverview, {});
    const laOverview = await t
      .withIdentity({ subject: 'user_la_pd' })
      .query(api.banking.payDown.getPayDownOverview, {});

    // 2 months from 2027-03-15 => 2027-05-15; 2 months from 2027-03-14 => 2027-05-14
    expect(romeOverview.facilities[0]?.debtFreeDate).toBe('2027-05-15');
    expect(laOverview.facilities[0]?.debtFreeDate).toBe('2027-05-14');
  });
});
