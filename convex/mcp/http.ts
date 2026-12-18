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
import { byteLengthUtf8 } from './sanitize';
import { executeMcpTool, getToolDescriptor } from './tools';
import {
  TokenVerificationError,
  createJwksKeyProvider,
  verifyMcpAccessToken,
} from './verify';
import type { HttpRouter } from 'convex/server';
import type { ActionCtx } from '../_generated/server';
import type { McpConfig } from './config';
import type { Jwk } from './verify';

const BASE_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
};

function jsonResponse(body: unknown, status: number, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...BASE_SECURITY_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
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
  if (!origin) return true;
  return config.allowedOrigins.has(origin);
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

  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().startsWith('application/json')) {
    return jsonResponse(jsonRpcError(null, -32600, 'Content-Type must be application/json'), 415);
  }

  const protocolHeader = request.headers.get('mcp-protocol-version');
  if (
    protocolHeader &&
    !(SUPPORTED_PROTOCOL_VERSIONS as ReadonlyArray<string>).includes(protocolHeader)
  ) {
    return jsonResponse(
      jsonRpcError(null, -32600, 'Unsupported MCP-Protocol-Version', {
        supported: SUPPORTED_PROTOCOL_VERSIONS,
      }),
      400,
    );
  }

  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_MCP_REQUEST_BYTES) {
    return jsonResponse(jsonRpcError(null, -32600, 'Request body too large'), 413);
  }

  const rawBody = await request.text();
  if (byteLengthUtf8(rawBody) > MAX_MCP_REQUEST_BYTES) {
    return jsonResponse(jsonRpcError(null, -32600, 'Request body too large'), 413);
  }

  const parsed = parseJsonRpcMessage(rawBody);
  if (!parsed.ok) {
    return jsonResponse(jsonRpcError(null, parsed.code, parsed.message), 400);
  }

  const rpc = parsed.request;
  const requestId = crypto.randomUUID();
  const isToolCall = rpc.method === 'tools/call';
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

  const gate = await ctx.runMutation(internal.mcp.grants.authorizeAndGateCall, {
    userId: verified.userId,
    grantId: verified.grantId,
    clientId: verified.clientId,
    ...(clientName ? { clientName } : {}),
    ...(descriptor ? { requiredScope: descriptor.scope } : {}),
    applyRateLimit: isToolCall,
  });

  if (!gate.ok) {
    if (gate.reason === 'account_deleted' || gate.reason === 'revoked') {
      return jsonResponse(
        { error: 'invalid_token' },
        401,
        { 'WWW-Authenticate': buildWwwAuthenticate(config, 'invalid_token') },
      );
    }
    if (gate.reason === 'insufficient_scope') {
      if (isToolCall && toolNameParam) {
        await ctx.runMutation(internal.mcp.grants.recordAuditLog, {
          userId: verified.userId,
          grantId: verified.grantId,
          clientId: verified.clientId,
          tool: toolNameParam,
          outcome: 'denied',
          jti: verified.jti,
          requestId,
        });
      }
      return jsonResponse(
        { error: 'insufficient_scope' },
        403,
        { 'WWW-Authenticate': buildWwwAuthenticate(config, 'insufficient_scope') },
      );
    }
    // Exhaustive: gate.reason === 'rate_limited'
    if (isToolCall && toolNameParam) {
      await ctx.runMutation(internal.mcp.grants.recordAuditLog, {
        userId: verified.userId,
        grantId: verified.grantId,
        clientId: verified.clientId,
        tool: toolNameParam,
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
    return jsonResponse(
      jsonRpcSuccess(rpc.id ?? null, buildToolCallError('rate_limited', 'Rate limited, retry later')),
      200,
      retryHeaders,
    );
  }

  // Notifications have no id and return 202 Accepted with empty body.
  if (rpc.id === undefined) {
    if (rpc.method === 'notifications/initialized' || rpc.method.startsWith('notifications/')) {
      return emptyResponse(202);
    }
    return emptyResponse(202);
  }

  switch (rpc.method) {
    case 'initialize': {
      const result = buildInitializeResult(rpc.params?.protocolVersion);
      return jsonResponse(jsonRpcSuccess(rpc.id, result), 200, {
        'MCP-Protocol-Version': result.protocolVersion,
      });
    }
    case 'ping': {
      return jsonResponse(jsonRpcSuccess(rpc.id, {}), 200);
    }
    case 'tools/list': {
      return jsonResponse(jsonRpcSuccess(rpc.id, buildToolsListResult()), 200);
    }
    case 'tools/call': {
      if (!toolNameParam || !descriptor) {
        return jsonResponse(
          jsonRpcError(rpc.id, -32602, 'Unknown tool'),
          200,
        );
      }
      const result = await executeMcpTool(
        ctx,
        verified.userId,
        descriptor.name,
        rpc.params?.arguments,
      );
      await ctx.runMutation(internal.mcp.grants.recordAuditLog, {
        userId: verified.userId,
        grantId: verified.grantId,
        clientId: verified.clientId,
        tool: descriptor.name,
        outcome: result.ok
          ? 'ok'
          : result.code === 'invalid_arguments'
            ? 'invalid'
            : result.code === 'not_found'
              ? 'denied'
              : 'error',
        jti: verified.jti,
        requestId,
      });
      if (!result.ok) {
        return jsonResponse(
          jsonRpcSuccess(rpc.id, buildToolCallError(result.code, result.message)),
          200,
        );
      }
      return jsonResponse(jsonRpcSuccess(rpc.id, buildToolCallSuccess(result.data)), 200);
    }
    default: {
      return jsonResponse(jsonRpcError(rpc.id, -32601, 'Method not found'), 200);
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
