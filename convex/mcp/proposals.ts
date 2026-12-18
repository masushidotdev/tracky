import { v } from 'convex/values';
import { internalMutation, internalQuery } from '../_generated/server';
import { getOwnedManualAccount } from '../banking/manualTransactions';
import { currentDate } from '../banking/planActivity';
import { activePlanForUser } from '../banking/planRead';
import { getUserTimeZone } from '../lib/userTimeZone';
import { isUserDeletedOrDeleting } from './grants';
import { sanitizeRequiredText, sanitizeUntrustedText } from './sanitize';

import {
  MAX_FUTURE_PERIOD_MONTHS,
  MAX_FUTURE_TX_DAYS,
  MAX_PAST_PERIOD_MONTHS,
  MAX_PAST_TX_DAYS,
  PROPOSAL_TTL_MS,
  addDaysToIsoDate,
  addMonthsToPeriod,
  buildApprovalUrl,
  formatMinorAmountForPreview,
} from './proposalHelpers';

function effectiveProposalStatus(
  status: 'pending' | 'executed' | 'rejected' | 'expired',
  expiresAtMs: number,
  nowMs: number,
): 'pending' | 'executed' | 'rejected' | 'expired' {
  if (status === 'pending' && nowMs > expiresAtMs) {
    return 'expired';
  }
  return status;
}

const proposalDtoValidator = v.object({
  proposalId: v.string(),
  kind: v.union(v.literal('add_manual_transaction'), v.literal('assign_to_category')),
  status: v.union(
    v.literal('pending'),
    v.literal('executed'),
    v.literal('rejected'),
    v.literal('expired'),
  ),
  preview: v.string(),
  createdAtMs: v.number(),
  expiresAtMs: v.number(),
  decidedAtMs: v.optional(v.number()),
  approvalUrl: v.optional(v.string()),
  resultEntityId: v.optional(v.string()),
  resultSummary: v.optional(v.string()),
  replayed: v.optional(v.boolean()),
});

const createProposalResultValidator = v.union(
  v.object({
    ok: v.literal(true),
    proposal: proposalDtoValidator,
  }),
  v.object({
    ok: v.literal(false),
    code: v.union(
      v.literal('account_deleted'),
      v.literal('idempotency_conflict'),
      v.literal('invalid_arguments'),
      v.literal('not_found'),
    ),
    message: v.string(),
  }),
);

export const createTransactionProposal = internalMutation({
  args: {
    userId: v.string(),
    grantId: v.string(),
    clientId: v.string(),
    clientName: v.optional(v.string()),
    resourceOrigin: v.string(),
    idempotencyKey: v.string(),
    argsHash: v.string(),
    accountId: v.string(),
    direction: v.union(v.literal('CRDT'), v.literal('DBIT')),
    amountMinor: v.int64(),
    currency: v.string(),
    bookingDate: v.string(),
    description: v.string(),
    counterpartyName: v.optional(v.string()),
    categoryId: v.optional(v.string()),
  },
  returns: createProposalResultValidator,
  handler: async (ctx, args) => {
    if (await isUserDeletedOrDeleting(ctx, args.userId)) {
      return { ok: false as const, code: 'account_deleted' as const, message: 'Account is no longer active' };
    }

    const now = Date.now();
    const existing = await ctx.db
      .query('mcpProposals')
      .withIndex('by_userId_and_idempotencyKey', (q) =>
        q.eq('userId', args.userId).eq('idempotencyKey', args.idempotencyKey),
      )
      .first();

    if (existing) {
      if (existing.argsHash !== args.argsHash) {
        return {
          ok: false as const,
          code: 'idempotency_conflict' as const,
          message: 'idempotencyKey was already used with different arguments',
        };
      }
      const status = effectiveProposalStatus(existing.status, existing.expiresAtMs, now);
      return {
        ok: true as const,
        proposal: {
          proposalId: String(existing._id),
          kind: existing.kind,
          status,
          preview: existing.preview,
          createdAtMs: existing.createdAtMs,
          expiresAtMs: existing.expiresAtMs,
          ...(existing.decidedAtMs !== undefined ? { decidedAtMs: existing.decidedAtMs } : {}),
          ...(status === 'pending'
            ? { approvalUrl: buildApprovalUrl(args.resourceOrigin, String(existing._id)) }
            : {}),
          ...(existing.resultEntityId ? { resultEntityId: existing.resultEntityId } : {}),
          ...(existing.resultSummary ? { resultSummary: existing.resultSummary } : {}),
          replayed: true,
        },
      };
    }

    if (args.amountMinor <= 0n) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: 'amountMinor must be greater than zero',
      };
    }

    const normalizedAccountId = ctx.db.normalizeId('financialAccounts', args.accountId);
    if (!normalizedAccountId) {
      return { ok: false as const, code: 'not_found' as const, message: 'Manual account not found' };
    }

    let account;
    try {
      account = await getOwnedManualAccount(ctx, args.userId, normalizedAccountId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Manual account not found';
      const isNotFound = /not found/i.test(msg);
      return {
        ok: false as const,
        code: isNotFound ? ('not_found' as const) : ('invalid_arguments' as const),
        message: msg,
      };
    }

    if (args.currency !== account.currency) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: `currency must match the account currency (${account.currency})`,
      };
    }

    const today = currentDate(await getUserTimeZone(ctx, args.userId));
    const minDate = addDaysToIsoDate(today, -MAX_PAST_TX_DAYS);
    const maxDate = addDaysToIsoDate(today, MAX_FUTURE_TX_DAYS);
    if (args.bookingDate < minDate || args.bookingDate > maxDate) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: `bookingDate must be between ${minDate} and ${maxDate}`,
      };
    }

    let pinnedCategoryId: typeof normalizedAccountId extends never ? never : ReturnType<typeof ctx.db.normalizeId<'categories'>> = null;
    let categoryName: string | undefined;
    if (args.categoryId !== undefined) {
      pinnedCategoryId = ctx.db.normalizeId('categories', args.categoryId);
      if (!pinnedCategoryId) {
        return { ok: false as const, code: 'not_found' as const, message: 'Category not found' };
      }
      const category = await ctx.db.get('categories', pinnedCategoryId);
      if (!category || category.userId !== args.userId) {
        return { ok: false as const, code: 'not_found' as const, message: 'Category not found' };
      }
      categoryName = sanitizeRequiredText(category.name, 'Category', 80);
    }

    const cleanDescription = sanitizeRequiredText(args.description, '', 140);
    if (!cleanDescription) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: 'description is required',
      };
    }
    const cleanCounterparty = sanitizeUntrustedText(args.counterpartyName, 120) ?? undefined;
    const cleanAccountName = sanitizeRequiredText(account.name, 'Manual account', 80);
    const cleanClientName = sanitizeUntrustedText(args.clientName, 80) ?? undefined;
    const kindLabel = args.direction === 'DBIT' ? 'expense' : 'income';
    const amountLabel = formatMinorAmountForPreview(args.amountMinor, account.currency);
    const preview = `Add ${kindLabel} ${amountLabel} to ${cleanAccountName}, ${args.bookingDate}, '${cleanDescription}'`;

    const expiresAtMs = now + PROPOSAL_TTL_MS;
    const proposalId = await ctx.db.insert('mcpProposals', {
      userId: args.userId,
      grantId: args.grantId,
      clientId: args.clientId,
      ...(cleanClientName ? { clientName: cleanClientName } : {}),
      idempotencyKey: args.idempotencyKey,
      argsHash: args.argsHash,
      kind: 'add_manual_transaction',
      status: 'pending',
      preview,
      transactionArgs: {
        accountId: account._id,
        accountName: cleanAccountName,
        direction: args.direction,
        amountMinor: args.amountMinor,
        currency: account.currency,
        bookingDate: args.bookingDate,
        description: cleanDescription,
        ...(cleanCounterparty ? { counterpartyName: cleanCounterparty } : {}),
        ...(pinnedCategoryId ? { categoryId: pinnedCategoryId } : {}),
        ...(categoryName ? { categoryName } : {}),
      },
      createdAtMs: now,
      expiresAtMs,
    });

    return {
      ok: true as const,
      proposal: {
        proposalId: String(proposalId),
        kind: 'add_manual_transaction' as const,
        status: 'pending' as const,
        preview,
        createdAtMs: now,
        expiresAtMs,
        approvalUrl: buildApprovalUrl(args.resourceOrigin, String(proposalId)),
        replayed: false,
      },
    };
  },
});

export const createAssignmentProposal = internalMutation({
  args: {
    userId: v.string(),
    grantId: v.string(),
    clientId: v.string(),
    clientName: v.optional(v.string()),
    resourceOrigin: v.string(),
    idempotencyKey: v.string(),
    argsHash: v.string(),
    planId: v.optional(v.string()),
    bucketId: v.string(),
    period: v.string(),
    amountMinor: v.int64(),
    currency: v.optional(v.string()),
  },
  returns: createProposalResultValidator,
  handler: async (ctx, args) => {
    if (await isUserDeletedOrDeleting(ctx, args.userId)) {
      return { ok: false as const, code: 'account_deleted' as const, message: 'Account is no longer active' };
    }

    const now = Date.now();
    const existing = await ctx.db
      .query('mcpProposals')
      .withIndex('by_userId_and_idempotencyKey', (q) =>
        q.eq('userId', args.userId).eq('idempotencyKey', args.idempotencyKey),
      )
      .first();

    if (existing) {
      if (existing.argsHash !== args.argsHash) {
        return {
          ok: false as const,
          code: 'idempotency_conflict' as const,
          message: 'idempotencyKey was already used with different arguments',
        };
      }
      const status = effectiveProposalStatus(existing.status, existing.expiresAtMs, now);
      return {
        ok: true as const,
        proposal: {
          proposalId: String(existing._id),
          kind: existing.kind,
          status,
          preview: existing.preview,
          createdAtMs: existing.createdAtMs,
          expiresAtMs: existing.expiresAtMs,
          ...(existing.decidedAtMs !== undefined ? { decidedAtMs: existing.decidedAtMs } : {}),
          ...(status === 'pending'
            ? { approvalUrl: buildApprovalUrl(args.resourceOrigin, String(existing._id)) }
            : {}),
          ...(existing.resultEntityId ? { resultEntityId: existing.resultEntityId } : {}),
          ...(existing.resultSummary ? { resultSummary: existing.resultSummary } : {}),
          replayed: true,
        },
      };
    }

    if (args.amountMinor < 0n) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: 'amountMinor must be >= 0 (use 0 to clear the month assignment)',
      };
    }

    const currentPeriod = currentDate(await getUserTimeZone(ctx, args.userId)).slice(0, 7);
    const minPeriod = addMonthsToPeriod(currentPeriod, -MAX_PAST_PERIOD_MONTHS);
    const maxPeriod = addMonthsToPeriod(currentPeriod, MAX_FUTURE_PERIOD_MONTHS);
    if (args.period < minPeriod || args.period > maxPeriod) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: `period must be between ${minPeriod} and ${maxPeriod}`,
      };
    }

    let plan;
    if (args.planId !== undefined) {
      const normalizedPlanId = ctx.db.normalizeId('plans', args.planId);
      if (!normalizedPlanId) {
        return { ok: false as const, code: 'not_found' as const, message: 'Plan not found' };
      }
      const fetched = await ctx.db.get('plans', normalizedPlanId);
      if (!fetched || fetched.userId !== args.userId) {
        return { ok: false as const, code: 'not_found' as const, message: 'Plan not found' };
      }
      plan = fetched;
    } else {
      plan = await activePlanForUser(ctx, args.userId);
      if (!plan) {
        return { ok: false as const, code: 'not_found' as const, message: 'No active budget plan found' };
      }
    }

    if (args.period < plan.startPeriod) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: `period must not be before the plan start period (${plan.startPeriod})`,
      };
    }

    const normalizedBucketId = ctx.db.normalizeId('planBuckets', args.bucketId);
    if (!normalizedBucketId) {
      return { ok: false as const, code: 'not_found' as const, message: 'Plan bucket not found' };
    }
    const bucket = await ctx.db.get('planBuckets', normalizedBucketId);
    if (!bucket || bucket.userId !== args.userId || bucket.planId !== plan._id) {
      return { ok: false as const, code: 'not_found' as const, message: 'Plan bucket not found' };
    }

    if (args.currency !== undefined && args.currency !== plan.currency) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: `currency must match the plan currency (${plan.currency})`,
      };
    }

    const cleanPlanName = sanitizeRequiredText(plan.name, 'Budget plan', 80);
    const cleanBucketName = sanitizeRequiredText(bucket.name, 'Bucket', 80);
    const cleanClientName = sanitizeUntrustedText(args.clientName, 80) ?? undefined;
    const amountLabel = formatMinorAmountForPreview(args.amountMinor, plan.currency);
    const preview =
      args.amountMinor === 0n
        ? `Clear budget assignment for ${cleanBucketName} (${args.period}) in ${cleanPlanName}`
        : `Set budget assignment for ${cleanBucketName} (${args.period}) to ${amountLabel} in ${cleanPlanName}`;

    const expiresAtMs = now + PROPOSAL_TTL_MS;
    const proposalId = await ctx.db.insert('mcpProposals', {
      userId: args.userId,
      grantId: args.grantId,
      clientId: args.clientId,
      ...(cleanClientName ? { clientName: cleanClientName } : {}),
      idempotencyKey: args.idempotencyKey,
      argsHash: args.argsHash,
      kind: 'assign_to_category',
      status: 'pending',
      preview,
      assignmentArgs: {
        planId: plan._id,
        planName: cleanPlanName,
        bucketId: bucket._id,
        bucketName: cleanBucketName,
        period: args.period,
        amountMinor: args.amountMinor,
        currency: plan.currency,
      },
      createdAtMs: now,
      expiresAtMs,
    });

    return {
      ok: true as const,
      proposal: {
        proposalId: String(proposalId),
        kind: 'assign_to_category' as const,
        status: 'pending' as const,
        preview,
        createdAtMs: now,
        expiresAtMs,
        approvalUrl: buildApprovalUrl(args.resourceOrigin, String(proposalId)),
        replayed: false,
      },
    };
  },
});

export const getProposalForUser = internalQuery({
  args: {
    userId: v.string(),
    proposalId: v.string(),
    resourceOrigin: v.string(),
  },
  returns: v.union(proposalDtoValidator, v.null()),
  handler: async (ctx, args) => {
    if (await isUserDeletedOrDeleting(ctx, args.userId)) {
      return null;
    }
    const normalizedId = ctx.db.normalizeId('mcpProposals', args.proposalId);
    if (!normalizedId) return null;
    const row = await ctx.db.get('mcpProposals', normalizedId);
    if (!row || row.userId !== args.userId) return null;

    const status = effectiveProposalStatus(row.status, row.expiresAtMs, Date.now());
    return {
      proposalId: String(row._id),
      kind: row.kind,
      status,
      preview: row.preview,
      createdAtMs: row.createdAtMs,
      expiresAtMs: row.expiresAtMs,
      ...(row.decidedAtMs !== undefined ? { decidedAtMs: row.decidedAtMs } : {}),
      ...(status === 'pending'
        ? { approvalUrl: buildApprovalUrl(args.resourceOrigin, String(row._id)) }
        : {}),
      ...(row.resultEntityId ? { resultEntityId: row.resultEntityId } : {}),
      ...(row.resultSummary ? { resultSummary: row.resultSummary } : {}),
    };
  },
});
