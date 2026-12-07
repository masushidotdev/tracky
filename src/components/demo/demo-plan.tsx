import * as React from 'react';

import type { DemoPlanBucket, DemoPlanGroup } from '@/lib/demo/demo-plan-data';
import type { AppLocale } from '@/lib/i18n';
import type { Money } from '@/lib/money';
import { Amount } from '@/components/app/amount';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { BalancePrivacyProvider } from '@/lib/balance-privacy-context';
import { buildDemoPlanData } from '@/lib/demo/demo-plan-data';
import { FixedLocaleProvider } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const demoPlanCopy = {
  en: {
    readOnlyLabel: 'Read-only · Sample data',
    householdLabel: 'Sample euro household · Demo Checking & Demo Savings',
    periodAriaLabel: 'Plan month',
    readyToAssignTitle: 'Ready to assign',
    readyToAssignBadge: 'Zero-based',
    readyToAssignNote: 'Every euro has a job: all sample monthly income is assigned across your buckets.',
    incomeLabel: 'Monthly income',
    assignedLabel: 'Assigned',
    activityLabel: 'Activity',
    availableLabel: 'Available',
    categoryColumn: 'Category',
    tableTitle: 'Monthly buckets',
    tableCaption: 'Read-only zero-based monthly plan with sample euro buckets grouped by category.',
    totalsRowLabel: 'Month total',
    statusSettled: 'Spent',
    statusNearlySpent: 'Nearly spent',
    statusSaved: 'Reserved',
    progressLabel: (name: string, pct: number) => `${name}: ${pct}% spent`,
    pctSpent: (pct: number) => `${pct}% spent`,
  },
  it: {
    readOnlyLabel: 'Sola lettura · Dati di esempio',
    householdLabel: 'Famiglia di esempio in euro · Demo Checking e Demo Savings',
    periodAriaLabel: 'Mese del piano',
    readyToAssignTitle: 'Da assegnare',
    readyToAssignBadge: 'Zero-based',
    readyToAssignNote: 'Ogni euro ha un lavoro: tutte le entrate mensili di esempio sono assegnate ai bucket.',
    incomeLabel: 'Entrate del mese',
    assignedLabel: 'Assegnato',
    activityLabel: 'Attività',
    availableLabel: 'Disponibile',
    categoryColumn: 'Categoria',
    tableTitle: 'Bucket del mese',
    tableCaption: 'Piano mensile zero-based in sola lettura con bucket di esempio in euro raggruppati per categoria.',
    totalsRowLabel: 'Totale mese',
    statusSettled: 'Speso',
    statusNearlySpent: 'Quasi esaurito',
    statusSaved: 'Riservato',
    progressLabel: (name: string, pct: number) => `${name}: ${pct}% speso`,
    pctSpent: (pct: number) => `${pct}% speso`,
  },
} as const;

function spentPercentage(bucket: DemoPlanBucket): number {
  if (bucket.assigned.amountMinor <= 0n) return 0;
  const raw = Number((bucket.spent.amountMinor * 100n) / bucket.assigned.amountMinor);
  return Math.max(0, Math.min(100, raw));
}

function sumGroup(group: DemoPlanGroup): { assigned: Money; spent: Money; available: Money } {
  const currency = 'EUR' as const;
  let assigned = 0n;
  let spent = 0n;
  let available = 0n;
  for (const bucket of group.buckets) {
    assigned += bucket.assigned.amountMinor;
    spent += bucket.spent.amountMinor;
    available += bucket.available.amountMinor;
  }
  return {
    assigned: { amountMinor: assigned, currency },
    spent: { amountMinor: spent, currency },
    available: { amountMinor: available, currency },
  };
}

function ActivityAmount({ money, className }: { money: Money; className?: string }) {
  if (money.amountMinor === 0n) {
    return (
      <Amount money={money} variant="neutral" sensitive={false} className={cn('text-muted-foreground', className)} />
    );
  }
  return <Amount money={money} variant="signed" direction="DBIT" sensitive={false} className={className} />;
}

function DemoPlanContent({ locale, today }: { locale: AppLocale; today?: Date }) {
  const copy = demoPlanCopy[locale];
  const data = React.useMemo(() => buildDemoPlanData(today ?? new Date(), locale), [locale, today]);

  return (
    <div className="flex flex-col gap-4 rounded-2xl border bg-background p-4 font-sans text-foreground shadow-sm sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="secondary">{copy.readOnlyLabel}</Badge>
          <span>{copy.householdLabel}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <div
            aria-label={copy.periodAriaLabel}
            className="inline-flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm tabular-nums text-muted-foreground"
          >
            {data.period}
          </div>
        </div>
      </div>

      <Card size="sm">
        <CardHeader className="gap-2 sm:flex sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>{copy.readyToAssignTitle}</CardTitle>
              <Badge variant="secondary">{copy.readyToAssignBadge}</Badge>
            </div>
            <CardDescription>{copy.readyToAssignNote}</CardDescription>
          </div>
          <div className="pt-1 text-2xl font-semibold tracking-tight sm:pt-0 sm:text-right sm:text-3xl">
            <Amount money={data.readyToAssign} variant="balance" sensitive={false} />
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-3 border-t pt-3 text-sm sm:grid-cols-4">
            <div className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">{copy.incomeLabel}</dt>
              <dd className="font-medium">
                <Amount money={data.income} variant="neutral" sensitive={false} />
              </dd>
            </div>
            <div className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">{copy.assignedLabel}</dt>
              <dd className="font-medium">
                <Amount money={data.totals.assigned} variant="neutral" sensitive={false} />
              </dd>
            </div>
            <div className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">{copy.activityLabel}</dt>
              <dd className="font-medium">
                <ActivityAmount money={data.totals.spent} />
              </dd>
            </div>
            <div className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">{copy.availableLabel}</dt>
              <dd className="font-medium">
                <Amount money={data.totals.available} variant="balance" sensitive={false} />
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader>
          <CardTitle>{copy.tableTitle}</CardTitle>
        </CardHeader>
        <CardContent className="px-0 sm:px-4">
          <Table>
            <TableCaption className="sr-only">{copy.tableCaption}</TableCaption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col" className="min-w-[190px]">
                  {copy.categoryColumn}
                </TableHead>
                <TableHead scope="col" className="text-right">
                  {copy.assignedLabel}
                </TableHead>
                <TableHead scope="col" className="text-right">
                  {copy.activityLabel}
                </TableHead>
                <TableHead scope="col" className="text-right">
                  {copy.availableLabel}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.groups.map((group) => {
                const groupTotals = sumGroup(group);
                return (
                  <React.Fragment key={group.id}>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <th
                        scope="row"
                        className="p-3 text-left align-middle text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                      >
                        {group.name}
                      </th>
                      <TableCell className="text-right text-xs font-semibold text-muted-foreground">
                        <Amount money={groupTotals.assigned} variant="neutral" sensitive={false} />
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold text-muted-foreground">
                        <ActivityAmount money={groupTotals.spent} />
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold text-muted-foreground">
                        <Amount money={groupTotals.available} variant="balance" sensitive={false} />
                      </TableCell>
                    </TableRow>

                    {group.buckets.map((bucket) => {
                      const pct = spentPercentage(bucket);
                      const isSettled = bucket.available.amountMinor === 0n;
                      const isNearlySpent = !isSettled && pct >= 85;
                      const isUntouched = bucket.spent.amountMinor === 0n;

                      return (
                        <TableRow key={bucket.id}>
                          <th scope="row" className="p-3 text-left align-middle font-normal">
                            <div className="flex flex-col gap-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-sm font-medium text-foreground">{bucket.name}</span>
                                <span className="text-xs tabular-nums text-muted-foreground">
                                  {isSettled
                                    ? copy.statusSettled
                                    : isNearlySpent
                                      ? copy.statusNearlySpent
                                      : isUntouched
                                        ? copy.statusSaved
                                        : copy.pctSpent(pct)}
                                </span>
                              </div>
                              <Progress
                                value={pct}
                                aria-label={copy.progressLabel(bucket.name, pct)}
                                className="h-1.5"
                              />
                            </div>
                          </th>
                          <TableCell className="text-right font-medium">
                            <Amount money={bucket.assigned} variant="neutral" sensitive={false} />
                          </TableCell>
                          <TableCell className="text-right">
                            <ActivityAmount money={bucket.spent} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge
                              variant={isSettled ? 'secondary' : isNearlySpent ? 'outline' : 'secondary'}
                              className={cn(
                                'px-2.5 py-0.5 text-xs font-semibold tabular-nums',
                                isNearlySpent &&
                                  'border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-200',
                                !isSettled &&
                                  !isNearlySpent &&
                                  'bg-emerald-500/10 text-emerald-800 dark:text-emerald-200',
                              )}
                            >
                              <Amount money={bucket.available} variant="balance" sensitive={false} />
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </React.Fragment>
                );
              })}
            </TableBody>
            <TableFooter>
              <TableRow>
                <th scope="row" className="p-3 text-left align-middle font-semibold text-foreground">
                  {copy.totalsRowLabel}
                </th>
                <TableCell className="text-right font-semibold">
                  <Amount money={data.totals.assigned} variant="neutral" sensitive={false} />
                </TableCell>
                <TableCell className="text-right font-semibold">
                  <ActivityAmount money={data.totals.spent} />
                </TableCell>
                <TableCell className="text-right font-semibold">
                  <Amount money={data.totals.available} variant="balance" sensitive={false} />
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

export function DemoPlan({ locale, today }: { locale: AppLocale; today?: Date }) {
  return (
    <FixedLocaleProvider locale={locale}>
      <BalancePrivacyProvider initialHidden={false}>
        <DemoPlanContent locale={locale} today={today} />
      </BalancePrivacyProvider>
    </FixedLocaleProvider>
  );
}
