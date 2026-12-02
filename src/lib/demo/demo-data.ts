import type { BalanceHistoryDatum } from '@/components/banking/charts/balance-history-chart';
import type { CashflowDatum } from '@/components/banking/charts/cashflow-projection-chart';
import type { SpendingDatum } from '@/components/banking/charts/spending-by-category-chart';
import type { PlanProgressDatum } from '@/components/banking/dashboard/dashboard-plan-buckets';
import type { SafeToSpendBreakdown } from '@/components/banking/dashboard/safe-to-spend-sheet';
import type { UpcomingPaymentDatum } from '@/components/banking/dashboard/upcoming-payments-card';
import type { AppLocale } from '@/lib/i18n';
import type { Money } from '@/lib/money';

export type DemoCashTotal = {
  booked: Money;
  available: Money;
  accountCount: number;
};

export type DemoNetWorthTotal = {
  cash: Money;
  assets?: Money;
  debts: Money;
  netWorth: Money;
};

export type DemoDashboardOverview = {
  cashTotals: Array<DemoCashTotal>;
  netWorth: Array<DemoNetWorthTotal>;
};

export type DemoRecentTransaction = {
  id: string;
  description: string;
  bookingDate: string;
  amount: Money;
  direction: 'DBIT' | 'CRDT';
  accountName: string;
};

export type DemoDashboardData = {
  currency: 'EUR';
  period: string;
  scopeLabel: string;
  accounts: Array<{
    _id: string;
    alias: string;
    name: string;
    institutionName: string;
    ibanMasked: string;
  }>;
  overview: DemoDashboardOverview;
  safeToSpend: Array<SafeToSpendBreakdown>;
  projectedEndBalance: Money;
  firstNegativeDate: string | undefined;
  cashflowSeries: Array<CashflowDatum>;
  balanceHistory: Array<BalanceHistoryDatum>;
  spendingByCategory: Array<SpendingDatum>;
  planBuckets: Array<PlanProgressDatum>;
  upcomingPayments: Array<UpcomingPaymentDatum>;
  recentTransactions: Array<DemoRecentTransaction>;
};

const EUR = 'EUR' as const;
const MS_PER_DAY = 86_400_000;

function eur(amountMinor: bigint): Money {
  return { amountMinor, currency: EUR };
}

function minorToMajor(amountMinor: bigint): number {
  return Number(amountMinor) / 100;
}

function toUtcMidnight(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function addUtcDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

function daysBetweenUtc(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / MS_PER_DAY);
}

function formatUtcIso(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatUtcPeriod(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function nextPaydayOn27th(todayUtc: Date): Date {
  const year = todayUtc.getUTCFullYear();
  const month = todayUtc.getUTCMonth();
  if (todayUtc.getUTCDate() < 27) {
    return new Date(Date.UTC(year, month, 27));
  }
  return new Date(Date.UTC(year, month + 1, 27));
}

function localizedCopy(locale: AppLocale) {
  if (locale === 'it') {
    return {
      scopeLabel: 'Tutti i conti demo',
      checkingAlias: 'Demo Checking',
      savingsAlias: 'Demo Savings',
      bankName: 'Demo Bank',
      categories: [
        { id: 'housing', name: 'Casa e affitto', spentMinor: 115_000n, fundedMinor: 115_000n },
        { id: 'groceries', name: 'Spesa alimentare', spentMinor: 48_250n, fundedMinor: 60_000n },
        { id: 'dining', name: 'Ristoranti e bar', spentMinor: 21_400n, fundedMinor: 20_000n },
        { id: 'utilities', name: 'Utenze e internet', spentMinor: 17_990n, fundedMinor: 22_000n },
        { id: 'transport', name: 'Trasporti', spentMinor: 12_850n, fundedMinor: 18_000n },
        { id: 'health', name: 'Salute e farmacia', spentMinor: 8_600n, fundedMinor: 15_000n },
        { id: 'subscriptions', name: 'Abbonamenti', spentMinor: 5_790n, fundedMinor: 7_000n },
      ],
      upcoming: {
        streamingBundle: 'Pacchetto streaming e cloud',
        cardStatement: 'Estratto carta mensile',
        transitPass: 'Abbonamento trasporti urbani',
        salary: 'Stipendio mensile',
        rent: 'Affitto appartamento',
        utilities: 'Energia elettrica e gas',
        savingsReserve: 'Accantonamento fondo emergenze',
        fiberInternet: 'Internet fibra casa',
        musicCloud: 'Musica e archiviazione cloud',
        groceriesPlan: 'Spesa settimanale pianificata',
      },
      transactions: [
        { description: 'Mercato Fresco — Spesa settimanale', daysAgo: 1, amountMinor: 7_840n, direction: 'DBIT' as const },
        { description: 'Caffè Centrale', daysAgo: 2, amountMinor: 1_250n, direction: 'DBIT' as const },
        { description: 'Trasporto pubblico mensile', daysAgo: 4, amountMinor: 3_900n, direction: 'DBIT' as const },
        { description: 'Rimborso spese condivise', daysAgo: 5, amountMinor: 4_500n, direction: 'CRDT' as const },
        { description: 'Farmacia Comunale', daysAgo: 7, amountMinor: 2_890n, direction: 'DBIT' as const },
        { description: 'Bolletta luce e gas', daysAgo: 9, amountMinor: 14_500n, direction: 'DBIT' as const },
        { description: 'Pizzeria del Porto', daysAgo: 11, amountMinor: 4_600n, direction: 'DBIT' as const },
        { description: 'Accredito stipendio demo', daysAgo: 15, amountMinor: 285_000n, direction: 'CRDT' as const },
      ],
    };
  }

  return {
    scopeLabel: 'All demo accounts',
    checkingAlias: 'Demo Checking',
    savingsAlias: 'Demo Savings',
    bankName: 'Demo Bank',
    categories: [
      { id: 'housing', name: 'Housing & Rent', spentMinor: 115_000n, fundedMinor: 115_000n },
      { id: 'groceries', name: 'Groceries', spentMinor: 48_250n, fundedMinor: 60_000n },
      { id: 'dining', name: 'Dining & Cafes', spentMinor: 21_400n, fundedMinor: 20_000n },
      { id: 'utilities', name: 'Utilities & Internet', spentMinor: 17_990n, fundedMinor: 22_000n },
      { id: 'transport', name: 'Transport', spentMinor: 12_850n, fundedMinor: 18_000n },
      { id: 'health', name: 'Health & Pharmacy', spentMinor: 8_600n, fundedMinor: 15_000n },
      { id: 'subscriptions', name: 'Subscriptions', spentMinor: 5_790n, fundedMinor: 7_000n },
    ],
    upcoming: {
      streamingBundle: 'Streaming & Cloud Bundle',
      cardStatement: 'Monthly Card Statement',
      transitPass: 'City Transit Pass',
      salary: 'Monthly Salary',
      rent: 'Apartment Rent',
      utilities: 'Electricity & Gas',
      savingsReserve: 'Emergency Reserve Contribution',
      fiberInternet: 'Home Fiber Internet',
      musicCloud: 'Music & Cloud Storage',
      groceriesPlan: 'Planned Weekly Groceries',
    },
    transactions: [
      { description: 'Fresh Market — Weekly Groceries', daysAgo: 1, amountMinor: 7_840n, direction: 'DBIT' as const },
      { description: 'Corner Roasters Cafe', daysAgo: 2, amountMinor: 1_250n, direction: 'DBIT' as const },
      { description: 'Metro Transit Pass', daysAgo: 4, amountMinor: 3_900n, direction: 'DBIT' as const },
      { description: 'Shared Dinner Reimbursement', daysAgo: 5, amountMinor: 4_500n, direction: 'CRDT' as const },
      { description: 'Central Pharmacy', daysAgo: 7, amountMinor: 2_890n, direction: 'DBIT' as const },
      { description: 'Nordic Grid Electricity & Gas', daysAgo: 9, amountMinor: 14_500n, direction: 'DBIT' as const },
      { description: 'Harbor Bistro', daysAgo: 11, amountMinor: 4_600n, direction: 'DBIT' as const },
      { description: 'Monthly Demo Salary', daysAgo: 15, amountMinor: 285_000n, direction: 'CRDT' as const },
    ],
  };
}

function buildBalanceHistory(todayUtc: Date, endBalanceMinor: bigint): Array<BalanceHistoryDatum> {
  const totalDays = 90;
  const startUtc = addUtcDays(todayUtc, -(totalDays - 1));
  const dailyBalancesMinor: Array<{ date: string; rawMinor: bigint }> = [];

  let runningMinor = 0n;
  for (let i = 0; i < totalDays; i += 1) {
    const day = addUtcDays(startUtc, i);
    const dayOfMonth = day.getUTCDate();

    if (i > 0) {
      if (dayOfMonth === 27) {
        runningMinor += 285_000n;
      }
      if (dayOfMonth === 1) {
        runningMinor -= 115_000n;
      } else if (dayOfMonth === 5) {
        runningMinor -= 14_500n;
      } else if (dayOfMonth === 10) {
        runningMinor -= 3_490n;
      } else if (dayOfMonth === 15) {
        runningMinor -= 42_000n;
      } else {
        // Deterministic day-of-month living expenses (~€22–€38/day)
        const dailyExpenseMinor = BigInt(2_200 + ((dayOfMonth * 530) % 1_650));
        runningMinor -= dailyExpenseMinor;
      }
    }

    dailyBalancesMinor.push({ date: formatUtcIso(day), rawMinor: runningMinor });
  }

  // Anchor the final point to the exact current available cash so KPI and chart align.
  const finalRaw = dailyBalancesMinor.at(-1)?.rawMinor ?? 0n;
  const offset = endBalanceMinor - finalRaw;

  return dailyBalancesMinor.map(({ date, rawMinor }) => {
    const adjusted = rawMinor + offset;
    return {
      date,
      balance: minorToMajor(adjusted),
      money: eur(adjusted),
    };
  });
}

export function buildDemoDashboardData(today: Date, locale: AppLocale = 'en'): DemoDashboardData {
  const todayUtc = toUtcMidnight(today);
  const copy = localizedCopy(locale);

  const checkingAccount = {
    _id: 'demo-checking',
    alias: copy.checkingAlias,
    name: copy.checkingAlias,
    institutionName: copy.bankName,
    ibanMasked: '•••• 1042',
  };
  const savingsAccount = {
    _id: 'demo-savings',
    alias: copy.savingsAlias,
    name: copy.savingsAlias,
    institutionName: copy.bankName,
    ibanMasked: '•••• 8821',
  };

  // Observed cash across Demo Checking (€3,450.00) + Demo Savings (€5,200.00)
  const availableCashMinor = 865_000n;
  const bookedCashMinor = 871_250n;
  const assetsMinor = 1_240_000n;
  const debtsMinor = 42_000n;
  const netWorthMinor = availableCashMinor + assetsMinor - debtsMinor;

  const overview: DemoDashboardOverview = {
    cashTotals: [
      {
        available: eur(availableCashMinor),
        booked: eur(bookedCashMinor),
        accountCount: 2,
      },
    ],
    netWorth: [
      {
        cash: eur(availableCashMinor),
        assets: eur(assetsMinor),
        debts: eur(debtsMinor),
        netWorth: eur(netWorthMinor),
      },
    ],
  };

  const salaryDateUtc = nextPaydayOn27th(todayUtc);
  const daysToSalary = daysBetweenUtc(todayUtc, salaryDateUtc);
  const afterSalaryYear = salaryDateUtc.getUTCFullYear();
  const afterSalaryNextMonth = salaryDateUtc.getUTCMonth() + 1;

  const upcomingPayments: Array<UpcomingPaymentDatum> = [];

  if (daysToSalary >= 4) {
    upcomingPayments.push({
      id: 'demo-up-streaming-pre',
      name: copy.upcoming.streamingBundle,
      dueDate: formatUtcIso(addUtcDays(todayUtc, 2)),
      amount: eur(2_790n),
      direction: 'outflow',
      source: 'subscription',
      account: checkingAccount,
    });
  }
  if (daysToSalary >= 8) {
    upcomingPayments.push({
      id: 'demo-up-card-statement',
      name: copy.upcoming.cardStatement,
      dueDate: formatUtcIso(addUtcDays(todayUtc, 6)),
      amount: eur(42_000n),
      direction: 'outflow',
      source: 'creditStatement',
      account: checkingAccount,
    });
  }
  if (daysToSalary >= 13) {
    upcomingPayments.push({
      id: 'demo-up-transit',
      name: copy.upcoming.transitPass,
      dueDate: formatUtcIso(addUtcDays(todayUtc, 11)),
      amount: eur(5_800n),
      direction: 'outflow',
      source: 'plannedExpense',
      account: checkingAccount,
    });
  }

  const salaryAmountMinor = 285_000n;
  upcomingPayments.push(
    {
      id: 'demo-up-salary',
      name: copy.upcoming.salary,
      dueDate: formatUtcIso(salaryDateUtc),
      amount: eur(salaryAmountMinor),
      direction: 'inflow',
      source: 'plannedExpense',
      account: checkingAccount,
    },
    {
      id: 'demo-up-rent',
      name: copy.upcoming.rent,
      dueDate: formatUtcIso(new Date(Date.UTC(afterSalaryYear, afterSalaryNextMonth, 1))),
      amount: eur(115_000n),
      direction: 'outflow',
      source: 'plannedExpense',
      account: checkingAccount,
    },
    {
      id: 'demo-up-utilities',
      name: copy.upcoming.utilities,
      dueDate: formatUtcIso(new Date(Date.UTC(afterSalaryYear, afterSalaryNextMonth, 4))),
      amount: eur(14_500n),
      direction: 'outflow',
      source: 'plannedExpense',
      account: checkingAccount,
    },
    {
      id: 'demo-up-savings-reserve',
      name: copy.upcoming.savingsReserve,
      dueDate: formatUtcIso(new Date(Date.UTC(afterSalaryYear, afterSalaryNextMonth, 6))),
      amount: eur(15_000n),
      direction: 'outflow',
      source: 'scheduledTransaction',
      account: savingsAccount,
    },
    {
      id: 'demo-up-fiber',
      name: copy.upcoming.fiberInternet,
      dueDate: formatUtcIso(new Date(Date.UTC(afterSalaryYear, afterSalaryNextMonth, 8))),
      amount: eur(3_490n),
      direction: 'outflow',
      source: 'subscription',
      account: checkingAccount,
    },
    {
      id: 'demo-up-music-cloud',
      name: copy.upcoming.musicCloud,
      dueDate: formatUtcIso(new Date(Date.UTC(afterSalaryYear, afterSalaryNextMonth, 11))),
      amount: eur(2_290n),
      direction: 'outflow',
      source: 'subscription',
      account: checkingAccount,
    },
    {
      id: 'demo-up-groceries',
      name: copy.upcoming.groceriesPlan,
      dueDate: formatUtcIso(new Date(Date.UTC(afterSalaryYear, afterSalaryNextMonth, 14))),
      amount: eur(12_500n),
      direction: 'outflow',
      source: 'plannedExpense',
      account: checkingAccount,
    },
  );

  upcomingPayments.sort((left, right) => left.dueDate.localeCompare(right.dueDate));

  // Build cash-flow projection series starting from today's available cash.
  const cashflowSeries: Array<CashflowDatum> = [
    {
      date: formatUtcIso(todayUtc),
      balance: minorToMajor(availableCashMinor),
      money: eur(availableCashMinor),
    },
  ];
  let projectedMinor = availableCashMinor;
  for (const payment of upcomingPayments) {
    projectedMinor += payment.direction === 'inflow' ? payment.amount.amountMinor : -payment.amount.amountMinor;
    const previous = cashflowSeries.at(-1);
    if (previous && previous.date === payment.dueDate) {
      previous.balance = minorToMajor(projectedMinor);
      previous.money = eur(projectedMinor);
    } else {
      cashflowSeries.push({
        date: payment.dueDate,
        balance: minorToMajor(projectedMinor),
        money: eur(projectedMinor),
      });
    }
  }

  const projectedEndBalance = cashflowSeries.at(-1)?.money ?? eur(availableCashMinor);
  const firstNegativeDate = cashflowSeries.find((point) => point.money.amountMinor < 0n)?.date;

  const upcomingOutflows = upcomingPayments.filter((item) => item.direction === 'outflow');
  const committedOutflowsMinor = upcomingOutflows.reduce((sum, item) => sum + item.amount.amountMinor, 0n);
  const moneyBoxFundingMinor = 35_000n;
  const safeToSpendMinor = availableCashMinor - committedOutflowsMinor - moneyBoxFundingMinor;
  const safeToSpendWithIncomeMinor = safeToSpendMinor + salaryAmountMinor;

  const cycleEndDateIso = cashflowSeries.at(-1)?.date ?? formatUtcIso(addUtcDays(todayUtc, 30));
  const cycleEndUtc = new Date(`${cycleEndDateIso}T00:00:00.000Z`);
  const daysRemaining = Math.max(1, daysBetweenUtc(todayUtc, cycleEndUtc));

  const safeToSpend: Array<SafeToSpendBreakdown> = [
    {
      currency: EUR,
      availableCash: eur(availableCashMinor),
      committedOutflows: eur(committedOutflowsMinor),
      moneyBoxFunding: eur(moneyBoxFundingMinor),
      expectedIncome: eur(salaryAmountMinor),
      safeToSpend: eur(safeToSpendMinor),
      safeToSpendWithIncome: eur(safeToSpendWithIncomeMinor),
      cycleStartDate: formatUtcIso(todayUtc),
      cycleEndDate: cycleEndDateIso,
      daysRemaining,
      perDay: eur(safeToSpendMinor / BigInt(daysRemaining)),
      topUpcoming: upcomingOutflows
        .filter(
          (
            item,
          ): item is UpcomingPaymentDatum & {
            source: 'plannedExpense' | 'subscription' | 'scheduledTransaction' | 'creditInstallment' | 'creditStatement';
          } => item.source !== 'plannedTransfer',
        )
        .slice(0, 4)
        .map((item) => ({
          name: item.name,
          dueDate: item.dueDate,
          amount: item.amount,
          kind: item.source,
        })),
    },
  ];

  const spendingByCategory: Array<SpendingDatum> = copy.categories.map((category) => ({
    name: category.name,
    amount: minorToMajor(category.spentMinor),
    money: eur(category.spentMinor),
  }));

  const planBuckets: Array<PlanProgressDatum> = copy.categories.map((category) => ({
    id: `demo-bucket-${category.id}`,
    name: category.name,
    spent: eur(category.spentMinor),
    funded: eur(category.fundedMinor),
    remaining: eur(category.fundedMinor - category.spentMinor),
  }));

  const balanceHistory = buildBalanceHistory(todayUtc, availableCashMinor);

  const recentTransactions: Array<DemoRecentTransaction> = copy.transactions.map((tx, index) => ({
    id: `demo-tx-${index + 1}`,
    description: tx.description,
    bookingDate: formatUtcIso(addUtcDays(todayUtc, -tx.daysAgo)),
    amount: eur(tx.amountMinor),
    direction: tx.direction,
    accountName: checkingAccount.alias,
  }));

  return {
    currency: EUR,
    period: formatUtcPeriod(todayUtc),
    scopeLabel: copy.scopeLabel,
    accounts: [checkingAccount, savingsAccount],
    overview,
    safeToSpend,
    projectedEndBalance,
    firstNegativeDate,
    cashflowSeries,
    balanceHistory,
    spendingByCategory,
    planBuckets,
    upcomingPayments,
    recentTransactions,
  };
}
