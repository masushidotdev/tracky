/// <reference types="vite/client" />

import { makeFunctionReference } from 'convex/server';
import { convexTest } from 'convex-test';
import workOSAuthKitTest from '@convex-dev/workos-authkit/test';
import { describe, expect, test } from 'vitest';
import { components } from './_generated/api';
import schema from './schema';
import { getUserTimeZone } from './lib/userTimeZone';

process.env.WORKOS_CLIENT_ID ??= 'client_test';
process.env.WORKOS_API_KEY ??= 'sk_test';
process.env.WORKOS_WEBHOOK_SECRET ??= 'whsec_test';

const modules = import.meta.glob(['./_generated/*.js', './auth.ts', './userSettings.ts']);

type SettingsView = {
  userId: string;
  planTier: 'free' | 'pro';
  notifications: {
    billReminderLeadDays: Array<number>;
    emailEnabled: boolean;
    telegramEnabled: boolean;
  };
  timeZone?: string;
  hasStoredTimeZone?: boolean;
  createdAtMs?: number;
  updatedAtMs?: number;
};

const getMySettings = makeFunctionReference<'query', Record<string, never>, SettingsView>('userSettings:getMySettings');
const updateNotificationPreferences = makeFunctionReference<
  'mutation',
  {
    billReminderLeadDays: Array<number>;
    emailEnabled: boolean;
    telegramEnabled: boolean;
  },
  SettingsView
>('userSettings:updateNotificationPreferences');
const setTimeZone = makeFunctionReference<'mutation', { timeZone: string }, SettingsView & { timeZone: string }>(
  'userSettings:setTimeZone',
);
const seedTimeZone = makeFunctionReference<'mutation', { timeZone: string }, { seeded: boolean }>(
  'userSettings:seedTimeZone',
);

function createTest() {
  const t = convexTest(schema, modules);
  workOSAuthKitTest.register(t);
  return t;
}

async function seedAuthUser(t: ReturnType<typeof createTest>, userId: string) {
  const timestamp = '2026-07-16T08:00:00.000Z';
  await t.mutation(components.workOSAuthKit.lib.onWebhookEvent, {
    event: {
      id: `evt_${userId}`,
      createdAt: timestamp,
      event: 'user.created',
      data: {
        object: 'user',
        id: userId,
        email: `${userId}@example.com`,
        firstName: 'Settings',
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
}

describe('user settings', () => {
  test('returns notification and plan defaults without creating a document', async () => {
    const t = createTest();
    await seedAuthUser(t, 'user_defaults');
    const settings = await t.withIdentity({ subject: 'user_defaults' }).query(getMySettings, {});

    expect(settings).toMatchObject({
      userId: 'user_defaults',
      planTier: 'free',
      notifications: {
        billReminderLeadDays: [3],
        emailEnabled: false,
        telegramEnabled: false,
      },
    });
    await t.run(async (ctx) => {
      expect(await ctx.db.query('userSettings').withIndex('by_userId').take(10)).toHaveLength(0);
    });
  });

  test('upserts preferences, dedupes and sorts lead days, and preserves shared settings fields', async () => {
    const t = createTest();
    const userId = 'user_upsert';
    await seedAuthUser(t, userId);
    const now = Date.UTC(2026, 6, 16);
    await t.run(async (ctx) => {
      await ctx.db.insert('userSettings', {
        userId,
        planTier: 'pro',
        planUpdatedAtMs: now,
        createdAtMs: now,
        updatedAtMs: now,
      });
    });

    const asUser = t.withIdentity({ subject: userId });
    const first = await asUser.mutation(updateNotificationPreferences, {
      billReminderLeadDays: [7, 1, 3, 1],
      emailEnabled: true,
      telegramEnabled: false,
    });
    const second = await asUser.mutation(updateNotificationPreferences, {
      billReminderLeadDays: [],
      emailEnabled: false,
      telegramEnabled: true,
    });

    expect(first.planTier).toBe('pro');
    expect(first.notifications.billReminderLeadDays).toEqual([1, 3, 7]);
    expect(second.notifications).toEqual({
      billReminderLeadDays: [],
      emailEnabled: false,
      telegramEnabled: true,
    });
    await t.run(async (ctx) => {
      const rows = await ctx.db
        .query('userSettings')
        .withIndex('by_userId', (q) => q.eq('userId', userId))
        .take(10);
      expect(rows).toHaveLength(1);
      expect(rows[0]?.planTier).toBe('pro');
      expect(rows[0]?.planUpdatedAtMs).toBe(now);
      expect(rows[0]?.createdAtMs).toBe(now);
    });
  });

  test.each([
    [[0, 1, 2, 3, 4], 'more than 4'],
    [[-1], 'from 0 to 30'],
    [[31], 'from 0 to 30'],
    [[1.5], 'from 0 to 30'],
  ] as const)('rejects invalid lead days %j', async (billReminderLeadDays, errorText) => {
    const t = createTest();
    await seedAuthUser(t, 'user_invalid');
    await expect(
      t.withIdentity({ subject: 'user_invalid' }).mutation(updateNotificationPreferences, {
        billReminderLeadDays: [...billReminderLeadDays],
        emailEnabled: false,
        telegramEnabled: false,
      }),
    ).rejects.toThrow(errorText);
  });

  test('requires authentication for reads and writes', async () => {
    const t = createTest();
    await expect(t.query(getMySettings, {})).rejects.toThrow('Unauthorized');
    await expect(
      t.mutation(updateNotificationPreferences, {
        billReminderLeadDays: [3],
        emailEnabled: false,
        telegramEnabled: false,
      }),
    ).rejects.toThrow('Unauthorized');
  });

  describe('time zone (decision 0027)', () => {
    test('reads as UTC when none is stored, without creating a document', async () => {
      const t = createTest();
      await seedAuthUser(t, 'user_tz_default');
      const settings = await t.withIdentity({ subject: 'user_tz_default' }).query(getMySettings, {});
      expect(settings).toMatchObject({ timeZone: 'UTC', hasStoredTimeZone: false });
      await t.run(async (ctx) => {
        expect(await ctx.db.query('userSettings').withIndex('by_userId').take(10)).toHaveLength(0);
        expect(await getUserTimeZone(ctx, 'user_tz_default')).toBe('UTC');
      });
    });

    test('setTimeZone stores the zone, creates the row when needed and keeps other fields', async () => {
      const t = createTest();
      const userId = 'user_tz_set';
      await seedAuthUser(t, userId);
      const asUser = t.withIdentity({ subject: userId });

      expect(await asUser.mutation(setTimeZone, { timeZone: 'Europe/Rome' })).toMatchObject({
        timeZone: 'Europe/Rome',
        hasStoredTimeZone: true,
        planTier: 'free',
      });
      await asUser.mutation(updateNotificationPreferences, {
        billReminderLeadDays: [5],
        emailEnabled: true,
        telegramEnabled: false,
      });
      const changed = await asUser.mutation(setTimeZone, { timeZone: 'America/Los_Angeles' });

      expect(changed.timeZone).toBe('America/Los_Angeles');
      expect(changed.notifications.billReminderLeadDays).toEqual([5]);
      await t.run(async (ctx) => {
        const rows = await ctx.db
          .query('userSettings')
          .withIndex('by_userId', (q) => q.eq('userId', userId))
          .take(10);
        expect(rows).toHaveLength(1);
        expect(rows[0]?.timeZone).toBe('America/Los_Angeles');
        expect(await getUserTimeZone(ctx, userId)).toBe('America/Los_Angeles');
      });
    });

    test.each(['Mars/Olympus_Mons', '', '+01:00', 'Europe/Rome; DROP', 'x'.repeat(100)])(
      'setTimeZone rejects %j',
      async (timeZone) => {
        const t = createTest();
        await seedAuthUser(t, 'user_tz_invalid');
        await expect(
          t.withIdentity({ subject: 'user_tz_invalid' }).mutation(setTimeZone, { timeZone }),
        ).rejects.toThrow('valid IANA time zone');
      },
    );

    test('seedTimeZone only fills a missing zone and never overwrites a chosen one', async () => {
      const t = createTest();
      const userId = 'user_tz_seed';
      await seedAuthUser(t, userId);
      const asUser = t.withIdentity({ subject: userId });

      expect(await asUser.mutation(seedTimeZone, { timeZone: 'Europe/Rome' })).toEqual({ seeded: true });
      expect(await asUser.mutation(seedTimeZone, { timeZone: 'Asia/Tokyo' })).toEqual({ seeded: false });
      expect((await asUser.query(getMySettings, {})).timeZone).toBe('Europe/Rome');

      await asUser.mutation(setTimeZone, { timeZone: 'Asia/Tokyo' });
      expect(await asUser.mutation(seedTimeZone, { timeZone: 'Europe/Rome' })).toEqual({ seeded: false });
      expect((await asUser.query(getMySettings, {})).timeZone).toBe('Asia/Tokyo');
    });

    test('seedTimeZone ignores an unusable zone instead of failing the page load', async () => {
      const t = createTest();
      await seedAuthUser(t, 'user_tz_seed_bad');
      const asUser = t.withIdentity({ subject: 'user_tz_seed_bad' });
      expect(await asUser.mutation(seedTimeZone, { timeZone: 'Mars/Olympus_Mons' })).toEqual({ seeded: false });
      await t.run(async (ctx) => {
        expect(await ctx.db.query('userSettings').withIndex('by_userId').take(10)).toHaveLength(0);
      });
    });

    test('a stored zone that is no longer valid reads as UTC', async () => {
      const t = createTest();
      await t.run(async (ctx) => {
        await ctx.db.insert('userSettings', {
          userId: 'user_tz_stale',
          timeZone: 'Old/Zone',
          createdAtMs: 1,
          updatedAtMs: 1,
        });
        expect(await getUserTimeZone(ctx, 'user_tz_stale')).toBe('UTC');
      });
    });

    test('requires authentication', async () => {
      const t = createTest();
      await expect(t.mutation(setTimeZone, { timeZone: 'Europe/Rome' })).rejects.toThrow('Unauthorized');
      await expect(t.mutation(seedTimeZone, { timeZone: 'Europe/Rome' })).rejects.toThrow('Unauthorized');
    });
  });
});
