import { afterEach, describe, expect, test, vi } from 'vitest';
import { currentPeriod, todayIso } from './format';

// Client half of the "UTC midnight" reproduction, see docs/decisions/0027-user-local-dates.md
// and convex/utc-midnight.repro.test.ts for the server half.
//
// The forms default their date with `todayIso()` and the Plan opens on `currentPeriod()`. Both
// read the UTC clock, so a user in Europe/Rome sees yesterday (and, on the first of a month, the
// previous month) until UTC midnight. Skipped on purpose: it fails today. Un-skip it in the PR that
// makes these helpers time-zone aware and pass the zone explicitly.

const ZONE = 'Europe/Rome';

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

const MIDNIGHT_CASES: Array<[string, string, string]> = [
  ['new year, winter time (UTC+1)', '2026-12-31T23:30:00.000Z', '2027-01-01 00:30'],
  ['month end, summer time (UTC+2), 00:30 local', '2026-06-30T22:30:00.000Z', '2026-07-01 00:30'],
  ['month end, summer time (UTC+2), 01:30 local', '2026-06-30T23:30:00.000Z', '2026-07-01 01:30'],
  ['ordinary day, winter time', '2026-12-14T23:30:00.000Z', '2026-12-15 00:30'],
];

describe.skip('UTC midnight (client): a Europe/Rome user between local midnight and UTC midnight', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe.each(MIDNIGHT_CASES)('%s (%s => %s)', (_label, instant) => {
    const expected = localParts(ZONE, new Date(instant));

    test('the default date of the forms is the local day', () => {
      vi.useFakeTimers({ now: new Date(instant) });
      expect(todayIso()).toBe(expected.date);
    });

    test('the current period is the local month', () => {
      vi.useFakeTimers({ now: new Date(instant) });
      expect(currentPeriod()).toBe(expected.period);
    });
  });
});
