import { ConvexError, v } from 'convex/values';
import { internal } from '../_generated/api';
import { mutation, query } from '../_generated/server';
import { requireAuthUser } from '../auth';
import { entitlementsForTier, resolveTier } from '../lib/entitlements';
import { JEV_IMPORT } from '../lib/jevThresholds';
import { localDate, resolveTimeZone } from '../lib/localDate';
import {
  getUserSettingsByUserId,
  hasPriorUserCsvTransaction,
  hasPriorUserTransaction,
  persistOnboardingMilestones,
  shouldEmitFirstMilestone,
} from '../lib/onboardingMilestones';
import { moneyAmountValidator } from '../lib/validators';
import { isUserDeletedOrDeleting } from '../mcp/grants';
import { sanitizeRequiredText, sanitizeUntrustedText } from '../mcp/sanitize';
import { findFirstMatchingCategoryRule } from './categoryRuleCore';
import {
  applyManualBalanceDelta,
  assertBookingDate,
  assertManualTransactionDeletable,
  balanceEffectMinor,
  getOwnedManualAccount,
  manualBalanceApplies,
  resolveManualClassification,
} from './manualTransactions';
import { invalidatePlanSnapshots } from './planSnapshotInvalidation';
import { reconcileImportedTransactionWithPlannedExpenses } from './planningReconciliation';
import { createTransferCandidateForTransaction } from './transferCandidates';
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';

const directionValidator = v.union(v.literal('CRDT'), v.literal('DBIT'));

const csvImportRowValidator = v.object({
  direction: directionValidator,
  amount: moneyAmountValidator,
  bookingDate: v.string(),
  description: v.string(),
  counterpartyName: v.optional(v.string()),
  categoryId: v.optional(v.id('categories')),
  // Optional explicit kind: when absent and no rule matches, the row stays
  // `uncategorized` so jev triage (not a blind expense/income fallback) owns it.
  classificationKind: v.optional(
    v.union(v.literal('expense'), v.literal('income'), v.literal('transfer'), v.literal('internal')),
  ),
  dedupeKey: v.string(),
});

export type CsvImportRowInput = {
  direction: 'CRDT' | 'DBIT';
  amount: { amountMinor: bigint; currency: string };
  bookingDate: string;
  description: string;
  counterpartyName?: string;
  categoryId?: Id<'categories'>;
  classificationKind?: 'expense' | 'income' | 'transfer' | 'internal';
  dedupeKey: string;
};

function errorReason(error: unknown) {
  if (error instanceof ConvexError) {
    return typeof error.data === 'string' ? error.data : JSON.stringify(error.data);
  }
  return error instanceof Error ? error.message : 'Invalid transaction row';
}

function assertCsvDedupeKey(dedupeKey: string) {
  if (!dedupeKey.startsWith('csv|') || dedupeKey.length <= 4) {
    throw new ConvexError('CSV dedupe key must start with csv|');
  }
}

export async function importManualTransactionsBatchCore(
  ctx: MutationCtx,
  args: {
    userId: string;
    accountId: Id<'financialAccounts'>;
    rows: Array<CsvImportRowInput>;
    source: 'web' | 'mcp';
    sourceName?: string;
    importBatchId?: Id<'csvImports'>;
  },
) {
  if (args.rows.length > 100) {
    throw new ConvexError('At most 100 transactions can be imported per batch');
  }

  const account = await getOwnedManualAccount(ctx, args.userId, args.accountId);
  const safeAccountName = sanitizeRequiredText(account.name, 'Manual account', 80);
  const safeSourceName = sanitizeUntrustedText(args.sourceName, 120);

  let existingBatch: Doc<'csvImports'> | null = null;
  if (args.importBatchId) {
    existingBatch = await ctx.db.get('csvImports', args.importBatchId);
    if (
      !existingBatch ||
      existingBatch.userId !== args.userId ||
      existingBatch.accountId !== account._id ||
      existingBatch.status !== 'active' ||
      existingBatch.source !== args.source
    ) {
      throw new ConvexError('CSV import batch not found or no longer active');
    }
  }

  const initialSettings = args.rows.length > 0 ? await getUserSettingsByUserId(ctx, args.userId) : null;
  const alreadyMarkedCsv = Boolean(initialSettings?.onboardingMilestones?.firstCsvImportAtMs);
  const alreadyMarkedTx = Boolean(initialSettings?.onboardingMilestones?.firstTransactionAtMs);
  const hadPriorTx =
    args.rows.length === 0 || alreadyMarkedTx ? false : await hasPriorUserTransaction(ctx, args.userId);
  const hadPriorCsv =
    args.rows.length === 0 || alreadyMarkedCsv
      ? false
      : !alreadyMarkedTx && !hadPriorTx
        ? false
        : await hasPriorUserCsvTransaction(ctx, args.userId);
  const categoryRules = await ctx.db
    .query('categoryRules')
    .withIndex('by_userId_and_priority', (q) => q.eq('userId', args.userId))
    .take(200);
  // UC1 wiring: rows with an explicit category, a matching rule, or an
  // explicit classification kind never reach triage (see prepared below).
  const triageTransactionIds: Array<Id<'transactions'>> = [];
  const seenDedupeKeys = new Set<string>();
  const failed: Array<{ index: number; reason: string }> = [];
  let activeBatchId: Id<'csvImports'> | undefined = existingBatch?._id;
  let imported = 0;
  let skippedDuplicates = 0;
  let aggregateBalanceDelta = 0n;
  const affectedDates: Array<string | undefined> = [];

  for (const [index, row] of args.rows.entries()) {
    if (seenDedupeKeys.has(row.dedupeKey)) {
      skippedDuplicates += 1;
      continue;
    }
    seenDedupeKeys.add(row.dedupeKey);

    const existing = await ctx.db
      .query('transactions')
      .withIndex('by_accountId_and_dedupeKey', (q) => q.eq('accountId', account._id).eq('dedupeKey', row.dedupeKey))
      .unique();
    if (existing) {
      skippedDuplicates += 1;
      continue;
    }

    let prepared:
      | {
          categoryId?: typeof row.categoryId;
          classificationKind: 'expense' | 'income' | 'transfer' | 'subscription' | 'internal' | 'uncategorized';
          counterpartyName?: string;
          description: string;
          rulePatch?: Partial<Pick<Doc<'transactions'>, 'tagIds' | 'hiddenFromReports'>>;
          needsTriage: boolean;
        }
      | undefined;
    try {
      assertCsvDedupeKey(row.dedupeKey);
      assertBookingDate(row.bookingDate);
      if (row.amount.amountMinor <= 0n) {
        throw new ConvexError('Amount must be greater than zero');
      }
      if (row.amount.currency !== account.currency) {
        throw new ConvexError('Amount currency must match the account currency');
      }
      const description = row.description.trim();
      if (!description) {
        throw new ConvexError('Description is required');
      }

      const matchingRule =
        row.categoryId || row.direction !== 'DBIT'
          ? null
          : findFirstMatchingCategoryRule(categoryRules, {
              description,
              counterpartyName: row.counterpartyName,
            });
      const selectedCategoryId = row.categoryId ?? matchingRule?.categoryId;
      // UC1: no explicit kind, no explicit category, no matching rule ->
      // preserve the row as `uncategorized` residue for jev triage instead
      // of a blind direction fallback.
      const needsTriage =
        row.classificationKind === undefined && selectedCategoryId === undefined && matchingRule === null;
      const classification = needsTriage
        ? { classificationKind: 'uncategorized' as const, categoryId: undefined }
        : await resolveManualClassification(ctx, {
            userId: args.userId,
            direction: row.direction,
            categoryId: selectedCategoryId,
            classificationKind: row.classificationKind,
          });
      prepared = {
        categoryId: classification.categoryId,
        classificationKind: classification.classificationKind,
        counterpartyName: row.counterpartyName?.trim() || undefined,
        description,
        rulePatch: matchingRule?.transactionPatch,
        needsTriage,
      };
    } catch (error) {
      failed.push({ index, reason: errorReason(error) });
      continue;
    }

    const now = Date.now();
    if (!activeBatchId) {
      activeBatchId = await ctx.db.insert('csvImports', {
        userId: args.userId,
        accountId: account._id,
        accountName: safeAccountName,
        source: args.source,
        ...(safeSourceName ? { sourceName: safeSourceName } : {}),
        rowCount: 0,
        skippedDuplicates: 0,
        status: 'active',
        createdAtMs: now,
      });
    }

    const transactionId = await ctx.db.insert('transactions', {
      userId: args.userId,
      accountId: account._id,
      providerConnectionId: account.providerConnectionId!,
      provider: 'manual',
      dedupeKey: row.dedupeKey,
      status: 'BOOK',
      direction: row.direction,
      amount: row.amount,
      bookingDate: row.bookingDate,
      transactionDate: row.bookingDate,
      description: prepared.description,
      counterpartyName: prepared.counterpartyName,
      classificationKind: prepared.classificationKind,
      classificationSource: row.categoryId ? 'user' : 'system',
      classificationConfidence: 1,
      categoryId: prepared.categoryId,
      ...prepared.rulePatch,
      importBatchId: activeBatchId,
      importedAtMs: now,
      updatedAtMs: now,
    });

    aggregateBalanceDelta += balanceEffectMinor(row.direction, row.amount.amountMinor);
    imported += 1;
    affectedDates.push(row.bookingDate);
    await reconcileImportedTransactionWithPlannedExpenses(ctx, transactionId);
    await createTransferCandidateForTransaction(ctx, { userId: args.userId, transactionId });
    if (prepared.needsTriage) triageTransactionIds.push(transactionId);
  }

  if (activeBatchId) {
    const previousRows = existingBatch?.rowCount ?? 0;
    const previousSkipped = existingBatch?.skippedDuplicates ?? 0;
    await ctx.db.patch('csvImports', activeBatchId, {
      rowCount: previousRows + imported,
      skippedDuplicates: previousSkipped + skippedDuplicates,
    });
  }

  await applyManualBalanceDelta(ctx, account, aggregateBalanceDelta);
  await invalidatePlanSnapshots(ctx, args.userId, affectedDates);
  // UC1: schedule jev triage for the uncategorized residue, bounded per
  // batch (Q5) and per tier-day (Q2). requestRowTriage enforces the daily
  // budget before scheduling the triage action per row.
  const settings = await ctx.db
    .query('userSettings')
    .withIndex('by_userId', (q) => q.eq('userId', args.userId))
    .unique();
  const today = localDate(resolveTimeZone(settings));
  const dailyBudget = entitlementsForTier(resolveTier(settings)).limits.jevDecisionsDaily;
  let triageQueued = 0;
  for (const transactionId of triageTransactionIds.slice(0, JEV_IMPORT.maxRowsPerBatch)) {
    const result = await ctx.runMutation(internal.banking.importTriage.requestRowTriage, {
      userId: args.userId,
      transactionId,
      today,
      dailyBudget,
    });
    if (result.queued) triageQueued += 1;
  }
  let firstCsvImport = false;
  let firstTransaction = false;
  if (imported > 0) {
    const csvDecision = shouldEmitFirstMilestone({
      alreadyMarked: alreadyMarkedCsv,
      hadPriorData: hadPriorCsv,
    });
    const txDecision = shouldEmitFirstMilestone({
      alreadyMarked: alreadyMarkedTx,
      hadPriorData: hadPriorTx,
    });
    await persistOnboardingMilestones(ctx, {
      userId: args.userId,
      nowMs: Date.now(),
      decisions: {
        firstCsvImport: csvDecision,
        firstTransaction: txDecision,
      },
    });
    firstCsvImport = csvDecision === 'emit';
    firstTransaction = txDecision === 'emit';
  }
  return {
    importBatchId: activeBatchId,
    imported,
    skippedDuplicates,
    failed,
    triageQueued,
    milestonesEmitted: {
      firstCsvImport,
      firstTransaction,
    },
  };
}

export const findExistingDedupeKeys = query({
  args: {
    accountId: v.id('financialAccounts'),
    dedupeKeys: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    await getOwnedManualAccount(ctx, user.id, args.accountId);
    if (args.dedupeKeys.length > 500) {
      throw new ConvexError('At most 500 dedupe keys can be checked at once');
    }

    const existing: Array<string> = [];
    for (const dedupeKey of new Set(args.dedupeKeys)) {
      const transaction = await ctx.db
        .query('transactions')
        .withIndex('by_accountId_and_dedupeKey', (q) => q.eq('accountId', args.accountId).eq('dedupeKey', dedupeKey))
        .unique();
      if (transaction) {
        existing.push(dedupeKey);
      }
    }
    return existing;
  },
});

export const importManualTransactionsBatch = mutation({
  args: {
    accountId: v.id('financialAccounts'),
    rows: v.array(csvImportRowValidator),
    importBatchId: v.optional(v.id('csvImports')),
    sourceName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    if (await isUserDeletedOrDeleting(ctx, user.id)) {
      throw new ConvexError('Account is no longer active');
    }
    return await importManualTransactionsBatchCore(ctx, {
      userId: user.id,
      accountId: args.accountId,
      rows: args.rows,
      source: 'web',
      sourceName: args.sourceName,
      importBatchId: args.importBatchId,
    });
  },
});

export const listCsvImports = query({
  args: {
    limit: v.optional(v.number()),
  },
  returns: v.array(
    v.object({
      _id: v.id('csvImports'),
      accountId: v.id('financialAccounts'),
      accountName: v.string(),
      source: v.union(v.literal('web'), v.literal('mcp')),
      sourceName: v.optional(v.string()),
      rowCount: v.number(),
      skippedDuplicates: v.optional(v.number()),
      status: v.union(v.literal('active'), v.literal('undone')),
      createdAtMs: v.number(),
      undoneAtMs: v.optional(v.number()),
    }),
  ),
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    if (await isUserDeletedOrDeleting(ctx, user.id)) {
      return [];
    }
    const limit = Math.min(Math.max(Math.floor(args.limit ?? 20), 1), 50);
    const batches = await ctx.db
      .query('csvImports')
      .withIndex('by_userId_and_createdAtMs', (q) => q.eq('userId', user.id))
      .order('desc')
      .take(limit);

    return await Promise.all(
      batches.map(async (batch) => {
        const account = await ctx.db.get('financialAccounts', batch.accountId);
        const accountName =
          account && account.userId === user.id ? account.name : batch.accountName;
        return {
          _id: batch._id,
          accountId: batch.accountId,
          accountName,
          source: batch.source,
          ...(batch.sourceName ? { sourceName: batch.sourceName } : {}),
          rowCount: batch.rowCount,
          ...(batch.skippedDuplicates !== undefined ? { skippedDuplicates: batch.skippedDuplicates } : {}),
          status: batch.status,
          createdAtMs: batch.createdAtMs,
          ...(batch.undoneAtMs !== undefined ? { undoneAtMs: batch.undoneAtMs } : {}),
        };
      }),
    );
  },
});

export const undoCsvImport = mutation({
  args: {
    importBatchId: v.id('csvImports'),
  },
  returns: v.object({
    status: v.union(v.literal('undone'), v.literal('already_undone')),
    deletedCount: v.number(),
    source: v.union(v.literal('web'), v.literal('mcp')),
    rowCount: v.number(),
  }),
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    if (await isUserDeletedOrDeleting(ctx, user.id)) {
      throw new ConvexError('Account is no longer active');
    }

    const batch = await ctx.db.get('csvImports', args.importBatchId);
    if (!batch || batch.userId !== user.id) {
      throw new ConvexError('CSV import batch not found');
    }

    if (batch.status === 'undone') {
      return {
        status: 'already_undone' as const,
        deletedCount: 0,
        source: batch.source,
        rowCount: batch.rowCount,
      };
    }

    const account = await getOwnedManualAccount(ctx, user.id, batch.accountId);
    const transactions = await ctx.db
      .query('transactions')
      .withIndex('by_userId_and_importBatchId', (q) =>
        q.eq('userId', user.id).eq('importBatchId', batch._id),
      )
      .collect();

    if (transactions.length !== batch.rowCount) {
      throw new ConvexError('Cannot undo import: one or more transactions were already deleted');
    }

    const staleMatchIds = new Set<Id<'transferMatches'>>();
    for (const transaction of transactions) {
      if (transaction.accountId !== batch.accountId || transaction.provider !== 'manual') {
        throw new ConvexError('Cannot undo import: transaction account or provider changed');
      }
      const wasModifiedByUser =
        transaction.updatedAtMs !== transaction.importedAtMs &&
        transaction.updatedAtMs !== transaction.lastSystemTriageAtMs;
      if (wasModifiedByUser) {
        throw new ConvexError(
          'Cannot undo import: one or more transactions were edited or reclassified since import',
        );
      }

      const linkedInstallmentPlan = await ctx.db
        .query('creditFacilityInstallmentPlans')
        .withIndex('by_linkedTransactionId', (q) => q.eq('linkedTransactionId', transaction._id))
        .first();
      if (linkedInstallmentPlan) {
        throw new ConvexError('Cannot undo import: a transaction is linked to an installment plan');
      }

      const rowStaleMatches = await assertManualTransactionDeletable(ctx, transaction);
      for (const matchId of rowStaleMatches) {
        staleMatchIds.add(matchId);
      }
    }

    for (const matchId of staleMatchIds) {
      await ctx.db.delete('transferMatches', matchId);
    }

    let reverseBalanceDelta = 0n;
    const affectedDates: Array<string> = [];
    for (const transaction of transactions) {
      await ctx.db.delete('transactions', transaction._id);
      if (manualBalanceApplies(account, transaction.status)) {
        reverseBalanceDelta -= balanceEffectMinor(transaction.direction, transaction.amount.amountMinor);
      }
      affectedDates.push(transaction.bookingDate);
    }

    await applyManualBalanceDelta(ctx, account, reverseBalanceDelta);
    await invalidatePlanSnapshots(ctx, user.id, affectedDates);
    await ctx.db.patch('csvImports', batch._id, {
      status: 'undone',
      undoneAtMs: Date.now(),
    });

    return {
      status: 'undone' as const,
      deletedCount: transactions.length,
      source: batch.source,
      rowCount: batch.rowCount,
    };
  },
});
