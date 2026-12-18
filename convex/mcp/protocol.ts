import { MCP_SERVER_INSTRUCTIONS, MCP_TOOLS } from './tools';

export const SUPPORTED_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18'] as const;
export const LATEST_PROTOCOL_VERSION = SUPPORTED_PROTOCOL_VERSIONS[0];
export const MAX_MCP_REQUEST_BYTES = 65_536;
export const MAX_JSON_RPC_ID_LENGTH = 256;

export type JsonRpcId = string | number;

export type JsonRpcRequest = {
  jsonrpc: '2.0';
  id?: JsonRpcId;
  method: string;
  params?: Record<string, unknown>;
};

export function negotiateProtocolVersion(requested: unknown): string {
  if (typeof requested === 'string') {
    if ((SUPPORTED_PROTOCOL_VERSIONS as ReadonlyArray<string>).includes(requested)) {
      return requested;
    }
  }
  return LATEST_PROTOCOL_VERSION;
}

export function jsonRpcSuccess(id: JsonRpcId, result: unknown) {
  return { jsonrpc: '2.0' as const, id, result };
}

export function jsonRpcError(id: JsonRpcId | null, code: number, message: string, data?: unknown) {
  return {
    jsonrpc: '2.0' as const,
    id,
    error: data === undefined ? { code, message } : { code, message, data },
  };
}

export function buildInitializeResult(requestedVersion: unknown, resourceOrigin: string) {
  const protocolVersion = negotiateProtocolVersion(requestedVersion);
  const supportsIcons = protocolVersion === '2025-11-25' && resourceOrigin.startsWith('https://');
  return {
    protocolVersion,
    capabilities: {
      tools: { listChanged: false },
    },
    serverInfo: {
      name: 'tracky',
      title: 'Tracky',
      version: '0.6.0',
      ...(supportsIcons && {
        websiteUrl: resourceOrigin,
        icons: ['192x192', '512x512'].map((size) => ({
          src: `${resourceOrigin}/android-chrome-${size}.png`,
          mimeType: 'image/png',
          sizes: [size],
        })),
      }),
    },
    instructions: MCP_SERVER_INSTRUCTIONS,
  };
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
