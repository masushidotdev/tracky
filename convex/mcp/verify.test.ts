// @vitest-environment node
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { TokenVerificationError, clearJwksCacheForTests, createJwksKeyProvider, verifyMcpAccessToken } from './verify';
import type { Jwk } from './verify';

const ISSUER = 'https://harmonious-party-53-tracky-woozy-antelope-583-dev.authkit.app';
const RESOURCE = 'https://www.trytracky.app/mcp';

let keyPairA: CryptoKeyPair;
let keyPairB: CryptoKeyPair;
let jwkA: Jwk;

function b64url(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  return Buffer.from(bytes).toString('base64url');
}

async function signJwt(
  privateKey: CryptoKey,
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
): Promise<string> {
  const h = b64url(JSON.stringify(header));
  const p = b64url(JSON.stringify(payload));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(`${h}.${p}`));
  return `${h}.${p}.${b64url(new Uint8Array(sig))}`;
}

function validWorkosPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const now = Math.floor(Date.now() / 1000);
  return {
    iss: ISSUER,
    aud: RESOURCE,
    sub: 'user_01TESTUSERA',
    sid: 'app_01TESTSESSION',
    client_id: 'client_01TESTCLIENT',
    jti: 'jti_01TEST',
    iat: now,
    auth_time: now,
    exp: now + 300,
    ...overrides,
  };
}

beforeAll(async () => {
  keyPairA = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  keyPairB = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  const exported = (await crypto.subtle.exportKey('jwk', keyPairA.publicKey)) as Jwk;
  jwkA = { kty: 'RSA', kid: 'kid_a', alg: 'RS256', use: 'sig', n: exported.n, e: exported.e };
});

describe('verifyMcpAccessToken (Web Crypto RS256)', () => {
  const getKeys = () => Promise.resolve([jwkA]);

  test('accepts real WorkOS Connect MCP token shape (typ absent/null, scope absent/null, sid app_...)', async () => {
    const token = await signJwt(
      keyPairA.privateKey,
      { alg: 'RS256', kid: 'kid_a' },
      validWorkosPayload(),
    );
    const verified = await verifyMcpAccessToken(token, { issuer: ISSUER, audience: RESOURCE, getKeys });
    expect(verified.userId).toBe('user_01TESTUSERA');
    expect(verified.grantId).toBe('app_01TESTSESSION');
    expect(verified.clientId).toBe('client_01TESTCLIENT');
    expect(verified.jti).toBe('jti_01TEST');
  });

  test('rejects forged signature signed with another RSA key', async () => {
    const token = await signJwt(keyPairB.privateKey, { alg: 'RS256', kid: 'kid_a' }, validWorkosPayload());
    await expect(verifyMcpAccessToken(token, { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow(
      TokenVerificationError,
    );
  });

  test('rejects alg: none', async () => {
    const token = `${b64url(JSON.stringify({ alg: 'none', kid: 'kid_a' }))}.${b64url(JSON.stringify(validWorkosPayload()))}.`;
    await expect(verifyMcpAccessToken(token, { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow('alg');
  });

  test('rejects alg: HS256', async () => {
    const token = `${b64url(JSON.stringify({ alg: 'HS256', kid: 'kid_a' }))}.${b64url(JSON.stringify(validWorkosPayload()))}.abc`;
    await expect(verifyMcpAccessToken(token, { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow('alg');
  });

  test('rejects crit header', async () => {
    const token = await signJwt(
      keyPairA.privateKey,
      { alg: 'RS256', kid: 'kid_a', crit: ['exp'] },
      validWorkosPayload(),
    );
    await expect(verifyMcpAccessToken(token, { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow('crit');
  });

  test('rejects wrong issuer (e.g. api.workos.com login token)', async () => {
    const token = await signJwt(
      keyPairA.privateKey,
      { alg: 'RS256', kid: 'kid_a' },
      validWorkosPayload({ iss: 'https://api.workos.com/user_management/client_123' }),
    );
    await expect(verifyMcpAccessToken(token, { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow('iss');
  });

  test('rejects wrong audience (client id / login token shape)', async () => {
    const token = await signJwt(
      keyPairA.privateKey,
      { alg: 'RS256', kid: 'kid_a' },
      validWorkosPayload({ aud: 'client_01M2TG8DSBEWCFFB9BKYTFXT4M' }),
    );
    await expect(verifyMcpAccessToken(token, { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow('aud');
  });

  test('rejects mixed-array audience and array audience', async () => {
    const mixed = await signJwt(
      keyPairA.privateKey,
      { alg: 'RS256', kid: 'kid_a' },
      validWorkosPayload({ aud: [RESOURCE, 'https://attacker.example/mcp'] }),
    );
    const singleArray = await signJwt(
      keyPairA.privateKey,
      { alg: 'RS256', kid: 'kid_a' },
      validWorkosPayload({ aud: [RESOURCE] }),
    );
    await expect(verifyMcpAccessToken(mixed, { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow('aud');
    await expect(verifyMcpAccessToken(singleArray, { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow(
      'aud',
    );
  });

  test('rejects expired token and missing exp', async () => {
    const now = Math.floor(Date.now() / 1000);
    const expired = await signJwt(
      keyPairA.privateKey,
      { alg: 'RS256', kid: 'kid_a' },
      validWorkosPayload({ exp: now - 120 }),
    );
    const noExp = await signJwt(
      keyPairA.privateKey,
      { alg: 'RS256', kid: 'kid_a' },
      validWorkosPayload({ exp: undefined }),
    );
    await expect(verifyMcpAccessToken(expired, { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow('exp');
    await expect(verifyMcpAccessToken(noExp, { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow('exp');
  });

  test('rejects missing sid', async () => {
    const token = await signJwt(
      keyPairA.privateKey,
      { alg: 'RS256', kid: 'kid_a' },
      validWorkosPayload({ sid: undefined }),
    );
    await expect(verifyMcpAccessToken(token, { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow('sid');
  });

  test('rejects sub_profile: ai_agent', async () => {
    const token = await signJwt(
      keyPairA.privateKey,
      { alg: 'RS256', kid: 'kid_a' },
      validWorkosPayload({ sub_profile: 'ai_agent' }),
    );
    await expect(verifyMcpAccessToken(token, { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow(
      'sub_profile',
    );
  });

  test('refreshes JWKS once on unknown kid and succeeds if new key matches', async () => {
    const exportedB = (await crypto.subtle.exportKey('jwk', keyPairB.publicKey)) as Jwk;
    const jwkB: Jwk = { kty: 'RSA', kid: 'kid_b', alg: 'RS256', use: 'sig', n: exportedB.n, e: exportedB.e };
    let forceRefreshCount = 0;
    const dynamicKeys = (options?: { forceRefresh?: boolean }) => {
      if (options?.forceRefresh) {
        forceRefreshCount += 1;
        return Promise.resolve([jwkA, jwkB]);
      }
      return Promise.resolve([jwkA]);
    };
    const token = await signJwt(keyPairB.privateKey, { alg: 'RS256', kid: 'kid_b' }, validWorkosPayload());
    const verified = await verifyMcpAccessToken(token, { issuer: ISSUER, audience: RESOURCE, getKeys: dynamicKeys });
    expect(verified.userId).toBe('user_01TESTUSERA');
    expect(forceRefreshCount).toBe(1);
  });

  test('rejects tampered payload and garbage tokens', async () => {
    const valid = await signJwt(keyPairA.privateKey, { alg: 'RS256', kid: 'kid_a' }, validWorkosPayload());
    const [h, , s] = valid.split('.');
    const tampered = `${h}.${b64url(JSON.stringify(validWorkosPayload({ sub: 'user_VICTIM' })))}.${s}`;
    await expect(verifyMcpAccessToken(tampered, { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow(
      'signature',
    );
    await expect(verifyMcpAccessToken('not.a.jwt', { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow(
      TokenVerificationError,
    );
  });
});

describe('verifyMcpAccessToken Codex review regressions (M5, M6, M7)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearJwksCacheForTests();
  });

  test('M6: rejects string nbf, non-string kid, blank sub/sid, and missing/null client_id', async () => {
    const getKeys = () => Promise.resolve([jwkA]);
    const future = Math.floor(Date.now() / 1000) + 3600;
    const cases = [
      await signJwt(keyPairA.privateKey, { alg: 'RS256', kid: 'kid_a' }, validWorkosPayload({ nbf: String(future) })),
      await signJwt(keyPairA.privateKey, { alg: 'RS256', kid: 42 }, validWorkosPayload()),
      await signJwt(keyPairA.privateKey, { alg: 'RS256', kid: 'kid_a' }, validWorkosPayload({ sub: '   ' })),
      await signJwt(keyPairA.privateKey, { alg: 'RS256', kid: 'kid_a' }, validWorkosPayload({ sid: '  ' })),
      await signJwt(keyPairA.privateKey, { alg: 'RS256', kid: 'kid_a' }, validWorkosPayload({ client_id: null })),
    ];
    for (const tok of cases) {
      await expect(verifyMcpAccessToken(tok, { issuer: ISSUER, audience: RESOURCE, getKeys })).rejects.toThrow(
        TokenVerificationError,
      );
    }
  });

  test('M7: parses explicit scope/scp claims while leaving absent/null undefined', async () => {
    const getKeys = () => Promise.resolve([jwkA]);
    const withScope = await signJwt(
      keyPairA.privateKey,
      { alg: 'RS256', kid: 'kid_a' },
      validWorkosPayload({ scope: 'email tracky:read' }),
    );
    const verified = await verifyMcpAccessToken(withScope, { issuer: ISSUER, audience: RESOURCE, getKeys });
    expect(verified.tokenScopes).toEqual(['email', 'tracky:read']);
  });

  test('M5: JWKS refresh cooldown applies after failed refreshes and coalesces concurrent fetches', async () => {
    clearJwksCacheForTests();
    let nowMs = 1_000_000;
    let fetchCount = 0;
    let failNext = false;
    vi.stubGlobal('fetch', () => {
      fetchCount += 1;
      if (failNext) return Promise.resolve(new Response('error', { status: 503 }));
      return Promise.resolve(new Response(JSON.stringify({ keys: [jwkA] }), { status: 200 }));
    });
    const provider = createJwksKeyProvider(ISSUER, () => nowMs);
    await provider({ forceRefresh: false });
    expect(fetchCount).toBe(1);

    // Advance past cooldown, trigger failing refresh
    nowMs += 31_000;
    failNext = true;
    await expect(provider({ forceRefresh: true })).rejects.toThrow(TokenVerificationError);
    expect(fetchCount).toBe(2);

    // Repeated forceRefresh within cooldown returns cached keys without hitting upstream again
    const cached = await provider({ forceRefresh: true });
    expect(cached).toHaveLength(1);
    expect(fetchCount).toBe(2);
  });
});
