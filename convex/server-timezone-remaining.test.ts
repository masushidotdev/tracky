/// <reference types="vite/client" />

import { convexTest } from 'convex-test';
import workOSAuthKitTest from '@convex-dev/workos-authkit/test';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { api, components, internal } from './_generated/api';
import { buildMoneyBoxFundingPlan } from './banking/planningMath';
import schema from './schema';

process.env.WORKOS_CLIENT_ID ??= 'client_test';
process.env.WORKOS_API_KEY ??= 'sk_test';
process.env.WORKOS_WEBHOOK_SECRET ??= 'whsec_test';

const modules = import.meta.glob([
  './_generated/*.js',
  './auth.ts',
  './banking/*.ts',
  './analyst/*.ts',
  './analyst/**/*.ts',
  './forecast/*.ts',
  './lib/*.ts',
  './subscriptions.ts',
  './userSettings.ts',
]);

function createTest() {
  const t = convexTest(schema, modules);
  workOSAuthKitTest.register(t);
  return t;
}

type TestHarness = ReturnType<typeof createTest>;

async function seedUser(t: TestHarness, userId: string, timeZone: string) {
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

describe('remaining server date producers respect user time zones (decision 0027)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test('subscriptions.getSubscriptions derives nextDueDate against the user local day', async () => {
    const t = createTest();
    await seedUser(t, 'user_rome_sub', 'Europe/Rome');
    await seedUser(t, 'user_la_sub', 'America/Los_Angeles');

    // 2026-12-31T23:30:00Z => 2027-01-01 in Rome, 2026-12-31 in LA.
    // A subscription starting 2026-12-31 is already due/past on 2027-01-01 (advances to 2027-01-31),
    // but still due on 2026-12-31 in LA.
    vi.useFakeTimers({ now: new Date('2026-12-31T23:30:00.000Z') });

    await t.run(async (ctx) => {
      const now = Date.now();
      for (const [userId, currency] of [
        ['user_rome_sub', 'EUR'],
        ['user_la_sub', 'USD'],
      ] as const) {
        await ctx.db.insert('subscriptions', {
          userId,
          name: 'Streaming',
          amount: { amountMinor: 1000n, currency },
          interval: 'month',
          intervalCount: 1,
          source: 'manual',
          startDate: '2026-12-31',
          trialPeriodDays: 0,
          status: 'active',
          createdAtMs: now,
          updatedAtMs: now,
        });
      }
    });

    const romeSubs = await t
      .withIdentity({ subject: 'user_rome_sub' })
      .query(api.subscriptions.getSubscriptions, {});
    const laSubs = await t
      .withIdentity({ subject: 'user_la_sub' })
      .query(api.subscriptions.getSubscriptions, {});

    expect(romeSubs[0]?.nextDueDate).toBe('2027-01-31');
    expect(laSubs[0]?.nextDueDate).toBe('2026-12-31');
  });

  test('planning.getPlanningPreference defaults anchorDate to the user local day', async () => {
    const t = createTest();
    await seedUser(t, 'user_rome_pref', 'Europe/Rome');
    await seedUser(t, 'user_la_pref', 'America/Los_Angeles');

    // 2026-12-31T23:30:00Z => 2027-01-01 in Rome, 2026-12-31 in LA
    vi.useFakeTimers({ now: new Date('2026-12-31T23:30:00.000Z') });

    const romePref = await t
      .withIdentity({ subject: 'user_rome_pref' })
      .query(api.banking.planning.getPlanningPreference, {});
    const laPref = await t
      .withIdentity({ subject: 'user_la_pref' })
      .query(api.banking.planning.getPlanningPreference, {});

    expect(romePref.anchorDate).toBe('2027-01-01');
    expect(laPref.anchorDate).toBe('2026-12-01');
  });

  test('buildMoneyBoxFundingPlan interprets createdAtMs in the user time zone', () => {
    const createdAtMs = new Date('2026-12-31T23:30:00.000Z').getTime();
    const romePlan = buildMoneyBoxFundingPlan({
      targetAmount: { amountMinor: 100000n, currency: 'EUR' },
      savedAmount: { amountMinor: 0n, currency: 'EUR' },
      targetDate: '2027-06-30',
      createdAtMs,
      asOfDate: '2027-01-01',
      timeZone: 'Europe/Rome',
    });
    const laPlan = buildMoneyBoxFundingPlan({
      targetAmount: { amountMinor: 100000n, currency: 'USD' },
      savedAmount: { amountMinor: 0n, currency: 'USD' },
      targetDate: '2027-06-30',
      createdAtMs,
      asOfDate: '2026-12-31',
      timeZone: 'America/Los_Angeles',
    });

    // Rome: Jan 2027..Jun 2027 = 6 months; LA: Dec 2026..Jun 2027 = 7 months
    expect(romePlan.monthsRemaining).toBe(6);
    expect(laPlan.monthsRemaining).toBe(7);
  });

  test('dispatchHealthScores enqueues each user job with their own local asOfDate', async () => {
    const t = createTest();
    await seedUser(t, 'user_rome_hs', 'Europe/Rome');
    await seedUser(t, 'user_la_hs', 'America/Los_Angeles');

    // 2026-12-31T23:30:00Z => 2027-01-01 in Rome, 2026-12-31 in LA
    vi.useFakeTimers({ now: new Date('2026-12-31T23:30:00.000Z') });

    await t.run(async (ctx) => {
      const now = Date.now();
      await ctx.db.insert('userProfiles', {
        authUserId: 'user_rome_hs',
        email: 'rome@example.com',
        locale: 'it',
        status: 'active',
        lastSyncedAtMs: now,
        createdAtMs: now,
        updatedAtMs: now,
      });
      await ctx.db.insert('userProfiles', {
        authUserId: 'user_la_hs',
        email: 'la@example.com',
        locale: 'en',
        status: 'active',
        lastSyncedAtMs: now,
        createdAtMs: now,
        updatedAtMs: now,
      });
    });

    await t.mutation(internal.analyst.proactive.jobs.dispatchHealthScores, { cursor: null });

    const jobs = await t.run(async (ctx) => ctx.db.query('proactiveJobs').collect());
    const byUser = new Map(jobs.map((job) => [job.userId, job.asOfDate]));

    expect(byUser.get('user_rome_hs')).toBe('2027-01-01');
    expect(byUser.get('user_la_hs')).toBe('2026-12-31');
  });
});
