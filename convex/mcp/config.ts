export type McpConfig = {
  enabled: boolean;
  writesEnabled: boolean;
  issuer: string;
  resourceUrl: string;
  resourceOrigin: string;
  allowedOrigins: ReadonlySet<string>;
};

function normalizeOriginOrUrl(raw: string | undefined): string {
  return (raw ?? '').trim().replace(/\/+$/, '');
}

export function normalizeIssuer(raw: string | undefined): string {
  const trimmed = normalizeOriginOrUrl(raw);
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function isMcpEnabled(envVars: Record<string, string | undefined>): boolean {
  return envVars.MCP_ENABLED === 'true';
}

export function isMcpWritesEnabled(envVars: Record<string, string | undefined>): boolean {
  return envVars.MCP_ENABLED === 'true' && envVars.MCP_WRITES_ENABLED === 'true';
}

export function readMcpConfig(envVars: Record<string, string | undefined>): McpConfig {
  const enabled = isMcpEnabled(envVars);
  const writesEnabled = isMcpWritesEnabled(envVars);
  const issuer = normalizeIssuer(envVars.WORKOS_AUTHKIT_DOMAIN);
  const resourceUrl = normalizeOriginOrUrl(envVars.MCP_RESOURCE_URL);
  let resourceOrigin = '';
  if (resourceUrl) {
    try {
      resourceOrigin = new URL(resourceUrl).origin;
    } catch {
      resourceOrigin = '';
    }
  }
  const allowedOrigins = new Set(
    (envVars.MCP_ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0),
  );

  return {
    enabled,
    writesEnabled,
    issuer,
    resourceUrl,
    resourceOrigin,
    allowedOrigins,
  };
}

export function buildProtectedResourceMetadata(config: Pick<McpConfig, 'issuer' | 'resourceUrl'>) {
  return {
    resource: config.resourceUrl,
    authorization_servers: [config.issuer],
    bearer_methods_supported: ['header'],
  };
}

export function buildWwwAuthenticate(
  config: Pick<McpConfig, 'resourceOrigin'>,
  error?: string,
  errorDescription?: string,
  scope?: string,
): string {
  const parts = [
    `resource_metadata="${config.resourceOrigin}/.well-known/oauth-protected-resource/mcp"`,
  ];
  if (error) parts.push(`error="${error}"`);
  if (errorDescription) parts.push(`error_description="${errorDescription}"`);
  if (scope) parts.push(`scope="${scope}"`);
  return `Bearer ${parts.join(', ')}`;
}
