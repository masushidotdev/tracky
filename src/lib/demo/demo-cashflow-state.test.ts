// @vitest-environment node
import { describe, expect, test } from 'vitest';

import {
  DEFAULT_DEMO_CASHFLOW_HORIZON,
  DEMO_CASHFLOW_HORIZONS,
  MAX_CUSTOM_CASHFLOW_EXPENSES,
  MAX_CUSTOM_EXPENSE_NAME_LENGTH,
  MAX_DEMO_EURO_MINOR,
  MAX_DEMO_UNDO_STEPS,
  SCENARIO_CAR_REPAIR_MINOR,
  SCENARIO_NEW_SUBSCRIPTION_MINOR,
  SCENARIO_RENT_INCREASE_MINOR,
  STARTING_DEMO_CASHFLOW_MINOR,
  addUtcDays,
  buildDemoCashflowFixture,
  countCustomCashflowExpenses,
  createInitialDemoCashflowState,
  demoCashflowReducer,
  formatUtcIso,
  parseDemoEuroInput,
  resolveMonthlyDateUtc,
  validateCustomExpenseName,
} from './demo-cashflow-state';

const FIXED_DATE = new Date('2026-05-14T10:30:00.000Z');

function assertProjectionInvariants(state: ReturnType<typeof createInitialDemoCashflowState>) {
  const { projection } = state;

  expect(projection.startingCash.currency).toBe('EUR');
  expect(typeof projection.startingCash.amountMinor).toBe('bigint');
  expect(typeof projection.endBalance.amountMinor).toBe('bigint');
  expect(typeof projection.lowestBalance.amountMinor).toBe('bigint');
  expect(typeof projection.totalInflows.amountMinor).toBe('bigint');
  expect(typeof projection.totalOutflows.amountMinor).toBe('bigint');
  expect(typeof projection.netChange.amountMinor).toBe('bigint');

  // Reconcile running balance and totals strictly in bigint
  let running = projection.startingCash.amountMinor;
  let inflows = 0n;
  let outflows = 0n;

  for (let i = 0; i < projection.events.length; i += 1) {
    const ev = projection.events[i];
    expect(ev.date > projection.startDate).toBe(true);
    expect(ev.date <= projection.endDate).toBe(true);
    if (i > 0) {
      expect(ev.date >= projection.events[i - 1].date).toBe(true);
    }
    if (ev.direction === 'inflow') {
      running += ev.amount.amountMinor;
      inflows += ev.amount.amountMinor;
    } else {
      running -= ev.amount.amountMinor;
      outflows += ev.amount.amountMinor;
    }
    expect(ev.runningBalance.amountMinor).toBe(running);
  }

  expect(projection.totalInflows.amountMinor).toBe(inflows);
  expect(projection.totalOutflows.amountMinor).toBe(outflows);
  expect(projection.netChange.amountMinor).toBe(inflows - outflows);
  expect(projection.endBalance.amountMinor).toBe(running);

  // Daily carried-forward series: exactly horizonDays + 1 UTC days spaced by 86_400_000 ms
  expect(projection.series).toHaveLength(projection.horizonDays + 1);
  expect(projection.series[0].date).toBe(projection.startDate);
  expect(projection.series[0].money.amountMinor).toBe(projection.startingCash.amountMinor);
  expect(projection.series.at(-1)?.date).toBe(projection.endDate);
  expect(projection.series.at(-1)?.money.amountMinor).toBe(running);
  for (let i = 1; i < projection.series.length; i += 1) {
    expect(projection.series[i].timestampMs - projection.series[i - 1].timestampMs).toBe(86_400_000);
  }

  // Reconcile lowest balance and first negative date directly from exact bigint event running balances
  let expectedLowest = projection.startingCash.amountMinor;
  let expectedLowestDate = projection.startDate;
  let expectedFirstNeg: string | undefined = projection.startingCash.amountMinor < 0n ? projection.startDate : undefined;
  for (const ev of projection.events) {
    if (ev.runningBalance.amountMinor < expectedLowest) {
      expectedLowest = ev.runningBalance.amountMinor;
      expectedLowestDate = ev.date;
    }
    if (expectedFirstNeg === undefined && ev.runningBalance.amountMinor < 0n) {
      expectedFirstNeg = ev.date;
    }
  }
  expect(projection.lowestBalance.amountMinor).toBe(expectedLowest);
  expect(projection.lowestBalanceDate).toBe(expectedLowestDate);
  expect(projection.firstNegativeDate).toBe(expectedFirstNeg);

  // Because same-day inflows precede outflows, daily end-of-day series minimum and first negative date match event-level figures
  let seriesLowest = projection.series[0].money.amountMinor;
  let seriesLowestDate = projection.series[0].date;
  let seriesFirstNeg: string | undefined = seriesLowest < 0n ? seriesLowestDate : undefined;
  for (const pt of projection.series) {
    if (pt.money.amountMinor < seriesLowest) {
      seriesLowest = pt.money.amountMinor;
      seriesLowestDate = pt.date;
    }
    if (seriesFirstNeg === undefined && pt.money.amountMinor < 0n) {
      seriesFirstNeg = pt.date;
    }
  }
  expect(seriesLowest).toBe(expectedLowest);
  expect(seriesLowestDate).toBe(expectedLowestDate);
  expect(seriesFirstNeg).toBe(expectedFirstNeg);
}

describe('buildDemoCashflowFixture', () => {
  test('is deterministic for a UTC day regardless of time-of-day and localized in EN/IT', () => {
    const enA = buildDemoCashflowFixture(new Date('2026-05-14T00:01:00.000Z'), 'en');
    const enB = buildDemoCashflowFixture(new Date('2026-05-14T23:59:59.000Z'), 'en');
    const it = buildDemoCashflowFixture(FIXED_DATE, 'it');

    expect(enA).toEqual(enB);
    expect(enA.todayIso).toBe('2026-05-14');
    expect(enA.startingCash).toEqual({ amountMinor: STARTING_DEMO_CASHFLOW_MINOR, currency: 'EUR' });
    expect(enA.defaultHorizonDays).toBe(DEFAULT_DEMO_CASHFLOW_HORIZON);

    expect(it.items).toHaveLength(enA.items.length);
    expect(it.scenarios).toHaveLength(enA.scenarios.length);
    expect(it.items.map((item) => item.name)).not.toEqual(enA.items.map((item) => item.name));
    expect(it.scenarios.map((s) => s.label)).not.toEqual(enA.scenarios.map((s) => s.label));

    // No personal-looking identifiers (emails, real IBANs)
    const serialized = JSON.stringify({ enA, it }, (_k, v) => (typeof v === 'bigint' ? v.toString() : v));
    expect(serialized).not.toMatch(/[A-Z]{2}\d{2}[A-Z0-9]{11,30}/);
    expect(serialized).not.toMatch(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i);
  });

  test('baseline stays strictly positive on every day of the year and leap day; shock goes negative and delayed salary never double-counts', () => {
    const start2026 = new Date('2026-01-01T12:00:00.000Z');
    const datesToTest: Array<Date> = [];
    for (let dayOffset = 0; dayOffset < 365; dayOffset += 1) {
      datesToTest.push(addUtcDays(start2026, dayOffset));
    }
    datesToTest.push(new Date('2028-02-29T12:00:00.000Z'));

    for (const date of datesToTest) {
      const fixture = buildDemoCashflowFixture(date, 'en');
      const base = createInitialDemoCashflowState(fixture);

      for (const horizonDays of DEMO_CASHFLOW_HORIZONS) {
        const atHorizon =
          horizonDays === base.horizonDays ? base : demoCashflowReducer(base, { type: 'setHorizon', horizonDays });
        expect(
          atHorizon.projection.lowestBalance.amountMinor,
          `baseline went non-positive on ${fixture.todayIso} (${horizonDays}d)`,
        ).toBeGreaterThan(0n);
        expect(atHorizon.projection.firstNegativeDate).toBeUndefined();

        const delayed = demoCashflowReducer(atHorizon, { type: 'toggleScenario', scenarioId: 'salary-delay' });
        const baselineSalaryDates = atHorizon.projection.events
          .filter((e) => e.itemId === 'salary')
          .map((e) => e.date);
        const delayedSalaryDates = delayed.projection.events
          .filter((e) => e.itemId === 'salary')
          .map((e) => e.date);
        const expectedDelayedFromBaseline = baselineSalaryDates
          .map((d) => formatUtcIso(addUtcDays(new Date(`${d}T00:00:00.000Z`), 7)))
          .filter((d) => d <= atHorizon.projection.endDate);
        expect(delayedSalaryDates, `delayed salaries mismatch on ${fixture.todayIso} (${horizonDays}d)`).toEqual(
          expectedDelayedFromBaseline,
        );

        if (horizonDays >= 60) {
          const shocked = demoCashflowReducer(
            demoCashflowReducer(atHorizon, { type: 'toggleScenario', scenarioId: 'car-repair' }),
            { type: 'toggleScenario', scenarioId: 'salary-delay' },
          );
          expect(
            shocked.projection.lowestBalance.amountMinor,
            `shocked scenario stayed positive on ${fixture.todayIso} (${horizonDays}d)`,
          ).toBeLessThan(0n);
          expect(shocked.projection.firstNegativeDate).toBeDefined();
        }
      }
    }
  });
});

describe('UTC calendar edge cases (month-end, leap-day, year-boundary)', () => {
  test('resolveMonthlyDateUtc clamps day 31 across Feb (leap & non-leap), 30-day months, and year rollover', () => {
    expect(formatUtcIso(resolveMonthlyDateUtc(2026, 0, 31))).toBe('2026-01-31');
    expect(formatUtcIso(resolveMonthlyDateUtc(2026, 1, 31))).toBe('2026-02-28');
    expect(formatUtcIso(resolveMonthlyDateUtc(2028, 1, 31))).toBe('2028-02-29');
    expect(formatUtcIso(resolveMonthlyDateUtc(2026, 3, 31))).toBe('2026-04-30');
    expect(formatUtcIso(resolveMonthlyDateUtc(2026, 11, 31))).toBe('2026-12-31');
    expect(formatUtcIso(resolveMonthlyDateUtc(2026, 12, 31))).toBe('2027-01-31');
  });

  test('custom monthly expense on day 31 clamps to Feb 28 in 2026 and Feb 29 in leap year 2028', () => {
    const sNonLeap0 = createInitialDemoCashflowState(buildDemoCashflowFixture(new Date('2026-01-15T00:00:00.000Z')));
    const sNonLeap = demoCashflowReducer(
      demoCashflowReducer(sNonLeap0, { type: 'setHorizon', horizonDays: 90 }),
      { type: 'addCustomExpense', name: 'Month-end retainer', amountMinor: 10_000n, dayOfMonth: 31 },
    );
    const nonLeapDates = sNonLeap.projection.events
      .filter((e) => e.name === 'Month-end retainer')
      .map((e) => e.date);
    expect(nonLeapDates).toEqual(['2026-01-31', '2026-02-28', '2026-03-31']);
    assertProjectionInvariants(sNonLeap);

    const sLeap0 = createInitialDemoCashflowState(buildDemoCashflowFixture(new Date('2028-01-15T00:00:00.000Z')));
    const sLeap = demoCashflowReducer(
      demoCashflowReducer(sLeap0, { type: 'setHorizon', horizonDays: 90 }),
      { type: 'addCustomExpense', name: 'Month-end retainer', amountMinor: 10_000n, dayOfMonth: 31 },
    );
    const leapDates = sLeap.projection.events.filter((e) => e.name === 'Month-end retainer').map((e) => e.date);
    expect(leapDates).toEqual(['2028-01-31', '2028-02-29', '2028-03-31']);
    assertProjectionInvariants(sLeap);
  });

  test('handles year boundary (Dec -> Jan) and delayed salary crossing New Year cleanly', () => {
    const s0 = createInitialDemoCashflowState(buildDemoCashflowFixture(new Date('2026-12-20T09:00:00.000Z')));
    const sDelayed = demoCashflowReducer(s0, { type: 'toggleScenario', scenarioId: 'salary-delay' });

    const salaryDates = sDelayed.projection.events.filter((e) => e.itemId === 'salary').map((e) => e.date);
    // 2026-12-27 + 7 days = 2027-01-03; 2027-01-27 + 7 days = 2027-02-03
    expect(salaryDates).toEqual(['2027-01-03', '2027-02-03']);
    assertProjectionInvariants(sDelayed);
  });

  test('handles leap day 2028-02-29 as today accurately', () => {
    const s0 = createInitialDemoCashflowState(buildDemoCashflowFixture(new Date('2028-02-29T18:00:00.000Z')));
    expect(s0.projection.startDate).toBe('2028-02-29');
    expect(s0.projection.endDate).toBe('2028-04-29'); // 60 days from 2028-02-29

    const sRepair = demoCashflowReducer(s0, { type: 'toggleScenario', scenarioId: 'car-repair' });
    const repairEvent = sRepair.projection.events.find((e) => e.itemId === 'scenario-car-repair');
    expect(repairEvent?.date).toBe('2028-03-05');
    assertProjectionInvariants(sRepair);
  });
});

describe('demoCashflowReducer actions', () => {
  test('setHorizon filters events to 30 / 60 / 90 days and ignores no-ops/invalid values', () => {
    const s0 = createInitialDemoCashflowState(buildDemoCashflowFixture(FIXED_DATE, 'en'));
    expect(s0.horizonDays).toBe(60);
    expect(demoCashflowReducer(s0, { type: 'setHorizon', horizonDays: 60 })).toBe(s0);
    expect(demoCashflowReducer(s0, { type: 'setHorizon', horizonDays: 45 as 30 })).toBe(s0);

    const s30 = demoCashflowReducer(s0, { type: 'setHorizon', horizonDays: 30 });
    expect(s30.projection.endDate).toBe('2026-06-13');
    expect(s30.projection.events.length).toBeLessThan(s0.projection.events.length);
    expect(s30.isModified).toBe(true);
    assertProjectionInvariants(s30);

    const s90 = demoCashflowReducer(s30, { type: 'setHorizon', horizonDays: 90 });
    expect(s90.projection.endDate).toBe('2026-08-12');
    expect(s90.projection.events.length).toBeGreaterThan(s0.projection.events.length);
    assertProjectionInvariants(s90);
  });

  test('each scenario mutates the projection accurately and toggling off restores baseline', () => {
    const s0 = createInitialDemoCashflowState(buildDemoCashflowFixture(FIXED_DATE, 'en'));
    assertProjectionInvariants(s0);

    // 1. Unexpected car repair: one-off -€1,650.00 at today + 5 days (2026-05-19)
    const sRepair = demoCashflowReducer(s0, { type: 'toggleScenario', scenarioId: 'car-repair' });
    const repair = sRepair.projection.events.find((e) => e.itemId === 'scenario-car-repair');
    expect(repair).toBeDefined();
    expect(repair?.date).toBe('2026-05-19');
    expect(repair?.amount.amountMinor).toBe(SCENARIO_CAR_REPAIR_MINOR);
    expect(sRepair.projection.endBalance.amountMinor).toBe(
      s0.projection.endBalance.amountMinor - SCENARIO_CAR_REPAIR_MINOR,
    );
    assertProjectionInvariants(sRepair);

    // 2. Salary delayed by 7 days: May 27 -> Jun 3, Jun 27 -> Jul 4
    const sDelay = demoCashflowReducer(s0, { type: 'toggleScenario', scenarioId: 'salary-delay' });
    const delayedDates = sDelay.projection.events.filter((e) => e.itemId === 'salary').map((e) => e.date);
    expect(delayedDates).toEqual(['2026-06-03', '2026-07-04']);
    expect(sDelay.projection.lowestBalance.amountMinor).toBeLessThan(s0.projection.lowestBalance.amountMinor);
    assertProjectionInvariants(sDelay);

    // 3. Rent +€100/month: two rent occurrences in 60 days (Jun 1, Jul 1) -> -€200 total
    const sRent = demoCashflowReducer(s0, { type: 'toggleScenario', scenarioId: 'rent-increase' });
    const rentEvents = sRent.projection.events.filter((e) => e.itemId === 'rent');
    expect(rentEvents).toHaveLength(2);
    for (const ev of rentEvents) {
      expect(ev.amount.amountMinor).toBe(105_000n + SCENARIO_RENT_INCREASE_MINOR);
    }
    expect(sRent.projection.endBalance.amountMinor).toBe(
      s0.projection.endBalance.amountMinor - 2n * SCENARIO_RENT_INCREASE_MINOR,
    );
    assertProjectionInvariants(sRent);

    // 4. New €40/month subscription on day 12: Jun 12 and Jul 12 -> -€80 total
    const sSub = demoCashflowReducer(s0, { type: 'toggleScenario', scenarioId: 'new-subscription' });
    const subEvents = sSub.projection.events.filter((e) => e.itemId === 'scenario-new-subscription');
    expect(subEvents.map((e) => e.date)).toEqual(['2026-06-12', '2026-07-12']);
    expect(sSub.projection.endBalance.amountMinor).toBe(
      s0.projection.endBalance.amountMinor - 2n * SCENARIO_NEW_SUBSCRIPTION_MINOR,
    );
    assertProjectionInvariants(sSub);

    // Toggling off restores exact baseline projection and clears isModified
    const sOff = demoCashflowReducer(sSub, { type: 'toggleScenario', scenarioId: 'new-subscription' });
    expect(sOff.projection).toEqual(s0.projection);
    expect(sOff.isModified).toBe(false);

    // Invalid scenario ID is a no-op
    expect(demoCashflowReducer(s0, { type: 'toggleScenario', scenarioId: 'unknown' as 'car-repair' })).toBe(s0);
  });

  test('toggleItem enables/disables recurring items and skips scenarios tied to disabled items', () => {
    const s0 = createInitialDemoCashflowState(buildDemoCashflowFixture(FIXED_DATE, 'en'));

    // Disabling rent excludes rent events even when rent-increase scenario is active
    const sNoRent = demoCashflowReducer(
      demoCashflowReducer(s0, { type: 'toggleItem', itemId: 'rent' }),
      { type: 'toggleScenario', scenarioId: 'rent-increase' },
    );
    expect(sNoRent.projection.events.filter((e) => e.itemId === 'rent')).toHaveLength(0);
    assertProjectionInvariants(sNoRent);

    // Disabling salary causes negative projection over 60 days
    const sNoSalary = demoCashflowReducer(s0, { type: 'toggleItem', itemId: 'salary' });
    expect(sNoSalary.projection.events.filter((e) => e.itemId === 'salary')).toHaveLength(0);
    expect(sNoSalary.projection.lowestBalance.amountMinor).toBeLessThan(0n);
    expect(sNoSalary.projection.firstNegativeDate).toBeDefined();
    assertProjectionInvariants(sNoSalary);

    // Disabling every item leaves empty events and a flat daily series spanning the horizon
    let sAllOff = s0;
    for (const item of s0.items) {
      sAllOff = demoCashflowReducer(sAllOff, { type: 'toggleItem', itemId: item.id });
    }
    expect(sAllOff.projection.events).toEqual([]);
    expect(sAllOff.projection.series).toHaveLength(61);
    expect(sAllOff.projection.series.every((point) => point.money.amountMinor === STARTING_DEMO_CASHFLOW_MINOR)).toBe(
      true,
    );
    expect(sAllOff.projection.endBalance.amountMinor).toBe(STARTING_DEMO_CASHFLOW_MINOR);
    expect(sAllOff.projection.lowestBalance.amountMinor).toBe(STARTING_DEMO_CASHFLOW_MINOR);
    assertProjectionInvariants(sAllOff);

    // Unknown item is a no-op
    expect(demoCashflowReducer(s0, { type: 'toggleItem', itemId: 'missing' })).toBe(s0);
  });

  test('setItemAmount works with EN/IT parsed bigint amounts, clamps bounds, and stays exact on cents', () => {
    const s0 = createInitialDemoCashflowState(buildDemoCashflowFixture(FIXED_DATE, 'en'));

    const parsedEn = parseDemoEuroInput('1,234.56');
    const parsedIt = parseDemoEuroInput('1.234,56');
    expect(parsedEn).toBe(123_456n);
    expect(parsedIt).toBe(123_456n);

    // Classic float trap check: 0.10 + 0.20 === 0.30 exact in bigint
    const tenCents = parseDemoEuroInput('0.10')!;
    const twentyCents = parseDemoEuroInput('0,20')!;
    expect(tenCents + twentyCents).toBe(30n);

    const s1 = demoCashflowReducer(s0, { type: 'setItemAmount', itemId: 'groceries', amountMinor: parsedEn! });
    const groceriesEvents = s1.projection.events.filter((e) => e.itemId === 'groceries');
    expect(groceriesEvents.length).toBeGreaterThan(0);
    for (const ev of groceriesEvents) {
      expect(ev.amount.amountMinor).toBe(123_456n);
    }
    assertProjectionInvariants(s1);

    // Clamping negative to 0n (effectively excludes zero-amount item) and > MAX to MAX
    const sZero = demoCashflowReducer(s1, { type: 'setItemAmount', itemId: 'groceries', amountMinor: -500n });
    expect(sZero.items.find((i) => i.id === 'groceries')?.amountMinor).toBe(0n);
    expect(sZero.projection.events.filter((e) => e.itemId === 'groceries')).toHaveLength(0);

    const sMax = demoCashflowReducer(sZero, {
      type: 'setItemAmount',
      itemId: 'groceries',
      amountMinor: MAX_DEMO_EURO_MINOR + 1_000n,
    });
    expect(sMax.items.find((i) => i.id === 'groceries')?.amountMinor).toBe(MAX_DEMO_EURO_MINOR);

    // No-op for unchanged value or unknown item
    expect(demoCashflowReducer(sMax, { type: 'setItemAmount', itemId: 'groceries', amountMinor: MAX_DEMO_EURO_MINOR })).toBe(
      sMax,
    );
    expect(demoCashflowReducer(sMax, { type: 'setItemAmount', itemId: 'missing', amountMinor: 5_000n })).toBe(sMax);
  });

  test('addCustomExpense and removeCustomExpense validate inputs, enforce max 10 limit, and protect built-in items', () => {
    const s0 = createInitialDemoCashflowState(buildDemoCashflowFixture(FIXED_DATE, 'en'));

    // Name validation helper
    expect(validateCustomExpenseName('')).toEqual({ ok: false, reason: 'empty' });
    expect(validateCustomExpenseName('   \n\t  ')).toEqual({ ok: false, reason: 'empty' });
    expect(validateCustomExpenseName('A'.repeat(MAX_CUSTOM_EXPENSE_NAME_LENGTH + 1))).toEqual({
      ok: false,
      reason: 'too_long',
    });
    expect(validateCustomExpenseName('  Gym\t\nmembership  ')).toEqual({ ok: true, value: 'Gym membership' });

    // Invalid custom adds are no-ops
    expect(demoCashflowReducer(s0, { type: 'addCustomExpense', name: '   ', amountMinor: 5_000n })).toBe(s0);
    expect(
      demoCashflowReducer(s0, {
        type: 'addCustomExpense',
        name: 'X'.repeat(MAX_CUSTOM_EXPENSE_NAME_LENGTH + 1),
        amountMinor: 5_000n,
      }),
    ).toBe(s0);
    expect(demoCashflowReducer(s0, { type: 'addCustomExpense', name: 'Zero', amountMinor: 0n })).toBe(s0);
    expect(demoCashflowReducer(s0, { type: 'addCustomExpense', name: 'Neg', amountMinor: -100n })).toBe(s0);
    expect(
      demoCashflowReducer(s0, { type: 'addCustomExpense', name: 'TooBig', amountMinor: MAX_DEMO_EURO_MINOR + 1n }),
    ).toBe(s0);

    // Add up to MAX_CUSTOM_CASHFLOW_EXPENSES (10)
    let state = s0;
    for (let i = 1; i <= MAX_CUSTOM_CASHFLOW_EXPENSES; i += 1) {
      state = demoCashflowReducer(state, {
        type: 'addCustomExpense',
        name: `Custom #${i}`,
        amountMinor: BigInt(i) * 1_000n,
      });
    }
    expect(countCustomCashflowExpenses(state.items)).toBe(MAX_CUSTOM_CASHFLOW_EXPENSES);
    assertProjectionInvariants(state);

    // 11th custom expense is rejected (no-op)
    expect(
      demoCashflowReducer(state, { type: 'addCustomExpense', name: 'Custom #11', amountMinor: 1_000n }),
    ).toBe(state);

    // Built-in items cannot be removed
    expect(demoCashflowReducer(state, { type: 'removeCustomExpense', itemId: 'rent' })).toBe(state);
    expect(demoCashflowReducer(state, { type: 'removeCustomExpense', itemId: 'nonexistent' })).toBe(state);

    // Removing one custom expense frees a slot
    const removed = demoCashflowReducer(state, { type: 'removeCustomExpense', itemId: 'custom-expense-1' });
    expect(countCustomCashflowExpenses(removed.items)).toBe(MAX_CUSTOM_CASHFLOW_EXPENSES - 1);
    expect(removed.items.find((i) => i.id === 'custom-expense-1')).toBeUndefined();

    const readded = demoCashflowReducer(removed, {
      type: 'addCustomExpense',
      name: 'Replacement',
      amountMinor: 2_500n,
    });
    expect(countCustomCashflowExpenses(readded.items)).toBe(MAX_CUSTOM_CASHFLOW_EXPENSES);
    expect(readded.items.at(-1)?.id).toBe('custom-expense-11');
    assertProjectionInvariants(readded);
  });

  test('bounds undo history at MAX_DEMO_UNDO_STEPS and reset restores initial cleanly', () => {
    let state = createInitialDemoCashflowState(buildDemoCashflowFixture(FIXED_DATE, 'en'));
    const totalEdits = MAX_DEMO_UNDO_STEPS + 12;

    for (let i = 1; i <= totalEdits; i += 1) {
      state = demoCashflowReducer(state, {
        type: 'setItemAmount',
        itemId: 'groceries',
        amountMinor: BigInt(i) * 500n,
      });
    }

    expect(state.history).toHaveLength(MAX_DEMO_UNDO_STEPS);
    expect(state.isModified).toBe(true);

    for (let i = 0; i < MAX_DEMO_UNDO_STEPS; i += 1) {
      state = demoCashflowReducer(state, { type: 'undo' });
    }

    expect(state.history).toHaveLength(0);
    expect(state.isModified).toBe(true);
    expect(demoCashflowReducer(state, { type: 'undo' })).toBe(state);

    const resetState = demoCashflowReducer(state, { type: 'reset' });
    expect(resetState.isModified).toBe(false);
    expect(resetState.history).toHaveLength(0);
    expect(resetState.projection).toEqual(createInitialDemoCashflowState(state.fixture).projection);
    expect(demoCashflowReducer(resetState, { type: 'reset' })).toBe(resetState);
    assertProjectionInvariants(resetState);
  });
});

describe('Review regression tests (exact boundaries, scenarios, delayed salary, daily series, custom validation)', () => {
  test('cent boundaries -0.01 / 0.00 / +0.01 on 2026-01-31 (30-day horizon)', () => {
    const base30 = demoCashflowReducer(
      createInitialDemoCashflowState(buildDemoCashflowFixture(new Date('2026-01-31T00:00:00.000Z'), 'en')),
      { type: 'setHorizon', horizonDays: 30 },
    );

    const plusOneCent = demoCashflowReducer(base30, {
      type: 'addCustomExpense',
      name: 'Boundary expense',
      amountMinor: 23_499n,
    });
    expect(plusOneCent.projection.lowestBalance.amountMinor).toBe(1n);
    expect(plusOneCent.projection.lowestBalanceDate).toBe('2026-02-21');
    expect(plusOneCent.projection.firstNegativeDate).toBeUndefined();

    const exactZero = demoCashflowReducer(base30, {
      type: 'addCustomExpense',
      name: 'Boundary expense',
      amountMinor: 23_500n,
    });
    expect(exactZero.projection.lowestBalance.amountMinor).toBe(0n);
    expect(exactZero.projection.lowestBalanceDate).toBe('2026-02-21');
    expect(exactZero.projection.firstNegativeDate).toBeUndefined();

    const minusOneCent = demoCashflowReducer(base30, {
      type: 'addCustomExpense',
      name: 'Boundary expense',
      amountMinor: 23_501n,
    });
    expect(minusOneCent.projection.lowestBalance.amountMinor).toBe(-1n);
    expect(minusOneCent.projection.lowestBalanceDate).toBe('2026-02-21');
    expect(minusOneCent.projection.firstNegativeDate).toBe('2026-02-21');
  });

  test('rent-increase is not clamped at max editable rent, applies to €0.00 enabled rent, and never re-adds disabled rent', () => {
    const s0 = createInitialDemoCashflowState(buildDemoCashflowFixture(FIXED_DATE, 'en'));

    // Max editable rent (€999,999.99) + €100.00 scenario = €1,000,099.99 (unclamped)
    const sMaxRent = demoCashflowReducer(
      demoCashflowReducer(s0, { type: 'setItemAmount', itemId: 'rent', amountMinor: MAX_DEMO_EURO_MINOR }),
      { type: 'toggleScenario', scenarioId: 'rent-increase' },
    );
    const maxRentEvents = sMaxRent.projection.events.filter((e) => e.itemId === 'rent');
    expect(maxRentEvents).toHaveLength(2);
    expect(maxRentEvents.map((e) => e.amount.amountMinor)).toEqual([
      MAX_DEMO_EURO_MINOR + SCENARIO_RENT_INCREASE_MINOR,
      MAX_DEMO_EURO_MINOR + SCENARIO_RENT_INCREASE_MINOR,
    ]);
    expect(maxRentEvents.map((e) => e.name)).toEqual(['Apartment rent (+€100)', 'Apartment rent (+€100)']);
    assertProjectionInvariants(sMaxRent);

    // Base rent edited to €0.00 (still enabled): without scenario -> skipped; with rent-increase -> €100.00
    const sZeroRent = demoCashflowReducer(s0, { type: 'setItemAmount', itemId: 'rent', amountMinor: 0n });
    expect(sZeroRent.projection.events.filter((e) => e.itemId === 'rent')).toHaveLength(0);

    const sZeroRentIncreased = demoCashflowReducer(sZeroRent, {
      type: 'toggleScenario',
      scenarioId: 'rent-increase',
    });
    const zeroRentEvents = sZeroRentIncreased.projection.events.filter((e) => e.itemId === 'rent');
    expect(zeroRentEvents).toHaveLength(2);
    expect(zeroRentEvents.map((e) => e.amount.amountMinor)).toEqual([
      SCENARIO_RENT_INCREASE_MINOR,
      SCENARIO_RENT_INCREASE_MINOR,
    ]);
    expect(zeroRentEvents.map((e) => e.name)).toEqual(['Apartment rent (+€100)', 'Apartment rent (+€100)']);
    assertProjectionInvariants(sZeroRentIncreased);

    // Disabled €0.00 rent with rent-increase active -> never re-added
    const sDisabledZeroRent = demoCashflowReducer(sZeroRentIncreased, { type: 'toggleItem', itemId: 'rent' });
    expect(sDisabledZeroRent.projection.events.filter((e) => e.itemId === 'rent')).toHaveLength(0);
    assertProjectionInvariants(sDisabledZeroRent);
  });

  test('delayed salary only shifts salaries with original base date > today and never double-counts past/today salaries', () => {
    const cases: Array<{
      today: string;
      horizonDays: 30 | 60 | 90;
      expectedEndDate: string;
      expectedBaseline: Array<string>;
      expectedDelayed: Array<string>;
      forbiddenDelayedDates?: Array<string>;
    }> = [
      // Original Dec 27 salary is strictly after Dec 26 -> shifted across New Year to Jan 3
      {
        today: '2026-12-26',
        horizonDays: 60,
        expectedEndDate: '2027-02-24',
        expectedBaseline: ['2026-12-27', '2027-01-27'],
        expectedDelayed: ['2027-01-03', '2027-02-03'],
      },
      // Original Dec 27 salary is on today (already received) -> never delayed to Jan 3
      {
        today: '2026-12-27',
        horizonDays: 60,
        expectedEndDate: '2027-02-25',
        expectedBaseline: ['2027-01-27'],
        expectedDelayed: ['2027-02-03'],
        forbiddenDelayedDates: ['2027-01-03'],
      },
      // Reproduction case: Dec 28 (60d & 90d) — Dec 27 already received, must NOT emit 2027-01-03
      {
        today: '2026-12-28',
        horizonDays: 60,
        expectedEndDate: '2027-02-26',
        expectedBaseline: ['2027-01-27'],
        expectedDelayed: ['2027-02-03'],
        forbiddenDelayedDates: ['2027-01-03'],
      },
      {
        today: '2026-12-28',
        horizonDays: 90,
        expectedEndDate: '2027-03-28',
        expectedBaseline: ['2027-01-27', '2027-02-27', '2027-03-27'],
        // 2027-03-27 + 7d = 2027-04-03 > 2027-03-28 (beyond horizon end)
        expectedDelayed: ['2027-02-03', '2027-03-06'],
        forbiddenDelayedDates: ['2027-01-03'],
      },
      // Dec 30 (60d & 90d) — Dec 27 already received; last baseline salary shifts past horizon end
      {
        today: '2026-12-30',
        horizonDays: 60,
        expectedEndDate: '2027-02-28',
        expectedBaseline: ['2027-01-27', '2027-02-27'],
        // 2027-02-27 + 7d = 2027-03-06 > 2027-02-28
        expectedDelayed: ['2027-02-03'],
        forbiddenDelayedDates: ['2027-01-03'],
      },
      {
        today: '2026-12-30',
        horizonDays: 90,
        expectedEndDate: '2027-03-30',
        expectedBaseline: ['2027-01-27', '2027-02-27', '2027-03-27'],
        // 2027-03-27 + 7d = 2027-04-03 > 2027-03-30
        expectedDelayed: ['2027-02-03', '2027-03-06'],
        forbiddenDelayedDates: ['2027-01-03'],
      },
      // Jan 2 (60d & 90d) — Dec 27 already received; must NOT emit 2027-01-03
      {
        today: '2027-01-02',
        horizonDays: 60,
        expectedEndDate: '2027-03-03',
        expectedBaseline: ['2027-01-27', '2027-02-27'],
        // 2027-02-27 + 7d = 2027-03-06 > 2027-03-03
        expectedDelayed: ['2027-02-03'],
        forbiddenDelayedDates: ['2027-01-03'],
      },
      {
        today: '2027-01-02',
        horizonDays: 90,
        expectedEndDate: '2027-04-02',
        expectedBaseline: ['2027-01-27', '2027-02-27', '2027-03-27'],
        // 2027-03-27 + 7d = 2027-04-03 > 2027-04-02
        expectedDelayed: ['2027-02-03', '2027-03-06'],
        forbiddenDelayedDates: ['2027-01-03'],
      },
      // Non-year month boundary: Feb 28 & Mar 5 (Feb 27 already received, must NOT emit 2026-03-06)
      {
        today: '2026-02-28',
        horizonDays: 60,
        expectedEndDate: '2026-04-29',
        expectedBaseline: ['2026-03-27', '2026-04-27'],
        // 2026-04-27 + 7d = 2026-05-04 > 2026-04-29
        expectedDelayed: ['2026-04-03'],
        forbiddenDelayedDates: ['2026-03-06'],
      },
      {
        today: '2026-03-05',
        horizonDays: 60,
        expectedEndDate: '2026-05-04',
        expectedBaseline: ['2026-03-27', '2026-04-27'],
        // 2026-03-27 -> 2026-04-03, 2026-04-27 -> 2026-05-04 (exact horizon end)
        expectedDelayed: ['2026-04-03', '2026-05-04'],
        forbiddenDelayedDates: ['2026-03-06'],
      },
    ];

    for (const c of cases) {
      const base = createInitialDemoCashflowState(buildDemoCashflowFixture(new Date(`${c.today}T00:00:00.000Z`), 'en'));
      const sized =
        c.horizonDays === base.horizonDays ? base : demoCashflowReducer(base, { type: 'setHorizon', horizonDays: c.horizonDays });
      const delayed = demoCashflowReducer(sized, { type: 'toggleScenario', scenarioId: 'salary-delay' });

      expect(sized.projection.endDate, `endDate for ${c.today} (${c.horizonDays}d)`).toBe(c.expectedEndDate);

      const baselineSalaries = sized.projection.events.filter((e) => e.itemId === 'salary').map((e) => e.date);
      const delayedSalaries = delayed.projection.events.filter((e) => e.itemId === 'salary').map((e) => e.date);

      expect(baselineSalaries, `baseline salaries for ${c.today} (${c.horizonDays}d)`).toEqual(c.expectedBaseline);
      expect(delayedSalaries, `delayed salaries for ${c.today} (${c.horizonDays}d)`).toEqual(c.expectedDelayed);
      expect(delayedSalaries.length).toBeLessThanOrEqual(baselineSalaries.length);

      for (const forbidden of c.forbiddenDelayedDates ?? []) {
        expect(delayedSalaries, `forbidden delayed salary ${forbidden} on ${c.today} (${c.horizonDays}d)`).not.toContain(
          forbidden,
        );
      }

      assertProjectionInvariants(sized);
      assertProjectionInvariants(delayed);
    }

    // Clamped day-31 custom item across Feb/Mar boundary
    const feb28 = demoCashflowReducer(
      createInitialDemoCashflowState(buildDemoCashflowFixture(new Date('2026-02-28T00:00:00.000Z'), 'en')),
      { type: 'addCustomExpense', name: 'Month-end fee', amountMinor: 5_000n, dayOfMonth: 31 },
    );
    expect(feb28.projection.events.filter((e) => e.name === 'Month-end fee').map((e) => e.date)).toEqual([
      '2026-03-31',
    ]);

    const mar01 = demoCashflowReducer(
      demoCashflowReducer(
        createInitialDemoCashflowState(buildDemoCashflowFixture(new Date('2026-03-01T00:00:00.000Z'), 'en')),
        { type: 'setHorizon', horizonDays: 30 },
      ),
      { type: 'addCustomExpense', name: 'Month-end fee', amountMinor: 5_000n, dayOfMonth: 31 },
    );
    expect(mar01.projection.events.filter((e) => e.name === 'Month-end fee').map((e) => e.date)).toEqual([
      '2026-03-31',
    ]);
  });

  test('delayed salary landing exactly on horizon end is included and one day beyond is excluded', () => {
    // 2026-05-04 + 30d = 2026-06-03; May 27 + 7d = 2026-06-03 (exact horizon end -> included)
    const onEndBase = demoCashflowReducer(
      createInitialDemoCashflowState(buildDemoCashflowFixture(new Date('2026-05-04T00:00:00.000Z'), 'en')),
      { type: 'setHorizon', horizonDays: 30 },
    );
    const onEnd = demoCashflowReducer(onEndBase, { type: 'toggleScenario', scenarioId: 'salary-delay' });
    expect(onEnd.projection.endDate).toBe('2026-06-03');
    expect(onEndBase.projection.events.filter((e) => e.itemId === 'salary').map((e) => e.date)).toEqual(['2026-05-27']);
    expect(onEnd.projection.events.filter((e) => e.itemId === 'salary').map((e) => e.date)).toEqual(['2026-06-03']);
    assertProjectionInvariants(onEnd);

    // 2026-05-03 + 30d = 2026-06-02; Apr 27 <= May 3 (already received, NOT delayed to May 4),
    // and May 27 + 7d = 2026-06-03 (1 day beyond horizon end -> excluded)
    const beyondEndBase = demoCashflowReducer(
      createInitialDemoCashflowState(buildDemoCashflowFixture(new Date('2026-05-03T00:00:00.000Z'), 'en')),
      { type: 'setHorizon', horizonDays: 30 },
    );
    const beyondEnd = demoCashflowReducer(beyondEndBase, { type: 'toggleScenario', scenarioId: 'salary-delay' });
    expect(beyondEnd.projection.endDate).toBe('2026-06-02');
    expect(beyondEndBase.projection.events.filter((e) => e.itemId === 'salary').map((e) => e.date)).toEqual([
      '2026-05-27',
    ]);
    expect(beyondEnd.projection.events.filter((e) => e.itemId === 'salary').map((e) => e.date)).toEqual([]);
    assertProjectionInvariants(beyondEnd);
  });

  test('fixed-date schedule has independently verified event dates, exact running balances, daily series, and same-day inflow-before-outflow order', () => {
    const base30 = demoCashflowReducer(
      createInitialDemoCashflowState(buildDemoCashflowFixture(new Date('2026-05-14T00:00:00.000Z'), 'en')),
      { type: 'setHorizon', horizonDays: 30 },
    );

    // Add a custom expense on day 27 (same date as monthly salary) to verify inflow-before-outflow ordering
    const withSameDayExpense = demoCashflowReducer(base30, {
      type: 'addCustomExpense',
      name: 'Payday savings sweep',
      amountMinor: 10_000n,
      dayOfMonth: 27,
    });

    const expectedEvents = [
      { date: '2026-05-15', itemId: 'transport', runningMinor: 231_000n },
      { date: '2026-05-18', itemId: 'subscriptions', runningMinor: 225_500n },
      { date: '2026-05-21', itemId: 'card-statement', runningMinor: 193_500n },
      { date: '2026-05-27', itemId: 'salary', runningMinor: 433_500n },
      { date: '2026-05-27', itemId: 'custom-expense-1', runningMinor: 423_500n },
      { date: '2026-06-01', itemId: 'rent', runningMinor: 318_500n },
      { date: '2026-06-04', itemId: 'utilities', runningMinor: 302_000n },
      { date: '2026-06-07', itemId: 'groceries', runningMinor: 260_000n },
      { date: '2026-06-11', itemId: 'internet', runningMinor: 253_500n },
    ];

    expect(
      withSameDayExpense.projection.events.map((e) => ({
        date: e.date,
        itemId: e.itemId,
        runningMinor: e.runningBalance.amountMinor,
      })),
    ).toEqual(expectedEvents);

    // Daily carried-forward series checks
    const { series } = withSameDayExpense.projection;
    expect(series).toHaveLength(31); // May 14 .. Jun 13 inclusive
    const byDate = new Map(series.map((p) => [p.date, p]));
    expect(byDate.get('2026-05-14')?.money.amountMinor).toBe(245_000n);
    expect(byDate.get('2026-05-15')?.money.amountMinor).toBe(231_000n);
    expect(byDate.get('2026-05-16')?.money.amountMinor).toBe(231_000n); // carried forward
    expect(byDate.get('2026-05-17')?.money.amountMinor).toBe(231_000n); // carried forward
    expect(byDate.get('2026-05-18')?.money.amountMinor).toBe(225_500n);
    expect(byDate.get('2026-05-26')?.money.amountMinor).toBe(193_500n); // carried forward before payday
    expect(byDate.get('2026-05-27')?.money.amountMinor).toBe(423_500n); // end-of-day after inflow + outflow
    expect(byDate.get('2026-06-13')?.money.amountMinor).toBe(253_500n); // end of 30d horizon
    expect(byDate.get('2026-05-15')!.timestampMs - byDate.get('2026-05-14')!.timestampMs).toBe(86_400_000);
    expect(withSameDayExpense.projection.lowestBalance.amountMinor).toBe(193_500n);
    expect(withSameDayExpense.projection.lowestBalanceDate).toBe('2026-05-21');
    expect(withSameDayExpense.projection.endBalance.amountMinor).toBe(253_500n);
  });

  test('setItemAmount rejects €0.00 and negative values for custom expenses while allowing €0.00 for sample items', () => {
    const s0 = createInitialDemoCashflowState(buildDemoCashflowFixture(FIXED_DATE, 'en'));
    const s1 = demoCashflowReducer(s0, {
      type: 'addCustomExpense',
      name: 'Gym',
      amountMinor: 4_500n,
    });

    expect(demoCashflowReducer(s1, { type: 'setItemAmount', itemId: 'custom-expense-1', amountMinor: 0n })).toBe(s1);
    expect(demoCashflowReducer(s1, { type: 'setItemAmount', itemId: 'custom-expense-1', amountMinor: -500n })).toBe(s1);
    expect(s1.items.find((i) => i.id === 'custom-expense-1')?.amountMinor).toBe(4_500n);

    // Positive edits on custom expense succeed and still cap at MAX_DEMO_EURO_MINOR
    const sUpdated = demoCashflowReducer(s1, {
      type: 'setItemAmount',
      itemId: 'custom-expense-1',
      amountMinor: 6_000n,
    });
    expect(sUpdated.items.find((i) => i.id === 'custom-expense-1')?.amountMinor).toBe(6_000n);

    // Built-in sample item still allows €0.00
    const sSampleZero = demoCashflowReducer(sUpdated, {
      type: 'setItemAmount',
      itemId: 'groceries',
      amountMinor: 0n,
    });
    expect(sSampleZero.items.find((i) => i.id === 'groceries')?.amountMinor).toBe(0n);
  });

  test('custom removal + undo restores item and allocates non-colliding subsequent custom IDs', () => {
    const s0 = createInitialDemoCashflowState(buildDemoCashflowFixture(FIXED_DATE, 'en'));
    const s1 = demoCashflowReducer(s0, { type: 'addCustomExpense', name: 'Gym', amountMinor: 4_000n });
    const s2 = demoCashflowReducer(s1, { type: 'addCustomExpense', name: 'Music', amountMinor: 5_000n });
    expect(s2.items.filter((i) => i.isCustom).map((i) => i.id)).toEqual(['custom-expense-1', 'custom-expense-2']);

    const sRemoved = demoCashflowReducer(s2, { type: 'removeCustomExpense', itemId: 'custom-expense-1' });
    expect(sRemoved.items.filter((i) => i.isCustom).map((i) => i.id)).toEqual(['custom-expense-2']);

    const sUndone = demoCashflowReducer(sRemoved, { type: 'undo' });
    expect(sUndone.items.filter((i) => i.isCustom).map((i) => i.id)).toEqual(['custom-expense-1', 'custom-expense-2']);

    const sThird = demoCashflowReducer(sUndone, { type: 'addCustomExpense', name: 'Yoga', amountMinor: 3_000n });
    expect(sThird.items.filter((i) => i.isCustom).map((i) => i.id)).toEqual([
      'custom-expense-1',
      'custom-expense-2',
      'custom-expense-3',
    ]);
    assertProjectionInvariants(sThird);
  });

  test('reset clears undo history even when visible state already matches initial sample', () => {
    const s0 = createInitialDemoCashflowState(buildDemoCashflowFixture(FIXED_DATE, 'en'));
    const sAdded = demoCashflowReducer(s0, { type: 'addCustomExpense', name: 'PrivateFoo', amountMinor: 4_500n });
    const sRemoved = demoCashflowReducer(sAdded, { type: 'removeCustomExpense', itemId: 'custom-expense-1' });

    expect(sRemoved.isModified).toBe(false);
    expect(sRemoved.history).toHaveLength(2);

    const sReset = demoCashflowReducer(sRemoved, { type: 'reset' });
    expect(sReset.isModified).toBe(false);
    expect(sReset.history).toHaveLength(0);
    expect(sReset.nextCustomId).toBe(1);
    expect(demoCashflowReducer(sReset, { type: 'undo' })).toBe(sReset);
  });
});
