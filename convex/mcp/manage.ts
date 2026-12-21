import { ConvexError, v } from 'convex/values';
import { internal } from '../_generated/api';
import { env, mutation, query } from '../_generated/server';
import { requireAuthUser } from '../auth';
import { formatAccountDisplayLabel, importManualTransactionsBatchCore } from '../banking/csvImport';
import { createManualAccountCore, manualAccountTypeValidator } from '../banking/manualAccounts';
import { createManualTransactionCore, getOwnedManualAccount } from '../banking/manualTransactions';
import { setAssignedForUser } from '../banking/plan';
import { isMcpWritesEnabled } from './config';
import { isUserDeletedOrDeleting, scopeValidator } from './grants';
import { formatMinorAmountForPreview } from './proposalHelpers';
import { revocationStatus } from './revocation';
import { sanitizeRequiredText } from './sanitize';
import type { McpScope } from './grants';

function effectiveStatus(
  status: 'pending' | 'executed' | 'rejected' | 'expired',
  expiresAtMs: number,
  nowMs: number,
): 'pending' | 'executed' | 'rejected' | 'expired' {
  return status === 'pending' && nowMs > expiresAtMs ? 'expired' : status;
}

export const listMyMcpGrants = query({
  args: {},
  returns: v.object({
    writesEnabled: v.boolean(),
    grants: v.array(
      v.object({
        grantDocId: v.id('mcpGrants'),
        grantId: v.string(),
        clientId: v.string(),
        clientName: v.optional(v.string()),
        scopes: v.array(scopeValidator),
        createdAtMs: v.number(),
        lastUsedAtMs: v.number(),
        revokedAtMs: v.optional(v.number()),
        workosRevocation: v.optional(v.union(
          v.literal('pending'), v.literal('complete'), v.literal('retry'), v.literal('unsupported'),
        )),
        recentAudit: v.array(
          v.object({
            tool: v.string(),
            outcome: v.union(
              v.literal('ok'),
              v.literal('denied'),
              v.literal('invalid'),
              v.literal('rate_limited'),
              v.literal('error'),
            ),
            createdAtMs: v.number(),
          }),
        ),
      }),
    ),
  }),
  handler: async (ctx) => {
    const user = await requireAuthUser(ctx);
    if (await isUserDeletedOrDeleting(ctx, user.id)) {
      return { writesEnabled: false, grants: [] };
    }
    // Keep active connections manageable even after many revoke/reconnect cycles.
    const grants = await ctx.db
      .query('mcpGrants')
      .withIndex('by_userId_and_revokedAtMs', (q) => q.eq('userId', user.id).eq('revokedAtMs', undefined))
      .order('desc')
      .take(50);
    grants.sort((a, b) => b.lastUsedAtMs - a.lastUsedAtMs);
    if (grants.length < 50) {
      const revoked = await ctx.db
        .query('mcpGrants')
        .withIndex('by_userId_and_revokedAtMs', (q) => q.eq('userId', user.id).gt('revokedAtMs', undefined))
        .order('desc')
        .take(50 - grants.length);
      grants.push(...revoked);
    }

    const enriched = await Promise.all(
      grants.map(async (grant) => {
        const logs = await ctx.db
          .query('mcpAuditLog')
          .withIndex('by_userId_and_grantId_and_createdAtMs', (q) =>
            q.eq('userId', user.id).eq('grantId', grant.grantId),
          )
          .order('desc')
          .take(5);
        return {
          grantDocId: grant._id,
          grantId: grant.grantId,
          clientId: grant.clientId,
          ...(grant.clientName ? { clientName: grant.clientName } : {}),
          scopes: grant.scopes,
          createdAtMs: grant.createdAtMs,
          lastUsedAtMs: grant.lastUsedAtMs,
          ...(grant.revokedAtMs !== undefined
            ? { revokedAtMs: grant.revokedAtMs, workosRevocation: await revocationStatus(ctx, grant) }
            : {}),
          recentAudit: logs.map((l) => ({
            tool: l.tool,
            outcome: l.outcome,
            createdAtMs: l.createdAtMs,
          })),
        };
      }),
    );

    return {
      writesEnabled: isMcpWritesEnabled(env),
      grants: enriched,
    };
  },
});

export const mcpAccessLevelValidator = v.union(
  v.literal('read_only'),
  v.literal('write_proposals'),
  v.literal('direct_writes'),
);

export const setMcpGrantAccessLevel = mutation({
  args: {
    grantDocId: v.id('mcpGrants'),
    accessLevel: mcpAccessLevelValidator,
  },
  returns: v.object({
    grantDocId: v.id('mcpGrants'),
    clientId: v.string(),
    accessLevel: mcpAccessLevelValidator,
    scopes: v.array(scopeValidator),
  }),
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    if (await isUserDeletedOrDeleting(ctx, user.id)) {
      throw new ConvexError('Account is no longer active');
    }
    const grant = await ctx.db.get('mcpGrants', args.grantDocId);
    if (!grant || grant.userId !== user.id) {
      throw new ConvexError('Assistant grant not found');
    }
    if (grant.revokedAtMs !== undefined) {
      throw new ConvexError('Revoked assistant grants cannot be modified');
    }

    const nextScopes: Array<McpScope> =
      args.accessLevel === 'direct_writes'
        ? ['tracky:read', 'tracky:write', 'tracky:direct_write']
        : args.accessLevel === 'write_proposals'
          ? ['tracky:read', 'tracky:write']
          : ['tracky:read'];
    await ctx.db.patch('mcpGrants', grant._id, { scopes: nextScopes });

    return {
      grantDocId: grant._id,
      clientId: grant.clientId,
      accessLevel: args.accessLevel,
      scopes: nextScopes,
    };
  },
});

export const setMcpGrantWriteAccess = mutation({
  args: {
    grantDocId: v.id('mcpGrants'),
    enableWrite: v.boolean(),
  },
  returns: v.object({
    grantDocId: v.id('mcpGrants'),
    clientId: v.string(),
    scopes: v.array(scopeValidator),
  }),
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    if (await isUserDeletedOrDeleting(ctx, user.id)) {
      throw new ConvexError('Account is no longer active');
    }
    const grant = await ctx.db.get('mcpGrants', args.grantDocId);
    if (!grant || grant.userId !== user.id) {
      throw new ConvexError('Assistant grant not found');
    }
    if (grant.revokedAtMs !== undefined) {
      throw new ConvexError('Revoked assistant grants cannot be modified');
    }

    const nextScopes: Array<McpScope> = args.enableWrite
      ? ['tracky:read', 'tracky:write']
      : ['tracky:read'];
    await ctx.db.patch('mcpGrants', grant._id, { scopes: nextScopes });

    return {
      grantDocId: grant._id,
      clientId: grant.clientId,
      scopes: nextScopes,
    };
  },
});

export const revokeMcpGrant = mutation({
  args: {
    grantDocId: v.id('mcpGrants'),
  },
  returns: v.object({
    grantDocId: v.id('mcpGrants'),
    clientId: v.string(),
    revokedAtMs: v.number(),
  }),
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    if (await isUserDeletedOrDeleting(ctx, user.id)) {
      throw new ConvexError('Account is no longer active');
    }
    const grant = await ctx.db.get('mcpGrants', args.grantDocId);
    if (!grant || grant.userId !== user.id) {
      throw new ConvexError('Assistant grant not found');
    }

    // Keep the old sid blocked even when WorkOS is down. Repeating the mutation
    // also completes local-only revocations made before provider cleanup existed.
    if (await revocationStatus(ctx, grant) === 'retry') {
      const job = await ctx.scheduler.runAfter(0, internal.mcp.revocation.revokeConsent, {
        grantDocId: grant._id,
      });
      await ctx.db.patch('mcpGrants', grant._id, { workosRevocationJobId: job });
    }

    const now = grant.revokedAtMs ?? Date.now();
    if (grant.revokedAtMs === undefined) {
      await ctx.db.patch('mcpGrants', grant._id, { revokedAtMs: now });
    }

    // Expire any pending proposals belonging to this grant so they cannot linger.
    const pendingProposals = await ctx.db
      .query('mcpProposals')
      .withIndex('by_userId_and_grantId_and_createdAtMs', (q) =>
        q.eq('userId', user.id).eq('grantId', grant.grantId),
      )
      .order('desc')
      .take(50);
    for (const proposal of pendingProposals) {
      if (proposal.status === 'pending' && proposal.clientId === grant.clientId) {
        await ctx.db.patch('mcpProposals', proposal._id, {
          status: 'expired',
          decidedAtMs: now,
        });
      }
    }

    return {
      grantDocId: grant._id,
      clientId: grant.clientId,
      revokedAtMs: now,
    };
  },
});

export const getMcpProposalForApproval = query({
  args: {
    proposalId: v.string(),
  },
  returns: v.union(
    v.object({ found: v.literal(false) }),
    v.object({
      found: v.literal(true),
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
      clientId: v.string(),
      clientName: v.optional(v.string()),
      createdAtMs: v.number(),
      expiresAtMs: v.number(),
      decidedAtMs: v.optional(v.number()),
      resultEntityId: v.optional(v.string()),
      resultSummary: v.optional(v.string()),
      writesEnabled: v.boolean(),
      grantRevoked: v.boolean(),
      grantHasWriteScope: v.boolean(),
      accountDetails: v.optional(
        v.object({
          name: v.string(),
          accountType: manualAccountTypeValidator,
          currency: v.string(),
          alias: v.optional(v.string()),
          initialBalanceFormatted: v.string(),
        }),
      ),
      transactionDetails: v.optional(
        v.object({
          accountName: v.string(),
          direction: v.union(v.literal('CRDT'), v.literal('DBIT')),
          amountFormatted: v.string(),
          currency: v.string(),
          bookingDate: v.string(),
          description: v.string(),
          counterpartyName: v.optional(v.string()),
          categoryName: v.optional(v.string()),
        }),
      ),
      assignmentDetails: v.optional(
        v.object({
          planName: v.string(),
          bucketName: v.string(),
          period: v.string(),
          amountFormatted: v.string(),
          currency: v.string(),
          clearsMonth: v.boolean(),
        }),
      ),
      csvImportDetails: v.optional(
        v.object({
          accountName: v.string(),
          currency: v.string(),
          sourceName: v.optional(v.string()),
          totalRows: v.number(),
          validCount: v.number(),
          duplicateCount: v.number(),
          errorCount: v.number(),
          dateMin: v.optional(v.string()),
          dateMax: v.optional(v.string()),
          totalCreditsFormatted: v.string(),
          totalDebitsFormatted: v.string(),
          errors: v.array(v.object({ index: v.number(), reason: v.string() })),
          rows: v.array(
            v.object({
              bookingDate: v.string(),
              direction: v.union(v.literal('CRDT'), v.literal('DBIT')),
              amountFormatted: v.string(),
              currency: v.string(),
              description: v.string(),
              counterpartyName: v.optional(v.string()),
            }),
          ),
        }),
      ),
    }),
  ),
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    if (await isUserDeletedOrDeleting(ctx, user.id)) {
      return { found: false as const };
    }
    const normalizedId = ctx.db.normalizeId('mcpProposals', args.proposalId);
    if (!normalizedId) return { found: false as const };
    const proposal = await ctx.db.get('mcpProposals', normalizedId);
    if (!proposal || proposal.userId !== user.id) {
      return { found: false as const };
    }

    const grant = await ctx.db
      .query('mcpGrants')
      .withIndex('by_userId_and_clientId_and_grantId', (q) =>
        q.eq('userId', user.id).eq('clientId', proposal.clientId).eq('grantId', proposal.grantId),
      )
      .unique();

    const status = effectiveStatus(proposal.status, proposal.expiresAtMs, Date.now());
    const grantRevoked = !grant || grant.revokedAtMs !== undefined;
    const grantHasWriteScope = Boolean(grant && grant.revokedAtMs === undefined && grant.scopes.includes('tracky:write'));

    return {
      found: true as const,
      proposalId: String(proposal._id),
      kind: proposal.kind,
      status,
      preview: proposal.preview,
      clientId: proposal.clientId,
      ...(proposal.clientName ? { clientName: proposal.clientName } : {}),
      createdAtMs: proposal.createdAtMs,
      expiresAtMs: proposal.expiresAtMs,
      ...(proposal.decidedAtMs !== undefined ? { decidedAtMs: proposal.decidedAtMs } : {}),
      ...(proposal.resultEntityId ? { resultEntityId: proposal.resultEntityId } : {}),
      ...(proposal.resultSummary ? { resultSummary: proposal.resultSummary } : {}),
      writesEnabled: isMcpWritesEnabled(env),
      grantRevoked,
      grantHasWriteScope,
      ...(proposal.accountArgs
        ? {
            accountDetails: {
              name: proposal.accountArgs.name,
              accountType: proposal.accountArgs.accountType,
              currency: proposal.accountArgs.currency,
              ...(proposal.accountArgs.alias ? { alias: proposal.accountArgs.alias } : {}),
              initialBalanceFormatted: formatMinorAmountForPreview(
                proposal.accountArgs.initialBalanceMinor ?? 0n,
                proposal.accountArgs.currency,
              ),
            },
          }
        : {}),
      ...(proposal.transactionArgs
        ? {
            transactionDetails: {
              accountName: proposal.transactionArgs.accountName,
              direction: proposal.transactionArgs.direction,
              amountFormatted: formatMinorAmountForPreview(
                proposal.transactionArgs.amountMinor,
                proposal.transactionArgs.currency,
              ),
              currency: proposal.transactionArgs.currency,
              bookingDate: proposal.transactionArgs.bookingDate,
              description: proposal.transactionArgs.description,
              ...(proposal.transactionArgs.counterpartyName
                ? { counterpartyName: proposal.transactionArgs.counterpartyName }
                : {}),
              ...(proposal.transactionArgs.categoryName
                ? { categoryName: proposal.transactionArgs.categoryName }
                : {}),
            },
          }
        : {}),
      ...(proposal.assignmentArgs
        ? {
            assignmentDetails: {
              planName: proposal.assignmentArgs.planName,
              bucketName: proposal.assignmentArgs.bucketName,
              period: proposal.assignmentArgs.period,
              amountFormatted: formatMinorAmountForPreview(
                proposal.assignmentArgs.amountMinor,
                proposal.assignmentArgs.currency,
              ),
              currency: proposal.assignmentArgs.currency,
              clearsMonth: proposal.assignmentArgs.amountMinor === 0n,
            },
          }
        : {}),
      ...(proposal.csvImportArgs
        ? {
            csvImportDetails: {
              accountName: proposal.csvImportArgs.accountName,
              currency: proposal.csvImportArgs.currency,
              ...(proposal.csvImportArgs.sourceName
                ? { sourceName: proposal.csvImportArgs.sourceName }
                : {}),
              totalRows: proposal.csvImportArgs.previewStats.totalRows,
              validCount: proposal.csvImportArgs.previewStats.validCount,
              duplicateCount: proposal.csvImportArgs.previewStats.duplicateCount,
              errorCount: proposal.csvImportArgs.previewStats.errorCount,
              ...(proposal.csvImportArgs.previewStats.dateMin
                ? { dateMin: proposal.csvImportArgs.previewStats.dateMin }
                : {}),
              ...(proposal.csvImportArgs.previewStats.dateMax
                ? { dateMax: proposal.csvImportArgs.previewStats.dateMax }
                : {}),
              totalCreditsFormatted: formatMinorAmountForPreview(
                proposal.csvImportArgs.previewStats.totalCreditsMinor,
                proposal.csvImportArgs.currency,
              ),
              totalDebitsFormatted: formatMinorAmountForPreview(
                proposal.csvImportArgs.previewStats.totalDebitsMinor,
                proposal.csvImportArgs.currency,
              ),
              errors: proposal.csvImportArgs.previewStats.errors,
              rows: proposal.csvImportArgs.rows.map((r) => ({
                bookingDate: r.bookingDate,
                direction: r.direction,
                amountFormatted: formatMinorAmountForPreview(r.amountMinor, r.currency),
                currency: r.currency,
                description: r.description,
                ...(r.counterpartyName ? { counterpartyName: r.counterpartyName } : {}),
              })),
            },
          }
        : {}),
    };
  },
});

export const approveMcpProposal = mutation({
  args: {
    proposalId: v.string(),
  },
  returns: v.union(
    v.object({
      ok: v.literal(true),
      kind: v.union(
        v.literal('create_manual_account'),
        v.literal('add_manual_transaction'),
        v.literal('assign_to_category'),
        v.literal('propose_csv_import'),
      ),
      resultEntityId: v.string(),
      resultSummary: v.string(),
      milestonesEmitted: v.optional(
        v.object({
          firstCsvImport: v.boolean(),
          firstTransaction: v.boolean(),
          importedCount: v.number(),
        }),
      ),
      replayed: v.optional(v.boolean()),
    }),
    v.object({
      ok: v.literal(false),
      reason: v.union(
        v.literal('account_deleted'),
        v.literal('writes_disabled'),
        v.literal('not_found'),
        v.literal('already_executed'),
        v.literal('already_rejected'),
        v.literal('expired'),
        v.literal('grant_revoked_or_read_only'),
        v.literal('precondition_failed'),
      ),
      message: v.string(),
      resultEntityId: v.optional(v.string()),
      resultSummary: v.optional(v.string()),
    }),
  ),
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    if (await isUserDeletedOrDeleting(ctx, user.id)) {
      return {
        ok: false as const,
        reason: 'account_deleted' as const,
        message: 'Account is no longer active',
      };
    }

    if (!isMcpWritesEnabled(env)) {
      return {
        ok: false as const,
        reason: 'writes_disabled' as const,
        message: 'MCP writes are currently disabled',
      };
    }

    const normalizedId = ctx.db.normalizeId('mcpProposals', args.proposalId);
    if (!normalizedId) {
      return { ok: false as const, reason: 'not_found' as const, message: 'Proposal not found' };
    }
    const proposal = await ctx.db.get('mcpProposals', normalizedId);
    if (!proposal || proposal.userId !== user.id) {
      return { ok: false as const, reason: 'not_found' as const, message: 'Proposal not found' };
    }

    if (proposal.status === 'executed') {
      // Decision 0028: a second approval returns the first result. No writes, no audit entry,
      // and no milestones, so a retry cannot duplicate data or analytics.
      if (proposal.resultEntityId && proposal.resultSummary) {
        return {
          ok: true as const,
          kind: proposal.kind,
          resultEntityId: proposal.resultEntityId,
          resultSummary: proposal.resultSummary,
          replayed: true as const,
        };
      }
      return {
        ok: false as const,
        reason: 'already_executed' as const,
        message: 'Proposal has already been approved and executed',
        ...(proposal.resultEntityId ? { resultEntityId: proposal.resultEntityId } : {}),
        ...(proposal.resultSummary ? { resultSummary: proposal.resultSummary } : {}),
      };
    }
    if (proposal.status === 'rejected') {
      return {
        ok: false as const,
        reason: 'already_rejected' as const,
        message: 'Proposal has already been rejected',
      };
    }

    const now = Date.now();
    if (proposal.status === 'expired' || now > proposal.expiresAtMs) {
      if (proposal.status === 'pending') {
        await ctx.db.patch('mcpProposals', proposal._id, {
          status: 'expired',
          decidedAtMs: now,
        });
      }
      return {
        ok: false as const,
        reason: 'expired' as const,
        message: 'Proposal has expired',
      };
    }

    // Re-check grant in the same transaction: must exist, not revoked, and have tracky:write.
    const grant = await ctx.db
      .query('mcpGrants')
      .withIndex('by_userId_and_clientId_and_grantId', (q) =>
        q.eq('userId', user.id).eq('clientId', proposal.clientId).eq('grantId', proposal.grantId),
      )
      .unique();
    if (!grant || grant.revokedAtMs !== undefined || !grant.scopes.includes('tracky:write')) {
      return {
        ok: false as const,
        reason: 'grant_revoked_or_read_only' as const,
        message: 'Assistant grant was revoked or no longer has write permission',
      };
    }

    if (proposal.kind === 'create_manual_account') {
      const accountArgs = proposal.accountArgs;
      if (!accountArgs) {
        return {
          ok: false as const,
          reason: 'precondition_failed' as const,
          message: 'Proposal payload is incomplete',
        };
      }

      let accountId;
      try {
        accountId = await createManualAccountCore(ctx, {
          userId: user.id,
          name: accountArgs.name,
          accountType: accountArgs.accountType,
          currency: accountArgs.currency,
          alias: accountArgs.alias,
          initialBalanceMinor: accountArgs.initialBalanceMinor,
        });
      } catch (err) {
        return {
          ok: false as const,
          reason: 'precondition_failed' as const,
          message: err instanceof Error ? err.message : 'Failed to create manual account',
        };
      }

      const resultEntityId = String(accountId);
      const safeAccountName = sanitizeRequiredText(accountArgs.name, 'Manual account', 80);
      const resultSummary = `Created manual ${accountArgs.accountType} account '${safeAccountName}' (${accountArgs.currency})`;
      await ctx.db.patch('mcpProposals', proposal._id, {
        status: 'executed',
        decidedAtMs: now,
        resultEntityId,
        resultSummary,
      });
      await ctx.db.insert('mcpAuditLog', {
        userId: user.id,
        grantId: proposal.grantId,
        clientId: proposal.clientId,
        tool: 'approve_proposal',
        outcome: 'ok',
        entityId: resultEntityId,
        ...(accountArgs.initialBalanceMinor !== undefined
          ? { amountMinor: accountArgs.initialBalanceMinor }
          : {}),
        currency: accountArgs.currency,
        requestId: `approve:${String(proposal._id)}`,
        createdAtMs: now,
      });

      return {
        ok: true as const,
        kind: 'create_manual_account' as const,
        resultEntityId,
        resultSummary,
      };
    }

    if (proposal.kind === 'add_manual_transaction') {
      const txArgs = proposal.transactionArgs;
      if (!txArgs) {
        return {
          ok: false as const,
          reason: 'precondition_failed' as const,
          message: 'Proposal payload is incomplete',
        };
      }

      let account;
      try {
        account = await getOwnedManualAccount(ctx, user.id, txArgs.accountId);
      } catch (err) {
        return {
          ok: false as const,
          reason: 'precondition_failed' as const,
          message: err instanceof Error ? err.message : 'Manual account is no longer available',
        };
      }

      if (account.currency !== txArgs.currency) {
        return {
          ok: false as const,
          reason: 'precondition_failed' as const,
          message: 'Account currency changed since the proposal was created',
        };
      }

      if (txArgs.categoryId) {
        const category = await ctx.db.get('categories', txArgs.categoryId);
        if (!category || category.userId !== user.id) {
          return {
            ok: false as const,
            reason: 'precondition_failed' as const,
            message: 'Pinned category is no longer available',
          };
        }
      }

      const result = await createManualTransactionCore(ctx, {
        userId: user.id,
        accountId: txArgs.accountId,
        direction: txArgs.direction,
        amount: { amountMinor: txArgs.amountMinor, currency: txArgs.currency },
        bookingDate: txArgs.bookingDate,
        description: txArgs.description,
        counterpartyName: txArgs.counterpartyName,
        categoryId: txArgs.categoryId,
        dedupeKey: `manual|mcp|${String(proposal._id)}`,
        manualAccountOnly: true,
        strictApprovedWrite: true,
      });

      const resultEntityId = String(result.transactionId);
      const safeAccountName = sanitizeRequiredText(account.name, 'Manual account', 80);
      const resultSummary = `Created ${result.status === 'SCHD' ? 'scheduled ' : ''}transaction on ${safeAccountName}`;
      await ctx.db.patch('mcpProposals', proposal._id, {
        status: 'executed',
        decidedAtMs: now,
        resultEntityId,
        resultSummary,
      });
      await ctx.db.insert('mcpAuditLog', {
        userId: user.id,
        grantId: proposal.grantId,
        clientId: proposal.clientId,
        tool: 'approve_proposal',
        outcome: 'ok',
        entityId: resultEntityId,
        amountMinor: txArgs.amountMinor,
        currency: txArgs.currency,
        requestId: `approve:${String(proposal._id)}`,
        createdAtMs: now,
      });

      return {
        ok: true as const,
        kind: 'add_manual_transaction' as const,
        resultEntityId,
        resultSummary,
      };
    }

    if (proposal.kind === 'propose_csv_import') {
      const csvArgs = proposal.csvImportArgs;
      if (!csvArgs) {
        return {
          ok: false as const,
          reason: 'precondition_failed' as const,
          message: 'Proposal payload is incomplete',
        };
      }

      let account;
      try {
        account = await getOwnedManualAccount(ctx, user.id, csvArgs.accountId);
      } catch (err) {
        return {
          ok: false as const,
          reason: 'precondition_failed' as const,
          message: err instanceof Error ? err.message : 'Manual account is no longer available',
        };
      }

      if (account.currency !== csvArgs.currency) {
        return {
          ok: false as const,
          reason: 'precondition_failed' as const,
          message: 'Account currency changed since the proposal was created',
        };
      }

      let result;
      try {
        result = await importManualTransactionsBatchCore(ctx, {
          userId: user.id,
          accountId: csvArgs.accountId,
          source: 'mcp',
          sourceName: csvArgs.sourceName,
          strictApprovedWrite: true,
          extraSkippedDuplicates: csvArgs.previewStats.duplicateCount,
          rows: csvArgs.rows.map((row) => ({
            direction: row.direction,
            amount: { amountMinor: row.amountMinor, currency: row.currency },
            bookingDate: row.bookingDate,
            description: row.description,
            counterpartyName: row.counterpartyName,
            dedupeKey: row.dedupeKey,
          })),
        });
      } catch (err) {
        return {
          ok: false as const,
          reason: 'precondition_failed' as const,
          message: err instanceof Error ? err.message : 'Failed to import CSV rows',
        };
      }

      const totalDuplicates = result.skippedDuplicates + csvArgs.previewStats.duplicateCount;
      const resultEntityId = result.importBatchId ? String(result.importBatchId) : `noop:${String(proposal._id)}`;
      const safeAccountName = formatAccountDisplayLabel(account);
      const resultSummary =
        result.imported === 0
          ? `No new transactions imported on ${safeAccountName} (${totalDuplicates} duplicate${totalDuplicates === 1 ? '' : 's'} skipped)`
          : `Imported ${result.imported} transaction${result.imported === 1 ? '' : 's'} on ${safeAccountName}` +
            (totalDuplicates > 0
              ? ` (${totalDuplicates} duplicate${totalDuplicates === 1 ? '' : 's'} skipped)`
              : '');

      await ctx.db.patch('mcpProposals', proposal._id, {
        status: 'executed',
        decidedAtMs: now,
        resultEntityId,
        resultSummary,
      });
      await ctx.db.insert('mcpAuditLog', {
        userId: user.id,
        grantId: proposal.grantId,
        clientId: proposal.clientId,
        tool: 'approve_proposal',
        outcome: 'ok',
        entityId: resultEntityId,
        currency: csvArgs.currency,
        requestId: `approve:${String(proposal._id)}`,
        createdAtMs: now,
      });

      return {
        ok: true as const,
        kind: 'propose_csv_import' as const,
        resultEntityId,
        resultSummary,
        milestonesEmitted: {
          firstCsvImport: result.milestonesEmitted.firstCsvImport,
          firstTransaction: result.milestonesEmitted.firstTransaction,
          importedCount: result.imported,
        },
      };
    }

    // assign_to_category
    const assignArgs = proposal.assignmentArgs;
    if (!assignArgs || assignArgs.amountMinor < 0n) {
      return {
        ok: false as const,
        reason: 'precondition_failed' as const,
        message: 'Proposal payload is incomplete',
      };
    }

    const plan = await ctx.db.get('plans', assignArgs.planId);
    if (!plan || plan.userId !== user.id) {
      return {
        ok: false as const,
        reason: 'precondition_failed' as const,
        message: 'Pinned budget plan is no longer available',
      };
    }
    if (plan.currency !== assignArgs.currency) {
      return {
        ok: false as const,
        reason: 'precondition_failed' as const,
        message: 'Plan currency changed since the proposal was created',
      };
    }
    if (assignArgs.period < plan.startPeriod) {
      return {
        ok: false as const,
        reason: 'precondition_failed' as const,
        message: 'Proposal period is before the plan start period',
      };
    }

    const bucket = await ctx.db.get('planBuckets', assignArgs.bucketId);
    if (!bucket || bucket.userId !== user.id || bucket.planId !== plan._id) {
      return {
        ok: false as const,
        reason: 'precondition_failed' as const,
        message: 'Pinned budget bucket is no longer available',
      };
    }

    const assignmentId = await setAssignedForUser(ctx, {
      userId: user.id,
      planId: plan._id,
      bucketId: bucket._id,
      period: assignArgs.period,
      amountMinor: assignArgs.amountMinor,
    });

    const resultEntityId = assignmentId ? String(assignmentId) : `cleared:${String(bucket._id)}:${assignArgs.period}`;
    const safeBucketName = sanitizeRequiredText(bucket.name, 'Bucket', 80);
    const resultSummary =
      assignArgs.amountMinor === 0n
        ? `Cleared assignment for ${safeBucketName} (${assignArgs.period})`
        : `Updated assignment for ${safeBucketName} (${assignArgs.period})`;

    await ctx.db.patch('mcpProposals', proposal._id, {
      status: 'executed',
      decidedAtMs: now,
      resultEntityId,
      resultSummary,
    });
    await ctx.db.insert('mcpAuditLog', {
      userId: user.id,
      grantId: proposal.grantId,
      clientId: proposal.clientId,
      tool: 'approve_proposal',
      outcome: 'ok',
      entityId: resultEntityId,
      amountMinor: assignArgs.amountMinor,
      currency: assignArgs.currency,
      requestId: `approve:${String(proposal._id)}`,
      createdAtMs: now,
    });

    return {
      ok: true as const,
      kind: 'assign_to_category' as const,
      resultEntityId,
      resultSummary,
    };
  },
});

export const rejectMcpProposal = mutation({
  args: {
    proposalId: v.string(),
  },
  returns: v.union(
    v.object({
      ok: v.literal(true),
      kind: v.union(
        v.literal('create_manual_account'),
        v.literal('add_manual_transaction'),
        v.literal('assign_to_category'),
        v.literal('propose_csv_import'),
      ),
    }),
    v.object({
      ok: v.literal(false),
      reason: v.union(
        v.literal('account_deleted'),
        v.literal('not_found'),
        v.literal('already_executed'),
        v.literal('already_rejected'),
        v.literal('expired'),
      ),
      message: v.string(),
    }),
  ),
  handler: async (ctx, args) => {
    const user = await requireAuthUser(ctx);
    if (await isUserDeletedOrDeleting(ctx, user.id)) {
      return {
        ok: false as const,
        reason: 'account_deleted' as const,
        message: 'Account is no longer active',
      };
    }

    const normalizedId = ctx.db.normalizeId('mcpProposals', args.proposalId);
    if (!normalizedId) {
      return { ok: false as const, reason: 'not_found' as const, message: 'Proposal not found' };
    }
    const proposal = await ctx.db.get('mcpProposals', normalizedId);
    if (!proposal || proposal.userId !== user.id) {
      return { ok: false as const, reason: 'not_found' as const, message: 'Proposal not found' };
    }

    if (proposal.status === 'executed') {
      return {
        ok: false as const,
        reason: 'already_executed' as const,
        message: 'Proposal has already been approved and executed',
      };
    }
    if (proposal.status === 'rejected') {
      return {
        ok: false as const,
        reason: 'already_rejected' as const,
        message: 'Proposal has already been rejected',
      };
    }

    const now = Date.now();
    if (proposal.status === 'expired' || now > proposal.expiresAtMs) {
      if (proposal.status === 'pending') {
        await ctx.db.patch('mcpProposals', proposal._id, {
          status: 'expired',
          decidedAtMs: now,
        });
      }
      return {
        ok: false as const,
        reason: 'expired' as const,
        message: 'Proposal has expired',
      };
    }

    await ctx.db.patch('mcpProposals', proposal._id, {
      status: 'rejected',
      decidedAtMs: now,
    });
    await ctx.db.insert('mcpAuditLog', {
      userId: user.id,
      grantId: proposal.grantId,
      clientId: proposal.clientId,
      tool: 'reject_proposal',
      outcome: 'ok',
      entityId: String(proposal._id),
      requestId: `reject:${String(proposal._id)}`,
      createdAtMs: now,
    });

    return { ok: true as const, kind: proposal.kind };
  },
});
