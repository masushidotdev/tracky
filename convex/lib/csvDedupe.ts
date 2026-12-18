export function normalizeDescription(value: string): string {
  return value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
}

export async function computeDedupeKey(args: {
  bookingDate: string;
  direction: 'CRDT' | 'DBIT';
  amountMinor: bigint;
  currency: string;
  description: string;
}): Promise<string> {
  const input = [
    args.bookingDate,
    args.direction,
    args.amountMinor.toString(),
    args.currency.toUpperCase(),
    normalizeDescription(args.description),
  ].join('|');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `csv|${hex}`;
}
