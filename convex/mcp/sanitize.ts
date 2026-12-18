// Strips C0/C1 control characters, Unicode bidi marks/overrides/isolates (incl. U+061C), and zero-width/format chars (incl. U+2060).
// eslint-disable-next-line no-control-regex
const UNSAFE_TEXT_CHARS = /[\u0000-\u001F\u007F-\u009F\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;

export const MAX_TEXT_FIELD_LEN = 140;

export function containsUnsafeTextChars(value: string): boolean {
  UNSAFE_TEXT_CHARS.lastIndex = 0;
  const found = UNSAFE_TEXT_CHARS.test(value);
  UNSAFE_TEXT_CHARS.lastIndex = 0;
  return found;
}
export const MAX_RESPONSE_BYTES = 65_536;

export function sanitizeUntrustedText(value: string | null | undefined, maxLen = MAX_TEXT_FIELD_LEN): string | null {
  if (value === null || value === undefined) return null;
  const cleaned = value.replace(UNSAFE_TEXT_CHARS, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

export function sanitizeRequiredText(
  value: string | null | undefined,
  fallback = '',
  maxLen = MAX_TEXT_FIELD_LEN,
): string {
  return sanitizeUntrustedText(value, maxLen) ?? fallback;
}

export type WireMoney = {
  amountMinor: string;
  currency: string;
};

export function formatWireMoney(amountMinor: bigint, currency: string): WireMoney {
  return {
    amountMinor: amountMinor.toString(),
    currency: currency.toUpperCase(),
  };
}

export function byteLengthUtf8(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

/**
 * Ensures the FINAL serialized JSON-RPC response envelope (including both content[0].text,
 * structuredContent, and the JSON-RPC id) stays strictly within MAX_RESPONSE_BYTES.
 */
export function fitEnvelopeWithinByteCap<T extends Record<string, unknown>>(
  payload: T,
  serializeEnvelope: (candidate: T) => string,
  listKey?: keyof T,
  onTrim?: (candidate: T) => T,
  maxBytes = MAX_RESPONSE_BYTES,
): { payload: T; serialized: string } {
  const initial = serializeEnvelope(payload);
  if (byteLengthUtf8(initial) <= maxBytes) {
    return { payload, serialized: initial };
  }
  if (!listKey || !Array.isArray(payload[listKey])) {
    const trimmed = { ...payload, truncated: true };
    const trimmedSerialized = serializeEnvelope(trimmed);
    if (byteLengthUtf8(trimmedSerialized) <= maxBytes) {
      return { payload: trimmed, serialized: trimmedSerialized };
    }
    const minimal = { truncated: true, message: 'Response exceeded maximum 64 KB size limit' } as unknown as T;
    return { payload: minimal, serialized: serializeEnvelope(minimal) };
  }

  const items = payload[listKey] as Array<unknown>;
  const buildCandidate = (count: number): T => {
    const base = { ...payload, [listKey]: items.slice(0, count), truncated: true };
    return onTrim ? onTrim(base) : base;
  };

  let lo = 0;
  let hi = items.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (byteLengthUtf8(serializeEnvelope(buildCandidate(mid))) <= maxBytes) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  const finalPayload = buildCandidate(lo);
  return { payload: finalPayload, serialized: serializeEnvelope(finalPayload) };
}
