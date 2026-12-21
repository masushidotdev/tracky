import { MCP_SERVER_INSTRUCTIONS, MCP_TOOLS } from './tools';

const HANDSHAKE_VERSIONS = ['2025-11-25', '2025-06-18'] as const;
export const LATEST_PROTOCOL_VERSION = '2026-07-28';
export const SUPPORTED_PROTOCOL_VERSIONS = [LATEST_PROTOCOL_VERSION, ...HANDSHAKE_VERSIONS] as const;
export const MAX_MCP_REQUEST_BYTES = 65_536;
export const MAX_JSON_RPC_ID_LENGTH = 256;

export type JsonRpcId = string | number;

export type JsonRpcRequest = {
  jsonrpc: '2.0';
  id?: JsonRpcId;
  method: string;
  params?: Record<string, unknown>;
};

export function negotiateProtocolVersion(requested: unknown) {
  // initialize can only negotiate versions that use a handshake.
  return HANDSHAKE_VERSIONS.find((version) => version === requested) ?? HANDSHAKE_VERSIONS[0];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clientName(info: unknown) {
  return isRecord(info) && typeof info.name === 'string' ? info.name : undefined;
}

function decodeName(header: string | null): string | null {
  if (!header || !/^[\x20-\x7e\t]+$/.test(header)) return null;
  if (!header.startsWith('=?base64?') || !header.endsWith('?=')) return header;
  try {
    const bytes = Uint8Array.from(atob(header.slice(9, -2)), (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return null;
  }
}

export function resolveRequestProtocol(rpc: JsonRpcRequest, headers: Headers) {
  const version = headers.get('mcp-protocol-version');
  const meta = isRecord(rpc.params?._meta) ? rpc.params._meta : undefined;
  const declared = meta?.['io.modelcontextprotocol/protocolVersion'];
  const fail = (code: number, message: string, data?: unknown) =>
    ({ ok: false as const, error: jsonRpcError(rpc.id ?? null, code, message, data) });

  if (version !== null && !SUPPORTED_PROTOCOL_VERSIONS.some((v) => v === version)) {
    return fail(-32022, 'Unsupported protocol version', { requested: version, supported: SUPPORTED_PROTOCOL_VERSIONS });
  }
  if (version !== LATEST_PROTOCOL_VERSION && declared === undefined && rpc.method !== 'server/discover') {
    return {
      ok: true as const,
      modern: false,
      clientName: rpc.method === 'initialize' ? clientName(rpc.params?.clientInfo) : undefined,
    };
  }
  if (version !== LATEST_PROTOCOL_VERSION || (declared !== undefined && declared !== version)) {
    return fail(-32020, 'MCP-Protocol-Version must match the request metadata');
  }
  if (!declared || !isRecord(meta['io.modelcontextprotocol/clientCapabilities'])) {
    return fail(-32602, 'Missing or invalid MCP request metadata');
  }
  if (headers.get('mcp-method') !== rpc.method) {
    return fail(-32020, 'Mcp-Method must match the request method');
  }
  if (rpc.method === 'tools/call' || rpc.method === 'prompts/get' || rpc.method === 'resources/read') {
    const name = rpc.method === 'resources/read' ? rpc.params?.uri : rpc.params?.name;
    if (typeof name !== 'string' || decodeName(headers.get('mcp-name')) !== name) {
      return fail(-32020, 'Mcp-Name must match the request parameter');
    }
  }
  return { ok: true as const, modern: true, clientName: clientName(meta['io.modelcontextprotocol/clientInfo']) };
}

export function jsonRpcError(id: JsonRpcId | null, code: number, message: string, data?: unknown) {
  return {
    jsonrpc: '2.0' as const,
    id,
    error: data === undefined ? { code, message } : { code, message, data },
  };
}

function serverInfo(resourceOrigin: string, supportsIcons = true) {
  return {
    name: 'tracky',
    title: 'Tracky',
    version: '0.6.0',
    ...(supportsIcons && resourceOrigin.startsWith('https://') && {
      websiteUrl: resourceOrigin,
      icons: ['192x192', '512x512'].map((size) => ({
        src: `${resourceOrigin}/android-chrome-${size}.png`,
        mimeType: 'image/png',
        sizes: [size],
      })),
    }),
  };
}

const serverDescription = {
  capabilities: { tools: { listChanged: false } },
  instructions: MCP_SERVER_INSTRUCTIONS,
};

export function buildInitializeResult(requestedVersion: unknown, resourceOrigin: string) {
  const protocolVersion = negotiateProtocolVersion(requestedVersion);
  return {
    protocolVersion,
    ...serverDescription,
    serverInfo: serverInfo(resourceOrigin, protocolVersion === '2025-11-25'),
  };
}

export function buildDiscoverResult() {
  return { supportedVersions: SUPPORTED_PROTOCOL_VERSIONS, ...serverDescription };
}

// Include response metadata before measuring or trimming serialized tool output.
export function createSuccessResponse(modern: boolean, method: string, resourceOrigin: string) {
  const metadata = modern && {
    resultType: 'complete',
    _meta: { 'io.modelcontextprotocol/serverInfo': serverInfo(resourceOrigin) },
    ...((method === 'server/discover' || method === 'tools/list') && { ttlMs: 0, cacheScope: 'private' }),
  };
  return (id: JsonRpcId, result: Record<string, unknown>) => ({
    jsonrpc: '2.0' as const,
    id,
    result: metadata ? { ...result, ...metadata } : result,
  });
}

export function buildToolsListResult(writesEnabled = false) {
  const visibleTools = writesEnabled ? MCP_TOOLS : MCP_TOOLS.filter((tool) => tool.phase === 1);
  return {
    tools: visibleTools.map((tool) => ({
      name: tool.name,
      title: tool.title,
      description: tool.description,
      inputSchema: tool.inputSchema,
      annotations: tool.annotations,
    })),
  };
}

export function buildToolCallSuccess(data: Record<string, unknown>) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data) }],
    structuredContent: data,
    isError: false,
  };
}

export function buildToolCallError(code: string, message: string) {
  const payload = { code, message };
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(payload) }],
    structuredContent: payload,
    isError: true,
  };
}

function isValidJsonRpcId(id: unknown): id is JsonRpcId {
  if (typeof id === 'string') {
    return id.length > 0 && id.length <= MAX_JSON_RPC_ID_LENGTH;
  }
  if (typeof id === 'number') {
    return Number.isSafeInteger(id);
  }
  return false;
}

export function parseJsonRpcMessage(
  rawBody: string,
): { ok: true; request: JsonRpcRequest } | { ok: false; code: number; message: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return { ok: false, code: -32700, message: 'Parse error' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, code: -32600, message: 'Invalid Request' };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.jsonrpc !== '2.0' || typeof obj.method !== 'string' || obj.method.length === 0) {
    return { ok: false, code: -32600, message: 'Invalid Request' };
  }
  if (obj.id !== undefined && !isValidJsonRpcId(obj.id)) {
    return { ok: false, code: -32600, message: 'Invalid Request' };
  }
  if (
    obj.params !== undefined &&
    (typeof obj.params !== 'object' || obj.params === null || Array.isArray(obj.params))
  ) {
    return { ok: false, code: -32602, message: 'Invalid params' };
  }
  return {
    ok: true,
    request: {
      jsonrpc: '2.0',
      id: obj.id,
      method: obj.method,
      params: obj.params as Record<string, unknown> | undefined,
    },
  };
}
