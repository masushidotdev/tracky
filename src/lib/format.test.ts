import { afterEach, describe, expect, it, vi } from 'vitest';

import { getClientTimeZone, setClientTimeZone } from './user-time-zone';

import {
  compactMoney,
  currentPeriod,
  formatDateTime,
  formatIsoDate,
  formatMoneyList,
  shortDate,
  todayIso,
} from './format';

function plain(value: string) {
  return value.replace(/[\u00a0\u202f]/g, ' ');
}

function money(amountMinor: bigint, currency: string) {
  return { amountMinor, currency };
}

describe('todayIso and currentPeriod', () => {
  afterEach(() => {
    vi.useRealTimers();
    setClientTimeZone(undefined);
  });

  it('returns the calendar day and month of the current time in the given zone', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-16T12:00:00Z'));
    expect(todayIso('UTC')).toBe('2026-07-16');
    expect(currentPeriod('UTC')).toBe('2026-07');
  });

  it('rolls over at the month boundary of the zone, not of UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-31T12:00:00Z'));
    expect(currentPeriod('Europe/Rome')).toBe('2026-12');
    vi.setSystemTime(new Date('2026-12-31T23:30:00Z'));
    expect(currentPeriod('UTC')).toBe('2026-12');
    expect(todayIso('Europe/Rome')).toBe('2027-01-01');
    expect(currentPeriod('Europe/Rome')).toBe('2027-01');
    expect(todayIso('America/Los_Angeles')).toBe('2026-12-31');
  });

  it('defaults to the zone the app stored for the user', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-31T23:30:00Z'));
    setClientTimeZone('Europe/Rome');
    expect(todayIso()).toBe('2027-01-01');
    expect(currentPeriod()).toBe('2027-01');
    setClientTimeZone('Mars/Olympus_Mons');
    expect(getClientTimeZone()).not.toBe('Mars/Olympus_Mons');
  });
});

describe('formatIsoDate', () => {
  it('formats the day with a numeric day, short month and year in English', () => {
    expect(formatIsoDate('2026-07-16', 'en')).toBe('Jul 16, 2026');
  });

  it('formats the day in Italian', () => {
    expect(formatIsoDate('2026-07-16', 'it')).toBe('16 lug 2026');
  });
});

describe('shortDate', () => {
  it('formats a two-digit day and short month in English', () => {
    expect(shortDate('2026-07-05', 'en')).toBe('Jul 05');
  });

  it('formats a two-digit day and short month in Italian', () => {
    expect(shortDate('2026-07-05', 'it')).toBe('05 lug');
  });
});

describe('formatDateTime', () => {
  const local = new Date(2026, 6, 16, 14, 30);

  it('formats a local Date in English with a 24-hour clock', () => {
    expect(plain(formatDateTime(local, 'en'))).toMatch(/^Jul 16, 2026,? (at )?14:30$/);
  });

  it('formats a local Date in Italian with a 24-hour clock', () => {
    expect(plain(formatDateTime(local, 'it'))).toMatch(/^16 lug 2026,? (alle )?14:30$/);
  });

  it('accepts a timestamp number and an ISO string for the same moment', () => {
    expect(formatDateTime(local.getTime(), 'en')).toBe(formatDateTime(local, 'en'));
    expect(formatDateTime(local.toISOString(), 'it')).toBe(formatDateTime(local, 'it'));
  });

  it('pads midnight to 00:00 instead of 24:00', () => {
    const midnight = new Date(2026, 6, 16, 0, 5);
    expect(plain(formatDateTime(midnight, 'en'))).toContain('00:05');
  });
});

describe('compactMoney', () => {
  it('compacts large amounts in English', () => {
    expect(plain(compactMoney(money(123_456_700n, 'EUR'), 'en'))).toBe('€1.2M');
    expect(plain(compactMoney(money(1_500_000n, 'USD'), 'en'))).toBe('$15.0K');
  });

  it('compacts large amounts in Italian', () => {
    const result = plain(compactMoney(money(123_456_700n, 'EUR'), 'it'));
    expect(result).toContain('€');
    expect(result).toContain('1,2');
  });

  it('formats zero and small amounts without a compact suffix', () => {
    expect(plain(compactMoney(money(0n, 'EUR'), 'en'))).toBe('€0.0');
    expect(plain(compactMoney(money(1_250n, 'EUR'), 'en'))).toBe('€12.5');
  });

  it('keeps the sign of negative amounts', () => {
    expect(plain(compactMoney(money(-250_000n, 'EUR'), 'en'))).toBe('-€2.5K');
  });

  it('uses no minor-unit scaling for zero-decimal currencies', () => {
    expect(plain(compactMoney(money(1_500n, 'JPY'), 'en'))).toBe('¥1.5K');
  });
});

describe('formatMoneyList', () => {
  const list = [money(123_456n, 'EUR'), money(5_000n, 'USD')];

  it('returns an empty string for an empty list', () => {
    expect(formatMoneyList([], 'en')).toBe('');
  });

  it('joins multiple currencies with a comma by default', () => {
    const result = plain(formatMoneyList(list, 'en'));
    expect(result).toBe('€1,234.56, $50.00');
  });

  it('uses a custom separator', () => {
    const result = plain(formatMoneyList(list, 'en', ' | '));
    expect(result).toBe('€1,234.56 | $50.00');
  });

  it('formats each amount with the Italian locale', () => {
    const result = plain(formatMoneyList(list, 'it'));
    expect(result).toContain('1234,56');
    expect(result).toContain('50,00');
    expect(result.split(', ')).toHaveLength(2);
  });

  it('formats a single entry without a separator', () => {
    expect(plain(formatMoneyList([money(5_000n, 'USD')], 'en', ' | '))).toBe('$50.00');
  });
});
