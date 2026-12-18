import { ConvexError, v } from 'convex/values';
import { internal } from '../_generated/api';
import { mutation, query } from '../_generated/server';
import { requireAuthUser } from '../auth';
import { computeDedupeKey, matchesExistingTransactionContent } from '../lib/csvDedupe';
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
import { MAX_INT64, MIN_INT64 } from '../mcp/proposalHelpers';
import { sanitizeRequiredText, sanitizeUntrustedText } from '../mcp/sanitize';
import { findFirstMatchingCategoryRule } from './categoryRuleCore';
import {
  applyManualBalanceDelta,
  assertBookingDate,
  balanceEffectMinor,
  getOwnedManualAccount,
  manualBalanceApplies,
  manualStatusForBookingDate,
  resolveManualClassification,
} from './manualTransactions';
import { invalidatePlanSnapshots } from './planSnapshotInvalidation';
import { reconcileImportedTransactionWithPlannedExpenses } from './planningReconciliation';
import { createTransferCandidateForTransaction } from './transferCandidates';
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';

const directionValidator = v.union(v.literal('CRDT'), v.literal('DBIT'));
const MAX_LINK_SCAN_PER_TABLE = 2000;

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

export function formatAccountDisplayLabel(account: Pick<Doc<'financialAccounts'>, 'name' | 'alias'>): string {
  const alias = account.alias?.trim();
  const name = account.name.trim();
  if (alias && alias.toLowerCase() !== name.toLowerCase()) {
    return sanitizeRequiredText(`${alias} (${name})`, 'Manual account', 120);
  }
  return sanitizeRequiredText(alias || name, 'Manual account', 120);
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
    keepOpen?: boolean;
    strictApprovedWrite?: boolean;
    extraSkippedDuplicates?: number;
  },
) {
  if (args.rows.length > 100) {
    throw new ConvexError('At most 100 transactions can be imported per batch');
  }

  const account = await getOwnedManualAccount(ctx, args.userId, args.accountId);
  const safeAccountName = formatAccountDisplayLabel(account);
  const safeSourceName = sanitizeUntrustedText(args.sourceName, 120);

  let existingBatch: Doc<'csvImports'> | null = null;
  if (args.importBatchId) {
    existingBatch = await ctx.db.get('csvImports', args.importBatchId);
    if (
      !existingBatch ||
      existingBatch.userId !== args.userId ||
      existingBatch.accountId !== account._id ||
      existingBatch.status !== 'importing' ||
      existingBatch.source !== args.source
    ) {
      throw new ConvexError('CSV import batch not found or no longer accepting rows');
    }
  }

  const initialSettings = args.rows.length > 0 ? await getUserSettingsByUserId(ctx, args.userId) : null;
  const today = localDate(resolveTimeZone(initialSettings));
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
  const existingByBookingDate = new Map<string, Array<Doc<'transactions'>>>();
  const failed: Array<{ index: number; reason: string }> = [];
  let activeBatchId: Id<'csvImports'> | undefined = existingBatch?._id;
  let imported = 0;
  let skippedDuplicates = 0;
  let aggregateBalanceDelta = 0n;
  const affectedDates: Array<string | undefined> = [];

  for (const [index, row] of args.rows.entries()) {
    let prepared:
      | {
          categoryId?: typeof row.categoryId;
          classificationKind: 'expense' | 'income' | 'transfer' | 'subscription' | 'internal' | 'uncategorized';
          counterpartyName?: string;
          description: string;
          canonicalDedupeKey: string;
          status: 'BOOK' | 'SCHD';
          rulePatch?: Partial<Pick<Doc<'transactions'>, 'tagIds' | 'hiddenFromReports'>>;
          needsTriage: boolean;
        }
      | undefined;
    try {
      assertCsvDedupeKey(row.dedupeKey);
      assertBookingDate(row.bookingDate);
      if (row.amount.amountMinor <= 0n || row.amount.amountMinor > MAX_INT64) {
        throw new ConvexError('Amount must be greater than zero');
      }
      if (row.amount.currency !== account.currency) {
        throw new ConvexError('Amount currency must match the account currency');
      }
      const description = row.description.trim();
      if (!description) {
        throw new ConvexError('Description is required');
      }

      // L6: Recompute canonical dedupe key server-side so web and MCP always dedupe identically.
      const canonicalDedupeKey = await computeDedupeKey({
        bookingDate: row.bookingDate,
        direction: row.direction,
        amountMinor: row.amount.amountMinor,
        currency: row.amount.currency,
        description,
      });

      if (seenDedupeKeys.has(canonicalDedupeKey)) {
        skippedDuplicates += 1;
        continue;
      }
      seenDedupeKeys.add(canonicalDedupeKey);

      const existing = await ctx.db
        .query('transactions')
        .withIndex('by_accountId_and_dedupeKey', (q) =>
          q.eq('accountId', account._id).eq('dedupeKey', canonicalDedupeKey),
        )
        .unique();
      if (existing) {
        skippedDuplicates += 1;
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
            amountMinor: row.amount.amountMinor,
            currency: row.amount.currency,
            description,
          }),
        )
      ) {
        skippedDuplicates += 1;
        continue;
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
      // M1: Future-dated manual transactions stay SCHD and do not alter the booked balance early.
      const status = manualStatusForBookingDate(row.bookingDate, today);
      prepared = {
        categoryId: classification.categoryId,
        classificationKind: classification.classificationKind,
        counterpartyName: row.counterpartyName?.trim() || undefined,
        description,
        canonicalDedupeKey,
        status,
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
        status: args.keepOpen ? 'importing' : 'active',
        createdAtMs: now,
      });
    }

    const transactionId = await ctx.db.insert('transactions', {
      userId: args.userId,
      accountId: account._id,
      providerConnectionId: account.providerConnectionId!,
      provider: 'manual',
      dedupeKey: prepared.canonicalDedupeKey,
      status: prepared.status,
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

    if (manualBalanceApplies(account, prepared.status)) {
      aggregateBalanceDelta += balanceEffectMinor(row.direction, row.amount.amountMinor);
    }
    imported += 1;
    affectedDates.push(row.bookingDate);
    // H1/M3/M5: Strict MCP approved writes never auto-mutate linked-bank transactions
    // or silently create automatic occurrence links outside the approved preview.
    if (!args.strictApprovedWrite) {
      await reconcileImportedTransactionWithPlannedExpenses(ctx, transactionId);
      await createTransferCandidateForTransaction(ctx, { userId: args.userId, transactionId });
    }
    if (prepared.needsTriage) triageTransactionIds.push(transactionId);
  }

  if (aggregateBalanceDelta < MIN_INT64 || aggregateBalanceDelta > MAX_INT64) {
    throw new ConvexError('Aggregate balance delta exceeds supported 64-bit integer range');
  }

  const totalSkippedForBatch = skippedDuplicates + (args.extraSkippedDuplicates ?? 0);
  if (activeBatchId) {
    const previousRows = existingBatch?.rowCount ?? 0;
    const previousSkipped = existingBatch?.skippedDuplicates ?? 0;
    await ctx.db.patch('csvImports', activeBatchId, {
      rowCount: previousRows + imported,
      skippedDuplicates: previousSkipped + totalSkippedForBatch,
      ...(args.keepOpen ? {} : { status: 'active' as const }),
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
  const triageToday = localDate(resolveTimeZone(settings));
  const dailyBudget = entitlementsForTier(resolveTier(settings)).limits.jevDecisionsDaily;
  let triageQueued = 0;
  for (const transactionId of triageTransactionIds.slice(0, JEV_IMPORT.maxRowsPerBatch)) {
    const result = await ctx.runMutation(internal.banking.importTriage.requestRowTriage, {
      userId: args.userId,
      transactionId,
      today: triageToday,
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
    // L1: Enforce deleted-profile / account-deletion fence consistently.
    if (await isUserDeletedOrDeleting(ctx, user.id)) {
      throw new ConvexError('Account is no longer active');
    }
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
    keepOpen: v.optional(v.boolean()),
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
      importBatchId: args.importBatchId,
      keepOpen: args.keepOpen,
    });
  },
});

export const finalizeCsvImportBatch = mutation({
  args: {
    importBatchId: v.id('csvImports'),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    if (await isUserDeletedOrDeleting(ctx, user.id)) {
      throw new ConvexError('Account is no longer active');
    }
    const batch = await ctx.db.get('csvImports', args.importBatchId);
    if (!batch || batch.userId !== user.id) {
      throw new ConvexError('CSV import batch not found');
    }
    if (batch.status === 'importing') {
      await ctx.db.patch('csvImports', batch._id, { status: 'active' });
    }
    return null;
  },
});

const csvImportDtoValidator = v.object({
  _id: v.id('csvImports'),
  accountId: v.id('financialAccounts'),
  accountName: v.string(),
  source: v.union(v.literal('web'), v.literal('mcp')),
  sourceName: v.optional(v.string()),
  rowCount: v.number(),
  skippedDuplicates: v.optional(v.number()),
  status: v.union(v.literal('importing'), v.literal('active'), v.literal('undone')),
  createdAtMs: v.number(),
  undoneAtMs: v.optional(v.number()),
});

export const listCsvImports = query({
  args: {
    limit: v.optional(v.number()),
    beforeCreatedAtMs: v.optional(v.number()),
    activeOnly: v.optional(v.boolean()),
  },
  returns: v.object({
    items: v.array(csvImportDtoValidator),
    nextCursor: v.optional(v.number()),
  }),
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    if (await isUserDeletedOrDeleting(ctx, user.id)) {
      return { items: [] };
    }
    const limit = Math.min(Math.max(Math.floor(args.limit ?? 20), 1), 50);
    const fetchLimit = args.activeOnly ? Math.min(limit * 4, 200) : limit + 1;
    const rawBatches = await ctx.db
      .query('csvImports')
      .withIndex('by_userId_and_createdAtMs', (q) =>
        args.beforeCreatedAtMs !== undefined
          ? q.eq('userId', user.id).lt('createdAtMs', args.beforeCreatedAtMs)
          : q.eq('userId', user.id),
      )
      .order('desc')
      .take(fetchLimit);

    const filtered = args.activeOnly
      ? rawBatches.filter((batch) => batch.status === 'active')
      : rawBatches;
    const hasMore = filtered.length > limit || (Boolean(args.activeOnly) && rawBatches.length === fetchLimit);
    const page = filtered.slice(0, limit);
    const lastScanned = args.activeOnly ? rawBatches[rawBatches.length - 1] : page[page.length - 1];

    const items = await Promise.all(
      page.map(async (batch) => {
        const account = await ctx.db.get('financialAccounts', batch.accountId);
        const accountName =
          account && account.userId === user.id ? formatAccountDisplayLabel(account) : batch.accountName;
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

    return {
      items,
      ...(hasMore ? { nextCursor: lastScanned.createdAtMs } : {}),
    };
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

    if (batch.status === 'importing') {
      throw new ConvexError('Cannot undo import while it is still in progress');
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
    // M2: Refuse undo if user explicitly set an authoritative manual balance after this import.
    if (account.manualBalanceResetAtMs !== undefined && account.manualBalanceResetAtMs > batch.createdAtMs) {
      throw new ConvexError('Cannot undo import: manual account balance was reset after this import');
    }

    const transactions = await ctx.db
      .query('transactions')
      .withIndex('by_userId_and_importBatchId', (q) =>
        q.eq('userId', user.id).eq('importBatchId', batch._id),
      )
      .collect();

    if (transactions.length !== batch.rowCount) {
      throw new ConvexError('Cannot undo import: one or more transactions were already deleted');
    }

    const batchTxIds = new Set<Id<'transactions'>>(transactions.map((t) => t._id));

    for (const transaction of transactions) {
      if (transaction.accountId !== batch.accountId || transaction.provider !== 'manual') {
        throw new ConvexError('Cannot undo import: transaction account or provider changed');
      }
      // H2: Durable userModifiedAtMs ensures delayed background triage never erases edit evidence.
      const wasModifiedByUser =
        transaction.userModifiedAtMs !== undefined ||
        (transaction.updatedAtMs !== transaction.importedAtMs &&
          transaction.updatedAtMs !== transaction.lastSystemTriageAtMs);
      if (wasModifiedByUser) {
        throw new ConvexError(
          'Cannot undo import: one or more transactions were edited or reclassified since import',
        );
      }
      if (transaction.transferMatchId) {
        throw new ConvexError('Unlink the transfer match before deleting this transaction');
      }
      if (transaction.subscriptionId) {
        throw new ConvexError('This transaction is linked to a subscription');
      }
    }

    // H3 + M3 + M4: Batch-level user-scoped link checks (7 index ranges total instead of ~10 per row,
    // supporting 500+ row atomic web undos well within Convex's 4,096 index-range transaction limit).
    const [
      transferMatches,
      occurrencePayments,
      moneyBoxContributions,
      plannedTransactions,
      installmentPlans,
      installmentPayments,
      usageCycles,
    ] = await Promise.all([
      ctx.db
        .query('transferMatches')
        .withIndex('by_userId_and_status', (q) => q.eq('userId', user.id))
        .take(MAX_LINK_SCAN_PER_TABLE + 1),
      ctx.db
        .query('plannedExpenseOccurrencePayments')
        .withIndex('by_userId_and_dueDate', (q) => q.eq('userId', user.id))
        .take(MAX_LINK_SCAN_PER_TABLE + 1),
      ctx.db
        .query('moneyBoxContributions')
        .withIndex('by_userId_and_contributionDate', (q) => q.eq('userId', user.id))
        .take(MAX_LINK_SCAN_PER_TABLE + 1),
      ctx.db
        .query('plannedTransactions')
        .withIndex('by_userId_and_status', (q) => q.eq('userId', user.id))
        .take(MAX_LINK_SCAN_PER_TABLE + 1),
      ctx.db
        .query('creditFacilityInstallmentPlans')
        .withIndex('by_userId', (q) => q.eq('userId', user.id))
        .take(MAX_LINK_SCAN_PER_TABLE + 1),
      ctx.db
        .query('creditFacilityInstallmentPayments')
        .withIndex('by_userId_and_paymentDate', (q) => q.eq('userId', user.id))
        .take(MAX_LINK_SCAN_PER_TABLE + 1),
      ctx.db
        .query('creditFacilityUsageCycles')
        .withIndex('by_userId_and_creditFacilityId_and_status', (q) => q.eq('userId', user.id))
        .take(MAX_LINK_SCAN_PER_TABLE + 1),
    ]);

    if (
      transferMatches.length > MAX_LINK_SCAN_PER_TABLE ||
      occurrencePayments.length > MAX_LINK_SCAN_PER_TABLE ||
      moneyBoxContributions.length > MAX_LINK_SCAN_PER_TABLE ||
      plannedTransactions.length > MAX_LINK_SCAN_PER_TABLE ||
      installmentPlans.length > MAX_LINK_SCAN_PER_TABLE ||
      installmentPayments.length > MAX_LINK_SCAN_PER_TABLE ||
      usageCycles.length > MAX_LINK_SCAN_PER_TABLE
    ) {
      throw new ConvexError('Cannot undo import safely: too many linked records to verify atomically');
    }

    const staleMatchIds = new Set<Id<'transferMatches'>>();
    for (const match of transferMatches) {
      if (batchTxIds.has(match.outgoingTransactionId) || batchTxIds.has(match.incomingTransactionId)) {
        if (match.status === 'confirmed') {
          throw new ConvexError('Unlink the transfer match before deleting this transaction');
        }
        staleMatchIds.add(match._id);
      }
    }

    // M3: Untouched automatic occurrence payments created during web import can be reversed atomically;
    // manual or edited occurrence payments refuse Undo.
    const automaticOccurrenceIds = new Set<Id<'plannedExpenseOccurrencePayments'>>();
    for (const payment of occurrencePayments) {
      if (payment.transactionId && batchTxIds.has(payment.transactionId)) {
        const isUntouchedAutomatic =
          payment.source === 'automatic' &&
          payment.updatedAtMs === payment.paidAtMs;
        if (!isUntouchedAutomatic) {
          throw new ConvexError('This transaction is linked to a planned expense payment');
        }
        automaticOccurrenceIds.add(payment._id);
      }
    }

    for (const contribution of moneyBoxContributions) {
      if (contribution.transactionId && batchTxIds.has(contribution.transactionId)) {
        throw new ConvexError('This transaction is linked to a money box contribution');
      }
    }

    for (const planned of plannedTransactions) {
      if (planned.latestTransactionId && batchTxIds.has(planned.latestTransactionId)) {
        throw new ConvexError('This transaction is linked to a planned expense');
      }
    }

    for (const plan of installmentPlans) {
      if (plan.linkedTransactionId && batchTxIds.has(plan.linkedTransactionId)) {
        throw new ConvexError('This transaction is linked to an installment plan');
      }
    }

    for (const payment of installmentPayments) {
      if (payment.transactionId && batchTxIds.has(payment.transactionId)) {
        throw new ConvexError('This transaction is linked to an installment payment');
      }
    }

    for (const cycle of usageCycles) {
      if (cycle.transactionId && batchTxIds.has(cycle.transactionId)) {
        throw new ConvexError('This transaction is linked to a credit usage cycle');
      }
    }

    for (const matchId of staleMatchIds) {
      await ctx.db.delete('transferMatches', matchId);
    }
    for (const paymentId of automaticOccurrenceIds) {
      await ctx.db.delete('plannedExpenseOccurrencePayments', paymentId);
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

    if (reverseBalanceDelta < MIN_INT64 || reverseBalanceDelta > MAX_INT64) {
      throw new ConvexError('Reverse balance delta exceeds supported 64-bit integer range');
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
