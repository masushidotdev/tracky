import type { DemoPlanData, DemoPlanGroup, DemoPlanTotals } from '@/lib/demo/demo-plan-data';
import type { AppLocale } from '@/lib/i18n';
import type { Money } from '@/lib/money';

export const MIN_DEMO_EURO_MINOR = 0n;
export const MAX_DEMO_EURO_MINOR = 99_999_999n; // €999,999.99
export const MAX_DEMO_UNDO_STEPS = 50;
export const DEMO_NUDGE_STEP_MINOR = 2_500n; // €25.00
export const DEMO_BONUS_INCOME_MINOR = 25_000n; // €250.00

const EUR = 'EUR' as const;

export type DemoPlanSnapshot = {
  incomeMinor: bigint;
  assignedByBucketId: Record<string, bigint>;
};

export type DemoPlanState = {
  initial: DemoPlanData;
  plan: DemoPlanData;
  groupTotals: Record<string, DemoPlanTotals>;
  history: Array<DemoPlanSnapshot>;
  isModified: boolean;
};

export type DemoPlanAction =
  | { type: 'setBucketAssigned'; bucketId: string; amountMinor: bigint }
  | { type: 'nudgeBucketAssigned'; bucketId: string; deltaMinor: bigint }
  | { type: 'assignRemainingToBucket'; bucketId: string }
  | { type: 'addSampleIncome'; deltaMinor: bigint }
  | { type: 'clearAllAssignments' }
  | { type: 'undo' }
  | { type: 'reset' };

function eur(amountMinor: bigint): Money {
  return { amountMinor, currency: EUR };
}

function clampMinor(amountMinor: bigint): bigint {
  if (amountMinor < MIN_DEMO_EURO_MINOR) return MIN_DEMO_EURO_MINOR;
  if (amountMinor > MAX_DEMO_EURO_MINOR) return MAX_DEMO_EURO_MINOR;
  return amountMinor;
}

export const MAX_DEMO_EURO_INPUT_LENGTH = 32;

/**
 * Parses a user-entered euro amount in EN ("125.50", "1,250.50") or IT ("125,50", "1.250,50")
 * format into exact bigint minor units. Accepts optional leading or trailing € symbol and
 * surrounding spaces, integer euros or up to 2 decimal places. Rejects negatives, >2 decimals,
 * malformed separators, non-numeric input, and values above €999,999.99 (99_999_999n).
 */
export function parseDemoEuroInput(raw: string): bigint | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_DEMO_EURO_INPUT_LENGTH) return null;

  let normalized = trimmed;

  const startsWithEuro = normalized.startsWith('€');
  const endsWithEuro = normalized.endsWith('€');
  if (startsWithEuro && endsWithEuro) return null;

  if (startsWithEuro) {
    normalized = normalized.slice(1).trim();
  } else if (endsWithEuro) {
    normalized = normalized.slice(0, -1).trim();
  }

  if (!normalized || !/^[0-9.,]+$/.test(normalized)) {
    return null;
  }

  const hasDot = normalized.includes('.');
  const hasComma = normalized.includes(',');

  let wholeDigits: string;
  let fracDigits = '';

  if (!hasDot && !hasComma) {
    wholeDigits = normalized;
  } else if (hasDot && hasComma) {
    const lastDot = normalized.lastIndexOf('.');
    const lastComma = normalized.lastIndexOf(',');
    const decimalIndex = Math.max(lastDot, lastComma);
    const decimalSep = normalized[decimalIndex];
    const thousandsSep = decimalSep === '.' ? ',' : '.';

    const integerPart = normalized.slice(0, decimalIndex);
    const decimalPart = normalized.slice(decimalIndex + 1);

    if (!/^\d{1,2}$/.test(decimalPart)) return null;

    const groupedPattern = thousandsSep === ',' ? /^[1-9]\d{0,2}(?:,\d{3})+$/ : /^[1-9]\d{0,2}(?:\.\d{3})+$/;
    if (!groupedPattern.test(integerPart)) return null;

    wholeDigits = integerPart.replaceAll(thousandsSep, '');
    fracDigits = decimalPart;
  } else {
    const sep = hasDot ? '.' : ',';
    const parts = normalized.split(sep);

    // A single separator is always interpreted as a decimal separator (up to 2 decimal places).
    // Multiple occurrences of the same separator without a distinct decimal separator are rejected
    // unless they form a valid thousands-grouped integer (which still respects the max bound).
    if (parts.length !== 2) {
      const groupedPattern = sep === ',' ? /^[1-9]\d{0,2}(?:,\d{3})+$/ : /^[1-9]\d{0,2}(?:\.\d{3})+$/;
      if (!groupedPattern.test(normalized)) return null;
      wholeDigits = normalized.replaceAll(sep, '');
    } else {
      const [integerPart, decimalPart] = parts;
      if (!/^\d+$/.test(integerPart) || !/^\d{1,2}$/.test(decimalPart)) {
        return null;
      }
      wholeDigits = integerPart;
      fracDigits = decimalPart;
    }
  }

  const major = BigInt(wholeDigits);
  const minor = fracDigits ? BigInt(fracDigits.padEnd(2, '0')) : 0n;
  const amountMinor = major * 100n + minor;

  if (amountMinor < MIN_DEMO_EURO_MINOR || amountMinor > MAX_DEMO_EURO_MINOR) {
    return null;
  }

  return amountMinor;
}

/**
 * Formats integer euro minor units for inline editing according to locale
 * (e.g. 42_000n -> "420.00" in EN, "420,00" in IT) using exact bigint arithmetic.
 */
export function formatDemoEuroInput(amountMinor: bigint, locale: AppLocale): string {
  const negative = amountMinor < 0n;
  const absolute = negative ? -amountMinor : amountMinor;
  const whole = absolute / 100n;
  const cents = (absolute % 100n).toString().padStart(2, '0');
  const decimalSeparator = locale === 'it' ? ',' : '.';
  return `${negative ? '-' : ''}${whole.toString()}${decimalSeparator}${cents}`;
}

export function computeDemoPlanGroupTotals(group: DemoPlanGroup): DemoPlanTotals {
  let assignedMinor = 0n;
  let spentMinor = 0n;
  let availableMinor = 0n;

  for (const bucket of group.buckets) {
    assignedMinor += bucket.assigned.amountMinor;
    spentMinor += bucket.spent.amountMinor;
    availableMinor += bucket.available.amountMinor;
  }

  return {
    assigned: eur(assignedMinor),
    spent: eur(spentMinor),
    available: eur(availableMinor),
  };
}

function computeAllGroupTotals(plan: DemoPlanData): Record<string, DemoPlanTotals> {
  const totals: Record<string, DemoPlanTotals> = {};
  for (const group of plan.groups) {
    totals[group.id] = computeDemoPlanGroupTotals(group);
  }
  return totals;
}

function takeSnapshot(plan: DemoPlanData): DemoPlanSnapshot {
  const assignedByBucketId: Record<string, bigint> = {};
  for (const group of plan.groups) {
    for (const bucket of group.buckets) {
      assignedByBucketId[bucket.id] = bucket.assigned.amountMinor;
    }
  }
  return {
    incomeMinor: plan.income.amountMinor,
    assignedByBucketId,
  };
}

function pushHistory(history: Array<DemoPlanSnapshot>, snapshot: DemoPlanSnapshot): Array<DemoPlanSnapshot> {
  if (history.length >= MAX_DEMO_UNDO_STEPS) {
    return [...history.slice(history.length - MAX_DEMO_UNDO_STEPS + 1), snapshot];
  }
  return [...history, snapshot];
}

function recomputePlan(base: DemoPlanData, snapshot: DemoPlanSnapshot): DemoPlanData {
  let totalAssignedMinor = 0n;
  let totalSpentMinor = 0n;
  let totalAvailableMinor = 0n;

  const groups: Array<DemoPlanGroup> = base.groups.map((group) => ({
    id: group.id,
    name: group.name,
    buckets: group.buckets.map((bucket) => {
      const assignedMinor = clampMinor(snapshot.assignedByBucketId[bucket.id] ?? bucket.assigned.amountMinor);
      const spentMinor = bucket.spent.amountMinor;
      const availableMinor = assignedMinor - spentMinor;

      totalAssignedMinor += assignedMinor;
      totalSpentMinor += spentMinor;
      totalAvailableMinor += availableMinor;

      return {
        id: bucket.id,
        name: bucket.name,
        assigned: eur(assignedMinor),
        spent: eur(spentMinor),
        available: eur(availableMinor),
      };
    }),
  }));

  const incomeMinor = clampMinor(snapshot.incomeMinor);
  const readyToAssignMinor = incomeMinor - totalAssignedMinor;

  return {
    currency: EUR,
    period: base.period,
    income: eur(incomeMinor),
    readyToAssign: eur(readyToAssignMinor),
    groups,
    totals: {
      assigned: eur(totalAssignedMinor),
      spent: eur(totalSpentMinor),
      available: eur(totalAvailableMinor),
    },
  };
}

function matchesInitialPlan(plan: DemoPlanData, initial: DemoPlanData): boolean {
  if (plan.income.amountMinor !== initial.income.amountMinor) {
    return false;
  }

  for (let gi = 0; gi < initial.groups.length; gi += 1) {
    const initialGroup = initial.groups[gi];
    const currentGroup = plan.groups[gi];
    for (let bi = 0; bi < initialGroup.buckets.length; bi += 1) {
      if (currentGroup.buckets[bi].assigned.amountMinor !== initialGroup.buckets[bi].assigned.amountMinor) {
        return false;
      }
    }
  }

  return true;
}

function findBucketAssigned(plan: DemoPlanData, bucketId: string): bigint | null {
  for (const group of plan.groups) {
    for (const bucket of group.buckets) {
      if (bucket.id === bucketId) {
        return bucket.assigned.amountMinor;
      }
    }
  }
  return null;
}

function applySnapshot(
  state: DemoPlanState,
  nextSnapshot: DemoPlanSnapshot,
  nextHistory: Array<DemoPlanSnapshot>,
): DemoPlanState {
  const nextPlan = recomputePlan(state.initial, nextSnapshot);
  return {
    initial: state.initial,
    plan: nextPlan,
    groupTotals: computeAllGroupTotals(nextPlan),
    history: nextHistory,
    isModified: !matchesInitialPlan(nextPlan, state.initial),
  };
}

export function createInitialDemoPlanState(initial: DemoPlanData): DemoPlanState {
  return {
    initial,
    plan: initial,
    groupTotals: computeAllGroupTotals(initial),
    history: [],
    isModified: false,
  };
}

export function demoPlanReducer(state: DemoPlanState, action: DemoPlanAction): DemoPlanState {
  switch (action.type) {
    case 'setBucketAssigned': {
      const currentAssigned = findBucketAssigned(state.plan, action.bucketId);
      if (currentAssigned === null) return state;

      const nextAssigned = clampMinor(action.amountMinor);
      if (nextAssigned === currentAssigned) return state;

      const currentSnapshot = takeSnapshot(state.plan);
      const nextSnapshot: DemoPlanSnapshot = {
        incomeMinor: currentSnapshot.incomeMinor,
        assignedByBucketId: {
          ...currentSnapshot.assignedByBucketId,
          [action.bucketId]: nextAssigned,
        },
      };

      return applySnapshot(state, nextSnapshot, pushHistory(state.history, currentSnapshot));
    }

    case 'nudgeBucketAssigned': {
      const currentAssigned = findBucketAssigned(state.plan, action.bucketId);
      if (currentAssigned === null) return state;

      const nextAssigned = clampMinor(currentAssigned + action.deltaMinor);
      if (nextAssigned === currentAssigned) return state;

      const currentSnapshot = takeSnapshot(state.plan);
      const nextSnapshot: DemoPlanSnapshot = {
        incomeMinor: currentSnapshot.incomeMinor,
        assignedByBucketId: {
          ...currentSnapshot.assignedByBucketId,
          [action.bucketId]: nextAssigned,
        },
      };

      return applySnapshot(state, nextSnapshot, pushHistory(state.history, currentSnapshot));
    }

    case 'assignRemainingToBucket': {
      const readyToAssignMinor = state.plan.readyToAssign.amountMinor;
      if (readyToAssignMinor <= 0n) return state;

      const currentAssigned = findBucketAssigned(state.plan, action.bucketId);
      if (currentAssigned === null) return state;

      const nextAssigned = clampMinor(currentAssigned + readyToAssignMinor);
      if (nextAssigned === currentAssigned) return state;

      const currentSnapshot = takeSnapshot(state.plan);
      const nextSnapshot: DemoPlanSnapshot = {
        incomeMinor: currentSnapshot.incomeMinor,
        assignedByBucketId: {
          ...currentSnapshot.assignedByBucketId,
          [action.bucketId]: nextAssigned,
        },
      };

      return applySnapshot(state, nextSnapshot, pushHistory(state.history, currentSnapshot));
    }

    case 'addSampleIncome': {
      const currentIncome = state.plan.income.amountMinor;
      const nextIncome = clampMinor(currentIncome + action.deltaMinor);
      if (nextIncome === currentIncome) return state;

      const currentSnapshot = takeSnapshot(state.plan);
      const nextSnapshot: DemoPlanSnapshot = {
        incomeMinor: nextIncome,
        assignedByBucketId: { ...currentSnapshot.assignedByBucketId },
      };

      return applySnapshot(state, nextSnapshot, pushHistory(state.history, currentSnapshot));
    }

    case 'clearAllAssignments': {
      if (state.plan.totals.assigned.amountMinor === 0n) return state;

      const currentSnapshot = takeSnapshot(state.plan);
      const zeroed: Record<string, bigint> = {};
      for (const bucketId of Object.keys(currentSnapshot.assignedByBucketId)) {
        zeroed[bucketId] = 0n;
      }

      const nextSnapshot: DemoPlanSnapshot = {
        incomeMinor: currentSnapshot.incomeMinor,
        assignedByBucketId: zeroed,
      };

      return applySnapshot(state, nextSnapshot, pushHistory(state.history, currentSnapshot));
    }

    case 'undo': {
      if (state.history.length === 0) return state;

      const previousSnapshot = state.history[state.history.length - 1];
      const nextHistory = state.history.slice(0, -1);
      return applySnapshot(state, previousSnapshot, nextHistory);
    }

    case 'reset': {
      if (!state.isModified && state.history.length === 0) return state;
      return createInitialDemoPlanState(state.initial);
    }
  }
}
