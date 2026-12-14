// @vitest-environment node
import { describe, expect, test } from 'vitest';
import {
  DEFAULT_TIME_ZONE,
  isValidTimeZone,
  localDate,
  localDateParts,
  localPeriod,
  resolveTimeZone,
} from './localDate';

const at = (iso: string) => Date.parse(iso);

describe('localDateParts', () => {
  test.each([
    // [label, zone, instant, date]
    ['Rome after midnight, winter', 'Europe/Rome', '2026-12-31T23:30:00Z', '2027-01-01'],
    ['Rome before midnight, winter', 'Europe/Rome', '2026-12-31T22:59:59Z', '2026-12-31'],
    ['Rome after midnight, summer', 'Europe/Rome', '2026-06-30T22:00:00Z', '2026-07-01'],
    ['Rome 01:30 local in summer is still the new month', 'Europe/Rome', '2026-06-30T23:30:00Z', '2026-07-01'],
    ['Los Angeles evening is still the same day', 'America/Los_Angeles', '2027-01-01T03:00:00Z', '2026-12-31'],
    ['Kolkata is UTC+5:30', 'Asia/Kolkata', '2026-12-14T18:29:59Z', '2026-12-14'],
    ['Kolkata crosses midnight at 18:30Z', 'Asia/Kolkata', '2026-12-14T18:30:00Z', '2026-12-15'],
    ['Kiritimati is UTC+14', 'Pacific/Kiritimati', '2026-12-14T10:00:00Z', '2026-12-15'],
    ['Auckland in summer is UTC+13', 'Pacific/Auckland', '2026-12-14T11:00:00Z', '2026-12-15'],
    ['UTC is the identity', 'UTC', '2026-12-31T23:59:59Z', '2026-12-31'],
    ['leap day', 'Europe/Rome', '2028-02-28T23:30:00Z', '2028-02-29'],
  ])('%s', (_label, zone, instant, date) => {
    expect(localDateParts(zone, at(instant))).toEqual({ date, period: date.slice(0, 7) });
  });

  test('daylight saving: the day never skips or repeats around the Rome changes', () => {
    // 2027-03-28 02:00 -> 03:00 (23-hour day) and 2026-10-25 03:00 -> 02:00 (25-hour day).
    const dates = (startIso: string, hours: number) => {
      const seen: Array<string> = [];
      for (let hour = 0; hour <= hours; hour += 1) {
        const date = localDate('Europe/Rome', at(startIso) + hour * 3_600_000);
        if (seen.at(-1) !== date) seen.push(date);
      }
      return seen;
    };
    expect(dates('2027-03-27T12:00:00Z', 72)).toEqual(['2027-03-27', '2027-03-28', '2027-03-29', '2027-03-30']);
    expect(dates('2026-10-24T12:00:00Z', 72)).toEqual(['2026-10-24', '2026-10-25', '2026-10-26', '2026-10-27']);
  });

  test('daylight saving: Los Angeles fall back day', () => {
    const seen = new Set<string>();
    for (let hour = 0; hour < 72; hour += 1)
      seen.add(localDate('America/Los_Angeles', at('2026-10-31T12:00:00Z') + hour * 3_600_000));
    expect([...seen]).toEqual(['2026-10-31', '2026-11-01', '2026-11-02', '2026-11-03']);
  });

  test('an unknown zone falls back to UTC instead of throwing', () => {
    expect(localDate('Mars/Olympus_Mons', at('2026-12-31T23:30:00Z'))).toBe('2026-12-31');
  });

  test('defaults to the current instant', () => {
    expect(localDate('UTC')).toBe(new Date().toISOString().slice(0, 10));
  });
});

describe('localPeriod', () => {
  test('is the month of the local day', () => {
    expect(localPeriod('Europe/Rome', at('2026-12-31T23:30:00Z'))).toBe('2027-01');
    expect(localPeriod('America/Los_Angeles', at('2027-01-01T03:00:00Z'))).toBe('2026-12');
  });
});

describe('isValidTimeZone', () => {
  test.each([
    ['Europe/Rome', true],
    ['UTC', true],
    ['America/Argentina/Buenos_Aires', true],
    ['Mars/Olympus_Mons', false],
    ['', false],
    ['+01:00', false],
    ['europe/rome ', false],
    ['x'.repeat(200), false],
  ])('%j -> %s', (zone, valid) => {
    expect(isValidTimeZone(zone)).toBe(valid);
  });
});

describe('resolveTimeZone', () => {
  test('uses the stored zone, UTC otherwise', () => {
    expect(DEFAULT_TIME_ZONE).toBe('UTC');
    expect(resolveTimeZone({ timeZone: 'Europe/Rome' })).toBe('Europe/Rome');
    expect(resolveTimeZone({})).toBe('UTC');
    expect(resolveTimeZone(null)).toBe('UTC');
    expect(resolveTimeZone({ timeZone: 'Mars/Olympus_Mons' })).toBe('UTC');
  });
});
