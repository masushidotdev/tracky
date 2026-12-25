// @vitest-environment node
import { describe, expect, test } from 'vitest';

import { buildDemoPlanData } from './demo-plan-data';
import {
  DEMO_BONUS_INCOME_MINOR,
  DEMO_NUDGE_STEP_MINOR,
  MAX_DEMO_EURO_MINOR,
  MAX_DEMO_UNDO_STEPS,
  computeDemoPlanGroupTotals,
  createInitialDemoPlanState,
  demoPlanReducer,
  formatDemoEuroInput,
  parseDemoEuroInput,
} from './demo-plan-state';

const FIXED_DATE = new Date('2026-05-14T10:30:00.000Z');

describe('parseDemoEuroInput', () => {
  test('parses plain integers, EN decimals, and EN thousands formats', () => {
    expect(parseDemoEuroInput('0')).toBe(0n);
    expect(parseDemoEuroInput('0.0')).toBe(0n);
    expect(parseDemoEuroInput('0.00')).toBe(0n);
    expect(parseDemoEuroInput('420')).toBe(42_000n);
    expect(parseDemoEuroInput('125.5')).toBe(12_550n);
    expect(parseDemoEuroInput('125.50')).toBe(12_550n);
    expect(parseDemoEuroInput('1250.05')).toBe(125_005n);
    expect(parseDemoEuroInput('1,250.50')).toBe(125_050n);
    expect(parseDemoEuroInput('1,250.5')).toBe(125_050n);
    expect(parseDemoEuroInput('12,345.67')).toBe(1_234_567n);
    expect(parseDemoEuroInput('999,999.99')).toBe(MAX_DEMO_EURO_MINOR);
    expect(parseDemoEuroInput('999999.99')).toBe(MAX_DEMO_EURO_MINOR);
    expect(parseDemoEuroInput('999999')).toBe(99_999_900n);
  });

  test('parses IT decimals and IT thousands formats', () => {
    expect(parseDemoEuroInput('0,0')).toBe(0n);
    expect(parseDemoEuroInput('0,00')).toBe(0n);
    expect(parseDemoEuroInput('125,5')).toBe(12_550n);
    expect(parseDemoEuroInput('125,50')).toBe(12_550n);
    expect(parseDemoEuroInput('1250,05')).toBe(125_005n);
    expect(parseDemoEuroInput('1.250,50')).toBe(125_050n);
    expect(parseDemoEuroInput('1.250,5')).toBe(125_050n);
    expect(parseDemoEuroInput('12.345,67')).toBe(1_234_567n);
    expect(parseDemoEuroInput('999.999,99')).toBe(MAX_DEMO_EURO_MINOR);
  });

  test('accepts optional leading or trailing € symbol and surrounding spaces', () => {
    expect(parseDemoEuroInput('€420')).toBe(42_000n);
    expect(parseDemoEuroInput('€ 125.50')).toBe(12_550n);
    expect(parseDemoEuroInput('  € 1,250.50  ')).toBe(125_050n);
    expect(parseDemoEuroInput('125,50 €')).toBe(12_550n);
    expect(parseDemoEuroInput('1.250,50\u00a0€')).toBe(125_050n);
    expect(parseDemoEuroInput('420€')).toBe(42_000n);
  });

  test('rejects negatives, >2 decimals, malformed separators, non-numeric strings, and out-of-range values', () => {
    const invalidInputs = [
      '',
      '   ',
      '€',
      '€10€',
      '€€10',
      '-1',
      '-0.01',
      '-125,50',
      '-€10',
      '€-10',
      '+10',
      'NaN',
      'Infinity',
      'abc',
      '1e2',
      '12.345',
      '12,345',
      '0.123',
      '0,123',
      '1,250.505',
      '1.250,505',
      '.',
      ',',
      '12.',
      '12,',
      '.50',
      ',50',
      '1..20',
      '1,,20',
      '12,34.50',
      '12.34,50',
      '1,250.,50',
      '0,250.50',
      '0.250,50',
      '1.250.50',
      '1,250,50',
      '1 250.50',
      '1000000',
      '1000000.00',
      '1,000,000.00',
      '1.000.000,00',
      '999999.999',
    ];

    for (const raw of invalidInputs) {
      expect(parseDemoEuroInput(raw), `expected "${raw}" to be rejected`).toBeNull();
    }
  });

  test('rejects excessively long numeric strings immediately without expensive parsing', () => {
    expect(parseDemoEuroInput('9'.repeat(100_000))).toBeNull();
    expect(parseDemoEuroInput(`1,${'000,'.repeat(25_000)}000.00`)).toBeNull();
  });
});

describe('formatDemoEuroInput', () => {
  test('formats minor units using exact bigint math and locale decimal separator', () => {
    expect(formatDemoEuroInput(0n, 'en')).toBe('0.00');
    expect(formatDemoEuroInput(0n, 'it')).toBe('0,00');
    expect(formatDemoEuroInput(5n, 'en')).toBe('0.05');
    expect(formatDemoEuroInput(5n, 'it')).toBe('0,05');
    expect(formatDemoEuroInput(42_000n, 'en')).toBe('420.00');
    expect(formatDemoEuroInput(42_000n, 'it')).toBe('420,00');
    expect(formatDemoEuroInput(125_050n, 'en')).toBe('1250.50');
    expect(formatDemoEuroInput(125_050n, 'it')).toBe('1250,50');
    expect(formatDemoEuroInput(MAX_DEMO_EURO_MINOR, 'en')).toBe('999999.99');
    expect(formatDemoEuroInput(MAX_DEMO_EURO_MINOR, 'it')).toBe('999999,99');
  });

  test('round-trips cleanly with parseDemoEuroInput across both locales', () => {
    const samples = [0n, 1n, 50n, 99n, 100n, 42_000n, 125_050n, MAX_DEMO_EURO_MINOR];
    for (const locale of ['en', 'it'] as const) {
      for (const value of samples) {
        expect(parseDemoEuroInput(formatDemoEuroInput(value, locale))).toBe(value);
      }
    }
  });
});

describe('demoPlanReducer', () => {
  function assertInvariants(state: ReturnType<typeof createInitialDemoPlanState>) {
    const buckets = state.plan.groups.flatMap((group) => group.buckets);
    const totalAssigned = buckets.reduce((sum, bucket) => sum + bucket.assigned.amountMinor, 0n);
    const totalSpent = buckets.reduce((sum, bucket) => sum + bucket.spent.amountMinor, 0n);
    const totalAvailable = buckets.reduce((sum, bucket) => sum + bucket.available.amountMinor, 0n);

    expect(state.plan.totals.assigned.amountMinor).toBe(totalAssigned);
    expect(state.plan.totals.spent.amountMinor).toBe(totalSpent);
    expect(state.plan.totals.available.amountMinor).toBe(totalAvailable);
    expect(state.plan.readyToAssign.amountMinor).toBe(state.plan.income.amountMinor - totalAssigned);

    for (const group of state.plan.groups) {
      const computed = computeDemoPlanGroupTotals(group);
      expect(state.groupTotals[group.id]).toEqual(computed);
      for (const bucket of group.buckets) {
        expect(bucket.available.amountMinor).toBe(bucket.assigned.amountMinor - bucket.spent.amountMinor);
        expect(bucket.assigned.amountMinor).toBeGreaterThanOrEqual(0n);
        expect(bucket.assigned.amountMinor).toBeLessThanOrEqual(MAX_DEMO_EURO_MINOR);
      }
    }
  }

  test('initializes from buildDemoPlanData with zero readyToAssign, empty history, and reconciled group totals', () => {
    const initial = buildDemoPlanData(FIXED_DATE, 'en');
    const state = createInitialDemoPlanState(initial);

    expect(state.plan.readyToAssign.amountMinor).toBe(0n);
    expect(state.history).toEqual([]);
    expect(state.isModified).toBe(false);
    assertInvariants(state);
  });

  test('setBucketAssigned updates bucket, recomputes totals, clamps bounds, and ignores no-ops', () => {
    const initial = buildDemoPlanData(FIXED_DATE, 'en');
    const s0 = createInitialDemoPlanState(initial);

    // No-op on unknown bucket
    expect(demoPlanReducer(s0, { type: 'setBucketAssigned', bucketId: 'missing', amountMinor: 1_000n })).toBe(s0);

    // No-op when setting to same value (groceries starts at 42_000n)
    expect(demoPlanReducer(s0, { type: 'setBucketAssigned', bucketId: 'groceries', amountMinor: 42_000n })).toBe(s0);

    // Update groceries to €500.00 -> readyToAssign becomes -€80.00
    const s1 = demoPlanReducer(s0, { type: 'setBucketAssigned', bucketId: 'groceries', amountMinor: 50_000n });
    expect(s1.isModified).toBe(true);
    expect(s1.history).toHaveLength(1);
    expect(s1.plan.readyToAssign.amountMinor).toBe(-8_000n);
    const groceries1 = s1.plan.groups.flatMap((g) => g.buckets).find((b) => b.id === 'groceries')!;
    expect(groceries1.assigned.amountMinor).toBe(50_000n);
    expect(groceries1.available.amountMinor).toBe(50_000n - 27_450n);
    assertInvariants(s1);

    // Clamps below 0n to 0n (making groceries overspent by -€274.50)
    const s2 = demoPlanReducer(s1, { type: 'setBucketAssigned', bucketId: 'groceries', amountMinor: -500n });
    const groceries2 = s2.plan.groups.flatMap((g) => g.buckets).find((b) => b.id === 'groceries')!;
    expect(groceries2.assigned.amountMinor).toBe(0n);
    expect(groceries2.available.amountMinor).toBe(-27_450n);
    assertInvariants(s2);

    // Clamps above MAX_DEMO_EURO_MINOR
    const s3 = demoPlanReducer(s2, {
      type: 'setBucketAssigned',
      bucketId: 'groceries',
      amountMinor: MAX_DEMO_EURO_MINOR + 50_000n,
    });
    const groceries3 = s3.plan.groups.flatMap((g) => g.buckets).find((b) => b.id === 'groceries')!;
    expect(groceries3.assigned.amountMinor).toBe(MAX_DEMO_EURO_MINOR);
    assertInvariants(s3);

    // Original initial data is never mutated
    const initialGroceries = s0.initial.groups.flatMap((g) => g.buckets).find((b) => b.id === 'groceries')!;
    expect(initialGroceries.assigned.amountMinor).toBe(42_000n);
  });

  test('nudgeBucketAssigned shifts by delta, clamps at 0n and MAX, and ignores no-ops', () => {
    const s0 = createInitialDemoPlanState(buildDemoPlanData(FIXED_DATE, 'en'));

    // Nudge +€25 on books-hobbies (4_000n -> 6_500n)
    const s1 = demoPlanReducer(s0, {
      type: 'nudgeBucketAssigned',
      bucketId: 'books-hobbies',
      deltaMinor: DEMO_NUDGE_STEP_MINOR,
    });
    expect(s1.plan.readyToAssign.amountMinor).toBe(-2_500n);
    assertInvariants(s1);

    // Nudge -€100 clamps to 0n
    const s2 = demoPlanReducer(s1, {
      type: 'nudgeBucketAssigned',
      bucketId: 'books-hobbies',
      deltaMinor: -10_000n,
    });
    const books2 = s2.plan.groups.flatMap((g) => g.buckets).find((b) => b.id === 'books-hobbies')!;
    expect(books2.assigned.amountMinor).toBe(0n);
    assertInvariants(s2);

    // Nudging negative again from 0n is a no-op
    expect(
      demoPlanReducer(s2, {
        type: 'nudgeBucketAssigned',
        bucketId: 'books-hobbies',
        deltaMinor: -DEMO_NUDGE_STEP_MINOR,
      }),
    ).toBe(s2);

    // Zero delta is a no-op
    expect(demoPlanReducer(s2, { type: 'nudgeBucketAssigned', bucketId: 'books-hobbies', deltaMinor: 0n })).toBe(s2);
  });

  test('addSampleIncome and assignRemainingToBucket work together and respect caps', () => {
    const s0 = createInitialDemoPlanState(buildDemoPlanData(FIXED_DATE, 'en'));

    // assignRemainingToBucket is a no-op when readyToAssign === 0n
    expect(demoPlanReducer(s0, { type: 'assignRemainingToBucket', bucketId: 'emergency-fund' })).toBe(s0);

    // Add +€250 sample income bonus
    const s1 = demoPlanReducer(s0, { type: 'addSampleIncome', deltaMinor: DEMO_BONUS_INCOME_MINOR });
    expect(s1.plan.income.amountMinor).toBe(265_000n);
    expect(s1.plan.readyToAssign.amountMinor).toBe(25_000n);
    assertInvariants(s1);

    // Assign remaining €250 to emergency-fund (20_000n -> 45_000n)
    const s2 = demoPlanReducer(s1, { type: 'assignRemainingToBucket', bucketId: 'emergency-fund' });
    expect(s2.plan.readyToAssign.amountMinor).toBe(0n);
    const ef = s2.plan.groups.flatMap((g) => g.buckets).find((b) => b.id === 'emergency-fund')!;
    expect(ef.assigned.amountMinor).toBe(45_000n);
    expect(ef.available.amountMinor).toBe(45_000n);
    assertInvariants(s2);

    // Over-assign makes readyToAssign < 0n -> assignRemainingToBucket is a no-op
    const s3 = demoPlanReducer(s2, {
      type: 'nudgeBucketAssigned',
      bucketId: 'emergency-fund',
      deltaMinor: DEMO_NUDGE_STEP_MINOR,
    });
    expect(s3.plan.readyToAssign.amountMinor).toBe(-2_500n);
    expect(demoPlanReducer(s3, { type: 'assignRemainingToBucket', bucketId: 'groceries' })).toBe(s3);

    // Income caps safely at MAX_DEMO_EURO_MINOR
    const sCap = demoPlanReducer(s0, { type: 'addSampleIncome', deltaMinor: MAX_DEMO_EURO_MINOR });
    expect(sCap.plan.income.amountMinor).toBe(MAX_DEMO_EURO_MINOR);
    expect(demoPlanReducer(sCap, { type: 'addSampleIncome', deltaMinor: DEMO_BONUS_INCOME_MINOR })).toBe(sCap);
  });

  test('clearAllAssignments zeros all buckets and is a no-op when already zeroed', () => {
    const s0 = createInitialDemoPlanState(buildDemoPlanData(FIXED_DATE, 'it'));
    const s1 = demoPlanReducer(s0, { type: 'clearAllAssignments' });

    expect(s1.plan.totals.assigned.amountMinor).toBe(0n);
    expect(s1.plan.readyToAssign.amountMinor).toBe(s1.plan.income.amountMinor);
    expect(s1.isModified).toBe(true);
    expect(s1.history).toHaveLength(1);
    assertInvariants(s1);

    // Calling clearAllAssignments again is a no-op
    expect(demoPlanReducer(s1, { type: 'clearAllAssignments' })).toBe(s1);

    // Undo restores all assignments
    const s2 = demoPlanReducer(s1, { type: 'undo' });
    expect(s2.plan).toEqual(s0.plan);
    expect(s2.isModified).toBe(false);
    expect(s2.history).toHaveLength(0);
  });

  test('bounds undo history at MAX_DEMO_UNDO_STEPS and reset restores initial cleanly', () => {
    let state = createInitialDemoPlanState(buildDemoPlanData(FIXED_DATE, 'en'));
    const totalEdits = MAX_DEMO_UNDO_STEPS + 10;

    for (let i = 1; i <= totalEdits; i += 1) {
      state = demoPlanReducer(state, {
        type: 'setBucketAssigned',
        bucketId: 'groceries',
        amountMinor: BigInt(i) * 100n,
      });
    }

    expect(state.history).toHaveLength(MAX_DEMO_UNDO_STEPS);
    expect(state.isModified).toBe(true);

    // Undo all 50 retained steps
    for (let i = 0; i < MAX_DEMO_UNDO_STEPS; i += 1) {
      state = demoPlanReducer(state, { type: 'undo' });
    }

    expect(state.history).toHaveLength(0);
    // Still modified because the earliest 10 steps aged out of the 50-step window
    expect(state.isModified).toBe(true);
    // Further undo is a no-op
    expect(demoPlanReducer(state, { type: 'undo' })).toBe(state);

    // Reset restores initial sample state and clears modified flag
    const resetState = demoPlanReducer(state, { type: 'reset' });
    expect(resetState.plan).toEqual(state.initial);
    expect(resetState.history).toHaveLength(0);
    expect(resetState.isModified).toBe(false);
    // Resetting an already clean state is a no-op
    expect(demoPlanReducer(resetState, { type: 'reset' })).toBe(resetState);
    assertInvariants(resetState);
  });
});
