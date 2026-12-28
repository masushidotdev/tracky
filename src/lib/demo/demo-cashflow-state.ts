import type { AppLocale } from '@/lib/i18n';
import type { Money } from '@/lib/money';
import {
  MAX_DEMO_EURO_MINOR,
  MAX_DEMO_UNDO_STEPS,
  MIN_DEMO_EURO_MINOR,
  formatDemoEuroInput,
  parseDemoEuroInput,
} from '@/lib/demo/demo-plan-state';

export { MAX_DEMO_EURO_MINOR, MAX_DEMO_UNDO_STEPS, MIN_DEMO_EURO_MINOR, formatDemoEuroInput, parseDemoEuroInput };

export const DEMO_CASHFLOW_HORIZONS = [30, 60, 90] as const;
export type DemoCashflowHorizon = (typeof DEMO_CASHFLOW_HORIZONS)[number];

export const DEFAULT_DEMO_CASHFLOW_HORIZON: DemoCashflowHorizon = 60;
export const STARTING_DEMO_CASHFLOW_MINOR = 245_000n; // €2,450.00 sample Demo Checking balance
export const MAX_CUSTOM_CASHFLOW_EXPENSES = 10;
export const MAX_CUSTOM_EXPENSE_NAME_LENGTH = 60;
export const DEFAULT_CUSTOM_EXPENSE_DAY = 15;

export const SCENARIO_CAR_REPAIR_MINOR = 165_000n; // €1,650.00 one-off
export const SCENARIO_CAR_REPAIR_OFFSET_DAYS = 5;
export const SCENARIO_SALARY_DELAY_DAYS = 7;
export const SCENARIO_RENT_INCREASE_MINOR = 10_000n; // +€100.00/month
export const SCENARIO_NEW_SUBSCRIPTION_MINOR = 4_000n; // €40.00/month
export const SCENARIO_NEW_SUBSCRIPTION_DAY = 12;

const EUR = 'EUR' as const;
const MS_PER_DAY = 86_400_000;

export type DemoCashflowDirection = 'inflow' | 'outflow';
export type DemoCashflowScenarioId = 'car-repair' | 'salary-delay' | 'rent-increase' | 'new-subscription';
export type DemoCashflowEventSource = 'recurring' | 'custom' | 'scenario';

export type DemoCashflowItem = {
  id: string;
  name: string;
  direction: DemoCashflowDirection;
  dayOfMonth: number;
  amountMinor: bigint;
  enabled: boolean;
  isCustom: boolean;
};

export type DemoCashflowScenarioMeta = {
  id: DemoCashflowScenarioId;
  label: string;
  description: string;
  eventLabel: string;
};

export type DemoCashflowFixture = {
  currency: 'EUR';
  locale: AppLocale;
  todayIso: string;
  startingCash: Money;
  defaultHorizonDays: DemoCashflowHorizon;
  items: Array<DemoCashflowItem>;
  scenarios: Array<DemoCashflowScenarioMeta>;
};

export type DemoCashflowEvent = {
  id: string;
  itemId: string;
  name: string;
  date: string;
  direction: DemoCashflowDirection;
  amount: Money;
  runningBalance: Money;
  source: DemoCashflowEventSource;
  shiftedByDays?: number;
};

export type DemoCashflowSeriesPoint = {
  date: string;
  timestampMs: number;
  balance: number;
  money: Money;
};

export type DemoCashflowProjection = {
  startDate: string;
  endDate: string;
  horizonDays: DemoCashflowHorizon;
  startingCash: Money;
  endBalance: Money;
  lowestBalance: Money;
  lowestBalanceDate: string;
  firstNegativeDate: string | undefined;
  totalInflows: Money;
  totalOutflows: Money;
  netChange: Money;
  events: Array<DemoCashflowEvent>;
  series: Array<DemoCashflowSeriesPoint>;
};

export type DemoCashflowSnapshot = {
  horizonDays: DemoCashflowHorizon;
  activeScenarios: Array<DemoCashflowScenarioId>;
  items: Array<DemoCashflowItem>;
  nextCustomId: number;
};

export type DemoCashflowState = {
  fixture: DemoCashflowFixture;
  horizonDays: DemoCashflowHorizon;
  activeScenarios: Array<DemoCashflowScenarioId>;
  items: Array<DemoCashflowItem>;
  nextCustomId: number;
  projection: DemoCashflowProjection;
  history: Array<DemoCashflowSnapshot>;
  isModified: boolean;
};

export type DemoCashflowAction =
  | { type: 'toggleScenario'; scenarioId: DemoCashflowScenarioId }
  | { type: 'toggleItem'; itemId: string }
  | { type: 'setItemAmount'; itemId: string; amountMinor: bigint }
  | { type: 'addCustomExpense'; name: string; amountMinor: bigint; dayOfMonth?: number }
  | { type: 'removeCustomExpense'; itemId: string }
  | { type: 'setHorizon'; horizonDays: DemoCashflowHorizon }
  | { type: 'undo' }
  | { type: 'reset' };

function eur(amountMinor: bigint): Money {
  return { amountMinor, currency: EUR };
}

function minorToMajor(amountMinor: bigint): number {
  return Number(amountMinor) / 100;
}

function clampMinor(amountMinor: bigint): bigint {
  if (amountMinor < MIN_DEMO_EURO_MINOR) return MIN_DEMO_EURO_MINOR;
  if (amountMinor > MAX_DEMO_EURO_MINOR) return MAX_DEMO_EURO_MINOR;
  return amountMinor;
}

function clampDayOfMonth(day: number): number {
  if (!Number.isFinite(day)) return DEFAULT_CUSTOM_EXPENSE_DAY;
  const floored = Math.floor(day);
  if (floored < 1) return 1;
  if (floored > 31) return 31;
  return floored;
}

export function toUtcMidnight(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function addUtcDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

export function formatUtcIso(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseUtcIso(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

/**
 * Resolves a recurring day-of-month in UTC for a given (year, zero-based monthIndex),
 * clamping to the last valid day of that month (e.g. day 31 in Feb -> Feb 28 or Feb 29).
 */
export function resolveMonthlyDateUtc(year: number, monthIndex: number, dayOfMonth: number): Date {
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const clampedDay = Math.min(clampDayOfMonth(dayOfMonth), daysInMonth);
  return new Date(Date.UTC(year, monthIndex, clampedDay));
}

export type CustomExpenseNameValidation =
  | { ok: true; value: string }
  | { ok: false; reason: 'empty' | 'too_long' };

export function validateCustomExpenseName(raw: string): CustomExpenseNameValidation {
  // Collapse control characters and whitespace into single spaces so names stay clean single-line text.
  const normalized = raw.replace(/[\p{Cc}\s]+/gu, ' ').trim();
  if (!normalized) {
    return { ok: false, reason: 'empty' };
  }
  if (normalized.length > MAX_CUSTOM_EXPENSE_NAME_LENGTH) {
    return { ok: false, reason: 'too_long' };
  }
  return { ok: true, value: normalized };
}

type RawItemSpec = {
  id: string;
  name: Record<AppLocale, string>;
  direction: DemoCashflowDirection;
  dayOfMonth: number;
  amountMinor: bigint;
};

const SAMPLE_RECURRING_ITEMS: Array<RawItemSpec> = [
  {
    id: 'salary',
    name: { en: 'Monthly salary', it: 'Stipendio mensile' },
    direction: 'inflow',
    dayOfMonth: 27,
    amountMinor: 240_000n,
  },
  {
    id: 'rent',
    name: { en: 'Apartment rent', it: 'Affitto appartamento' },
    direction: 'outflow',
    dayOfMonth: 1,
    amountMinor: 105_000n,
  },
  {
    id: 'utilities',
    name: { en: 'Electricity & gas', it: 'Energia elettrica e gas' },
    direction: 'outflow',
    dayOfMonth: 4,
    amountMinor: 16_500n,
  },
  {
    id: 'groceries',
    name: { en: 'Groceries budget', it: 'Budget spesa alimentare' },
    direction: 'outflow',
    dayOfMonth: 7,
    amountMinor: 42_000n,
  },
  {
    id: 'internet',
    name: { en: 'Home fiber & mobile', it: 'Fibra casa e mobile' },
    direction: 'outflow',
    dayOfMonth: 11,
    amountMinor: 6_500n,
  },
  {
    id: 'transport',
    name: { en: 'Transit & fuel', it: 'Trasporti e carburante' },
    direction: 'outflow',
    dayOfMonth: 15,
    amountMinor: 14_000n,
  },
  {
    id: 'subscriptions',
    name: { en: 'Streaming & cloud subscriptions', it: 'Abbonamenti streaming e cloud' },
    direction: 'outflow',
    dayOfMonth: 18,
    amountMinor: 5_500n,
  },
  {
    id: 'card-statement',
    name: { en: 'Monthly card statement', it: 'Estratto carta mensile' },
    direction: 'outflow',
    dayOfMonth: 21,
    amountMinor: 32_000n,
  },
];

const SCENARIO_SPECS: Array<{
  id: DemoCashflowScenarioId;
  label: Record<AppLocale, string>;
  description: Record<AppLocale, string>;
  eventLabel: Record<AppLocale, string>;
}> = [
  {
    id: 'car-repair',
    label: { en: 'Unexpected car repair (€1,650)', it: 'Riparazione auto imprevista (1.650 €)' },
    description: {
      en: 'One-off €1,650.00 repair due in 5 days',
      it: 'Spesa una tantum di 1.650,00 € tra 5 giorni',
    },
    eventLabel: { en: 'Unexpected car repair', it: 'Riparazione auto imprevista' },
  },
  {
    id: 'salary-delay',
    label: { en: 'Salary delayed by 7 days', it: 'Stipendio in ritardo di 7 giorni' },
    description: {
      en: 'Shifts each monthly salary 7 days later',
      it: 'Sposta lo stipendio mensile avanti di 7 giorni',
    },
    eventLabel: { en: 'Monthly salary (delayed 7 days)', it: 'Stipendio mensile (ritardo 7 giorni)' },
  },
  {
    id: 'rent-increase',
    label: { en: 'Rent +€100/month', it: 'Affitto +100 €/mese' },
    description: {
      en: 'Adds €100.00 to every monthly rent payment',
      it: 'Aggiunge 100,00 € a ogni canone di affitto mensile',
    },
    eventLabel: { en: 'Apartment rent (+€100)', it: 'Affitto appartamento (+100 €)' },
  },
  {
    id: 'new-subscription',
    label: { en: 'New €40/month subscription', it: 'Nuovo abbonamento da 40 €/mese' },
    description: {
      en: 'Adds a €40.00 monthly plan on day 12',
      it: 'Aggiunge un abbonamento mensile da 40,00 € il giorno 12',
    },
    eventLabel: { en: 'New monthly subscription', it: 'Nuovo abbonamento mensile' },
  },
];

const VALID_SCENARIO_IDS = new Set<DemoCashflowScenarioId>(SCENARIO_SPECS.map((s) => s.id));
const VALID_HORIZONS = new Set<DemoCashflowHorizon>(DEMO_CASHFLOW_HORIZONS);

export function buildDemoCashflowFixture(today: Date, locale: AppLocale = 'en'): DemoCashflowFixture {
  const todayUtc = toUtcMidnight(today);

  return {
    currency: EUR,
    locale,
    todayIso: formatUtcIso(todayUtc),
    startingCash: eur(STARTING_DEMO_CASHFLOW_MINOR),
    defaultHorizonDays: DEFAULT_DEMO_CASHFLOW_HORIZON,
    items: SAMPLE_RECURRING_ITEMS.map((item) => ({
      id: item.id,
      name: item.name[locale],
      direction: item.direction,
      dayOfMonth: item.dayOfMonth,
      amountMinor: item.amountMinor,
      enabled: true,
      isCustom: false,
    })),
    scenarios: SCENARIO_SPECS.map((spec) => ({
      id: spec.id,
      label: spec.label[locale],
      description: spec.description[locale],
      eventLabel: spec.eventLabel[locale],
    })),
  };
}

type RawScheduledEvent = {
  id: string;
  itemId: string;
  name: string;
  date: string;
  direction: DemoCashflowDirection;
  amountMinor: bigint;
  source: DemoCashflowEventSource;
  shiftedByDays?: number;
};

export function projectDemoCashflow(
  fixture: DemoCashflowFixture,
  snapshot: Pick<DemoCashflowSnapshot, 'horizonDays' | 'activeScenarios' | 'items'>,
): DemoCashflowProjection {
  const startUtc = parseUtcIso(fixture.todayIso);
  const endUtc = addUtcDays(startUtc, snapshot.horizonDays);
  const startDate = fixture.todayIso;
  const endDate = formatUtcIso(endUtc);

  const activeSet = new Set(snapshot.activeScenarios);
  const scenarioById = new Map(fixture.scenarios.map((s) => [s.id, s]));

  const startYear = startUtc.getUTCFullYear();
  const startMonth = startUtc.getUTCMonth();
  const endYear = endUtc.getUTCFullYear();
  const endMonth = endUtc.getUTCMonth();
  const totalMonths = (endYear - startYear) * 12 + (endMonth - startMonth);

  const rawEvents: Array<RawScheduledEvent> = [];

  for (const item of snapshot.items) {
    if (!item.enabled) continue;

    const isRentWithIncrease = item.id === 'rent' && activeSet.has('rent-increase');
    const isDelayedSalary = item.id === 'salary' && activeSet.has('salary-delay');

    // Compute scenario-adjusted amounts in exact bigint without clamping the derived amount;
    // the input cap applies to user-entered base amounts only. If rent is enabled at €0.00 and
    // the rent-increase scenario is active, the effective rent is €0.00 + €100.00 = €100.00.
    const effectiveAmountMinor = isRentWithIncrease
      ? item.amountMinor + SCENARIO_RENT_INCREASE_MINOR
      : item.amountMinor;

    if (effectiveAmountMinor <= 0n) continue;

    for (let monthOffset = 0; monthOffset <= totalMonths; monthOffset += 1) {
      const baseDateUtc = resolveMonthlyDateUtc(startYear, startMonth + monthOffset, item.dayOfMonth);
      // Only occurrences whose original base date is strictly after today are candidates
      // (today's starting cash already reflects items due on or before today).
      if (baseDateUtc.getTime() <= startUtc.getTime()) {
        continue;
      }

      const effectiveDateUtc = isDelayedSalary ? addUtcDays(baseDateUtc, SCENARIO_SALARY_DELAY_DAYS) : baseDateUtc;
      if (effectiveDateUtc.getTime() > endUtc.getTime()) {
        continue;
      }

      const dateIso = formatUtcIso(effectiveDateUtc);
      const displayName = isDelayedSalary
        ? (scenarioById.get('salary-delay')?.eventLabel ?? item.name)
        : isRentWithIncrease
          ? (scenarioById.get('rent-increase')?.eventLabel ?? item.name)
          : item.name;

      rawEvents.push({
        id: `${item.id}:${dateIso}`,
        itemId: item.id,
        name: displayName,
        date: dateIso,
        direction: item.direction,
        amountMinor: effectiveAmountMinor,
        source: item.isCustom ? 'custom' : 'recurring',
        shiftedByDays: isDelayedSalary ? SCENARIO_SALARY_DELAY_DAYS : undefined,
      });
    }
  }

  if (activeSet.has('car-repair')) {
    const repairDateUtc = addUtcDays(startUtc, SCENARIO_CAR_REPAIR_OFFSET_DAYS);
    if (repairDateUtc.getTime() <= endUtc.getTime()) {
      const dateIso = formatUtcIso(repairDateUtc);
      rawEvents.push({
        id: `scenario:car-repair:${dateIso}`,
        itemId: 'scenario-car-repair',
        name: scenarioById.get('car-repair')?.eventLabel ?? 'Unexpected car repair',
        date: dateIso,
        direction: 'outflow',
        amountMinor: SCENARIO_CAR_REPAIR_MINOR,
        source: 'scenario',
      });
    }
  }

  if (activeSet.has('new-subscription')) {
    const subLabel = scenarioById.get('new-subscription')?.eventLabel ?? 'New monthly subscription';
    for (let monthOffset = 0; monthOffset <= totalMonths; monthOffset += 1) {
      const subDateUtc = resolveMonthlyDateUtc(startYear, startMonth + monthOffset, SCENARIO_NEW_SUBSCRIPTION_DAY);
      if (subDateUtc.getTime() <= startUtc.getTime() || subDateUtc.getTime() > endUtc.getTime()) continue;
      const dateIso = formatUtcIso(subDateUtc);
      rawEvents.push({
        id: `scenario:new-subscription:${dateIso}`,
        itemId: 'scenario-new-subscription',
        name: subLabel,
        date: dateIso,
        direction: 'outflow',
        amountMinor: SCENARIO_NEW_SUBSCRIPTION_MINOR,
        source: 'scenario',
      });
    }
  }

  // Deterministic chronological ordering: date ascending, inflows before outflows on the same date, then id.
  rawEvents.sort((left, right) => {
    const dateDiff = left.date.localeCompare(right.date);
    if (dateDiff !== 0) return dateDiff;
    if (left.direction !== right.direction) {
      return left.direction === 'inflow' ? -1 : 1;
    }
    return left.id.localeCompare(right.id);
  });

  const startingCashMinor = fixture.startingCash.amountMinor;
  let runningMinor = startingCashMinor;
  let totalInflowsMinor = 0n;
  let totalOutflowsMinor = 0n;

  // Track exact bigint lowest balance and first negative date directly from event running balances,
  // independent of chart presentation floats.
  let lowestMinor = startingCashMinor;
  let lowestBalanceDate = startDate;
  let firstNegativeDate: string | undefined = startingCashMinor < 0n ? startDate : undefined;

  const events: Array<DemoCashflowEvent> = [];
  const endOfDayByDate = new Map<string, bigint>([[startDate, startingCashMinor]]);

  for (const raw of rawEvents) {
    if (raw.direction === 'inflow') {
      runningMinor += raw.amountMinor;
      totalInflowsMinor += raw.amountMinor;
    } else {
      runningMinor -= raw.amountMinor;
      totalOutflowsMinor += raw.amountMinor;
    }

    if (runningMinor < lowestMinor) {
      lowestMinor = runningMinor;
      lowestBalanceDate = raw.date;
    }
    if (firstNegativeDate === undefined && runningMinor < 0n) {
      firstNegativeDate = raw.date;
    }

    events.push({
      id: raw.id,
      itemId: raw.itemId,
      name: raw.name,
      date: raw.date,
      direction: raw.direction,
      amount: eur(raw.amountMinor),
      runningBalance: eur(runningMinor),
      source: raw.source,
      shiftedByDays: raw.shiftedByDays,
    });

    endOfDayByDate.set(raw.date, runningMinor);
  }

  // Build a daily series with carried-forward end-of-day balances for every day in [today, today + horizon]
  // so the demo chart renders accurate time spacing and discrete balance steps.
  let carriedMinor = startingCashMinor;
  const series: Array<DemoCashflowSeriesPoint> = [];
  for (let dayOffset = 0; dayOffset <= snapshot.horizonDays; dayOffset += 1) {
    const dayUtc = addUtcDays(startUtc, dayOffset);
    const dayIso = formatUtcIso(dayUtc);
    const updatedMinor = endOfDayByDate.get(dayIso);
    if (updatedMinor !== undefined) {
      carriedMinor = updatedMinor;
    }
    series.push({
      date: dayIso,
      timestampMs: dayUtc.getTime(),
      balance: minorToMajor(carriedMinor),
      money: eur(carriedMinor),
    });
  }

  return {
    startDate,
    endDate,
    horizonDays: snapshot.horizonDays,
    startingCash: eur(startingCashMinor),
    endBalance: eur(runningMinor),
    lowestBalance: eur(lowestMinor),
    lowestBalanceDate,
    firstNegativeDate,
    totalInflows: eur(totalInflowsMinor),
    totalOutflows: eur(totalOutflowsMinor),
    netChange: eur(totalInflowsMinor - totalOutflowsMinor),
    events,
    series,
  };
}

function cloneItems(items: Array<DemoCashflowItem>): Array<DemoCashflowItem> {
  return items.map((item) => ({ ...item }));
}

function takeSnapshot(state: DemoCashflowState): DemoCashflowSnapshot {
  return {
    horizonDays: state.horizonDays,
    activeScenarios: [...state.activeScenarios],
    items: cloneItems(state.items),
    nextCustomId: state.nextCustomId,
  };
}

function pushHistory(
  history: Array<DemoCashflowSnapshot>,
  snapshot: DemoCashflowSnapshot,
): Array<DemoCashflowSnapshot> {
  if (history.length >= MAX_DEMO_UNDO_STEPS) {
    return [...history.slice(history.length - MAX_DEMO_UNDO_STEPS + 1), snapshot];
  }
  return [...history, snapshot];
}

function matchesInitialFixture(fixture: DemoCashflowFixture, snapshot: DemoCashflowSnapshot): boolean {
  if (snapshot.horizonDays !== fixture.defaultHorizonDays) return false;
  if (snapshot.activeScenarios.length > 0) return false;
  if (snapshot.items.length !== fixture.items.length) return false;

  for (let i = 0; i < fixture.items.length; i += 1) {
    const initialItem = fixture.items[i];
    const currentItem = snapshot.items[i];
    if (
      currentItem.id !== initialItem.id ||
      currentItem.enabled !== initialItem.enabled ||
      currentItem.amountMinor !== initialItem.amountMinor ||
      currentItem.isCustom !== initialItem.isCustom
    ) {
      return false;
    }
  }

  return true;
}

function applySnapshot(
  fixture: DemoCashflowFixture,
  nextSnapshot: DemoCashflowSnapshot,
  nextHistory: Array<DemoCashflowSnapshot>,
): DemoCashflowState {
  const projection = projectDemoCashflow(fixture, nextSnapshot);
  return {
    fixture,
    horizonDays: nextSnapshot.horizonDays,
    activeScenarios: nextSnapshot.activeScenarios,
    items: nextSnapshot.items,
    nextCustomId: nextSnapshot.nextCustomId,
    projection,
    history: nextHistory,
    isModified: !matchesInitialFixture(fixture, nextSnapshot),
  };
}

export function createInitialDemoCashflowState(fixture: DemoCashflowFixture): DemoCashflowState {
  const initialSnapshot: DemoCashflowSnapshot = {
    horizonDays: fixture.defaultHorizonDays,
    activeScenarios: [],
    items: cloneItems(fixture.items),
    nextCustomId: 1,
  };
  return {
    fixture,
    horizonDays: initialSnapshot.horizonDays,
    activeScenarios: initialSnapshot.activeScenarios,
    items: initialSnapshot.items,
    nextCustomId: initialSnapshot.nextCustomId,
    projection: projectDemoCashflow(fixture, initialSnapshot),
    history: [],
    isModified: false,
  };
}

export function countCustomCashflowExpenses(items: ReadonlyArray<DemoCashflowItem>): number {
  let count = 0;
  for (const item of items) {
    if (item.isCustom) count += 1;
  }
  return count;
}

export function demoCashflowReducer(state: DemoCashflowState, action: DemoCashflowAction): DemoCashflowState {
  switch (action.type) {
    case 'toggleScenario': {
      if (!VALID_SCENARIO_IDS.has(action.scenarioId)) return state;
      const currentSnapshot = takeSnapshot(state);
      const isActive = state.activeScenarios.includes(action.scenarioId);
      const nextActiveScenarios = isActive
        ? state.activeScenarios.filter((id) => id !== action.scenarioId)
        : [...state.activeScenarios, action.scenarioId];

      return applySnapshot(
        state.fixture,
        {
          ...currentSnapshot,
          activeScenarios: nextActiveScenarios,
        },
        pushHistory(state.history, currentSnapshot),
      );
    }

    case 'toggleItem': {
      const index = state.items.findIndex((item) => item.id === action.itemId);
      if (index === -1) return state;

      const currentSnapshot = takeSnapshot(state);
      const nextItems = cloneItems(state.items);
      nextItems[index] = {
        ...nextItems[index],
        enabled: !nextItems[index].enabled,
      };

      return applySnapshot(
        state.fixture,
        {
          ...currentSnapshot,
          items: nextItems,
        },
        pushHistory(state.history, currentSnapshot),
      );
    }

    case 'setItemAmount': {
      const index = state.items.findIndex((item) => item.id === action.itemId);
      if (index === -1) return state;

      // Custom expenses must stay strictly positive (> €0.00), matching addCustomExpense.
      // Built-in sample items allow €0.00 so visitors can zero out a sample item without deleting it.
      if (state.items[index].isCustom && action.amountMinor <= 0n) {
        return state;
      }

      const clampedAmount = clampMinor(action.amountMinor);
      if (clampedAmount === state.items[index].amountMinor) return state;

      const currentSnapshot = takeSnapshot(state);
      const nextItems = cloneItems(state.items);
      nextItems[index] = {
        ...nextItems[index],
        amountMinor: clampedAmount,
      };

      return applySnapshot(
        state.fixture,
        {
          ...currentSnapshot,
          items: nextItems,
        },
        pushHistory(state.history, currentSnapshot),
      );
    }

    case 'addCustomExpense': {
      if (countCustomCashflowExpenses(state.items) >= MAX_CUSTOM_CASHFLOW_EXPENSES) {
        return state;
      }

      const nameCheck = validateCustomExpenseName(action.name);
      if (!nameCheck.ok) return state;

      if (action.amountMinor <= 0n || action.amountMinor > MAX_DEMO_EURO_MINOR) {
        return state;
      }

      const currentSnapshot = takeSnapshot(state);
      const newItem: DemoCashflowItem = {
        id: `custom-expense-${state.nextCustomId}`,
        name: nameCheck.value,
        direction: 'outflow',
        dayOfMonth: clampDayOfMonth(action.dayOfMonth ?? DEFAULT_CUSTOM_EXPENSE_DAY),
        amountMinor: action.amountMinor,
        enabled: true,
        isCustom: true,
      };

      return applySnapshot(
        state.fixture,
        {
          ...currentSnapshot,
          items: [...cloneItems(state.items), newItem],
          nextCustomId: state.nextCustomId + 1,
        },
        pushHistory(state.history, currentSnapshot),
      );
    }

    case 'removeCustomExpense': {
      const target = state.items.find((item) => item.id === action.itemId);
      if (!target || !target.isCustom) return state;

      const currentSnapshot = takeSnapshot(state);
      const nextItems = cloneItems(state.items.filter((item) => item.id !== action.itemId));

      return applySnapshot(
        state.fixture,
        {
          ...currentSnapshot,
          items: nextItems,
        },
        pushHistory(state.history, currentSnapshot),
      );
    }

    case 'setHorizon': {
      if (!VALID_HORIZONS.has(action.horizonDays)) return state;
      if (action.horizonDays === state.horizonDays) return state;

      const currentSnapshot = takeSnapshot(state);
      return applySnapshot(
        state.fixture,
        {
          ...currentSnapshot,
          horizonDays: action.horizonDays,
        },
        pushHistory(state.history, currentSnapshot),
      );
    }

    case 'undo': {
      if (state.history.length === 0) return state;
      const previousSnapshot = state.history[state.history.length - 1];
      const nextHistory = state.history.slice(0, -1);
      return applySnapshot(state.fixture, previousSnapshot, nextHistory);
    }

    case 'reset': {
      if (!state.isModified && state.history.length === 0) return state;
      return createInitialDemoCashflowState(state.fixture);
    }
  }
}
