import { afterEach, describe, expect, test, vi } from 'vitest';
import { currentDate, currentPeriod } from './banking/planActivity';

// manualTransactions.ts pulls in convex/auth.ts, which needs these at import time.
process.env.WORKOS_CLIENT_ID ??= 'client_test';
process.env.WORKOS_API_KEY ??= 'sk_test';
process.env.WORKOS_WEBHOOK_SECRET ??= 'whsec_test';

// Reproduction for the "UTC midnight" bug, see docs/decisions/0027-user-local-dates.md.
//
// "Today" and "this month" are read from the wall clock in UTC, on the server and in the
// browser alike. A user in Europe/Rome is one hour (winter) or two hours (summer) ahead of
// UTC, so between 00:00 local and the UTC midnight they still get yesterday's date and, on
// the last day of a month, last month's period.
//
// The Plan period and date helpers take the user's zone now and are covered below. The manual
// transaction cases stay skipped until the manualTransactions step of decision 0027 lands.

function localParts(timeZone: string, instant: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return { period: `${get('year')}-${get('month')}`, date: `${get('year')}-${get('month')}-${get('day')}` };
}

const ZONE = 'Europe/Rome';

// [label, instant, local wall clock in Europe/Rome]
const MIDNIGHT_CASES: Array<[string, string, string]> = [
  ['new year, winter time (UTC+1)', '2026-12-31T23:30:00.000Z', '2027-01-01 00:30'],
  ['month end, summer time (UTC+2), 00:30 local', '2026-06-30T22:30:00.000Z', '2026-07-01 00:30'],
  ['month end, summer time (UTC+2), 01:30 local', '2026-06-30T23:30:00.000Z', '2026-07-01 01:30'],
  ['ordinary day, winter time', '2026-12-14T23:30:00.000Z', '2026-12-15 00:30'],
];

describe('UTC midnight: a Europe/Rome user between local midnight and UTC midnight', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe.each(MIDNIGHT_CASES)('%s (%s => %s)', (_label, instant) => {
    const expected = localParts(ZONE, new Date(instant));

    test('server: the current period is the local month', () => {
      vi.useFakeTimers({ now: new Date(instant) });
      expect(currentPeriod(ZONE)).toBe(expected.period);
    });

    test('server: the current date is the local day', () => {
      vi.useFakeTimers({ now: new Date(instant) });
      expect(currentDate(ZONE)).toBe(expected.date);
    });

    test.skip('server (manualTransactions step): the manual default date is the local day', async () => {
      const { todayIsoDate } = await import('./banking/manualTransactions');
      vi.useFakeTimers({ now: new Date(instant) });
      expect(todayIsoDate()).toBe(expected.date);
    });

    test.skip('server (manualTransactions step): a purchase booked today (local) is not treated as a future scheduled row', async () => {
      const { manualStatusForBookingDate } = await import('./banking/manualTransactions');
      vi.useFakeTimers({ now: new Date(instant) });
      expect(manualStatusForBookingDate(expected.date)).toBe('BOOK');
    });
  });
});
