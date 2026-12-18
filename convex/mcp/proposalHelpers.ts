export const PROPOSAL_TTL_MS = 15 * 60 * 1000;
export const MAX_PAST_TX_DAYS = 366;
export const MAX_FUTURE_TX_DAYS = 31;
export const MAX_PAST_PERIOD_MONTHS = 1;
export const MAX_FUTURE_PERIOD_MONTHS = 12;

export function formatMinorAmountForPreview(amountMinor: bigint, currency: string): string {
  const negative = amountMinor < 0n;
  const abs = negative ? -amountMinor : amountMinor;
  const major = abs / 100n;
  const minor = (abs % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${major.toString()}.${minor} ${currency}`;
}

export function addDaysToIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yyyy = String(dt.getUTCFullYear()).padStart(4, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function addMonthsToPeriod(period: string, deltaMonths: number): string {
  const [y, m] = period.split('-').map(Number);
  const totalMonths = y * 12 + (m - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}`;
}

export function buildApprovalUrl(resourceOrigin: string, proposalId: string): string {
  const origin = resourceOrigin.replace(/\/+$/, '');
  return origin ? `${origin}/app/mcp/approve/${proposalId}` : `/app/mcp/approve/${proposalId}`;
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
