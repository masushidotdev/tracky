import * as React from 'react';
import { Eraser, Plus, RotateCcw, Undo2 } from 'lucide-react';

import type { DemoPlanBucket, DemoPlanData } from '@/lib/demo/demo-plan-data';
import type { DemoPlanAction, DemoPlanState } from '@/lib/demo/demo-plan-state';
import type { AppLocale } from '@/lib/i18n';
import type { Money } from '@/lib/money';
import { Amount } from '@/components/app/amount';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
import {
  DEMO_BONUS_INCOME_MINOR,
  DEMO_NUDGE_STEP_MINOR,
  MAX_DEMO_EURO_MINOR,
  createInitialDemoPlanState,
  demoPlanReducer,
  formatDemoEuroInput,
  parseDemoEuroInput,
} from '@/lib/demo/demo-plan-state';
import { FixedLocaleProvider } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const demoPlanCopy = {
  en: {
    sandboxBadge: 'Interactive sandbox · Sample data',
    sandboxNote: 'Edits stay in your browser — no sign-up, nothing saved.',
    periodAriaLabel: 'Plan month',
    readyToAssignTitle: 'Ready to assign',
    rtaBalancedBadge: 'Zero-based',
    rtaBalancedNote: 'Every euro has a job: all sample monthly income is assigned across your buckets.',
    rtaUnassignedBadge: 'Left to assign',
    rtaUnassignedPrefix: 'You have',
    rtaUnassignedSuffix: 'left to assign. Give every euro a job or click +Rest on any bucket.',
    rtaOverassignedBadge: 'Over-assigned',
    rtaOverassignedPrefix: 'You assigned',
    rtaOverassignedSuffix: 'more than your monthly income. Trim a bucket or add sample income to return to zero.',
    incomeLabel: 'Monthly income',
    assignedLabel: 'Assigned',
    activityLabel: 'Activity',
    availableLabel: 'Available',
    categoryColumn: 'Category',
    tableTitle: 'Monthly buckets',
    tableCaption: 'Interactive zero-based monthly plan sandbox with editable sample euro buckets grouped by category.',
    toolbarAriaLabel: 'Sandbox actions',
    addBonusLabel: '+€250 bonus',
    clearAllLabel: 'Clear all',
    undoLabel: 'Undo',
    resetLabel: 'Reset sample',
    nudgeMinusLabel: '-€25',
    nudgePlusLabel: '+€25',
    nudgeMinusAriaLabel: (name: string) => `Decrease ${name} by €25`,
    nudgePlusAriaLabel: (name: string) => `Increase ${name} by €25`,
    assignedInputAriaLabel: (name: string) => `Assigned amount for ${name}`,
    assignRestLabel: '+Rest',
    assignRestAriaLabel: (name: string) => `Assign remaining to ${name}`,
    totalsRowLabel: 'Month total',
    statusOverspent: 'Overspent',
    statusUnfunded: 'Unassigned',
    statusSettled: 'Spent',
    statusNearlySpent: 'Nearly spent',
    statusSaved: 'Reserved',
    progressLabel: (name: string, pct: number) => `${name}: ${pct}% spent`,
    progressOverspentLabel: (name: string) => `${name}: overspent`,
    pctSpent: (pct: number) => `${pct}% spent`,
  },
  it: {
    sandboxBadge: 'Sandbox interattiva · Dati di esempio',
    sandboxNote: 'Le modifiche restano nel browser — senza registrazione, nulla viene salvato.',
    periodAriaLabel: 'Mese del piano',
    readyToAssignTitle: 'Da assegnare',
    rtaBalancedBadge: 'Zero-based',
    rtaBalancedNote: 'Ogni euro ha un lavoro: tutte le entrate mensili di esempio sono assegnate ai bucket.',
    rtaUnassignedBadge: 'Da assegnare',
    rtaUnassignedPrefix: 'Hai ancora',
    rtaUnassignedSuffix: 'da assegnare. Dai un lavoro a ogni euro o premi +Resto su un bucket.',
    rtaOverassignedBadge: 'Assegnato in eccesso',
    rtaOverassignedPrefix: 'Hai assegnato',
    rtaOverassignedSuffix: 'oltre le entrate del mese. Riduci un bucket o aggiungi entrate di esempio per tornare a zero.',
    incomeLabel: 'Entrate del mese',
    assignedLabel: 'Assegnato',
    activityLabel: 'Attività',
    availableLabel: 'Disponibile',
    categoryColumn: 'Categoria',
    tableTitle: 'Bucket del mese',
    tableCaption:
      'Sandbox interattiva del piano mensile zero-based con bucket di esempio in euro modificabili per categoria.',
    toolbarAriaLabel: 'Azioni della sandbox',
    addBonusLabel: '+250 € bonus',
    clearAllLabel: 'Azzera tutto',
    undoLabel: 'Annulla',
    resetLabel: 'Ripristina esempio',
    nudgeMinusLabel: '-25 €',
    nudgePlusLabel: '+25 €',
    nudgeMinusAriaLabel: (name: string) => `Riduci ${name} di 25 €`,
    nudgePlusAriaLabel: (name: string) => `Aumenta ${name} di 25 €`,
    assignedInputAriaLabel: (name: string) => `Importo assegnato per ${name}`,
    assignRestLabel: '+Resto',
    assignRestAriaLabel: (name: string) => `Assegna il resto a ${name}`,
    totalsRowLabel: 'Totale mese',
    statusOverspent: 'Sforato',
    statusUnfunded: 'Non assegnato',
    statusSettled: 'Speso',
    statusNearlySpent: 'Quasi esaurito',
    statusSaved: 'Riservato',
    progressLabel: (name: string, pct: number) => `${name}: ${pct}% speso`,
    progressOverspentLabel: (name: string) => `${name}: sforato`,
    pctSpent: (pct: number) => `${pct}% speso`,
  },
} as const;

function spentPercentage(bucket: DemoPlanBucket): number {
  if (bucket.available.amountMinor < 0n) return 100;
  if (bucket.assigned.amountMinor <= 0n) return 0;
  const raw = Number((bucket.spent.amountMinor * 100n) / bucket.assigned.amountMinor);
  return Math.max(0, Math.min(100, raw));
}

function ActivityAmount({ money, className }: { money: Money; className?: string }) {
  if (money.amountMinor === 0n) {
    return (
      <Amount money={money} variant="neutral" sensitive={false} className={cn('text-muted-foreground', className)} />
    );
  }
  return <Amount money={money} variant="signed" direction="DBIT" sensitive={false} className={className} />;
}

type DemoPlanUiState = {
  planState: DemoPlanState;
  revision: number;
};

function createInitialDemoPlanUiState(initial: DemoPlanData): DemoPlanUiState {
  return {
    planState: createInitialDemoPlanState(initial),
    revision: 0,
  };
}

function demoPlanUiReducer(uiState: DemoPlanUiState, action: DemoPlanAction): DemoPlanUiState {
  const nextPlanState = demoPlanReducer(uiState.planState, action);
  if (nextPlanState === uiState.planState) {
    return uiState;
  }
  return {
    planState: nextPlanState,
    revision: uiState.revision + 1,
  };
}

function BucketAssignedCell({
  bucket,
  locale,
  planRevision,
  readyToAssignMinor,
  onSetAssigned,
  onNudge,
  onAssignRemaining,
}: {
  bucket: DemoPlanBucket;
  locale: AppLocale;
  planRevision: number;
  readyToAssignMinor: bigint;
  onSetAssigned: (amountMinor: bigint) => void;
  onNudge: (deltaMinor: bigint) => void;
  onAssignRemaining: () => void;
}) {
  const copy = demoPlanCopy[locale];
  const formattedValue = formatDemoEuroInput(bucket.assigned.amountMinor, locale);
  const [draft, setDraft] = React.useState<{ value: string; revision: number } | null>(null);
  const skipCommitOnBlurRef = React.useRef(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const activeDraft = draft !== null && draft.revision === planRevision ? draft.value : null;
  const displayedValue = activeDraft ?? formattedValue;
  const isDraftInvalid = activeDraft !== null && parseDemoEuroInput(activeDraft) === null;

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    skipCommitOnBlurRef.current = false;
    setDraft({ value: event.target.value, revision: planRevision });
  };

  const handleBlur = () => {
    if (skipCommitOnBlurRef.current) {
      skipCommitOnBlurRef.current = false;
      setDraft(null);
      return;
    }

    if (activeDraft !== null) {
      const parsed = parseDemoEuroInput(activeDraft);
      if (parsed !== null) {
        onSetAssigned(parsed);
      }
    }
    setDraft(null);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (activeDraft !== null) {
        const parsed = parseDemoEuroInput(activeDraft);
        if (parsed !== null) {
          onSetAssigned(parsed);
          setDraft(null);
        }
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      skipCommitOnBlurRef.current = true;
      setDraft(null);
    }
  };

  return (
    <div className="flex items-center justify-end gap-1">
      <Button
        type="button"
        variant="outline"
        size="xs"
        className="h-7 rounded-md px-1.5 font-mono text-[11px] tabular-nums"
        aria-label={copy.nudgeMinusAriaLabel(bucket.name)}
        disabled={bucket.assigned.amountMinor === 0n}
        onClick={() => {
          setDraft(null);
          onNudge(-DEMO_NUDGE_STEP_MINOR);
        }}
      >
        {copy.nudgeMinusLabel}
      </Button>

      <Input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        maxLength={20}
        value={displayedValue}
        aria-label={copy.assignedInputAriaLabel(bucket.name)}
        aria-invalid={isDraftInvalid || undefined}
        onChange={handleChange}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className="h-7 w-24 rounded-md border-border bg-background px-2 text-right text-sm font-medium tabular-nums"
      />

      <Button
        type="button"
        variant="outline"
        size="xs"
        className="h-7 rounded-md px-1.5 font-mono text-[11px] tabular-nums"
        aria-label={copy.nudgePlusAriaLabel(bucket.name)}
        disabled={bucket.assigned.amountMinor >= MAX_DEMO_EURO_MINOR}
        onClick={() => {
          setDraft(null);
          onNudge(DEMO_NUDGE_STEP_MINOR);
        }}
      >
        {copy.nudgePlusLabel}
      </Button>

      {readyToAssignMinor > 0n ? (
        <Button
          type="button"
          variant="secondary"
          size="xs"
          className="h-7 rounded-md border border-primary/30 bg-primary/10 px-2 text-[11px] font-semibold text-primary hover:bg-primary/20"
          aria-label={copy.assignRestAriaLabel(bucket.name)}
          onClick={() => {
            const willUnmount = bucket.assigned.amountMinor + readyToAssignMinor <= MAX_DEMO_EURO_MINOR;
            setDraft(null);
            onAssignRemaining();
            if (willUnmount) {
              inputRef.current?.focus();
            }
          }}
        >
          {copy.assignRestLabel}
        </Button>
      ) : null}
    </div>
  );
}

function DemoPlanContent({ locale, initialData }: { locale: AppLocale; initialData: DemoPlanData }) {
  const copy = demoPlanCopy[locale];
  const [uiState, dispatch] = React.useReducer(demoPlanUiReducer, initialData, createInitialDemoPlanUiState);
  const { plan: data, groupTotals, history, isModified } = uiState.planState;

  const rtaMinor = data.readyToAssign.amountMinor;
  const rtaState = rtaMinor === 0n ? 'balanced' : rtaMinor > 0n ? 'unassigned' : 'overassigned';
  const overAssignedMoney: Money = { amountMinor: -rtaMinor, currency: 'EUR' };

  return (
    <div
      data-ph-block
      className="flex flex-col gap-4 rounded-2xl border bg-background p-4 font-sans text-foreground shadow-sm sm:p-6"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="secondary">{copy.sandboxBadge}</Badge>
          <span>{copy.sandboxNote}</span>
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

      <Card
        size="sm"
        data-rta-state={rtaState}
        className={cn(
          'transition-colors',
          rtaState === 'balanced' && 'border-emerald-500/30 bg-emerald-500/[0.04]',
          rtaState === 'unassigned' && 'border-primary/40 bg-primary/[0.05]',
          rtaState === 'overassigned' && 'border-destructive/50 bg-destructive/[0.06]',
        )}
      >
        <CardHeader className="gap-2 sm:flex sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>{copy.readyToAssignTitle}</CardTitle>
              {rtaState === 'balanced' ? (
                <Badge
                  variant="secondary"
                  className="border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                >
                  {copy.rtaBalancedBadge}
                </Badge>
              ) : rtaState === 'unassigned' ? (
                <Badge variant="secondary" className="border-primary/30 bg-primary/15 text-primary">
                  {copy.rtaUnassignedBadge}
                </Badge>
              ) : (
                <Badge variant="destructive">{copy.rtaOverassignedBadge}</Badge>
              )}
            </div>
            <CardDescription aria-live="polite">
              {rtaState === 'balanced' ? (
                copy.rtaBalancedNote
              ) : rtaState === 'unassigned' ? (
                <>
                  {copy.rtaUnassignedPrefix}{' '}
                  <strong className="font-semibold text-foreground">
                    <Amount money={data.readyToAssign} variant="neutral" sensitive={false} />
                  </strong>{' '}
                  {copy.rtaUnassignedSuffix}
                </>
              ) : (
                <>
                  {copy.rtaOverassignedPrefix}{' '}
                  <strong className="font-semibold text-destructive">
                    <Amount money={overAssignedMoney} variant="neutral" sensitive={false} />
                  </strong>{' '}
                  {copy.rtaOverassignedSuffix}
                </>
              )}
            </CardDescription>
          </div>
          <div
            className={cn(
              'pt-1 text-2xl font-semibold tracking-tight sm:pt-0 sm:text-right sm:text-3xl',
              rtaState === 'balanced' && 'text-emerald-700 dark:text-emerald-300',
              rtaState === 'unassigned' && 'text-primary',
            )}
          >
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
        <CardHeader className="gap-3 sm:flex sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>{copy.tableTitle}</CardTitle>
          <div role="group" aria-label={copy.toolbarAriaLabel} className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={data.income.amountMinor >= MAX_DEMO_EURO_MINOR}
              onClick={() => dispatch({ type: 'addSampleIncome', deltaMinor: DEMO_BONUS_INCOME_MINOR })}
            >
              <Plus aria-hidden="true" className="size-3.5" />
              {copy.addBonusLabel}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={data.totals.assigned.amountMinor === 0n}
              onClick={() => dispatch({ type: 'clearAllAssignments' })}
            >
              <Eraser aria-hidden="true" className="size-3.5" />
              {copy.clearAllLabel}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={history.length === 0}
              onClick={() => dispatch({ type: 'undo' })}
            >
              <Undo2 aria-hidden="true" className="size-3.5" />
              {copy.undoLabel}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!isModified}
              onClick={() => dispatch({ type: 'reset' })}
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              {copy.resetLabel}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="px-0 sm:px-4">
          <Table>
            <TableCaption className="sr-only">{copy.tableCaption}</TableCaption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col" className="min-w-[190px]">
                  {copy.categoryColumn}
                </TableHead>
                <TableHead scope="col" className="min-w-[240px] text-right">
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
                const totals = groupTotals[group.id];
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
                        <Amount money={totals.assigned} variant="neutral" sensitive={false} />
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold text-muted-foreground">
                        <ActivityAmount money={totals.spent} />
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold text-muted-foreground">
                        <Amount money={totals.available} variant="balance" sensitive={false} />
                      </TableCell>
                    </TableRow>

                    {group.buckets.map((bucket) => {
                      const pct = spentPercentage(bucket);
                      const isOverspent = bucket.available.amountMinor < 0n;
                      const isUnfunded = bucket.assigned.amountMinor === 0n && bucket.spent.amountMinor === 0n;
                      const isSettled = !isOverspent && !isUnfunded && bucket.available.amountMinor === 0n;
                      const isNearlySpent = !isOverspent && !isUnfunded && !isSettled && pct >= 85;
                      const isUntouched = !isOverspent && !isUnfunded && bucket.spent.amountMinor === 0n;

                      return (
                        <TableRow key={bucket.id} data-bucket-id={bucket.id}>
                          <th scope="row" className="p-3 text-left align-middle font-normal">
                            <div className="flex flex-col gap-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-sm font-medium text-foreground">{bucket.name}</span>
                                <span
                                  className={cn(
                                    'text-xs tabular-nums',
                                    isOverspent ? 'font-semibold text-destructive' : 'text-muted-foreground',
                                  )}
                                >
                                  {isOverspent
                                    ? copy.statusOverspent
                                    : isUnfunded
                                      ? copy.statusUnfunded
                                      : isSettled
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
                                aria-label={
                                  isOverspent
                                    ? copy.progressOverspentLabel(bucket.name)
                                    : copy.progressLabel(bucket.name, pct)
                                }
                                data-overspent={isOverspent ? 'true' : undefined}
                                className={cn(
                                  'h-1.5',
                                  isOverspent && '[&_[data-slot=progress-indicator]]:bg-destructive',
                                )}
                              />
                            </div>
                          </th>
                          <TableCell className="text-right font-medium">
                            <BucketAssignedCell
                              bucket={bucket}
                              locale={locale}
                              planRevision={uiState.revision}
                              readyToAssignMinor={rtaMinor}
                              onSetAssigned={(amountMinor) =>
                                dispatch({ type: 'setBucketAssigned', bucketId: bucket.id, amountMinor })
                              }
                              onNudge={(deltaMinor) =>
                                dispatch({ type: 'nudgeBucketAssigned', bucketId: bucket.id, deltaMinor })
                              }
                              onAssignRemaining={() =>
                                dispatch({ type: 'assignRemainingToBucket', bucketId: bucket.id })
                              }
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <ActivityAmount money={bucket.spent} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge
                              variant={
                                isOverspent
                                  ? 'destructive'
                                  : isSettled || isUnfunded
                                    ? 'secondary'
                                    : isNearlySpent
                                      ? 'outline'
                                      : 'secondary'
                              }
                              className={cn(
                                'px-2.5 py-0.5 text-xs font-semibold tabular-nums',
                                isOverspent && 'border-destructive/30',
                                isNearlySpent &&
                                  'border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-200',
                                !isOverspent &&
                                  !isUnfunded &&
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
  const initialData = React.useMemo(() => buildDemoPlanData(today ?? new Date(), locale), [locale, today]);

  return (
    <FixedLocaleProvider locale={locale}>
      <BalancePrivacyProvider initialHidden={false}>
        <DemoPlanContent key={`${locale}:${initialData.period}`} locale={locale} initialData={initialData} />
      </BalancePrivacyProvider>
    </FixedLocaleProvider>
  );
}
