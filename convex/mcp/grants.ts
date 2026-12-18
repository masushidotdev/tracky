import { v } from 'convex/values';
import { internalMutation, internalQuery } from '../_generated/server';
import { isAccountDeletionStarted } from '../lib/accountDeletionGuard';
import { resolveTimeZone } from '../lib/localDate';
import { mcpRateLimiter } from './rateLimits';
import { sanitizeUntrustedText } from './sanitize';
import type { QueryCtx } from '../_generated/server';

export type McpScope = 'tracky:read' | 'tracky:write' | 'tracky:direct_write';

export const scopeValidator = v.union(
  v.literal('tracky:read'),
  v.literal('tracky:write'),
  v.literal('tracky:direct_write'),
);
const outcomeValidator = v.union(
  v.literal('ok'),
  v.literal('denied'),
  v.literal('invalid'),
  v.literal('rate_limited'),
  v.literal('error'),
);

export const auditToolNameValidator = v.union(
  v.literal('list_accounts'),
  v.literal('get_budget'),
  v.literal('search_transactions'),
  v.literal('get_cash_forecast'),
  v.literal('get_long_term_projection'),
  v.literal('get_profile'),
  v.literal('list_categories'),
  v.literal('create_manual_account'),
  v.literal('add_manual_transaction'),
  v.literal('assign_to_category'),
  v.literal('propose_csv_import'),
  v.literal('get_proposal'),
  v.literal('approve_proposal'),
  v.literal('reject_proposal'),
  v.literal('unknown_tool'),
);

export type AuditToolName =
  | 'list_accounts'
  | 'get_budget'
  | 'search_transactions'
  | 'get_cash_forecast'
  | 'get_long_term_projection'
  | 'get_profile'
  | 'list_categories'
  | 'create_manual_account'
  | 'add_manual_transaction'
  | 'assign_to_category'
  | 'propose_csv_import'
  | 'get_proposal'
  | 'approve_proposal'
  | 'reject_proposal'
  | 'unknown_tool';

const RATE_LIMIT_AUDIT_COALESCE_MS = 10_000;

export async function isUserDeletedOrDeleting(
  ctx: Pick<QueryCtx, 'db'>,
  userId: string,
): Promise<boolean> {
  if (await isAccountDeletionStarted(ctx, userId)) {
    return true;
  }
  const profile = await ctx.db
    .query('userProfiles')
    .withIndex('by_authUserId', (q) => q.eq('authUserId', userId))
    .unique();
  return profile?.status === 'deleted';
}

/**
 * Single transactional gate per MCP request:
 * 1. Account deletion fence (Tracky erasure + WorkOS user.deleted profile status)
 * 2. General authenticated request rate limit (before grant writes)
 * 3. Grant lookup / first-use read-only grant creation / revocation check
 * 4. Scope check (grant scopes intersected with explicit Tracky token scopes when present)
 * 5. Tool-call rate limit (keyed by full userId:clientId:grantId tuple)
 */
export const authorizeAndGateCall = internalMutation({
  args: {
    userId: v.string(),
    grantId: v.string(),
    clientId: v.string(),
    clientName: v.optional(v.string()),
    tokenScopes: v.optional(v.array(v.string())),
    requiredScope: v.optional(scopeValidator),
    applyToolRateLimit: v.boolean(),
    rateLimitKind: v.optional(v.union(v.literal('read'), v.literal('proposal'))),
  },
  returns: v.union(
    v.object({
      ok: v.literal(true),
      grantId: v.string(),
      clientName: v.optional(v.string()),
      scopes: v.array(scopeValidator),
    }),
    v.object({
      ok: v.literal(false),
      reason: v.union(
        v.literal('account_deleted'),
        v.literal('revoked'),
        v.literal('insufficient_scope'),
        v.literal('rate_limited'),
      ),
      retryAfterMs: v.optional(v.number()),
    }),
  ),
  handler: async (ctx, args) => {
    if (await isUserDeletedOrDeleting(ctx, args.userId)) {
      return { ok: false as const, reason: 'account_deleted' as const };
    }

    const grantTupleKey = `${args.userId}:${args.clientId}:${args.grantId}`;

    // General authenticated request ceiling before mutating grant state.
    const reqGrantLimit = await mcpRateLimiter.limit(ctx, 'mcpRequestPerGrant', { key: grantTupleKey });
    if (!reqGrantLimit.ok) {
      return { ok: false as const, reason: 'rate_limited' as const, retryAfterMs: reqGrantLimit.retryAfter };
    }
    const reqUserLimit = await mcpRateLimiter.limit(ctx, 'mcpRequestPerUser', { key: args.userId });
    if (!reqUserLimit.ok) {
      return { ok: false as const, reason: 'rate_limited' as const, retryAfterMs: reqUserLimit.retryAfter };
    }

    const now = Date.now();
    const cleanClientName = sanitizeUntrustedText(args.clientName, 80) ?? undefined;
    const existing = await ctx.db
      .query('mcpGrants')
      .withIndex('by_userId_and_clientId_and_grantId', (q) =>
        q.eq('userId', args.userId).eq('clientId', args.clientId).eq('grantId', args.grantId),
      )
      .unique();

    let scopes: Array<McpScope>;
    if (!existing) {
      const priorGrant = await ctx.db
        .query('mcpGrants')
        .withIndex('by_userId', (q) => q.eq('userId', args.userId))
        .first();
      // Path B (decision 0028): new grants start read-only by default.
      scopes = ['tracky:read'];
      await ctx.db.insert('mcpGrants', {
        userId: args.userId,
        grantId: args.grantId,
        clientId: args.clientId,
        ...(cleanClientName ? { clientName: cleanClientName } : {}),
        scopes,
        createdAtMs: now,
        lastUsedAtMs: now,
      });
      if (!priorGrant) {
        const settings = await ctx.db
          .query('userSettings')
          .withIndex('by_userId', (q) => q.eq('userId', args.userId))
          .unique();
        if (settings) {
          if (settings.onboardingMilestones?.firstMcpAssistantAtMs === undefined) {
            await ctx.db.patch('userSettings', settings._id, {
              onboardingMilestones: {
                ...settings.onboardingMilestones,
                firstMcpAssistantAtMs: now,
                pendingClientEvents: {
                  ...settings.onboardingMilestones?.pendingClientEvents,
                  mcpFirstAssistantConnected: true,
                },
              },
              updatedAtMs: now,
            });
          }
        } else {
          await ctx.db.insert('userSettings', {
            userId: args.userId,
            onboardingMilestones: {
              firstMcpAssistantAtMs: now,
              pendingClientEvents: {
                mcpFirstAssistantConnected: true,
              },
            },
            createdAtMs: now,
            updatedAtMs: now,
          });
        }
      }
    } else {
      if (existing.revokedAtMs !== undefined) {
        return { ok: false as const, reason: 'revoked' as const };
      }
      scopes = existing.scopes;
      await ctx.db.patch('mcpGrants', existing._id, {
        lastUsedAtMs: now,
        ...(cleanClientName && !existing.clientName ? { clientName: cleanClientName } : {}),
      });
    }

    // Effective scopes: the token scope claim is an upper bound only when it carries
    // Tracky scopes (M7). WorkOS Connect issues only standard OIDC scopes (openid,
    // profile, email, offline_access) to CIMD/DCR clients, so a claim without any
    // `tracky:*` scope says nothing about Tracky permissions and the local Path B
    // grant decides alone (decision 0028).
    const tokenTrackyScopes = args.tokenScopes?.filter((scope) => scope.startsWith('tracky:'));
    const effectiveScopes =
      tokenTrackyScopes !== undefined && tokenTrackyScopes.length > 0
        ? scopes.filter((scope) => tokenTrackyScopes.includes(scope))
        : scopes;

    if (args.requiredScope && !effectiveScopes.includes(args.requiredScope)) {
      return { ok: false as const, reason: 'insufficient_scope' as const };
    }

    if (args.applyToolRateLimit) {
      const isProposal = args.rateLimitKind === 'proposal';
      const grantBucket = isProposal ? 'mcpProposalPerGrant' : 'mcpReadPerGrant';
      const userBucket = isProposal ? 'mcpProposalPerUser' : 'mcpReadPerUser';
      const grantLimit = await mcpRateLimiter.limit(ctx, grantBucket, { key: grantTupleKey });
      if (!grantLimit.ok) {
        return {
          ok: false as const,
          reason: 'rate_limited' as const,
          retryAfterMs: grantLimit.retryAfter,
        };
      }
      const userLimit = await mcpRateLimiter.limit(ctx, userBucket, { key: args.userId });
      if (!userLimit.ok) {
        return {
          ok: false as const,
          reason: 'rate_limited' as const,
          retryAfterMs: userLimit.retryAfter,
        };
      }
    }

    const resolvedClientName = existing?.clientName ?? cleanClientName;
    return {
      ok: true as const,
      grantId: args.grantId,
      ...(resolvedClientName ? { clientName: resolvedClientName } : {}),
      scopes: effectiveScopes,
    };
  },
});

export const recordAuditLog = internalMutation({
  args: {
    userId: v.string(),
    grantId: v.string(),
    clientId: v.string(),
    tool: auditToolNameValidator,
    outcome: outcomeValidator,
    entityId: v.optional(v.string()),
    amountMinor: v.optional(v.int64()),
    currency: v.optional(v.string()),
    jti: v.optional(v.string()),
    requestId: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    // Re-check deletion fence in the same transaction so an in-flight call can never
    // recreate audit rows after account erasure has started (H2).
    if (await isUserDeletedOrDeleting(ctx, args.userId)) {
      return null;
    }

    const now = Date.now();
    // Coalesce repeated rate-limit denials over a short window to prevent audit log flooding (H3).
    if (args.outcome === 'rate_limited') {
      const recent = await ctx.db
        .query('mcpAuditLog')
        .withIndex('by_userId_and_grantId_and_createdAtMs', (q) =>
          q
            .eq('userId', args.userId)
            .eq('grantId', args.grantId)
            .gte('createdAtMs', now - RATE_LIMIT_AUDIT_COALESCE_MS),
        )
        .order('desc')
        .take(5);
      if (recent.some((row) => row.outcome === 'rate_limited')) {
        return null;
      }
    }

    await ctx.db.insert('mcpAuditLog', {
      userId: args.userId,
      grantId: args.grantId,
      clientId: args.clientId,
      tool: args.tool,
      outcome: args.outcome,
      ...(args.entityId ? { entityId: args.entityId } : {}),
      ...(args.amountMinor !== undefined ? { amountMinor: args.amountMinor } : {}),
      ...(args.currency ? { currency: args.currency } : {}),
      ...(args.jti ? { jti: args.jti } : {}),
      requestId: args.requestId,
      createdAtMs: now,
    });
    return null;
  },
});

/**
 * Returns ONLY { plan, timeZone, locale } for get_profile (decision 0028).
 * Uses resolveTimeZone(settings) so invalid stored zones fall back to UTC (L4).
 */
export const getProfileForUser = internalQuery({
  args: { userId: v.string() },
  returns: v.object({
    plan: v.union(v.literal('free'), v.literal('pro')),
    timeZone: v.string(),
    locale: v.string(),
  }),
  handler: async (ctx, args) => {
    const [settings, profile] = await Promise.all([
      ctx.db
        .query('userSettings')
        .withIndex('by_userId', (q) => q.eq('userId', args.userId))
        .unique(),
      ctx.db
        .query('userProfiles')
        .withIndex('by_authUserId', (q) => q.eq('authUserId', args.userId))
        .unique(),
    ]);
    return {
      plan: settings?.planTier === 'pro' ? ('pro' as const) : ('free' as const),
      timeZone: resolveTimeZone(settings),
      locale: profile?.locale?.trim() || 'en',
    };
  },
});
