// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { buildDemoDashboardData } from './demo-data';

const FIXED_DATE = new Date('2026-05-14T10:30:00.000Z');

describe('buildDemoDashboardData', () => {
  test('is deterministic for a fixed date and locale', () => {
    const first = buildDemoDashboardData(FIXED_DATE, 'en');
    const second = buildDemoDashboardData(new Date('2026-05-14T22:15:00.000Z'), 'en');

    expect(first).toEqual(second);
    expect(first.period).toBe('2026-05');
  });

  test('stores all money values as integer bigint minor units in EUR', () => {
    const data = buildDemoDashboardData(FIXED_DATE, 'en');

    const moneyValues = [
      ...data.overview.cashTotals.flatMap((total) => [total.available, total.booked]),
      ...data.overview.netWorth.flatMap((nw) =>
        [nw.cash, nw.assets, nw.debts, nw.netWorth].filter((item) => item !== undefined),
      ),
      data.projectedEndBalance,
      ...data.safeToSpend.flatMap((sts) => [
        sts.availableCash,
        sts.committedOutflows,
        sts.moneyBoxFunding,
        sts.expectedIncome,
        sts.safeToSpend,
        sts.safeToSpendWithIncome,
        sts.perDay,
        ...sts.topUpcoming.map((item) => item.amount),
      ]),
      ...data.cashflowSeries.map((point) => point.money),
      ...data.balanceHistory.map((point) => point.money),
      ...data.spendingByCategory.map((item) => item.money),
      ...data.planBuckets.flatMap((bucket) => [bucket.spent, bucket.funded, bucket.remaining]),
      ...data.upcomingPayments.map((payment) => payment.amount),
      ...data.recentTransactions.map((tx) => tx.amount),
    ];

    expect(moneyValues.length).toBeGreaterThan(100);
    for (const money of moneyValues) {
      expect(typeof money.amountMinor).toBe('bigint');
      expect(money.currency).toBe('EUR');
    }
  });

  test('cash-flow projection stays strictly positive, jumps on the 27th salary day, and declines on subsequent bills', () => {
    // Test across multiple days of the month including before, on, and after the 27th, plus year wrap.
    const sampleDates = [
      new Date('2026-05-14T12:00:00.000Z'),
      new Date('2026-05-27T12:00:00.000Z'),
      new Date('2026-12-28T12:00:00.000Z'),
      new Date('2026-02-01T12:00:00.000Z'),
    ];

    for (const today of sampleDates) {
      const data = buildDemoDashboardData(today, 'en');
      expect(data.cashflowSeries.length).toBeGreaterThanOrEqual(6);
      expect(data.firstNegativeDate).toBeUndefined();

      for (const point of data.cashflowSeries) {
        expect(point.money.amountMinor).toBeGreaterThan(0n);
        expect(point.balance).toBeGreaterThan(0);
      }

      const salaryIndex = data.cashflowSeries.findIndex((point, index) => index > 0 && point.date.endsWith('-27'));
      expect(salaryIndex).toBeGreaterThan(0);
      expect(salaryIndex).toBeLessThan(data.cashflowSeries.length - 1);

      const beforeSalary = data.cashflowSeries[salaryIndex - 1].money.amountMinor;
      const onSalary = data.cashflowSeries[salaryIndex].money.amountMinor;
      const afterSalary = data.cashflowSeries[salaryIndex + 1].money.amountMinor;

      expect(onSalary).toBeGreaterThan(beforeSalary);
      expect(afterSalary).toBeLessThan(onSalary);

      const finalPoint = data.cashflowSeries.at(-1);
      expect(finalPoint?.money).toEqual(data.projectedEndBalance);
    }
  });

  test('dates across series and lists are ISO YYYY-MM-DD and sorted', () => {
    const data = buildDemoDashboardData(FIXED_DATE, 'en');
    const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

    const assertAscendingIso = (dates: Array<string>) => {
      expect(dates.length).toBeGreaterThan(0);
      for (const date of dates) {
        expect(date).toMatch(isoDatePattern);
      }
      expect(dates).toEqual(dates.toSorted());
    };

    assertAscendingIso(data.cashflowSeries.map((point) => point.date));
    assertAscendingIso(data.balanceHistory.map((point) => point.date));
    assertAscendingIso(data.upcomingPayments.map((payment) => payment.dueDate));

    expect(data.balanceHistory.length).toBeGreaterThanOrEqual(85);
    expect(data.balanceHistory.length).toBeLessThanOrEqual(95);
    expect(data.balanceHistory.at(-1)?.date).toBe('2026-05-14');

    // Recent transactions are descending (newest first)
    const txDates = data.recentTransactions.map((tx) => tx.bookingDate);
    for (const date of txDates) {
      expect(date).toMatch(isoDatePattern);
    }
    expect(txDates).toEqual(txDates.toSorted((left, right) => right.localeCompare(left)));
  });

  test('provides 6-8 localized categories, consistent plan math, and fictional non-personal names', () => {
    const en = buildDemoDashboardData(FIXED_DATE, 'en');
    const it = buildDemoDashboardData(FIXED_DATE, 'it');

    expect(en.spendingByCategory.length).toBeGreaterThanOrEqual(6);
    expect(en.spendingByCategory.length).toBeLessThanOrEqual(8);
    expect(it.spendingByCategory.length).toBe(en.spendingByCategory.length);
    expect(en.spendingByCategory.map((c) => c.name)).not.toEqual(it.spendingByCategory.map((c) => c.name));

    for (const bucket of en.planBuckets) {
      expect(bucket.remaining.amountMinor).toBe(bucket.funded.amountMinor - bucket.spent.amountMinor);
    }

    // Safe to spend breakdown math stays internally coherent
    const sts = en.safeToSpend[0];
    expect(sts.safeToSpend.amountMinor).toBe(
      sts.availableCash.amountMinor - sts.committedOutflows.amountMinor - sts.moneyBoxFunding.amountMinor,
    );
    expect(sts.safeToSpendWithIncome.amountMinor).toBe(sts.safeToSpend.amountMinor + sts.expectedIncome.amountMinor);

    // Fictional account names and no real-looking personal data (emails, IBANs, phone numbers)
    const accountNames = new Set(en.upcomingPayments.map((item) => item.account?.alias));
    expect(accountNames.has('Demo Checking')).toBe(true);
    expect(accountNames.has('Demo Savings')).toBe(true);

    const serialized = JSON.stringify(en, (_key, value) => (typeof value === 'bigint' ? value.toString() : value));
    expect(serialized).not.toMatch(/[A-Z]{2}\d{2}[A-Z0-9]{11,30}/); // real IBAN pattern
    expect(serialized).not.toMatch(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i); // email addresses
  });
});
