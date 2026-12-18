import { v } from 'convex/values';
import { env, internalMutation, internalQuery } from '../_generated/server';
import { formatAccountDisplayLabel, importManualTransactionsBatchCore } from '../banking/csvImport';
import { createManualAccountCore, manualAccountTypeValidator } from '../banking/manualAccounts';
import { createManualTransactionCore, getOwnedManualAccount } from '../banking/manualTransactions';
import { setAssignedForUser } from '../banking/plan';
import { computeDedupeKey, matchesExistingTransactionContent } from '../lib/csvDedupe';
import { currentDate } from '../banking/planActivity';
import { activePlanForUser } from '../banking/planRead';
import { getUserTimeZone } from '../lib/userTimeZone';
import { isMcpWritesEnabled } from './config';
import { isUserDeletedOrDeleting } from './grants';
import { containsUnsafeTextChars, sanitizeRequiredText, sanitizeUntrustedText } from './sanitize';
import {
  MAX_FUTURE_PERIOD_MONTHS,
  MAX_FUTURE_TX_DAYS,
  MAX_INT64,
  MAX_PAST_PERIOD_MONTHS,
  MAX_PAST_TX_DAYS,
  PROPOSAL_TTL_MS,
  addDaysToIsoDate,
  addMonthsToPeriod,
  buildApprovalUrl,
  formatMinorAmountForPreview,
} from './proposalHelpers';
import type { Doc } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';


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

async function resolveDirectWriteExecution(
  ctx: MutationCtx,
  args: { userId: string; grantId: string; clientId: string; directWrite?: boolean },
): Promise<
  | { ok: true; executeDirect: boolean }
  | { ok: false; code: 'writes_disabled' | 'denied'; message: string }
> {
  if (!args.directWrite) {
    return { ok: true, executeDirect: false };
  }
  if (!isMcpWritesEnabled(env)) {
    return { ok: false, code: 'writes_disabled', message: 'MCP writes are currently disabled' };
  }
  const grant = await ctx.db
    .query('mcpGrants')
    .withIndex('by_userId_and_clientId_and_grantId', (q) =>
      q.eq('userId', args.userId).eq('clientId', args.clientId).eq('grantId', args.grantId),
    )
    .unique();
  if (!grant || grant.revokedAtMs !== undefined || !grant.scopes.includes('tracky:write')) {
    return {
      ok: false,
      code: 'denied',
      message: 'Assistant grant was revoked or no longer has write permission',
    };
  }
  return { ok: true, executeDirect: grant.scopes.includes('tracky:direct_write') };
}

const proposalDtoValidator = v.object({
  proposalId: v.string(),
  kind: v.union(
    v.literal('create_manual_account'),
    v.literal('add_manual_transaction'),
    v.literal('assign_to_category'),
    v.literal('propose_csv_import'),
  ),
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

const accountSummaryValidator = v.object({
  accountId: v.string(),
  name: v.string(),
  accountType: manualAccountTypeValidator,
  currency: v.string(),
  alias: v.optional(v.string()),
  initialBalanceMinor: v.string(),
});

const createProposalResultValidator = v.union(
  v.object({
    ok: v.literal(true),
    proposal: proposalDtoValidator,
    accountSummary: v.optional(accountSummaryValidator),
  }),
  v.object({
    ok: v.literal(false),
    code: v.union(
      v.literal('account_deleted'),
      v.literal('idempotency_conflict'),
      v.literal('invalid_arguments'),
      v.literal('not_found'),
      v.literal('writes_disabled'),
      v.literal('denied'),
    ),
    message: v.string(),
  }),
);

export const createManualAccountProposal = internalMutation({
  args: {
    userId: v.string(),
    grantId: v.string(),
    clientId: v.string(),
    clientName: v.optional(v.string()),
    resourceOrigin: v.string(),
    idempotencyKey: v.string(),
    argsHash: v.string(),
    directWrite: v.optional(v.boolean()),
    name: v.string(),
    accountType: manualAccountTypeValidator,
    currency: v.string(),
    alias: v.optional(v.string()),
    initialBalanceMinor: v.optional(v.int64()),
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
      if (existing.grantId !== args.grantId || existing.clientId !== args.clientId) {
        return {
          ok: false as const,
          code: 'idempotency_conflict' as const,
          message: 'idempotencyKey was already used by another connection',
        };
      }
      if (existing.argsHash !== args.argsHash || existing.kind !== 'create_manual_account' || !existing.accountArgs) {
        return {
          ok: false as const,
          code: 'idempotency_conflict' as const,
          message: 'idempotencyKey was already used with different arguments',
        };
      }
      const status = effectiveProposalStatus(existing.status, existing.expiresAtMs, now);
      const saved = existing.accountArgs;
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
        ...(status === 'executed' && existing.resultEntityId
          ? {
              accountSummary: {
                accountId: existing.resultEntityId,
                name: saved.name,
                accountType: saved.accountType,
                currency: saved.currency,
                ...(saved.alias ? { alias: saved.alias } : {}),
                initialBalanceMinor: (saved.initialBalanceMinor ?? 0n).toString(),
              },
            }
          : {}),
      };
    }

    if (containsUnsafeTextChars(args.name)) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: 'name contains disallowed control or bidi characters',
      };
    }
    const cleanName = sanitizeRequiredText(args.name, '', 80);
    if (!cleanName) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: 'name is required',
      };
    }

    const currency = args.currency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: 'currency must be a 3-letter ISO code',
      };
    }

    let cleanAlias: string | undefined;
    if (args.alias !== undefined) {
      if (containsUnsafeTextChars(args.alias)) {
        return {
          ok: false as const,
          code: 'invalid_arguments' as const,
          message: 'alias contains disallowed control or bidi characters',
        };
      }
      cleanAlias = sanitizeUntrustedText(args.alias, 80) ?? undefined;
    }

    const initialBalanceMinor = args.initialBalanceMinor ?? 0n;
    if (initialBalanceMinor < -MAX_INT64 || initialBalanceMinor > MAX_INT64) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: 'initialBalanceMinor is out of supported 64-bit integer range',
      };
    }

    const directCheck = await resolveDirectWriteExecution(ctx, {
      userId: args.userId,
      grantId: args.grantId,
      clientId: args.clientId,
      directWrite: args.directWrite,
    });
    if (!directCheck.ok) {
      return directCheck;
    }

    const cleanClientName = sanitizeUntrustedText(args.clientName, 80) ?? undefined;
    const balanceLabel = formatMinorAmountForPreview(initialBalanceMinor, currency);
    const preview =
      initialBalanceMinor === 0n
        ? `Create manual ${args.accountType} account '${cleanName}' (${currency})`
        : `Create manual ${args.accountType} account '${cleanName}' (${currency}, opening balance ${balanceLabel})`;

    const expiresAtMs = now + PROPOSAL_TTL_MS;
    const accountArgs = {
      name: cleanName,
      accountType: args.accountType,
      currency,
      ...(cleanAlias ? { alias: cleanAlias } : {}),
      ...(initialBalanceMinor !== 0n ? { initialBalanceMinor } : {}),
    };

    if (directCheck.executeDirect) {
      const accountId = await createManualAccountCore(ctx, {
        userId: args.userId,
        name: cleanName,
        accountType: args.accountType,
        currency,
        alias: cleanAlias,
        initialBalanceMinor,
      });
      const resultEntityId = String(accountId);
      const resultSummary = `Created manual ${args.accountType} account '${cleanName}' (${currency})`;
      const proposalId = await ctx.db.insert('mcpProposals', {
        userId: args.userId,
        grantId: args.grantId,
        clientId: args.clientId,
        ...(cleanClientName ? { clientName: cleanClientName } : {}),
        idempotencyKey: args.idempotencyKey,
        argsHash: args.argsHash,
        kind: 'create_manual_account',
        status: 'executed',
        preview,
        accountArgs,
        resultEntityId,
        resultSummary,
        createdAtMs: now,
        expiresAtMs,
        decidedAtMs: now,
      });
      return {
        ok: true as const,
        proposal: {
          proposalId: String(proposalId),
          kind: 'create_manual_account' as const,
          status: 'executed' as const,
          preview,
          createdAtMs: now,
          expiresAtMs,
          decidedAtMs: now,
          resultEntityId,
          resultSummary,
          replayed: false,
        },
        accountSummary: {
          accountId: resultEntityId,
          name: cleanName,
          accountType: args.accountType,
          currency,
          ...(cleanAlias ? { alias: cleanAlias } : {}),
          initialBalanceMinor: initialBalanceMinor.toString(),
        },
      };
    }

    const proposalId = await ctx.db.insert('mcpProposals', {
      userId: args.userId,
      grantId: args.grantId,
      clientId: args.clientId,
      ...(cleanClientName ? { clientName: cleanClientName } : {}),
      idempotencyKey: args.idempotencyKey,
      argsHash: args.argsHash,
      kind: 'create_manual_account',
      status: 'pending',
      preview,
      accountArgs,
      createdAtMs: now,
      expiresAtMs,
    });

    return {
      ok: true as const,
      proposal: {
        proposalId: String(proposalId),
        kind: 'create_manual_account' as const,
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

export const createTransactionProposal = internalMutation({
  args: {
    userId: v.string(),
    grantId: v.string(),
    clientId: v.string(),
    clientName: v.optional(v.string()),
    resourceOrigin: v.string(),
    idempotencyKey: v.string(),
    argsHash: v.string(),
    directWrite: v.optional(v.boolean()),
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
      // Idempotency keys are scoped to the grant that created the proposal: another
      // assistant of the same user must not receive the stored preview or approval URL.
      if (existing.grantId !== args.grantId || existing.clientId !== args.clientId) {
        return {
          ok: false as const,
          code: 'idempotency_conflict' as const,
          message: 'idempotencyKey was already used by another connection',
        };
      }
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

    const directCheck = await resolveDirectWriteExecution(ctx, {
      userId: args.userId,
      grantId: args.grantId,
      clientId: args.clientId,
      directWrite: args.directWrite,
    });
    if (!directCheck.ok) {
      return directCheck;
    }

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

    if (directCheck.executeDirect) {
      const createdTx = await createManualTransactionCore(ctx, {
        userId: args.userId,
        accountId: account._id,
        direction: args.direction,
        amount: { amountMinor: args.amountMinor, currency: account.currency },
        bookingDate: args.bookingDate,
        description: cleanDescription,
        counterpartyName: cleanCounterparty,
        categoryId: pinnedCategoryId ?? undefined,
        dedupeKey: `manual|mcp|${String(proposalId)}`,
        manualAccountOnly: true,
        strictApprovedWrite: true,
      });
      const resultEntityId = String(createdTx.transactionId);
      const resultSummary = `Created ${createdTx.status === 'SCHD' ? 'scheduled ' : ''}transaction on ${cleanAccountName}`;
      await ctx.db.patch('mcpProposals', proposalId, {
        status: 'executed',
        decidedAtMs: now,
        resultEntityId,
        resultSummary,
      });
      return {
        ok: true as const,
        proposal: {
          proposalId: String(proposalId),
          kind: 'add_manual_transaction' as const,
          status: 'executed' as const,
          preview,
          createdAtMs: now,
          expiresAtMs,
          decidedAtMs: now,
          resultEntityId,
          resultSummary,
          replayed: false,
        },
      };
    }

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
    directWrite: v.optional(v.boolean()),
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
      // Idempotency keys are scoped to the grant that created the proposal: another
      // assistant of the same user must not receive the stored preview or approval URL.
      if (existing.grantId !== args.grantId || existing.clientId !== args.clientId) {
        return {
          ok: false as const,
          code: 'idempotency_conflict' as const,
          message: 'idempotencyKey was already used by another connection',
        };
      }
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

    const directCheck = await resolveDirectWriteExecution(ctx, {
      userId: args.userId,
      grantId: args.grantId,
      clientId: args.clientId,
      directWrite: args.directWrite,
    });
    if (!directCheck.ok) {
      return directCheck;
    }

    const expiresAtMs = now + PROPOSAL_TTL_MS;
    if (directCheck.executeDirect) {
      const assignmentId = await setAssignedForUser(ctx, {
        userId: args.userId,
        planId: plan._id,
        bucketId: bucket._id,
        period: args.period,
        amountMinor: args.amountMinor,
      });
      const resultEntityId = assignmentId ? String(assignmentId) : `cleared:${String(bucket._id)}:${args.period}`;
      const resultSummary =
        args.amountMinor === 0n
          ? `Cleared assignment for ${cleanBucketName} (${args.period})`
          : `Updated assignment for ${cleanBucketName} (${args.period})`;
      const proposalId = await ctx.db.insert('mcpProposals', {
        userId: args.userId,
        grantId: args.grantId,
        clientId: args.clientId,
        ...(cleanClientName ? { clientName: cleanClientName } : {}),
        idempotencyKey: args.idempotencyKey,
        argsHash: args.argsHash,
        kind: 'assign_to_category',
        status: 'executed',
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
        resultEntityId,
        resultSummary,
        createdAtMs: now,
        expiresAtMs,
        decidedAtMs: now,
      });
      return {
        ok: true as const,
        proposal: {
          proposalId: String(proposalId),
          kind: 'assign_to_category' as const,
          status: 'executed' as const,
          preview,
          createdAtMs: now,
          expiresAtMs,
          decidedAtMs: now,
          resultEntityId,
          resultSummary,
          replayed: false,
        },
      };
    }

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


const MAX_CSV_PROPOSAL_ROWS = 100;
const MAX_CSV_DESCRIPTION_LENGTH = 200;
const MAX_CSV_COUNTERPARTY_LENGTH = 120;
const MIN_CSV_BOOKING_DATE = '1970-01-01';

function isValidIsoCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

const csvProposalSampleRowValidator = v.object({
  bookingDate: v.string(),
  direction: v.union(v.literal('CRDT'), v.literal('DBIT')),
  amountMinor: v.string(),
  currency: v.string(),
  description: v.string(),
  counterpartyName: v.optional(v.string()),
});

const csvProposalPreviewSummaryValidator = v.object({
  totalRows: v.number(),
  validCount: v.number(),
  duplicateCount: v.number(),
  errorCount: v.number(),
  dateMin: v.optional(v.string()),
  dateMax: v.optional(v.string()),
  totalCreditsMinor: v.string(),
  totalDebitsMinor: v.string(),
  currency: v.string(),
  errors: v.array(v.object({ index: v.number(), reason: v.string() })),
  errorsTruncated: v.boolean(),
  sampleRows: v.array(csvProposalSampleRowValidator),
});

const directCsvResultValidator = v.object({
  importBatchId: v.optional(v.string()),
  importedCount: v.number(),
  duplicatesSkipped: v.number(),
});

const createCsvProposalResultValidator = v.union(
  v.object({
    ok: v.literal(true),
    proposal: proposalDtoValidator,
    csvPreview: csvProposalPreviewSummaryValidator,
    directCsvResult: v.optional(directCsvResultValidator),
  }),
  v.object({
    ok: v.literal(false),
    code: v.union(
      v.literal('account_deleted'),
      v.literal('idempotency_conflict'),
      v.literal('invalid_arguments'),
      v.literal('all_rows_duplicates'),
      v.literal('not_found'),
      v.literal('writes_disabled'),
      v.literal('denied'),
    ),
    message: v.string(),
  }),
);

export const createCsvImportProposal = internalMutation({
  args: {
    userId: v.string(),
    grantId: v.string(),
    clientId: v.string(),
    clientName: v.optional(v.string()),
    resourceOrigin: v.string(),
    idempotencyKey: v.string(),
    argsHash: v.string(),
    directWrite: v.optional(v.boolean()),
    accountId: v.string(),
    sourceName: v.optional(v.string()),
    rows: v.array(
      v.object({
        bookingDate: v.string(),
        direction: v.union(v.literal('CRDT'), v.literal('DBIT')),
        amountMinor: v.int64(),
        currency: v.string(),
        description: v.string(),
        counterpartyName: v.optional(v.string()),
      }),
    ),
  },
  returns: createCsvProposalResultValidator,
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
      if (existing.grantId !== args.grantId || existing.clientId !== args.clientId) {
        return {
          ok: false as const,
          code: 'idempotency_conflict' as const,
          message: 'idempotencyKey was already used by another connection',
        };
      }
      if (existing.argsHash !== args.argsHash || existing.kind !== 'propose_csv_import' || !existing.csvImportArgs) {
        return {
          ok: false as const,
          code: 'idempotency_conflict' as const,
          message: 'idempotencyKey was already used with different arguments',
        };
      }
      const status = effectiveProposalStatus(existing.status, existing.expiresAtMs, now);
      const saved = existing.csvImportArgs;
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
        csvPreview: {
          totalRows: saved.previewStats.totalRows,
          validCount: saved.previewStats.validCount,
          duplicateCount: saved.previewStats.duplicateCount,
          errorCount: saved.previewStats.errorCount,
          ...(saved.previewStats.dateMin ? { dateMin: saved.previewStats.dateMin } : {}),
          ...(saved.previewStats.dateMax ? { dateMax: saved.previewStats.dateMax } : {}),
          totalCreditsMinor: saved.previewStats.totalCreditsMinor.toString(),
          totalDebitsMinor: saved.previewStats.totalDebitsMinor.toString(),
          currency: saved.currency,
          errors: saved.previewStats.errors.slice(0, 20),
          errorsTruncated: saved.previewStats.errors.length > 20,
          sampleRows: saved.rows.slice(0, 5).map((r) => ({
            bookingDate: r.bookingDate,
            direction: r.direction,
            amountMinor: r.amountMinor.toString(),
            currency: r.currency,
            description: r.description,
            ...(r.counterpartyName ? { counterpartyName: r.counterpartyName } : {}),
          })),
        },
        ...(status === 'executed'
          ? {
              directCsvResult: {
                ...(existing.resultEntityId && !existing.resultEntityId.startsWith('noop:')
                  ? { importBatchId: existing.resultEntityId }
                  : {}),
                importedCount: saved.previewStats.validCount,
                duplicatesSkipped: saved.previewStats.duplicateCount,
              },
            }
          : {}),
      };
    }

    if (args.rows.length === 0) {
      return { ok: false as const, code: 'invalid_arguments' as const, message: 'rows must contain at least 1 row' };
    }
    if (args.rows.length > MAX_CSV_PROPOSAL_ROWS) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: `At most ${MAX_CSV_PROPOSAL_ROWS} rows are allowed per CSV import proposal`,
      };
    }

    const normalizedAccountId = ctx.db.normalizeId('financialAccounts', args.accountId);
    if (!normalizedAccountId) {
      return { ok: false as const, code: 'not_found' as const, message: 'Manual account not found' };
    }

    let account;
    try {
      account = await getOwnedManualAccount(ctx, args.userId, normalizedAccountId);
    } catch {
      return { ok: false as const, code: 'not_found' as const, message: 'Manual account not found' };
    }

    const timeZone = await getUserTimeZone(ctx, args.userId);
    const today = currentDate(timeZone);
    // M1: Statement CSV imports accept historical/booked dates up to today.
    const maxFutureDate = today;

    const validRows: Array<{
      bookingDate: string;
      direction: 'CRDT' | 'DBIT';
      amountMinor: bigint;
      currency: string;
      description: string;
      counterpartyName?: string;
      dedupeKey: string;
    }> = [];
    const seenDedupeKeys = new Set<string>();
    const existingByBookingDate = new Map<string, Array<Doc<'transactions'>>>();
    const errors: Array<{ index: number; reason: string }> = [];
    let duplicateCount = 0;
    let totalCreditsMinor = 0n;
    let totalDebitsMinor = 0n;
    let dateMin: string | undefined;
    let dateMax: string | undefined;

    for (const [index, row] of args.rows.entries()) {
      const addError = (reason: string) => {
        if (errors.length < MAX_CSV_PROPOSAL_ROWS) errors.push({ index, reason });
      };

      if (!isValidIsoCalendarDate(row.bookingDate)) {
        addError('Invalid bookingDate (expected YYYY-MM-DD)');
        continue;
      }
      if (row.bookingDate < MIN_CSV_BOOKING_DATE || row.bookingDate > maxFutureDate) {
        addError(`bookingDate must be between ${MIN_CSV_BOOKING_DATE} and ${maxFutureDate}`);
        continue;
      }
      if (row.amountMinor <= 0n) {
        addError('amountMinor must be greater than zero');
        continue;
      }
      const rowCurrency = row.currency.toUpperCase();
      if (rowCurrency !== account.currency) {
        addError(`currency must match account currency (${account.currency})`);
        continue;
      }
      if (containsUnsafeTextChars(row.description)) {
        addError('description contains disallowed control or bidi characters');
        continue;
      }
      const trimmedDescription = row.description.trim();
      if (!trimmedDescription) {
        addError('description is required');
        continue;
      }
      if (trimmedDescription.length > MAX_CSV_DESCRIPTION_LENGTH) {
        addError(
          `description exceeds ${MAX_CSV_DESCRIPTION_LENGTH} characters (not truncated to preserve deduplication)`,
        );
        continue;
      }

      let trimmedCounterparty: string | undefined;
      if (row.counterpartyName !== undefined) {
        if (containsUnsafeTextChars(row.counterpartyName)) {
          addError('counterpartyName contains disallowed control or bidi characters');
          continue;
        }
        const cp = row.counterpartyName.trim();
        if (cp.length > MAX_CSV_COUNTERPARTY_LENGTH) {
          addError(`counterpartyName exceeds ${MAX_CSV_COUNTERPARTY_LENGTH} characters`);
          continue;
        }
        trimmedCounterparty = cp || undefined;
      }

      const dedupeKey = await computeDedupeKey({
        bookingDate: row.bookingDate,
        direction: row.direction,
        amountMinor: row.amountMinor,
        currency: rowCurrency,
        description: trimmedDescription,
      });

      if (seenDedupeKeys.has(dedupeKey)) {
        duplicateCount += 1;
        continue;
      }
      seenDedupeKeys.add(dedupeKey);

      const existingTx = await ctx.db
        .query('transactions')
        .withIndex('by_accountId_and_dedupeKey', (q) =>
          q.eq('accountId', account._id).eq('dedupeKey', dedupeKey),
        )
        .unique();
      if (existingTx) {
        duplicateCount += 1;
        continue;
      }

      let sameDateTransactions = existingByBookingDate.get(row.bookingDate);
      if (sameDateTransactions === undefined) {
        sameDateTransactions = await ctx.db
          .query('transactions')
          .withIndex('by_userId_and_accountId_and_bookingDate', (q) =>
            q.eq('userId', args.userId).eq('accountId', account._id).eq('bookingDate', row.bookingDate),
          )
          .collect();
        existingByBookingDate.set(row.bookingDate, sameDateTransactions);
      }
      if (
        sameDateTransactions.some((tx) =>
          matchesExistingTransactionContent(tx, {
            direction: row.direction,
            amountMinor: row.amountMinor,
            currency: rowCurrency,
            description: trimmedDescription,
          }),
        )
      ) {
        duplicateCount += 1;
        continue;
      }

      validRows.push({
        bookingDate: row.bookingDate,
        direction: row.direction,
        amountMinor: row.amountMinor,
        currency: rowCurrency,
        description: trimmedDescription,
        ...(trimmedCounterparty ? { counterpartyName: trimmedCounterparty } : {}),
        dedupeKey,
      });
      if (row.direction === 'CRDT') {
        totalCreditsMinor += row.amountMinor;
      } else {
        totalDebitsMinor += row.amountMinor;
      }
      if (!dateMin || row.bookingDate < dateMin) dateMin = row.bookingDate;
      if (!dateMax || row.bookingDate > dateMax) dateMax = row.bookingDate;
    }

    const errorCount = args.rows.length - validRows.length - duplicateCount;
    if (validRows.length === 0 && errorCount > 0) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: `All rows failed validation (row ${errors[0]?.index ?? 0}: ${errors[0]?.reason ?? 'invalid row'})`,
      };
    }
    // L3: Reject all-duplicate 0-row proposals rather than creating a no-op executable proposal.
    if (validRows.length === 0) {
      return {
        ok: false as const,
        code: 'all_rows_duplicates' as const,
        message: 'All rows are duplicates of existing transactions; nothing to import',
      };
    }
    // M6: Guard aggregate int64 sums before persisting.
    if (totalCreditsMinor > MAX_INT64 || totalDebitsMinor > MAX_INT64) {
      return {
        ok: false as const,
        code: 'invalid_arguments' as const,
        message: 'Aggregate credit or debit total exceeds supported 64-bit integer range',
      };
    }

    const cleanAccountName = formatAccountDisplayLabel(account);
    const cleanSourceName = sanitizeUntrustedText(args.sourceName, 120) ?? undefined;
    const cleanClientName = sanitizeUntrustedText(args.clientName, 80) ?? undefined;
    const creditsLabel = formatMinorAmountForPreview(totalCreditsMinor, account.currency);
    const debitsLabel = formatMinorAmountForPreview(totalDebitsMinor, account.currency);
    const dateRangeLabel = dateMin && dateMax ? (dateMin === dateMax ? dateMin : `${dateMin} to ${dateMax}`) : 'no dates';
    const preview =
      `Import ${validRows.length} row${validRows.length === 1 ? '' : 's'}` +
      (duplicateCount > 0 ? ` (${duplicateCount} duplicate${duplicateCount === 1 ? '' : 's'} skipped)` : '') +
      (errorCount > 0 ? ` (${errorCount} invalid)` : '') +
      ` to ${cleanAccountName} (${dateRangeLabel}; +${creditsLabel} / -${debitsLabel})`;

    const previewStats = {
      totalRows: args.rows.length,
      validCount: validRows.length,
      duplicateCount,
      errorCount,
      ...(dateMin ? { dateMin } : {}),
      ...(dateMax ? { dateMax } : {}),
      totalCreditsMinor,
      totalDebitsMinor,
      errors,
    };

    const directCheck = await resolveDirectWriteExecution(ctx, {
      userId: args.userId,
      grantId: args.grantId,
      clientId: args.clientId,
      directWrite: args.directWrite,
    });
    if (!directCheck.ok) {
      return directCheck;
    }

    const csvPreview = {
      totalRows: previewStats.totalRows,
      validCount: previewStats.validCount,
      duplicateCount: previewStats.duplicateCount,
      errorCount: previewStats.errorCount,
      ...(dateMin ? { dateMin } : {}),
      ...(dateMax ? { dateMax } : {}),
      totalCreditsMinor: totalCreditsMinor.toString(),
      totalDebitsMinor: totalDebitsMinor.toString(),
      currency: account.currency,
      errors: errors.slice(0, 20),
      errorsTruncated: errors.length > 20,
      sampleRows: validRows.slice(0, 5).map((r) => ({
        bookingDate: r.bookingDate,
        direction: r.direction,
        amountMinor: r.amountMinor.toString(),
        currency: r.currency,
        description: r.description,
        ...(r.counterpartyName ? { counterpartyName: r.counterpartyName } : {}),
      })),
    };

    const expiresAtMs = now + PROPOSAL_TTL_MS;
    if (directCheck.executeDirect) {
      const importResult = await importManualTransactionsBatchCore(ctx, {
        userId: args.userId,
        accountId: account._id,
        source: 'mcp',
        sourceName: cleanSourceName,
        strictApprovedWrite: true,
        extraSkippedDuplicates: duplicateCount,
        rows: validRows.map((row) => ({
          direction: row.direction,
          amount: { amountMinor: row.amountMinor, currency: row.currency },
          bookingDate: row.bookingDate,
          description: row.description,
          counterpartyName: row.counterpartyName,
          dedupeKey: row.dedupeKey,
        })),
      });
      const totalDuplicates = importResult.skippedDuplicates + duplicateCount;
      const resultSummary =
        importResult.imported === 0
          ? `No new transactions imported on ${cleanAccountName} (${totalDuplicates} duplicate${totalDuplicates === 1 ? '' : 's'} skipped)`
          : `Imported ${importResult.imported} transaction${importResult.imported === 1 ? '' : 's'} on ${cleanAccountName}` +
            (totalDuplicates > 0
              ? ` (${totalDuplicates} duplicate${totalDuplicates === 1 ? '' : 's'} skipped)`
              : '');
      const proposalId = await ctx.db.insert('mcpProposals', {
        userId: args.userId,
        grantId: args.grantId,
        clientId: args.clientId,
        ...(cleanClientName ? { clientName: cleanClientName } : {}),
        idempotencyKey: args.idempotencyKey,
        argsHash: args.argsHash,
        kind: 'propose_csv_import',
        status: 'executed',
        preview,
        csvImportArgs: {
          accountId: account._id,
          accountName: cleanAccountName,
          currency: account.currency,
          ...(cleanSourceName ? { sourceName: cleanSourceName } : {}),
          rows: validRows,
          previewStats,
        },
        resultEntityId: importResult.importBatchId ? String(importResult.importBatchId) : undefined,
        resultSummary,
        createdAtMs: now,
        expiresAtMs,
        decidedAtMs: now,
      });
      const resultEntityId = importResult.importBatchId
        ? String(importResult.importBatchId)
        : `noop:${String(proposalId)}`;
      if (!importResult.importBatchId) {
        await ctx.db.patch('mcpProposals', proposalId, { resultEntityId });
      }
      return {
        ok: true as const,
        proposal: {
          proposalId: String(proposalId),
          kind: 'propose_csv_import' as const,
          status: 'executed' as const,
          preview,
          createdAtMs: now,
          expiresAtMs,
          decidedAtMs: now,
          resultEntityId,
          resultSummary,
          replayed: false,
        },
        csvPreview,
        directCsvResult: {
          ...(importResult.importBatchId ? { importBatchId: String(importResult.importBatchId) } : {}),
          importedCount: importResult.imported,
          duplicatesSkipped: totalDuplicates,
        },
      };
    }

    const proposalId = await ctx.db.insert('mcpProposals', {
      userId: args.userId,
      grantId: args.grantId,
      clientId: args.clientId,
      ...(cleanClientName ? { clientName: cleanClientName } : {}),
      idempotencyKey: args.idempotencyKey,
      argsHash: args.argsHash,
      kind: 'propose_csv_import',
      status: 'pending',
      preview,
      csvImportArgs: {
        accountId: account._id,
        accountName: cleanAccountName,
        currency: account.currency,
        ...(cleanSourceName ? { sourceName: cleanSourceName } : {}),
        rows: validRows,
        previewStats,
      },
      createdAtMs: now,
      expiresAtMs,
    });

    return {
      ok: true as const,
      proposal: {
        proposalId: String(proposalId),
        kind: 'propose_csv_import' as const,
        status: 'pending' as const,
        preview,
        createdAtMs: now,
        expiresAtMs,
        approvalUrl: buildApprovalUrl(args.resourceOrigin, String(proposalId)),
        replayed: false,
      },
      csvPreview,
    };
  },
});

export const getProposalForUser = internalQuery({
  args: {
    userId: v.string(),
    proposalId: v.string(),
    resourceOrigin: v.string(),
    grantId: v.optional(v.string()),
    clientId: v.optional(v.string()),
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
    // Proposals are visible only to the grant (connection) that created them.
    if (args.grantId !== undefined && (row.grantId !== args.grantId || row.clientId !== args.clientId)) {
      return null;
    }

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
