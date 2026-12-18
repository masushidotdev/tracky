import { v } from 'convex/values';
import { internalMutation, internalQuery } from '../_generated/server';
import { isAccountDeletionStarted } from '../lib/accountDeletionGuard';
import { mcpRateLimiter } from './rateLimits';
import { sanitizeUntrustedText } from './sanitize';

export type McpScope = 'tracky:read' | 'tracky:write';

const scopeValidator = v.union(v.literal('tracky:read'), v.literal('tracky:write'));
const outcomeValidator = v.union(
  v.literal('ok'),
  v.literal('denied'),
  v.literal('invalid'),
  v.literal('rate_limited'),
  v.literal('error'),
);

/**
 * Single transactional gate per MCP request:
 * 1. Account deletion fence
 * 2. Grant lookup / first-use read-only grant creation / revocation check
 * 3. Scope check (optional, for tool calls)
 * 4. Abuse rate limit (optional, for tool calls)
 */
export const authorizeAndGateCall = internalMutation({
  args: {
    userId: v.string(),
    grantId: v.string(),
    clientId: v.string(),
    clientName: v.optional(v.string()),
    requiredScope: v.optional(scopeValidator),
    applyRateLimit: v.boolean(),
  },
  returns: v.union(
    v.object({
      ok: v.literal(true),
      grantId: v.string(),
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
    if (await isAccountDeletionStarted(ctx, args.userId)) {
      return { ok: false as const, reason: 'account_deleted' as const };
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

    if (args.requiredScope && !scopes.includes(args.requiredScope)) {
      return { ok: false as const, reason: 'insufficient_scope' as const };
    }

    if (args.applyRateLimit) {
      const grantLimit = await mcpRateLimiter.limit(ctx, 'mcpReadPerGrant', {
        key: `${args.userId}:${args.grantId}`,
      });
      if (!grantLimit.ok) {
        return {
          ok: false as const,
          reason: 'rate_limited' as const,
          retryAfterMs: grantLimit.retryAfter,
        };
      }
      const userLimit = await mcpRateLimiter.limit(ctx, 'mcpReadPerUser', {
        key: args.userId,
      });
      if (!userLimit.ok) {
        return {
          ok: false as const,
          reason: 'rate_limited' as const,
          retryAfterMs: userLimit.retryAfter,
        };
      }
    }

    return { ok: true as const, grantId: args.grantId, scopes };
  },
});

export const recordAuditLog = internalMutation({
  args: {
    userId: v.string(),
    grantId: v.string(),
    clientId: v.string(),
    tool: v.string(),
    outcome: outcomeValidator,
    jti: v.optional(v.string()),
    requestId: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.insert('mcpAuditLog', {
      userId: args.userId,
      grantId: args.grantId,
      clientId: args.clientId,
      tool: args.tool,
      outcome: args.outcome,
      ...(args.jti ? { jti: args.jti } : {}),
      requestId: args.requestId,
      createdAtMs: Date.now(),
    });
    return null;
  },
});

/**
 * Returns ONLY { plan, timeZone, locale } for get_profile (decision 0028).
 * Never exposes name, email, userId, or settings internals.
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
      timeZone: settings?.timeZone?.trim() || 'UTC',
      locale: profile?.locale?.trim() || 'en',
    };
  },
});
