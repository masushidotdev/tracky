export const PROPOSAL_TTL_MS = 15 * 60 * 1000;
export const MAX_PAST_TX_DAYS = 366;
export const MAX_FUTURE_TX_DAYS = 31;
export const MAX_PAST_PERIOD_MONTHS = 1;
export const MAX_FUTURE_PERIOD_MONTHS = 12;
export const MIN_INT64 = -9_223_372_036_854_775_808n;
export const MAX_INT64 = 9_223_372_036_854_775_807n;

const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA',
  'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF',
]);

const THREE_DECIMAL_CURRENCIES = new Set([
  'BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND',
]);

export function currencyMinorExponent(currency: string): number {
  const code = currency.toUpperCase();
  try {
    const resolved = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
    }).resolvedOptions();
    if (typeof resolved.maximumFractionDigits === 'number') {
      return resolved.maximumFractionDigits;
    }
  } catch {
    // Fallback below for non-standard currency codes.
  }
  if (ZERO_DECIMAL_CURRENCIES.has(code)) return 0;
  if (THREE_DECIMAL_CURRENCIES.has(code)) return 3;
  return 2;
}

export function formatMinorAmountForPreview(amountMinor: bigint, currency: string): string {
  const code = currency.toUpperCase();
  const exponent = currencyMinorExponent(code);
  const negative = amountMinor < 0n;
  const abs = negative ? -amountMinor : amountMinor;
  if (exponent === 0) {
    return `${negative ? '-' : ''}${abs.toString()} ${code}`;
  }
  const factor = 10n ** BigInt(exponent);
  const major = abs / factor;
  const minor = (abs % factor).toString().padStart(exponent, '0');
  return `${negative ? '-' : ''}${major.toString()}.${minor} ${code}`;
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
