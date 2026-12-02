import * as React from 'react';

import type { UpcomingPaymentDatum } from '@/components/banking/dashboard/upcoming-payments-card';
import type { DemoRecentTransaction } from '@/lib/demo/demo-data';
import type { AppLocale } from '@/lib/i18n';
import type { Money } from '@/lib/money';
import { Amount } from '@/components/app/amount';
import { BalanceHistoryChart } from '@/components/banking/charts/balance-history-chart';
import { CashflowProjectionChart } from '@/components/banking/charts/cashflow-projection-chart';
import { PlanProgressChart } from '@/components/banking/charts/plan-progress-chart';
import { SpendingByCategoryChart } from '@/components/banking/charts/spending-by-category-chart';
import { DASHBOARD_PLAN_BUCKET_LIMIT } from '@/components/banking/dashboard/dashboard-plan-buckets';
import { KpiRow } from '@/components/banking/dashboard/kpi-row';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TooltipProvider } from '@/components/ui/tooltip';
import { accountLabel } from '@/lib/accounts';
import { BalancePrivacyProvider } from '@/lib/balance-privacy-context';
import { buildDemoDashboardData } from '@/lib/demo/demo-data';
import { formatIsoDate } from '@/lib/format';
import { FixedLocaleProvider, useI18n } from '@/lib/i18n';

type PaymentGroup = {
  id: string;
  account?: UpcomingPaymentDatum['account'];
  payments: Array<UpcomingPaymentDatum>;
  totals: Array<Money>;
};

function groupPayments(data: Array<UpcomingPaymentDatum>): Array<PaymentGroup> {
  const groups = new Map<string, PaymentGroup>();
  for (const payment of data) {
    const id = payment.account?._id ?? 'unknown';
    const group = groups.get(id) ?? { id, account: payment.account, payments: [], totals: [] };
    group.payments.push(payment);
    if (payment.direction === 'outflow') {
      const total = group.totals.find((money) => money.currency === payment.amount.currency);
      if (total) {
        total.amountMinor += payment.amount.amountMinor;
      } else {
        group.totals.push({ amountMinor: payment.amount.amountMinor, currency: payment.amount.currency });
      }
    }
    groups.set(id, group);
  }
  return [...groups.values()].map((group) => ({
    ...group,
    payments: group.payments.toSorted((left, right) => left.dueDate.localeCompare(right.dueDate)),
    totals: group.totals.toSorted((left, right) => left.currency.localeCompare(right.currency)),
  }));
}

function DemoRecentTransactionsCard({ transactions }: { transactions: Array<DemoRecentTransaction> }) {
  const { intlLocale, t } = useI18n();

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{t('dashboard.recent.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="divide-y divide-border/60">
          {transactions.map((transaction) => (
            <div key={transaction.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{transaction.description}</div>
                <div className="text-xs text-muted-foreground">
                  {formatIsoDate(transaction.bookingDate, intlLocale)} · {transaction.accountName}
                </div>
              </div>
              <div className="shrink-0 text-sm font-medium">
                <Amount
                  money={transaction.amount}
                  variant="signed"
                  direction={transaction.direction}
                  sensitive={false}
                />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function DemoUpcomingPaymentsCard({ data }: { data: Array<UpcomingPaymentDatum> }) {
  const { intlLocale, t } = useI18n();
  const groups = groupPayments(data);
  const defaultOpenGroup = groups[0]?.id;

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{t('dashboard.upcoming.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <Accordion type="single" collapsible defaultValue={defaultOpenGroup}>
          {groups.map((group) => (
            <AccordionItem key={group.id} value={group.id}>
              <AccordionTrigger>
                <span className="min-w-0">
                  <span className="block truncate">
                    {accountLabel(group.account, t('planning.cashflow.unknownAccount'))}
                  </span>
                  <span className="text-xs font-normal text-muted-foreground">
                    {t('dashboard.upcoming.groupCount', { count: group.payments.length })}
                  </span>
                </span>
                <span className="mr-2 flex shrink-0 flex-wrap justify-end gap-x-1.5">
                  {group.totals.map((total) => (
                    <Amount key={total.currency} money={total} variant="neutral" />
                  ))}
                </span>
              </AccordionTrigger>
              <AccordionContent>
                <div className="divide-y divide-border/60">
                  {group.payments.map((payment) => (
                    <div key={payment.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{payment.name}</div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>{formatIsoDate(payment.dueDate, intlLocale)}</span>
                          <Badge variant="secondary">
                            {t(
                              payment.source === 'plannedExpense' && payment.direction === 'inflow'
                                ? 'planning.cashflow.source.plannedIncome'
                                : `planning.cashflow.source.${payment.source}`,
                            )}
                          </Badge>
                        </div>
                      </div>
                      <div className="shrink-0 text-sm font-medium">
                        <Amount
                          money={payment.amount}
                          variant="signed"
                          direction={payment.direction === 'outflow' ? 'DBIT' : 'CRDT'}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </CardContent>
    </Card>
  );
}

function DemoDashboardContent({ locale, today }: { locale: AppLocale; today?: Date }) {
  const { t } = useI18n();
  const data = React.useMemo(() => buildDemoDashboardData(today ?? new Date(), locale), [locale, today]);
  const planChartData = React.useMemo(
    () => data.planBuckets.slice(0, DASHBOARD_PLAN_BUCKET_LIMIT),
    [data.planBuckets],
  );
  const readOnlyLabel = locale === 'it' ? 'Sola lettura · Dati di esempio' : 'Read-only · Sample data';

  return (
    <div className="flex flex-col gap-4 rounded-2xl border bg-background p-4 font-sans text-foreground shadow-sm sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="secondary">{readOnlyLabel}</Badge>
          <span>{data.accounts.map((account) => account.alias).join(' · ')}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <div
            aria-label={t('dashboard.scope.all')}
            className="inline-flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm text-muted-foreground"
          >
            {data.scopeLabel}
          </div>
          <div
            aria-label={t('charts.dashboard.period')}
            className="inline-flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm tabular-nums text-muted-foreground"
          >
            {data.period}
          </div>
        </div>
      </div>

      <KpiRow
        overview={data.overview}
        projection={data.projectedEndBalance}
        safeToSpend={data.safeToSpend}
        scopeLabel={data.scopeLabel}
        planBuckets={data.planBuckets}
        upcomingPayments={data.upcomingPayments}
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <SpendingByCategoryChart
          data={data.spendingByCategory}
          currency={data.currency}
          period={data.period}
          scopeLabel={data.scopeLabel}
        />
        <CashflowProjectionChart
          data={data.cashflowSeries}
          currency={data.currency}
          accountLabel={data.scopeLabel}
          firstNegativeDate={data.firstNegativeDate}
        />
        <PlanProgressChart data={planChartData} period={data.period} />
        <BalanceHistoryChart data={data.balanceHistory} currency={data.currency} scopeLabel={data.scopeLabel} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <DemoRecentTransactionsCard transactions={data.recentTransactions} />
        <DemoUpcomingPaymentsCard data={data.upcomingPayments} />
      </div>
    </div>
  );
}

export function DemoDashboard({ locale, today }: { locale: AppLocale; today?: Date }) {
  return (
    <FixedLocaleProvider locale={locale}>
      <BalancePrivacyProvider initialHidden={false}>
        <TooltipProvider>
          <DemoDashboardContent locale={locale} today={today} />
        </TooltipProvider>
      </BalancePrivacyProvider>
    </FixedLocaleProvider>
  );
}
