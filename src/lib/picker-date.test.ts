// @vitest-environment node
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { parsePickerDate, pickerDateToIsoDate } from './picker-date';

const originalTimeZone = process.env.TZ;

afterAll(() => {
  if (originalTimeZone === undefined) delete process.env.TZ;
  else process.env.TZ = originalTimeZone;
});

describe.each(['Europe/Rome', 'America/Los_Angeles', 'Asia/Kolkata', 'Pacific/Kiritimati', 'UTC'])(
  'a date picked in %s',
  (timeZone) => {
    beforeAll(() => {
      process.env.TZ = timeZone;
    });

    test('keeps the day the user clicked (local midnight)', () => {
      expect(pickerDateToIsoDate(new Date(2026, 11, 15))).toBe('2026-12-15');
    });

    test('keeps the day at the end of a month and a year', () => {
      expect(pickerDateToIsoDate(new Date(2026, 11, 31))).toBe('2026-12-31');
      expect(pickerDateToIsoDate(new Date(2027, 0, 1))).toBe('2027-01-01');
    });

    test('keeps the day on the days the clocks change', () => {
      expect(pickerDateToIsoDate(new Date(2027, 2, 28))).toBe('2027-03-28');
      expect(pickerDateToIsoDate(new Date(2026, 9, 25))).toBe('2026-10-25');
    });

    test('ignores the time of day of a typed date', () => {
      expect(pickerDateToIsoDate(new Date(2026, 11, 15, 23, 59))).toBe('2026-12-15');
    });

    test('round-trips a YYYY-MM-DD value through parsePickerDate without off-by-one shift', () => {
      for (const iso of ['2026-12-15', '2026-12-31', '2027-01-01', '2026-03-08', '2026-11-01']) {
        const parsed = parsePickerDate(iso);
        expect(parsed).toBeInstanceOf(Date);
        expect(pickerDateToIsoDate(parsed!)).toBe(iso);
      }
    });

    test('rejects empty and impossible ISO dates in parsePickerDate', () => {
      expect(parsePickerDate(undefined)).toBeUndefined();
      expect(parsePickerDate('')).toBeUndefined();
      expect(parsePickerDate('   ')).toBeUndefined();
      expect(parsePickerDate('2026-02-31')).toBeUndefined();
      expect(parsePickerDate('not-a-date')).toBeUndefined();
    });
  },
);
