import { internal } from '../_generated/api';
import { env, httpAction } from '../_generated/server';
import {
  buildProtectedResourceMetadata,
  buildWwwAuthenticate,
  readMcpConfig,
} from './config';
import {
  MAX_MCP_REQUEST_BYTES,
  SUPPORTED_PROTOCOL_VERSIONS,
  buildInitializeResult,
  buildToolCallError,
  buildToolCallSuccess,
  buildToolsListResult,
  jsonRpcError,
  jsonRpcSuccess,
  parseJsonRpcMessage,
} from './protocol';
import { byteLengthUtf8, fitEnvelopeWithinByteCap } from './sanitize';
import { executeMcpTool, getToolDescriptor } from './tools';
import {
  TokenVerificationError,
  createJwksKeyProvider,
  verifyMcpAccessToken,
} from './verify';
import type { HttpRouter } from 'convex/server';
import type { ActionCtx } from '../_generated/server';
import type { McpConfig } from './config';
import type { AuditToolName } from './grants';
import type { Jwk } from './verify';

const BASE_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
};

function jsonStringResponse(serialized: string, status: number, extraHeaders?: Record<string, string>): Response {
  return new Response(serialized, {
    status,
    headers: {
      ...BASE_SECURITY_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

function jsonResponse(body: unknown, status: number, extraHeaders?: Record<string, string>): Response {
  return jsonStringResponse(JSON.stringify(body), status, extraHeaders);
}

function emptyResponse(status: number, extraHeaders?: Record<string, string>): Response {
  return new Response(null, {
    status,
    headers: {
      ...BASE_SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function notFoundResponse(): Response {
  return new Response('Not Found', {
    status: 404,
    headers: {
      ...BASE_SECURITY_HEADERS,
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
}

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

function hasQueryToken(request: Request): boolean {
  try {
    const url = new URL(request.url);
    return url.searchParams.has('access_token') || url.searchParams.has('token');
  } catch {
    return false;
  }
}

function isOriginAllowed(request: Request, config: McpConfig): boolean {
  const origin = request.headers.get('origin');
  // Absent Origin header is allowed (native/server clients); present empty/unknown Origin is rejected (L3).
  if (origin === null) return true;
  if (origin.length === 0) return false;
  return config.allowedOrigins.has(origin);
}

function isJsonMediaType(contentType: string | null): boolean {
  if (!contentType) return false;
  const mediaType = contentType.split(';', 1)[0]?.trim().toLowerCase() ?? '';
  return mediaType === 'application/json';
}

/**
 * Incrementally reads the request body and cancels as soon as raw bytes exceed maxBytes (M4).
 */
async function readRequestBodyWithCap(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false }> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader !== null) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false };
    }
  }

  if (!request.body) {
    const text = await request.text();
    if (byteLengthUtf8(text) > maxBytes) return { ok: false };
    return { ok: true, text };
  }

  const reader = request.body.getReader();
  const chunks: Array<Uint8Array> = [];
  let total = 0;
  try {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { ok: false };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, text: new TextDecoder('utf-8').decode(combined) };
}

export type McpHandlerDeps = {
  envVars?: Record<string, string | undefined>;
  getKeys?: (options?: { forceRefresh?: boolean }) => Promise<Array<Jwk>>;
  now?: () => number;
};

export function handleProtectedResourceMetadataRequest(
  request: Request,
  envVars: Record<string, string | undefined> = env,
): Response {
  const config = readMcpConfig(envVars);
  if (!config.enabled || !config.issuer || !config.resourceUrl) {
    return notFoundResponse();
  }
  if (!isOriginAllowed(request, config)) {
    return jsonResponse({ error: 'forbidden_origin' }, 403);
  }
  return jsonResponse(buildProtectedResourceMetadata(config), 200);
}

export async function handleMcpRequest(
  ctx: ActionCtx,
  request: Request,
  deps: McpHandlerDeps = {},
): Promise<Response> {
  const envVars = deps.envVars ?? env;
  const config = readMcpConfig(envVars);
  if (!config.enabled || !config.issuer || !config.resourceUrl || !config.resourceOrigin) {
    return notFoundResponse();
  }

  if (!isOriginAllowed(request, config)) {
    return jsonResponse({ error: 'forbidden_origin' }, 403);
  }

  if (request.method === 'OPTIONS') {
    return emptyResponse(405, { Allow: 'POST' });
  }

  if (hasQueryToken(request)) {
    return jsonResponse(
      { error: 'invalid_token' },
      401,
      { 'WWW-Authenticate': buildWwwAuthenticate(config, 'invalid_token', 'Token must be sent in Authorization header') },
    );
  }

  const token = extractBearerToken(request);
  if (!token) {
    return jsonResponse(
      { error: 'unauthorized' },
      401,
      { 'WWW-Authenticate': buildWwwAuthenticate(config) },
    );
  }

  const getKeys = deps.getKeys ?? createJwksKeyProvider(config.issuer, deps.now);
  let verified;
  try {
    verified = await verifyMcpAccessToken(token, {
      issuer: config.issuer,
      audience: config.resourceUrl,
      getKeys,
      now: deps.now,
    });
  } catch (error) {
    if (error instanceof TokenVerificationError) {
      return jsonResponse(
        { error: 'invalid_token' },
        401,
        { 'WWW-Authenticate': buildWwwAuthenticate(config, 'invalid_token') },
      );
    }
    return jsonResponse(
      { error: 'invalid_token' },
      401,
      { 'WWW-Authenticate': buildWwwAuthenticate(config, 'invalid_token') },
    );
  }

  if (request.method === 'GET' || request.method === 'DELETE') {
    return emptyResponse(405, { Allow: 'POST' });
  }
  if (request.method !== 'POST') {
    return emptyResponse(405, { Allow: 'POST' });
  }

  if (!isJsonMediaType(request.headers.get('content-type'))) {
    return jsonResponse(jsonRpcError(null, -32600, 'Content-Type must be application/json'), 415);
  }

  const protocolHeader = request.headers.get('mcp-protocol-version');
  if (
    protocolHeader !== null &&
    !(SUPPORTED_PROTOCOL_VERSIONS as ReadonlyArray<string>).includes(protocolHeader)
  ) {
    return jsonResponse(
      jsonRpcError(null, -32600, 'Unsupported MCP-Protocol-Version', {
        supported: SUPPORTED_PROTOCOL_VERSIONS,
      }),
      400,
    );
  }

  const bodyResult = await readRequestBodyWithCap(request, MAX_MCP_REQUEST_BYTES);
  if (!bodyResult.ok) {
    return jsonResponse(jsonRpcError(null, -32600, 'Request body too large'), 413);
  }

  const parsed = parseJsonRpcMessage(bodyResult.text);
  if (!parsed.ok) {
    return jsonResponse(jsonRpcError(null, parsed.code, parsed.message), 400);
  }

  const rpc = parsed.request;
  const isNotification = rpc.id === undefined;
  const requestId = crypto.randomUUID();
  const isToolCall = !isNotification && rpc.method === 'tools/call';
  const clientName =
    rpc.method === 'initialize' &&
    rpc.params &&
    typeof rpc.params.clientInfo === 'object' &&
    rpc.params.clientInfo !== null &&
    typeof (rpc.params.clientInfo as Record<string, unknown>).name === 'string'
      ? ((rpc.params.clientInfo as Record<string, unknown>).name as string)
      : undefined;

  const toolNameParam =
    isToolCall && typeof rpc.params?.name === 'string' ? rpc.params.name : undefined;
  const descriptor = toolNameParam ? getToolDescriptor(toolNameParam) : undefined;
  const canonicalAuditTool: AuditToolName = descriptor ? descriptor.name : 'unknown_tool';

  const gate = await ctx.runMutation(internal.mcp.grants.authorizeAndGateCall, {
    userId: verified.userId,
    grantId: verified.grantId,
    clientId: verified.clientId,
    ...(clientName ? { clientName } : {}),
    ...(verified.tokenScopes !== undefined ? { tokenScopes: verified.tokenScopes } : {}),
    ...(descriptor ? { requiredScope: descriptor.scope } : {}),
    ...(descriptor?.scope === 'tracky:write' ? { rateLimitKind: 'proposal' as const } : {}),
    applyToolRateLimit: isToolCall,
  });

  if (!gate.ok) {
    if (gate.reason === 'account_deleted') {
      return jsonResponse(
        { error: 'invalid_token' },
        401,
        { 'WWW-Authenticate': buildWwwAuthenticate(config, 'invalid_token') },
      );
    }
    if (gate.reason === 'revoked') {
      if (isToolCall) {
        await ctx.runMutation(internal.mcp.grants.recordAuditLog, {
          userId: verified.userId,
          grantId: verified.grantId,
          clientId: verified.clientId,
          tool: canonicalAuditTool,
          outcome: 'denied',
          jti: verified.jti,
          requestId,
        });
      }
      return jsonResponse(
        { error: 'invalid_token' },
        401,
        { 'WWW-Authenticate': buildWwwAuthenticate(config, 'invalid_token') },
      );
    }
    if (gate.reason === 'insufficient_scope') {
      if (isToolCall) {
        await ctx.runMutation(internal.mcp.grants.recordAuditLog, {
          userId: verified.userId,
          grantId: verified.grantId,
          clientId: verified.clientId,
          tool: canonicalAuditTool,
          outcome: 'denied',
          jti: verified.jti,
          requestId,
        });
      }
      return jsonResponse(
        { error: 'insufficient_scope' },
        403,
        {
          'WWW-Authenticate': buildWwwAuthenticate(
            config,
            'insufficient_scope',
            undefined,
            descriptor?.scope ?? 'tracky:read',
          ),
        },
      );
    }

    // Exhaustive: gate.reason === 'rate_limited'
    if (isToolCall) {
      await ctx.runMutation(internal.mcp.grants.recordAuditLog, {
        userId: verified.userId,
        grantId: verified.grantId,
        clientId: verified.clientId,
        tool: canonicalAuditTool,
        outcome: 'rate_limited',
        jti: verified.jti,
        requestId,
      });
    }
    const retryAfterSec =
      typeof gate.retryAfterMs === 'number' && Number.isFinite(gate.retryAfterMs)
        ? Math.max(1, Math.ceil(gate.retryAfterMs / 1000))
        : null;
    const retryHeaders = retryAfterSec !== null ? { 'Retry-After': String(retryAfterSec) } : undefined;
    if (rpc.id === undefined) {
      return emptyResponse(429, retryHeaders);
    }
    return jsonResponse(
      jsonRpcSuccess(rpc.id, buildToolCallError('rate_limited', 'Rate limited, retry later')),
      200,
      retryHeaders,
    );
  }

  // Notifications have no id and always return 202 Accepted with empty body (L1).
  if (rpc.id === undefined) {
    return emptyResponse(202);
  }
  const rpcId = rpc.id;

  switch (rpc.method) {
    case 'initialize': {
      const result = buildInitializeResult(rpc.params?.protocolVersion, config.resourceOrigin);
      return jsonResponse(jsonRpcSuccess(rpcId, result), 200, {
        'MCP-Protocol-Version': result.protocolVersion,
      });
    }
    case 'ping': {
      return jsonResponse(jsonRpcSuccess(rpcId, {}), 200);
    }
    case 'tools/list': {
      return jsonResponse(jsonRpcSuccess(rpcId, buildToolsListResult(config.writesEnabled)), 200);
    }
    case 'tools/call': {
      if (!toolNameParam || !descriptor) {
        await ctx.runMutation(internal.mcp.grants.recordAuditLog, {
          userId: verified.userId,
          grantId: verified.grantId,
          clientId: verified.clientId,
          tool: 'unknown_tool',
          outcome: 'invalid',
          jti: verified.jti,
          requestId,
        });
        return jsonResponse(jsonRpcError(rpcId, -32602, 'Unknown tool'), 200);
      }
      if (descriptor.scope === 'tracky:write' && !config.writesEnabled) {
        await ctx.runMutation(internal.mcp.grants.recordAuditLog, {
          userId: verified.userId,
          grantId: verified.grantId,
          clientId: verified.clientId,
          tool: descriptor.name,
          outcome: 'denied',
          jti: verified.jti,
          requestId,
        });
        return jsonResponse(
          jsonRpcSuccess(rpcId, buildToolCallError('writes_disabled', 'MCP writes are currently disabled')),
          200,
        );
      }
      const result = await executeMcpTool(
        ctx,
        verified.userId,
        descriptor.name,
        rpc.params?.arguments,
        {
          grantId: verified.grantId,
          clientId: verified.clientId,
          clientName: gate.clientName,
          resourceOrigin: config.resourceOrigin,
          directWrite: gate.scopes.includes('tracky:direct_write'),
        },
      );
      await ctx.runMutation(internal.mcp.grants.recordAuditLog, {
        userId: verified.userId,
        grantId: verified.grantId,
        clientId: verified.clientId,
        tool: descriptor.name,
        outcome: result.ok
          ? 'ok'
          : result.code === 'invalid_arguments' ||
              result.code === 'idempotency_conflict' ||
              result.code === 'all_rows_duplicates'
            ? 'invalid'
            : result.code === 'not_found' || result.code === 'writes_disabled' || result.code === 'denied'
              ? 'denied'
              : 'error',
        ...(result.ok && result.auditMeta?.entityId ? { entityId: result.auditMeta.entityId } : {}),
        ...(result.ok && result.auditMeta?.amountMinor !== undefined
          ? { amountMinor: result.auditMeta.amountMinor }
          : {}),
        ...(result.ok && result.auditMeta?.currency ? { currency: result.auditMeta.currency } : {}),
        jti: verified.jti,
        requestId,
      });
      if (!result.ok) {
        const safeMessage =
          result.message.length > 240 ? `${result.message.slice(0, 237)}...` : result.message;
        const errFitted = fitEnvelopeWithinByteCap(
          { code: result.code, message: safeMessage },
          (candidate) =>
            JSON.stringify(
              jsonRpcSuccess(
                rpcId,
                buildToolCallError(
                  typeof candidate.code === 'string' ? candidate.code : result.code,
                  typeof candidate.message === 'string' ? candidate.message : 'Request failed',
                ),
              ),
            ),
        );
        return jsonStringResponse(errFitted.serialized, 200);
      }
      // Enforce 64 KB cap on the FINAL serialized JSON-RPC envelope (M3).
      const fitted = fitEnvelopeWithinByteCap(
        result.data,
        (candidate) => JSON.stringify(jsonRpcSuccess(rpcId, buildToolCallSuccess(candidate))),
        result.listKey,
        result.onTrim,
      );
      return jsonStringResponse(fitted.serialized, 200);
    }
    default: {
      return jsonResponse(jsonRpcError(rpcId, -32601, 'Method not found'), 200);
    }
  }
}

export function registerMcpRoutes(http: HttpRouter): void {
  const metadataHandler = httpAction((_ctx, request) =>
    Promise.resolve(handleProtectedResourceMetadataRequest(request)),
  );
  const mcpHandler = httpAction(async (ctx, request) => await handleMcpRequest(ctx, request));

  http.route({
    path: '/.well-known/oauth-protected-resource',
    method: 'GET',
    handler: metadataHandler,
  });
  http.route({
    path: '/.well-known/oauth-protected-resource/mcp',
    method: 'GET',
    handler: metadataHandler,
  });
  http.route({ path: '/mcp', method: 'POST', handler: mcpHandler });
  http.route({ path: '/mcp', method: 'GET', handler: mcpHandler });
  http.route({ path: '/mcp', method: 'DELETE', handler: mcpHandler });
  http.route({ path: '/mcp', method: 'OPTIONS', handler: mcpHandler });
}
