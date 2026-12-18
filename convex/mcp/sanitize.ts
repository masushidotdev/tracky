// Strips C0/C1 control characters, Unicode bidi overrides/isolates, and zero-width characters.
// eslint-disable-next-line no-control-regex
const UNSAFE_TEXT_CHARS = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

export const MAX_TEXT_FIELD_LEN = 140;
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
 * Ensures a tool payload fits within MAX_RESPONSE_BYTES by shrinking a primary list field
 * and setting `truncated: true` if necessary.
 */
export function fitPayloadWithinByteCap<T extends Record<string, unknown>>(
  payload: T,
  listKey?: keyof T,
  maxBytes = MAX_RESPONSE_BYTES - 2_048,
): T {
  const serialize = (value: unknown) => JSON.stringify(value);
  if (byteLengthUtf8(serialize(payload)) <= maxBytes) {
    return payload;
  }
  if (!listKey || !Array.isArray(payload[listKey])) {
    return { ...payload, truncated: true };
  }

  const items = payload[listKey] as Array<unknown>;
  let lo = 0;
  let hi = items.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = { ...payload, [listKey]: items.slice(0, mid), truncated: true };
    if (byteLengthUtf8(serialize(candidate)) <= maxBytes) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return {
    ...payload,
    [listKey]: items.slice(0, lo),
    truncated: true,
  };
}
