// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { buildDemoPlanData } from './demo-plan-data';

const FIXED_DATE = new Date('2026-05-14T10:30:00.000Z');

describe('buildDemoPlanData', () => {
  test('is deterministic for a fixed UTC month and tracks the UTC month of today', () => {
    const first = buildDemoPlanData(FIXED_DATE, 'en');
    const second = buildDemoPlanData(new Date('2026-05-31T23:59:59.000Z'), 'en');
    expect(first).toEqual(second);
    expect(first.period).toBe('2026-05');
    expect(buildDemoPlanData(new Date('2026-12-07T08:00:00.000Z'), 'it').period).toBe('2026-12');
  });

  test('stores all money values as integer bigint minor units in EUR and reconciles totals', () => {
    const data = buildDemoPlanData(FIXED_DATE, 'en');

    const moneyValues = [
      data.income,
      data.readyToAssign,
      data.totals.assigned,
      data.totals.spent,
      data.totals.available,
      ...data.groups.flatMap((group) => group.buckets.flatMap((b) => [b.assigned, b.spent, b.available])),
    ];

    for (const money of moneyValues) {
      expect(typeof money.amountMinor).toBe('bigint');
      expect(money.currency).toBe('EUR');
    }

    const buckets = data.groups.flatMap((group) => group.buckets);
    expect(data.groups.length).toBeGreaterThanOrEqual(3);
    expect(data.groups.length).toBeLessThanOrEqual(4);
    expect(buckets.length).toBeGreaterThanOrEqual(8);

    const assignedSum = buckets.reduce((sum, b) => sum + b.assigned.amountMinor, 0n);
    const spentSum = buckets.reduce((sum, b) => sum + b.spent.amountMinor, 0n);
    const availableSum = buckets.reduce((sum, b) => sum + b.available.amountMinor, 0n);

    expect(data.income.amountMinor).toBe(240_000n);
    expect(data.totals.assigned.amountMinor).toBe(assignedSum);
    expect(data.totals.spent.amountMinor).toBe(spentSum);
    expect(data.totals.available.amountMinor).toBe(availableSum);
    expect(data.readyToAssign.amountMinor).toBe(0n);
    expect(data.income.amountMinor - assignedSum).toBe(data.readyToAssign.amountMinor);
    expect(assignedSum - spentSum).toBe(availableSum);
  });

  test('includes partly spent and nearly spent buckets and localizes names cleanly', () => {
    const en = buildDemoPlanData(FIXED_DATE, 'en');
    const it = buildDemoPlanData(FIXED_DATE, 'it');

    const enBuckets = en.groups.flatMap((g) => g.buckets);
    const partlySpent = enBuckets.filter(
      (b) => b.spent.amountMinor > 0n && b.spent.amountMinor < b.assigned.amountMinor,
    );
    const nearlySpent = enBuckets.filter(
      (b) => b.spent.amountMinor * 100n >= b.assigned.amountMinor * 85n && b.available.amountMinor > 0n,
    );

    expect(partlySpent.length).toBeGreaterThanOrEqual(2);
    expect(nearlySpent.length).toBeGreaterThanOrEqual(1);

    expect(en.groups.map((g) => g.name)).not.toEqual(it.groups.map((g) => g.name));
    expect(enBuckets.map((b) => b.name)).not.toEqual(it.groups.flatMap((g) => g.buckets).map((b) => b.name));
    expect(en.groups.map((g) => g.id)).toEqual(it.groups.map((g) => g.id));
  });
});
