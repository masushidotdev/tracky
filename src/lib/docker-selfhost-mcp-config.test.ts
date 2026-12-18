// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';

type ComposeFile = {
  services: {
    app: {
      build: Record<string, unknown> & { args?: Record<string, unknown> };
      environment?: Record<string, unknown>;
    };
    'convex-deploy': { environment?: Record<string, unknown> };
  };
};

const compose = parse(readFileSync('docker-compose.yml', 'utf8')) as ComposeFile;

describe('self-host Docker MCP wiring', () => {
  test('app runtime MCP variables live under app.environment, not app.build', () => {
    const runtimeKeys = ['CONVEX_SITE_ORIGIN', 'MCP_ENABLED', 'MCP_WRITES_ENABLED'];
    const environment = compose.services.app.environment ?? {};
    for (const key of runtimeKeys) {
      expect(environment, `${key} must be an app runtime environment variable`).toHaveProperty(key);
    }
    expect(environment.MCP_ENABLED).toBe('${MCP_ENABLED:-false}');
    expect(environment.MCP_WRITES_ENABLED).toBe('${MCP_WRITES_ENABLED:-false}');

    const build = compose.services.app.build;
    for (const key of Object.keys(build)) {
      if (key === 'args') continue;
      expect(['context', 'dockerfile', 'target']).toContain(key);
    }
    for (const key of runtimeKeys) {
      expect(build.args ?? {}).not.toHaveProperty(key);
    }
  });

  test('convex-deploy syncs the backend MCP variables with safe defaults', () => {
    const environment = compose.services['convex-deploy'].environment ?? {};
    expect(environment.MCP_ENABLED).toBe('${MCP_ENABLED:-false}');
    expect(environment.MCP_WRITES_ENABLED).toBe('${MCP_WRITES_ENABLED:-false}');
    for (const key of ['WORKOS_AUTHKIT_DOMAIN', 'MCP_RESOURCE_URL', 'MCP_ALLOWED_ORIGINS']) {
      expect(environment).toHaveProperty(key);
    }
    const deployScript = readFileSync('docker/convex-deploy.sh', 'utf8');
    for (const key of ['MCP_ENABLED', 'MCP_WRITES_ENABLED', 'WORKOS_AUTHKIT_DOMAIN', 'MCP_RESOURCE_URL', 'MCP_ALLOWED_ORIGINS']) {
      expect(deployScript).toContain(`'${key}'`);
    }
  });

  test('app entrypoint writes MCP runtime variables and starts the edge proxy', () => {
    const entrypoint = readFileSync('docker/entrypoint.sh', 'utf8');
    for (const key of ['CONVEX_SITE_ORIGIN', 'MCP_ENABLED', 'MCP_WRITES_ENABLED']) {
      expect(entrypoint).toContain(`'${key}'`);
    }
    expect(entrypoint).toContain('node /app/docker/edge.mjs &');
    expect(entrypoint).toContain('wait -n "$wrangler_pid" "$proxy_pid"');
  });
});
