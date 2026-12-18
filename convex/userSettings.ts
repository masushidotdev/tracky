import { ConvexError, v } from 'convex/values';
import { paginationOptsValidator } from 'convex/server';
import { internal } from './_generated/api';
import { internalMutation, internalQuery, mutation, query } from './_generated/server';
import { requireAuthUser } from './auth';
import { isValidTimeZone, resolveTimeZone } from './lib/localDate';
import {
  hasPriorOnboardingMilestones,
  hasPriorUserFinancialAccount,
  hasPriorUserPlan,
  hasPriorUserTransaction,
  persistOnboardingMilestones,
  shouldEmitSignupMilestone,
} from './lib/onboardingMilestones';
import type { Doc } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';

export const DEFAULT_NOTIFICATION_PREFERENCES = {
  billReminderLeadDays: [3],
  emailEnabled: false,
  telegramEnabled: false,
} as const;

function resolveSettings(userId: string, settings: Doc<'userSettings'> | null) {
  return {
    ...settings,
    userId,
    planTier: settings?.planTier ?? ('free' as const),
    timeZone: resolveTimeZone(settings),
    // Lets the app tell a zone the user (or the first load) stored from the UTC default.
    hasStoredTimeZone: Boolean(settings?.timeZone && isValidTimeZone(settings.timeZone)),
    notifications: settings?.notifications ?? {
      billReminderLeadDays: [...DEFAULT_NOTIFICATION_PREFERENCES.billReminderLeadDays],
      emailEnabled: DEFAULT_NOTIFICATION_PREFERENCES.emailEnabled,
      telegramEnabled: DEFAULT_NOTIFICATION_PREFERENCES.telegramEnabled,
    },
  };
}

async function settingsForUser(ctx: QueryCtx | MutationCtx, userId: string) {
  return await ctx.db
    .query('userSettings')
    .withIndex('by_userId', (q) => q.eq('userId', userId))
    .unique();
}

function normalizeLeadDays(leadDays: Array<number>) {
  if (leadDays.length > 4) {
    throw new ConvexError('Bill reminder lead days cannot contain more than 4 entries');
  }
  if (leadDays.some((leadDay) => !Number.isInteger(leadDay) || leadDay < 0 || leadDay > 30)) {
    throw new ConvexError('Bill reminder lead days must be integers from 0 to 30');
  }
  return [...new Set(leadDays)].sort((left, right) => left - right);
}

export const getMySettings = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireAuthUser(ctx);
    return resolveSettings(user.id, await settingsForUser(ctx, user.id));
  },
});

// Atomically claims and clears server-originated onboarding milestone flags
// (Enable Banking callback & async bank sync) so the client emits each event
// at most once through the consent-gated PostHog wrapper, even across tabs.
export const claimPendingOnboardingMilestones = mutation({
  args: {},
  returns: v.object({
    firstBankAccountConnected: v.boolean(),
    firstTransactionBank: v.boolean(),
    mcpFirstAssistantConnected: v.boolean(),
  }),
  handler: async (ctx) => {
    const user = await requireAuthUser(ctx);
    const existing = await settingsForUser(ctx, user.id);
    const pending = existing?.onboardingMilestones?.pendingClientEvents;
    const firstBankAccountConnected = Boolean(pending?.firstBankAccountConnected);
    const firstTransactionBank = Boolean(pending?.firstTransactionBank);
    const mcpFirstAssistantConnected = Boolean(pending?.mcpFirstAssistantConnected);
    if (!existing || (!firstBankAccountConnected && !firstTransactionBank && !mcpFirstAssistantConnected)) {
      return {
        firstBankAccountConnected: false,
        firstTransactionBank: false,
        mcpFirstAssistantConnected: false,
      };
    }

    await ctx.db.patch('userSettings', existing._id, {
      onboardingMilestones: {
        ...existing.onboardingMilestones,
        pendingClientEvents: undefined,
      },
      updatedAtMs: Date.now(),
    });

    return { firstBankAccountConnected, firstTransactionBank, mcpFirstAssistantConnected };
  },
});

// Atomically claims the one-time `signup_completed` onboarding milestone for a
// new account, or silently backfills `signupAtMs` for pre-existing accounts
// that already have financial data or earlier onboarding milestones.
export const claimSignupMilestone = mutation({
  args: {},
  returns: v.object({ emit: v.boolean() }),
  handler: async (ctx) => {
    const user = await requireAuthUser(ctx);
    const existing = await settingsForUser(ctx, user.id);
    const alreadyMarked = existing?.onboardingMilestones?.signupAtMs !== undefined;
    if (alreadyMarked) {
      return { emit: false };
    }

    const hasPriorMilestones = hasPriorOnboardingMilestones(existing?.onboardingMilestones);
    const [hasFinancialAccounts, hasTransactions, hasPlans] = hasPriorMilestones
      ? [false, false, false]
      : await Promise.all([
          hasPriorUserFinancialAccount(ctx, user.id),
          hasPriorUserTransaction(ctx, user.id),
          hasPriorUserPlan(ctx, user.id),
        ]);

    const decision = shouldEmitSignupMilestone({
      alreadyMarked,
      hasFinancialAccounts,
      hasTransactions,
      hasPlans,
      hasPriorMilestones,
    });

    await persistOnboardingMilestones(ctx, {
      userId: user.id,
      nowMs: Date.now(),
      decisions: { signup: decision },
    });

    return { emit: decision === 'emit' };
  },
});

export const setTimeZone = mutation({
  args: { timeZone: v.string() },
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    if (!isValidTimeZone(args.timeZone)) {
      throw new ConvexError('Time zone must be a valid IANA time zone such as Europe/Rome');
    }
    const existing = await settingsForUser(ctx, user.id);
    const now = Date.now();
    if (existing) {
      await ctx.db.patch('userSettings', existing._id, { timeZone: args.timeZone, updatedAtMs: now });
      return resolveSettings(user.id, { ...existing, timeZone: args.timeZone, updatedAtMs: now });
    }
    const settingsId = await ctx.db.insert('userSettings', {
      userId: user.id,
      timeZone: args.timeZone,
      createdAtMs: now,
      updatedAtMs: now,
    });
    const settings = await ctx.db.get('userSettings', settingsId);
    if (!settings) {
      throw new ConvexError('Unable to save user settings');
    }
    return resolveSettings(user.id, settings);
  },
});

// Fills a missing zone from the browser the first time the app loads, and never overwrites one the
// user has set or that an earlier load seeded. An unusable value is ignored: a page load must not fail.
export const seedTimeZone = mutation({
  args: { timeZone: v.string() },
  returns: v.object({ seeded: v.boolean() }),
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    if (!isValidTimeZone(args.timeZone)) return { seeded: false };
    const existing = await settingsForUser(ctx, user.id);
    if (existing?.timeZone && isValidTimeZone(existing.timeZone)) return { seeded: false };
    const now = Date.now();
    if (existing) {
      await ctx.db.patch('userSettings', existing._id, { timeZone: args.timeZone, updatedAtMs: now });
    } else {
      await ctx.db.insert('userSettings', {
        userId: user.id,
        timeZone: args.timeZone,
        createdAtMs: now,
        updatedAtMs: now,
      });
    }
    return { seeded: true };
  },
});

export const updateNotificationPreferences = mutation({
  args: {
    billReminderLeadDays: v.array(v.number()),
    emailEnabled: v.boolean(),
    telegramEnabled: v.boolean(),
  },
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    const billReminderLeadDays = normalizeLeadDays(args.billReminderLeadDays);
    const existing = await settingsForUser(ctx, user.id);
    const now = Date.now();
    const notifications = {
      billReminderLeadDays,
      emailEnabled: args.emailEnabled,
      telegramEnabled: args.telegramEnabled,
    };

    if (existing) {
      await ctx.db.patch('userSettings', existing._id, { notifications, updatedAtMs: now });
      return resolveSettings(user.id, { ...existing, notifications, updatedAtMs: now });
    }

    const settingsId = await ctx.db.insert('userSettings', {
      userId: user.id,
      notifications,
      createdAtMs: now,
      updatedAtMs: now,
    });
    const settings = await ctx.db.get('userSettings', settingsId);
    if (!settings) {
      throw new ConvexError('Unable to save user settings');
    }
    return resolveSettings(user.id, settings);
  },
});

export const getUserSettingsForUser = internalQuery({
  args: { userId: v.string() },
  handler: async (ctx, args) => await settingsForUser(ctx, args.userId),
});

export const setUserPlanTier = internalMutation({
  args: {
    userId: v.string(),
    planTier: v.union(v.literal('free'), v.literal('pro')),
  },
  handler: async (ctx, args): Promise<null> => {
    const existing = await settingsForUser(ctx, args.userId);
    const now = Date.now();
    if (existing) {
      await ctx.db.patch('userSettings', existing._id, {
        planTier: args.planTier,
        planUpdatedAtMs: now,
        updatedAtMs: now,
      });
      return null;
    }

    await ctx.db.insert('userSettings', {
      userId: args.userId,
      planTier: args.planTier,
      planUpdatedAtMs: now,
      createdAtMs: now,
      updatedAtMs: now,
    });
    return null;
  },
});

// Rollout-only migration. Deploy this while the legacy field is still optional
// in the schema, run it to completion, then deploy the final strict schema.
export const clearLegacyDeletionFlags = internalMutation({
  args: { paginationOpts: paginationOptsValidator },
  returns: v.object({ changed: v.number(), done: v.boolean(), cursor: v.union(v.string(), v.null()) }),
  handler: async (ctx, { paginationOpts }) => {
    const page = await ctx.db.query('userSettings').paginate(paginationOpts);
    let changed = 0;
    for (const row of page.page) {
      const legacy = row as typeof row & { deletionRequestedAtMs?: number };
      if (legacy.deletionRequestedAtMs === undefined) continue;
      const { deletionRequestedAtMs: _removed, _id, _creationTime, ...clean } = legacy;
      await ctx.db.replace('userSettings', row._id, clean);
      changed += 1;
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.userSettings.clearLegacyDeletionFlags, {
        paginationOpts: { cursor: page.continueCursor, numItems: 100 },
      });
    }
    return { changed, done: page.isDone, cursor: page.isDone ? null : page.continueCursor };
  },
});
