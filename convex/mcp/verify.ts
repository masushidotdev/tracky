export type Jwk = {
  kty: string;
  kid?: string;
  alg?: string;
  use?: string;
  n?: string;
  e?: string;
};

export type VerifyAccessTokenOptions = {
  issuer: string;
  audience: string;
  getKeys: (options?: { forceRefresh?: boolean }) => Promise<Array<Jwk>>;
  now?: () => number;
  clockToleranceSec?: number;
};

export type VerifiedMcpToken = {
  userId: string;
  grantId: string;
  clientId: string;
  jti?: string;
  tokenScopes?: Array<string>;
  issuer: string;
  audience: string;
  exp: number;
};

export class TokenVerificationError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.name = 'TokenVerificationError';
    this.code = code;
  }
}

const MAX_TOKEN_LENGTH = 8192;
const DEFAULT_CLOCK_TOLERANCE_SEC = 30;
const JWKS_CACHE_TTL_MS = 10 * 60_000;
const JWKS_REFRESH_COOLDOWN_MS = 30_000;
const JWKS_FETCH_TIMEOUT_MS = 3_000;

type JwksCacheEntry = {
  keys: Array<Jwk>;
  fetchedAtMs: number;
  lastForceRefreshAttemptMs: number;
};

const jwksCache = new Map<string, JwksCacheEntry>();
const inFlightJwks = new Map<string, Promise<Array<Jwk>>>();

export function clearJwksCacheForTests(): void {
  jwksCache.clear();
  inFlightJwks.clear();
}

function b64urlToBytes(input: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]*$/.test(input)) {
    throw new TokenVerificationError('bad_base64url');
  }
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  let decoded: string;
  try {
    decoded = atob(padded);
  } catch {
    throw new TokenVerificationError('bad_base64url');
  }
  return Uint8Array.from(decoded, (c) => c.charCodeAt(0));
}

function decodeJsonSegment(segment: string): Record<string, unknown> {
  let value: unknown;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(b64urlToBytes(segment));
    value = JSON.parse(text);
  } catch {
    throw new TokenVerificationError('bad_json');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TokenVerificationError('bad_json_object');
  }
  return value as Record<string, unknown>;
}

async function fetchJwksKeys(issuer: string): Promise<Array<Jwk>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), JWKS_FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(`${issuer}/oauth2/jwks`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new TokenVerificationError('jwks_fetch_failed');
    }
    const body = (await response.json()) as { keys?: unknown };
    if (!Array.isArray(body.keys)) {
      throw new TokenVerificationError('jwks_invalid');
    }
    return body.keys.filter(
      (item): item is Jwk => typeof item === 'object' && item !== null && typeof (item as Jwk).kty === 'string',
    );
  } catch (error) {
    if (error instanceof TokenVerificationError) throw error;
    throw new TokenVerificationError('jwks_fetch_failed');
  } finally {
    clearTimeout(timer);
  }
}

export function createJwksKeyProvider(issuer: string, now: () => number = Date.now) {
  return async (options?: { forceRefresh?: boolean }): Promise<Array<Jwk>> => {
    const currentMs = now();
    const cached = jwksCache.get(issuer);
    const cacheValid = cached !== undefined && currentMs - cached.fetchedAtMs < JWKS_CACHE_TTL_MS;

    if (cacheValid && !options?.forceRefresh) {
      return cached.keys;
    }
    if (options?.forceRefresh && cached !== undefined) {
      const recentlyFetched = currentMs - cached.fetchedAtMs < JWKS_REFRESH_COOLDOWN_MS;
      const recentlyAttempted = currentMs - cached.lastForceRefreshAttemptMs < JWKS_REFRESH_COOLDOWN_MS;
      if (recentlyFetched || recentlyAttempted) {
        return cached.keys;
      }
      // Record refresh attempt BEFORE fetching so failed upstream calls still respect cooldown.
      cached.lastForceRefreshAttemptMs = currentMs;
    }

    const existingFlight = inFlightJwks.get(issuer);
    if (existingFlight) {
      return await existingFlight;
    }

    const promise = fetchJwksKeys(issuer)
      .then((keys) => {
        jwksCache.set(issuer, {
          keys,
          fetchedAtMs: now(),
          lastForceRefreshAttemptMs: options?.forceRefresh ? currentMs : (cached?.lastForceRefreshAttemptMs ?? 0),
        });
        return keys;
      })
      .finally(() => {
        inFlightJwks.delete(issuer);
      });

    inFlightJwks.set(issuer, promise);
    return await promise;
  };
}

function selectCandidateKeys(keys: Array<Jwk>, kid: string | undefined): Array<Jwk> {
  return keys.filter(
    (k) =>
      k.kty === 'RSA' &&
      typeof k.n === 'string' &&
      typeof k.e === 'string' &&
      (k.use === undefined || k.use === 'sig') &&
      (k.alg === undefined || k.alg === 'RS256') &&
      (kid !== undefined ? k.kid === kid : true),
  );
}

async function verifySignatureWithCandidates(
  candidates: Array<Jwk>,
  signature: Uint8Array<ArrayBuffer>,
  data: Uint8Array<ArrayBuffer>,
): Promise<boolean> {
  for (const jwk of candidates) {
    try {
      const key = await crypto.subtle.importKey(
        'jwk',
        { kty: 'RSA', n: jwk.n, e: jwk.e },
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify'],
      );
      if (await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, data)) {
        return true;
      }
    } catch {
      // Try next candidate key.
    }
  }
  return false;
}

function extractTokenScopes(payload: Record<string, unknown>): Array<string> | undefined {
  // Absent or null scope/scp preserves Path B read-only grant behavior (observed on real WorkOS Connect tokens).
  if (payload.scope !== undefined && payload.scope !== null) {
    if (typeof payload.scope !== 'string') {
      throw new TokenVerificationError('scope');
    }
    return payload.scope
      .trim()
      .split(/\s+/)
      .filter((s) => s.length > 0);
  }
  if (payload.scp !== undefined && payload.scp !== null) {
    if (!Array.isArray(payload.scp) || !payload.scp.every((item) => typeof item === 'string')) {
      throw new TokenVerificationError('scope');
    }
    return payload.scp.map((s) => s.trim()).filter((s) => s.length > 0);
  }
  return undefined;
}

export async function verifyMcpAccessToken(
  token: string,
  opts: VerifyAccessTokenOptions,
): Promise<VerifiedMcpToken> {
  if (!token || token.length > MAX_TOKEN_LENGTH) {
    throw new TokenVerificationError('token_size');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new TokenVerificationError('malformed');
  }
  const [headerPart, payloadPart, signaturePart] = parts as [string, string, string];
  const header = decodeJsonSegment(headerPart);

  // Strict RS256 only; do NOT require typ (real WorkOS Connect MCP tokens have typ: null).
  if (header.alg !== 'RS256') {
    throw new TokenVerificationError('alg');
  }
  if (header.crit !== undefined) {
    throw new TokenVerificationError('crit');
  }
  let kid: string | undefined;
  if (header.kid !== undefined) {
    if (typeof header.kid !== 'string' || header.kid.trim().length === 0) {
      throw new TokenVerificationError('kid');
    }
    kid = header.kid;
  }

  let keys = await opts.getKeys({ forceRefresh: false });
  let candidates = selectCandidateKeys(keys, kid);
  if (candidates.length === 0 && kid !== undefined) {
    keys = await opts.getKeys({ forceRefresh: true });
    candidates = selectCandidateKeys(keys, kid);
  }
  if (candidates.length === 0) {
    throw new TokenVerificationError('no_key');
  }

  const signature = b64urlToBytes(signaturePart);
  const data = new TextEncoder().encode(`${headerPart}.${payloadPart}`);
  const valid = await verifySignatureWithCandidates(candidates, signature, data);
  if (!valid) {
    throw new TokenVerificationError('signature');
  }

  const payload = decodeJsonSegment(payloadPart);
  const nowSec = Math.floor((opts.now ?? Date.now)() / 1000);
  const tol = opts.clockToleranceSec ?? DEFAULT_CLOCK_TOLERANCE_SEC;

  if (payload.iss !== opts.issuer) {
    throw new TokenVerificationError('iss');
  }
  // Strict single-string aud matching canonical MCP resource URL (rejects arrays & client IDs).
  if (typeof payload.aud !== 'string' || payload.aud !== opts.audience) {
    throw new TokenVerificationError('aud');
  }
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= nowSec - tol) {
    throw new TokenVerificationError('exp');
  }
  if (payload.nbf !== undefined) {
    if (typeof payload.nbf !== 'number' || !Number.isFinite(payload.nbf) || payload.nbf > nowSec + tol) {
      throw new TokenVerificationError('nbf');
    }
  }
  if (payload.sub_profile === 'ai_agent') {
    throw new TokenVerificationError('sub_profile');
  }
  if (typeof payload.sub !== 'string' || payload.sub.trim().length === 0) {
    throw new TokenVerificationError('sub');
  }
  if (typeof payload.sid !== 'string' || payload.sid.trim().length === 0) {
    throw new TokenVerificationError('sid');
  }
  if (typeof payload.client_id !== 'string' || payload.client_id.trim().length === 0) {
    throw new TokenVerificationError('client_id');
  }

  const jti = typeof payload.jti === 'string' && payload.jti.trim().length > 0 ? payload.jti : undefined;
  const tokenScopes = extractTokenScopes(payload);

  return {
    userId: payload.sub,
    grantId: payload.sid,
    clientId: payload.client_id,
    jti,
    tokenScopes,
    issuer: payload.iss,
    audience: payload.aud,
    exp: payload.exp,
  };
}
