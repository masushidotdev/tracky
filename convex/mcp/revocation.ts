import { v } from 'convex/values';
import { internal } from '../_generated/api';
import { env, internalAction, internalMutation, internalQuery } from '../_generated/server';
import { readMcpConfig } from './config';
import { isUserDeletedOrDeleting } from './grants';
import type { Doc } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';

type Consent = Pick<Doc<'mcpGrants'>, 'userId' | 'clientId' | 'grantId'>;

// WorkOS uses two prefixes for the same consent. Only use the id returned by
// the user's authorized_applications list, never a client- or app-wide DELETE.
function authorizationId(sid: string) {
  const suffix = /^app_consent_([A-Z0-9]{26})$/.exec(sid)?.[1];
  return suffix ? `authorized_connect_app_${suffix}` : null;
}

export async function revocationStatus(ctx: Pick<QueryCtx, 'db'>, grant: Doc<'mcpGrants'>) {
  if (grant.workosRevokedAtMs !== undefined) return 'complete' as const;
  if (!authorizationId(grant.grantId)) return 'unsupported' as const;
  const job = grant.workosRevocationJobId
    ? await ctx.db.system.get('_scheduled_functions', grant.workosRevocationJobId)
    : null;
  return job?.state.kind === 'pending' || job?.state.kind === 'inProgress' ? ('pending' as const) : ('retry' as const);
}

const grantArgs = { grantDocId: v.id('mcpGrants') };

export const getRevokedConsent = internalQuery({
  args: grantArgs,
  returns: v.union(v.null(), v.object({ userId: v.string(), clientId: v.string(), grantId: v.string() })),
  handler: async (ctx, { grantDocId }) => {
    const grant = await ctx.db.get('mcpGrants', grantDocId);
    if (
      !grant ||
      grant.revokedAtMs === undefined ||
      grant.workosRevokedAtMs !== undefined ||
      (await isUserDeletedOrDeleting(ctx, grant.userId))
    )
      return null;
    return { userId: grant.userId, clientId: grant.clientId, grantId: grant.grantId };
  },
});

export const markConsentRevoked = internalMutation({
  args: grantArgs,
  returns: v.null(),
  handler: async (ctx, { grantDocId }) => {
    const grant = await ctx.db.get('mcpGrants', grantDocId);
    if (grant?.revokedAtMs !== undefined && grant.workosRevokedAtMs === undefined) {
      await ctx.db.patch('mcpGrants', grantDocId, {
        workosRevokedAtMs: Date.now(),
        workosRevocationJobId: undefined,
      });
    }
    return null;
  },
});

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function removeConsent(grant: Consent, signal: AbortSignal): Promise<boolean> {
  const id = authorizationId(grant.grantId);
  const { resourceUrl } = readMcpConfig(env);
  if (!id || !resourceUrl || !env.WORKOS_API_KEY || !grant.userId.startsWith('user_')) return false;
  const url = `https://api.workos.com/user_management/users/${encodeURIComponent(grant.userId)}/authorized_applications`;
  const options = {
    headers: { Authorization: `Bearer ${env.WORKOS_API_KEY}` },
    redirect: 'error' as const,
    signal,
  };
  const params = new URLSearchParams({ limit: '100' });
  for (let page = 0; page < 5; page++) {
    const response = await fetch(`${url}?${params}`, options);
    if (!response.ok) return false;
    const body: unknown = await response.json();
    if (!isObject(body) || !Array.isArray(body.data) || !isObject(body.list_metadata)) return false;
    for (const row of body.data) {
      if (!isObject(row) || typeof row.id !== 'string') return false;
      if (row.id !== id) continue;
      if (
        row.object !== 'authorized_connect_application' ||
        row.oauth_resource !== resourceUrl ||
        !isObject(row.application) ||
        row.application.client_id !== grant.clientId
      )
        return false;
      const deleted = await fetch(`${url}/${row.id}`, { ...options, method: 'DELETE' });
      return deleted.ok || deleted.status === 404;
    }
    // A previous attempt may have completed remotely before the local acknowledgement.
    const after = body.list_metadata.after;
    if (after === null) return true;
    if (typeof after !== 'string' || !after) return false;
    params.set('after', after);
  }
  return false;
}

export const revokeConsent = internalAction({
  args: grantArgs,
  returns: v.null(),
  handler: async (ctx, args): Promise<null> => {
    const grant: Consent | null = await ctx.runQuery(internal.mcp.revocation.getRevokedConsent, args);
    if (!grant) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      if (await removeConsent(grant, controller.signal)) {
        await ctx.runMutation(internal.mcp.revocation.markConsentRevoked, args);
        return null;
      }
    } catch {
      // Do not log request URLs, credentials or provider response bodies.
    } finally {
      clearTimeout(timer);
    }
    console.warn('WorkOS MCP consent revocation incomplete');
    return null;
  },
});
