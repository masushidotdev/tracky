import type { AppLocale } from '@/lib/i18n';
import type { Money } from '@/lib/money';

export type DemoPlanBucket = {
  id: string;
  name: string;
  assigned: Money;
  spent: Money;
  available: Money;
};

export type DemoPlanGroup = {
  id: string;
  name: string;
  buckets: Array<DemoPlanBucket>;
};

export type DemoPlanTotals = {
  assigned: Money;
  spent: Money;
  available: Money;
};

export type DemoPlanData = {
  currency: 'EUR';
  period: string;
  income: Money;
  readyToAssign: Money;
  groups: Array<DemoPlanGroup>;
  totals: DemoPlanTotals;
};

type RawBucketSpec = {
  id: string;
  name: Record<AppLocale, string>;
  assignedMinor: bigint;
  spentMinor: bigint;
};

type RawGroupSpec = {
  id: string;
  name: Record<AppLocale, string>;
  buckets: Array<RawBucketSpec>;
};

const EUR = 'EUR' as const;
const MONTHLY_INCOME_MINOR = 240_000n; // €2,400.00

function eur(amountMinor: bigint): Money {
  return { amountMinor, currency: EUR };
}

function formatUtcPeriod(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

const PLAN_GROUPS: Array<RawGroupSpec> = [
  {
    id: 'fixed-bills',
    name: { en: 'Fixed bills', it: 'Spese fisse' },
    buckets: [
      {
        id: 'housing-rent',
        name: { en: 'Housing & rent', it: 'Casa e affitto' },
        assignedMinor: 95_000n,
        spentMinor: 95_000n,
      },
      {
        id: 'utilities-internet',
        name: { en: 'Utilities & internet', it: 'Utenze e internet' },
        assignedMinor: 16_500n,
        spentMinor: 14_200n,
      },
      {
        id: 'insurance-phone',
        name: { en: 'Insurance & phone', it: 'Assicurazioni e telefono' },
        assignedMinor: 12_500n,
        spentMinor: 12_500n,
      },
    ],
  },
  {
    id: 'everyday',
    name: { en: 'Everyday', it: 'Spese quotidiane' },
    buckets: [
      {
        id: 'groceries',
        name: { en: 'Groceries', it: 'Spesa alimentare' },
        assignedMinor: 42_000n,
        spentMinor: 27_450n,
      },
      {
        id: 'transport',
        name: { en: 'Transport', it: 'Trasporti' },
        assignedMinor: 13_000n,
        spentMinor: 7_800n,
      },
      {
        id: 'health-pharmacy',
        name: { en: 'Health & pharmacy', it: 'Salute e farmacia' },
        assignedMinor: 8_000n,
        spentMinor: 2_650n,
      },
    ],
  },
  {
    id: 'savings-goals',
    name: { en: 'Savings & goals', it: 'Risparmi e obiettivi' },
    buckets: [
      {
        id: 'emergency-fund',
        name: { en: 'Emergency fund', it: 'Fondo emergenze' },
        assignedMinor: 20_000n,
        spentMinor: 0n,
      },
      {
        id: 'annual-travel',
        name: { en: 'Annual bills & travel', it: 'Spese annuali e viaggi' },
        assignedMinor: 15_000n,
        spentMinor: 4_500n,
      },
    ],
  },
  {
    id: 'fun-flexible',
    name: { en: 'Fun & flexible', it: 'Tempo libero' },
    buckets: [
      {
        id: 'dining-cafes',
        name: { en: 'Dining & cafes', it: 'Ristoranti e bar' },
        assignedMinor: 10_000n,
        spentMinor: 9_200n,
      },
      {
        id: 'subscriptions',
        name: { en: 'Subscriptions & streaming', it: 'Abbonamenti e streaming' },
        assignedMinor: 4_000n,
        spentMinor: 2_790n,
      },
      {
        id: 'books-hobbies',
        name: { en: 'Books & hobbies', it: 'Libri e tempo libero' },
        assignedMinor: 4_000n,
        spentMinor: 1_850n,
      },
    ],
  },
];

export function buildDemoPlanData(today: Date, locale: AppLocale = 'en'): DemoPlanData {
  let totalAssignedMinor = 0n;
  let totalSpentMinor = 0n;
  let totalAvailableMinor = 0n;

  const groups: Array<DemoPlanGroup> = PLAN_GROUPS.map((group) => ({
    id: group.id,
    name: group.name[locale],
    buckets: group.buckets.map((bucket) => {
      const availableMinor = bucket.assignedMinor - bucket.spentMinor;
      totalAssignedMinor += bucket.assignedMinor;
      totalSpentMinor += bucket.spentMinor;
      totalAvailableMinor += availableMinor;

      return {
        id: bucket.id,
        name: bucket.name[locale],
        assigned: eur(bucket.assignedMinor),
        spent: eur(bucket.spentMinor),
        available: eur(availableMinor),
      };
    }),
  }));

  return {
    currency: EUR,
    period: formatUtcPeriod(today),
    income: eur(MONTHLY_INCOME_MINOR),
    readyToAssign: eur(MONTHLY_INCOME_MINOR - totalAssignedMinor),
    groups,
    totals: {
      assigned: eur(totalAssignedMinor),
      spent: eur(totalSpentMinor),
      available: eur(totalAvailableMinor),
    },
  };
}
