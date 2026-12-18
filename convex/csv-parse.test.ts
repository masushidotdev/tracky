// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { computeDedupeKey, parseAmount, parseCsv, parseDate, parseTransactionRow } from '../src/lib/csv/parse';
import { computeDedupeKey as computeConvexDedupeKey } from './lib/csvDedupe';

describe('CSV client parsing', () => {
  test('parses decimal commas, decimal points, grouping, signs, and currency precision', () => {
    expect(parseAmount('1.234,56')).toBe(123456n);
    expect(parseAmount('1,234.56')).toBe(123456n);
    expect(parseAmount('-12,50')).toBe(-1250n);
    expect(parseAmount('(12.50)')).toBe(-1250n);
    expect(parseAmount('123', 'JPY')).toBe(123n);
  });

  test('normalizes all supported date formats', () => {
    expect(parseDate('2026-07-16')).toBe('2026-07-16');
    expect(parseDate('16/07/2026')).toBe('2026-07-16');
    expect(parseDate('07/16/2026')).toBe('2026-07-16');
    expect(parseDate('16.07.2026')).toBe('2026-07-16');
    expect(parseDate('03/04/2026', 'MM/DD/YYYY')).toBe('2026-03-04');
  });

  test.each([
    '2026-12-04 10:30:00',
    '2026-12-04T10:30:00Z',
    '2026-12-04T00:15+01:00',
    '2026-12-04 23:59:59.123456-02:00',
  ])('keeps the written booking date for %s', (value) => {
    expect(parseDate(value)).toBe('2026-12-04');
    expect(parseDate(value, 'YYYY-MM-DD')).toBe('2026-12-04');
    expect(() => parseDate(value, 'DD/MM/YYYY')).toThrow('Unsupported date format');
  });

  test('validates the calendar date in a timestamp', () => {
    expect(() => parseDate('2026-02-30T10:00:00Z')).toThrow('Date is invalid');
  });

  test.each([
    'foo', 'T', 'T24:00', 'T10:60', 'T10:30:60', 'T10:30:00.',
    'T10:30+0100', 'T10:30+01:60', 'T10:30Zextra',
  ])('rejects malformed timestamp suffix %s', (suffix) => {
    expect(() => parseDate(`2026-12-04${suffix}`)).toThrow('Unsupported date format');
  });

  test('parses CSV headers and separate debit/credit columns', () => {
    const parsed = parseCsv('Date,Description,Debit,Credit\n16/07/2026,Coffee,"4,50",\n17/07/2026,Refund,,2.00');
    expect(parsed.headers).toEqual(['Date', 'Description', 'Debit', 'Credit']);
    const mapping = {
      bookingDateColumn: 'Date',
      descriptionColumn: 'Description',
      dateFormat: 'DD/MM/YYYY' as const,
      amountMode: 'split' as const,
      debitColumn: 'Debit',
      creditColumn: 'Credit',
    };
    expect(parseTransactionRow(parsed.rows[0], mapping, 'EUR')).toMatchObject({
      direction: 'DBIT',
      amount: { amountMinor: 450n, currency: 'EUR' },
    });
    expect(parseTransactionRow(parsed.rows[1], mapping, 'EUR')).toMatchObject({
      direction: 'CRDT',
      amount: { amountMinor: 200n, currency: 'EUR' },
    });
  });

  test('uses the sign in a single amount column', () => {
    const mapping = {
      bookingDateColumn: 'date',
      descriptionColumn: 'description',
      dateFormat: 'YYYY-MM-DD' as const,
      amountMode: 'signed' as const,
      amountColumn: 'amount',
    };
    expect(
      parseTransactionRow({ date: '2026-07-16', description: 'Coffee', amount: '-3.20' }, mapping, 'EUR'),
    ).toMatchObject({ direction: 'DBIT', amount: { amountMinor: 320n } });
  });

  test('creates deterministic SHA-256 dedupe keys from normalized descriptions', async () => {
    const first = await computeDedupeKey({
      bookingDate: '2026-07-16',
      direction: 'DBIT',
      amountMinor: 450n,
      currency: 'EUR',
      description: '  Corner   Café ',
    });
    const second = await computeDedupeKey({
      bookingDate: '2026-07-16',
      direction: 'DBIT',
      amountMinor: 450n,
      currency: 'eur',
      description: 'corner café',
    });
    expect(first).toBe(second);
    expect(first).toMatch(/^csv\|[0-9a-f]{64}$/);
  });

  test('golden vectors prove web and Convex compute identical dedupe keys (including NFKC)', async () => {
    const vectors = [
      {
        input: {
          bookingDate: '2026-07-16',
          direction: 'DBIT' as const,
          amountMinor: 450n,
          currency: 'EUR',
          description: '  Corner   Café ',
        },
        equivalent: {
          bookingDate: '2026-07-16',
          direction: 'DBIT' as const,
          amountMinor: 450n,
          currency: 'eur',
          description: 'corner cafe\u0301', // NFD decomposes to NFKC-equivalent café
        },
      },
      {
        input: {
          bookingDate: '2026-12-01',
          direction: 'CRDT' as const,
          amountMinor: 250000n,
          currency: 'USD',
          description: 'ACME\tCORP  PAYROLL',
        },
        equivalent: {
          bookingDate: '2026-12-01',
          direction: 'CRDT' as const,
          amountMinor: 250000n,
          currency: 'usd',
          description: 'acme corp payroll',
        },
      },
    ];

    const expectedHashes = [
      'csv|054553404f37f4c697a028c493592eb422e1747a05475faa967d03b20e152f66',
      'csv|5388164a5c975f91bfeaa1316c12d7db7087e39e372290e3fad913f1cd688bfb',
    ];
    for (const [idx, vector] of vectors.entries()) {
      const webKey = await computeDedupeKey(vector.input);
      const convexKey = await computeConvexDedupeKey(vector.input);
      const equivKey = await computeConvexDedupeKey(vector.equivalent);
      expect(webKey).toBe(expectedHashes[idx]);
      expect(convexKey).toBe(expectedHashes[idx]);
      expect(equivKey).toBe(expectedHashes[idx]);
    }
  });
});
