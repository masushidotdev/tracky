import * as React from 'react';
import { AlertTriangle, Calendar, Check, CheckCircle2, Plus, RotateCcw, Trash2, Undo2 } from 'lucide-react';

import type {
  DemoCashflowAction,
  DemoCashflowFixture,
  DemoCashflowHorizon,
  DemoCashflowItem,
  DemoCashflowState,
} from '@/lib/demo/demo-cashflow-state';
import type { AppLocale } from '@/lib/i18n';
import type { Money } from '@/lib/money';
import { DemoCashflowChart } from '@/components/demo/demo-cashflow-chart';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DEMO_CASHFLOW_HORIZONS,
  MAX_CUSTOM_CASHFLOW_EXPENSES,
  MAX_CUSTOM_EXPENSE_NAME_LENGTH,
  buildDemoCashflowFixture,
  countCustomCashflowExpenses,
  createInitialDemoCashflowState,
  demoCashflowReducer,
  formatDemoEuroInput,
  parseDemoEuroInput,
  parseUtcIso,
  validateCustomExpenseName,
} from '@/lib/demo/demo-cashflow-state';
import { FixedLocaleProvider, useI18n } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';

const demoCashflowCopy = {
  en: {
    sandboxBadge: 'Interactive sandbox · Sample data',
    sandboxNote: 'Edits stay in your browser — no sign-up, nothing saved.',
    horizonAriaLabel: 'Forecast horizon',
    horizonOption: (days: DemoCashflowHorizon) => `${days} days`,
    toolbarAriaLabel: 'Sandbox actions',
    undoLabel: 'Undo',
    resetLabel: 'Reset sample',
    accountScopeLabel: (days: DemoCashflowHorizon) => `Demo Checking · next ${days} days`,
    statusCardTitle: 'Cash-flow status',
    staysPositiveBadge: 'Stays positive',
    touchesZeroBadge: 'Touches €0.00',
    goesNegativeBadge: 'Goes negative',
    staysPositiveNote: (days: DemoCashflowHorizon) => `Balance stays above €0.00 across the next ${days} days.`,
    touchesZeroNote: (date: string) => `Balance reaches €0.00 on ${date} with no cash buffer left.`,
    firstNegativeNote: (date: string) => `First dips below zero on ${date}.`,
    lowestBalanceTitle: 'Lowest projected balance',
    onDate: (date: string) => `on ${date}`,
    endBalanceTitle: 'End-of-horizon balance',
    startingCashTitle: 'Starting available cash',
    startingCashMeta: (date: string) => `Demo Checking · ${date}`,
    livePositive: (days: DemoCashflowHorizon, lowest: string, lowestDate: string) =>
      `Projected balance stays positive over ${days} days. Lowest projected balance is ${lowest} on ${lowestDate}.`,
    liveZero: (days: DemoCashflowHorizon, lowestDate: string) =>
      `Projected balance touches €0.00 on ${lowestDate} over the next ${days} days, with no cash buffer left.`,
    liveNegative: (firstNegativeDate: string, lowest: string, lowestDate: string) =>
      `Warning: projected balance goes negative on ${firstNegativeDate}. Lowest projected balance is ${lowest} on ${lowestDate}.`,
    scenariosTitle: 'What-if scenarios',
    scenariosDescription:
      'Toggle one-off shocks or recurring changes to see how date order affects your lowest balance and negative-balance warnings.',
    scenariosGroupLabel: 'What-if scenario toggles',
    activeBadge: 'Active',
    recurringTitle: 'Recurring cash-flow items',
    recurringDescription:
      'Enable or disable sample inflows and outflows, or edit monthly amounts in EN (1,250.50) or IT (1.250,50) format.',
    dayOfMonth: (day: number) => `Day ${day}`,
    directionInflow: 'Inflow',
    directionOutflow: 'Outflow',
    customBadge: 'Custom',
    delayedBadge: '+7d delay',
    rentIncreaseBadge: '+€100',
    toggleItemAriaLabel: (name: string) => `Include ${name}`,
    amountInputAriaLabel: (name: string) => `Monthly amount for ${name}`,
    removeCustomAriaLabel: (name: string) => `Remove ${name}`,
    removeCustomLabel: 'Remove',
    itemIncluded: 'On',
    itemExcluded: 'Off',
    addCustomTitle: 'Add custom recurring monthly expense',
    addCustomHint: (used: number, max: number) =>
      `Occurs monthly on day 15 (${used}/${max} custom expenses used).`,
    addCustomLimitReached: (max: number) => `Custom expense limit reached (${max}/${max}).`,
    customNameLabel: 'Expense name',
    customNamePlaceholder: 'e.g. Gym membership',
    customAmountLabel: 'Monthly amount (EUR)',
    customAmountPlaceholder: '45.00',
    addCustomButton: 'Add expense',
    errorNameEmpty: 'Enter an expense name.',
    errorNameTooLong: `Keep the name under ${MAX_CUSTOM_EXPENSE_NAME_LENGTH} characters.`,
    errorAmountInvalid: 'Enter a valid euro amount greater than €0.00.',
    scheduleTitle: 'Projected cash-flow schedule',
    scheduleDescription:
      'Text alternative to the chart above: chronological events and running balance across the selected horizon.',
    scheduleCaption: 'Projected cash-flow events and running euro balance across the selected forecast horizon.',
    colDate: 'Date',
    colEvent: 'Event',
    colAmount: 'Amount',
    colBalance: 'Projected balance',
    startingRowLabel: 'Starting balance (Demo Checking)',
    emptyScheduleRow: 'No scheduled events in this horizon. Enable a recurring item or toggle a scenario to simulate cash flow.',
    belowZeroBadge: 'Below zero',
    sourceScenarioBadge: 'Scenario',
    sourceCustomBadge: 'Custom',
  },
  it: {
    sandboxBadge: 'Sandbox interattiva · Dati di esempio',
    sandboxNote: 'Le modifiche restano nel browser — senza registrazione, nulla viene salvato.',
    horizonAriaLabel: 'Orizzonte di previsione',
    horizonOption: (days: DemoCashflowHorizon) => `${days} giorni`,
    toolbarAriaLabel: 'Azioni della sandbox',
    undoLabel: 'Annulla',
    resetLabel: 'Ripristina esempio',
    accountScopeLabel: (days: DemoCashflowHorizon) => `Demo Checking · prossimi ${days} giorni`,
    statusCardTitle: 'Stato del flusso di cassa',
    staysPositiveBadge: 'Resta positivo',
    touchesZeroBadge: 'Arriva a 0,00 €',
    goesNegativeBadge: 'Va in negativo',
    staysPositiveNote: (days: DemoCashflowHorizon) => `Il saldo resta sopra 0,00 € nei prossimi ${days} giorni.`,
    touchesZeroNote: (date: string) => `Il saldo arriva a 0,00 € il ${date}, senza margine di liquidità.`,
    firstNegativeNote: (date: string) => `Scende sotto zero per la prima volta il ${date}.`,
    lowestBalanceTitle: 'Saldo minimo proiettato',
    onDate: (date: string) => `il ${date}`,
    endBalanceTitle: 'Saldo a fine orizzonte',
    startingCashTitle: 'Liquidità iniziale disponibile',
    startingCashMeta: (date: string) => `Demo Checking · ${date}`,
    livePositive: (days: DemoCashflowHorizon, lowest: string, lowestDate: string) =>
      `Il saldo proiettato resta positivo per ${days} giorni. Il saldo minimo proiettato è ${lowest} il ${lowestDate}.`,
    liveZero: (days: DemoCashflowHorizon, lowestDate: string) =>
      `Il saldo proiettato arriva a 0,00 € il ${lowestDate} nei prossimi ${days} giorni, senza margine di liquidità.`,
    liveNegative: (firstNegativeDate: string, lowest: string, lowestDate: string) =>
      `Avviso: il saldo proiettato va in negativo il ${firstNegativeDate}. Il saldo minimo proiettato è ${lowest} il ${lowestDate}.`,
    scenariosTitle: 'Scenari ipotetici',
    scenariosDescription:
      'Attiva imprevisti una tantum o variazioni ricorrenti per vedere come l’ordine delle date cambia saldo minimo e avvisi sotto zero.',
    scenariosGroupLabel: 'Selettori scenari ipotetici',
    activeBadge: 'Attivo',
    recurringTitle: 'Voci ricorrenti del flusso di cassa',
    recurringDescription:
      'Attiva o disattiva entrate e uscite di esempio, oppure modifica gli importi mensili in formato IT (1.250,50) o EN (1,250.50).',
    dayOfMonth: (day: number) => `Giorno ${day}`,
    directionInflow: 'Entrata',
    directionOutflow: 'Uscita',
    customBadge: 'Personalizzata',
    delayedBadge: 'Ritardo +7g',
    rentIncreaseBadge: '+100 €',
    toggleItemAriaLabel: (name: string) => `Includi ${name}`,
    amountInputAriaLabel: (name: string) => `Importo mensile per ${name}`,
    removeCustomAriaLabel: (name: string) => `Rimuovi ${name}`,
    removeCustomLabel: 'Rimuovi',
    itemIncluded: 'Attiva',
    itemExcluded: 'Esclusa',
    addCustomTitle: 'Aggiungi spesa mensile ricorrente personalizzata',
    addCustomHint: (used: number, max: number) =>
      `Si ripete ogni mese il giorno 15 (${used}/${max} spese personalizzate).`,
    addCustomLimitReached: (max: number) => `Limite di spese personalizzate raggiunto (${max}/${max}).`,
    customNameLabel: 'Nome spesa',
    customNamePlaceholder: 'es. Abbonamento palestra',
    customAmountLabel: 'Importo mensile (EUR)',
    customAmountPlaceholder: '45,00',
    addCustomButton: 'Aggiungi spesa',
    errorNameEmpty: 'Inserisci il nome della spesa.',
    errorNameTooLong: `Usa al massimo ${MAX_CUSTOM_EXPENSE_NAME_LENGTH} caratteri.`,
    errorAmountInvalid: 'Inserisci un importo valido maggiore di 0,00 €.',
    scheduleTitle: 'Calendario proiettato del flusso di cassa',
    scheduleDescription:
      'Alternativa testuale al grafico sopra: voci in ordine cronologico e saldo progressivo sull’orizzonte scelto.',
    scheduleCaption:
      'Voci proiettate del flusso di cassa e saldo progressivo in euro lungo l’orizzonte di previsione scelto.',
    colDate: 'Data',
    colEvent: 'Voce',
    colAmount: 'Importo',
    colBalance: 'Saldo proiettato',
    startingRowLabel: 'Saldo iniziale (Demo Checking)',
    emptyScheduleRow:
      'Nessun evento programmato in questo orizzonte. Attiva una voce ricorrente o uno scenario per simulare il flusso di cassa.',
    belowZeroBadge: 'Sotto zero',
    sourceScenarioBadge: 'Scenario',
    sourceCustomBadge: 'Personalizzata',
  },
} as const;

function DemoAmount({
  money,
  variant = 'neutral',
  direction,
  className,
}: {
  money: Money;
  variant?: 'signed' | 'balance' | 'neutral';
  direction?: 'CRDT' | 'DBIT';
  className?: string;
}) {
  const { intlLocale } = useI18n();

  if (variant === 'signed') {
    const isDebit = direction === 'DBIT';
    return (
      <span className={cn('tabular-nums', isDebit ? 'text-foreground' : 'text-positive', className)}>
        {isDebit ? '−' : '+'}
        {formatMoney(money, intlLocale)}
      </span>
    );
  }

  return (
    <span
      className={cn(
        'tabular-nums',
        variant === 'balance' && money.amountMinor < 0n ? 'text-destructive' : undefined,
        className,
      )}
    >
      {formatMoney(money, intlLocale)}
    </span>
  );
}

function formatDemoUtcDate(isoDate: string, intlLocale: string): string {
  return new Intl.DateTimeFormat(intlLocale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parseUtcIso(isoDate));
}

type DemoCashflowUiState = {
  cashflowState: DemoCashflowState;
  revision: number;
};

function createInitialDemoCashflowUiState(fixture: DemoCashflowFixture): DemoCashflowUiState {
  return {
    cashflowState: createInitialDemoCashflowState(fixture),
    revision: 0,
  };
}

function demoCashflowUiReducer(uiState: DemoCashflowUiState, action: DemoCashflowAction): DemoCashflowUiState {
  const nextState = demoCashflowReducer(uiState.cashflowState, action);
  if (nextState === uiState.cashflowState) {
    return uiState;
  }
  return {
    cashflowState: nextState,
    revision: uiState.revision + 1,
  };
}

function RecurringAmountInput({
  item,
  locale,
  draftValue,
  onDraftChange,
  onDraftClear,
  onCommit,
}: {
  item: DemoCashflowItem;
  locale: AppLocale;
  draftValue: string | undefined;
  onDraftChange: (value: string) => void;
  onDraftClear: () => void;
  onCommit: (amountMinor: bigint) => void;
}) {
  const copy = demoCashflowCopy[locale];
  const formatted = formatDemoEuroInput(item.amountMinor, locale);
  const skipCommitOnBlurRef = React.useRef(false);

  const displayedValue = draftValue ?? formatted;

  const parseValidAmount = (raw: string): bigint | null => {
    const parsed = parseDemoEuroInput(raw);
    if (parsed === null) return null;
    if (item.isCustom && parsed <= 0n) return null;
    return parsed;
  };

  const isDraftInvalid = draftValue !== undefined && parseValidAmount(draftValue) === null;

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    skipCommitOnBlurRef.current = false;
    onDraftChange(event.target.value);
  };

  const handleBlur = () => {
    if (skipCommitOnBlurRef.current) {
      skipCommitOnBlurRef.current = false;
      onDraftClear();
      return;
    }

    if (draftValue !== undefined) {
      const parsed = parseValidAmount(draftValue);
      if (parsed !== null) {
        onCommit(parsed);
      }
    }
    onDraftClear();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (draftValue !== undefined) {
        const parsed = parseValidAmount(draftValue);
        if (parsed !== null) {
          skipCommitOnBlurRef.current = true;
          onCommit(parsed);
          onDraftClear();
        }
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      skipCommitOnBlurRef.current = true;
      onDraftClear();
    }
  };

  return (
    <Input
      type="text"
      inputMode="decimal"
      maxLength={20}
      value={displayedValue}
      aria-label={copy.amountInputAriaLabel(item.name)}
      aria-invalid={isDraftInvalid || undefined}
      onChange={handleChange}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      className="h-8 w-24 rounded-md border-border bg-background px-2 text-right text-sm font-medium tabular-nums"
    />
  );
}

function DemoCashflowContent({ locale, fixture }: { locale: AppLocale; fixture: DemoCashflowFixture }) {
  const copy = demoCashflowCopy[locale];
  const { intlLocale } = useI18n();
  const [uiState, dispatch] = React.useReducer(demoCashflowUiReducer, fixture, createInitialDemoCashflowUiState);
  const { horizonDays, activeScenarios, items, projection, history, isModified } = uiState.cashflowState;

  const [customName, setCustomName] = React.useState('');
  const [customAmount, setCustomAmount] = React.useState('');
  const [formError, setFormError] = React.useState<string | null>(null);
  const [resetCount, setResetCount] = React.useState(0);
  const currentRevision = uiState.revision + resetCount;
  const [recurringDrafts, setRecurringDrafts] = React.useState<{
    revision: number;
    values: Partial<Record<string, string>>;
  }>({ revision: 0, values: {} });

  const activeRecurringDrafts: Partial<Record<string, string>> =
    recurringDrafts.revision === currentRevision ? recurringDrafts.values : {};

  const setRecurringDraft = (itemId: string, value: string) => {
    setRecurringDrafts((prev) => {
      const base = prev.revision === currentRevision ? prev.values : {};
      return {
        revision: currentRevision,
        values: { ...base, [itemId]: value },
      };
    });
  };

  const clearRecurringDraft = (itemId: string) => {
    setRecurringDrafts((prev) => {
      if (prev.revision !== currentRevision || !(itemId in prev.values)) {
        return prev;
      }
      const nextValues = { ...prev.values };
      delete nextValues[itemId];
      return {
        revision: currentRevision,
        values: nextValues,
      };
    });
  };

  const customNameInputRef = React.useRef<HTMLInputElement>(null);
  const removeButtonRefs = React.useRef(new Map<string, HTMLButtonElement>());
  const pendingFocusTargetRef = React.useRef<{ kind: 'remove'; id: string } | { kind: 'customInput' } | null>(null);

  const customCount = countCustomCashflowExpenses(items);
  const isAtCustomLimit = customCount >= MAX_CUSTOM_CASHFLOW_EXPENSES;
  const hasDirtyCustomDraft = customName !== '' || customAmount !== '' || formError !== null;
  const hasDirtyRecurringDraft = items.some((item) => {
    const draft = activeRecurringDrafts[item.id];
    return draft !== undefined && draft !== formatDemoEuroInput(item.amountMinor, locale);
  });
  const canReset = isModified || history.length > 0 || hasDirtyCustomDraft || hasDirtyRecurringDraft;

  React.useEffect(() => {
    const target = pendingFocusTargetRef.current;
    if (!target) return;
    pendingFocusTargetRef.current = null;
    if (target.kind === 'remove') {
      const btn = removeButtonRefs.current.get(target.id);
      if (btn) {
        btn.focus();
        return;
      }
    }
    customNameInputRef.current?.focus();
  }, [items]);

  const customNameId = React.useId();
  const customAmountId = React.useId();
  const formErrorId = React.useId();

  const statusKind: 'negative' | 'zero' | 'positive' =
    projection.firstNegativeDate !== undefined
      ? 'negative'
      : projection.lowestBalance.amountMinor === 0n
        ? 'zero'
        : 'positive';
  const formattedStartDate = formatDemoUtcDate(projection.startDate, intlLocale);
  const formattedEndDate = formatDemoUtcDate(projection.endDate, intlLocale);
  const formattedLowestDate = formatDemoUtcDate(projection.lowestBalanceDate, intlLocale);
  const formattedFirstNegativeDate = projection.firstNegativeDate
    ? formatDemoUtcDate(projection.firstNegativeDate, intlLocale)
    : null;

  const liveAnnouncement =
    uiState.revision === 0
      ? ''
      : statusKind === 'negative' && formattedFirstNegativeDate
        ? copy.liveNegative(
            formattedFirstNegativeDate,
            formatMoney(projection.lowestBalance, intlLocale),
            formattedLowestDate,
          )
        : statusKind === 'zero'
          ? copy.liveZero(horizonDays, formattedLowestDate)
          : copy.livePositive(horizonDays, formatMoney(projection.lowestBalance, intlLocale), formattedLowestDate);

  const handleAddCustomExpense = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isAtCustomLimit) return;

    const nameResult = validateCustomExpenseName(customName);
    if (!nameResult.ok) {
      setFormError(nameResult.reason === 'too_long' ? copy.errorNameTooLong : copy.errorNameEmpty);
      customNameInputRef.current?.focus();
      return;
    }

    const parsedAmount = parseDemoEuroInput(customAmount);
    if (parsedAmount === null || parsedAmount <= 0n) {
      setFormError(copy.errorAmountInvalid);
      return;
    }

    setFormError(null);
    dispatch({
      type: 'addCustomExpense',
      name: nameResult.value,
      amountMinor: parsedAmount,
    });
    setCustomName('');
    setCustomAmount('');
  };

  const handleRemoveCustomExpense = (itemId: string) => {
    const customItems = items.filter((item) => item.isCustom);
    const idx = customItems.findIndex((item) => item.id === itemId);
    const nextItem = idx >= 0 && idx + 1 < customItems.length ? customItems[idx + 1] : idx > 0 ? customItems[idx - 1] : undefined;
    pendingFocusTargetRef.current = nextItem ? { kind: 'remove', id: nextItem.id } : { kind: 'customInput' };
    dispatch({ type: 'removeCustomExpense', itemId });
  };

  return (
    <div
      data-ph-block
      className="flex flex-col gap-4 rounded-2xl border bg-background p-4 font-sans text-foreground shadow-sm sm:p-6"
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true" data-cashflow-live-region="true">
        {liveAnnouncement}
      </div>

      {/* Top status & toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="secondary">{copy.sandboxBadge}</Badge>
          <span>{copy.sandboxNote}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={copy.horizonAriaLabel}
            className="inline-flex items-center rounded-lg border bg-muted/40 p-0.5"
          >
            {DEMO_CASHFLOW_HORIZONS.map((days) => {
              const active = horizonDays === days;
              return (
                <Button
                  key={days}
                  type="button"
                  size="sm"
                  variant={active ? 'default' : 'ghost'}
                  aria-pressed={active}
                  onClick={() => dispatch({ type: 'setHorizon', horizonDays: days })}
                  className="h-7 rounded-md px-2.5 text-xs"
                >
                  {copy.horizonOption(days)}
                </Button>
              );
            })}
          </div>

          <div role="group" aria-label={copy.toolbarAriaLabel} className="flex flex-wrap items-center gap-2">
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
              disabled={!canReset}
              onClick={() => {
                setCustomName('');
                setCustomAmount('');
                setFormError(null);
                setRecurringDrafts({ revision: currentRevision + 1, values: {} });
                setResetCount((count) => count + 1);
                dispatch({ type: 'reset' });
              }}
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              {copy.resetLabel}
            </Button>
          </div>
        </div>
      </div>

      {/* Summary KPI cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card
          size="sm"
          data-cashflow-status={statusKind}
          className={cn(
            'transition-colors',
            statusKind === 'negative'
              ? 'border-destructive/50 bg-destructive/[0.06]'
              : statusKind === 'zero'
                ? 'border-amber-500/45 bg-amber-500/[0.06]'
                : 'border-emerald-500/30 bg-emerald-500/[0.04]',
          )}
        >
          <CardHeader className="gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">{copy.statusCardTitle}</CardTitle>
              {statusKind === 'negative' ? (
                <Badge variant="destructive" className="gap-1">
                  <AlertTriangle aria-hidden="true" className="size-3" />
                  {copy.goesNegativeBadge}
                </Badge>
              ) : statusKind === 'zero' ? (
                <Badge
                  variant="secondary"
                  className="gap-1 border-amber-500/40 bg-amber-500/15 text-amber-900 dark:text-amber-200"
                >
                  <AlertTriangle aria-hidden="true" className="size-3" />
                  {copy.touchesZeroBadge}
                </Badge>
              ) : (
                <Badge
                  variant="secondary"
                  className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                >
                  <CheckCircle2 aria-hidden="true" className="size-3" />
                  {copy.staysPositiveBadge}
                </Badge>
              )}
            </div>
            <div
              className={cn(
                'text-lg font-semibold tracking-tight tabular-nums',
                statusKind === 'negative'
                  ? 'text-destructive'
                  : statusKind === 'zero'
                    ? 'text-amber-800 dark:text-amber-200'
                    : 'text-emerald-700 dark:text-emerald-300',
              )}
            >
              {statusKind === 'negative' && formattedFirstNegativeDate
                ? formattedFirstNegativeDate
                : statusKind === 'zero'
                  ? formattedLowestDate
                  : copy.staysPositiveBadge}
            </div>
            <CardDescription className="text-xs">
              {statusKind === 'negative' && formattedFirstNegativeDate
                ? copy.firstNegativeNote(formattedFirstNegativeDate)
                : statusKind === 'zero'
                  ? copy.touchesZeroNote(formattedLowestDate)
                  : copy.staysPositiveNote(horizonDays)}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card size="sm" data-summary-card="lowest">
          <CardHeader className="gap-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">{copy.lowestBalanceTitle}</CardTitle>
            <div className="text-2xl font-semibold tracking-tight">
              <DemoAmount money={projection.lowestBalance} variant="balance" />
            </div>
            <CardDescription className="text-xs tabular-nums">{copy.onDate(formattedLowestDate)}</CardDescription>
          </CardHeader>
        </Card>

        <Card size="sm" data-summary-card="end">
          <CardHeader className="gap-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">{copy.endBalanceTitle}</CardTitle>
            <div className="text-2xl font-semibold tracking-tight">
              <DemoAmount money={projection.endBalance} variant="balance" />
            </div>
            <CardDescription className="text-xs tabular-nums">{copy.onDate(formattedEndDate)}</CardDescription>
          </CardHeader>
        </Card>

        <Card size="sm" data-summary-card="start">
          <CardHeader className="gap-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">{copy.startingCashTitle}</CardTitle>
            <div className="text-2xl font-semibold tracking-tight">
              <DemoAmount money={projection.startingCash} variant="neutral" />
            </div>
            <CardDescription className="text-xs tabular-nums">{copy.startingCashMeta(formattedStartDate)}</CardDescription>
          </CardHeader>
        </Card>
      </div>

      {/* What-if scenario toggles */}
      <Card size="sm">
        <CardHeader className="gap-1">
          <CardTitle>{copy.scenariosTitle}</CardTitle>
          <CardDescription>{copy.scenariosDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          <div
            role="group"
            aria-label={copy.scenariosGroupLabel}
            className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4"
          >
            {fixture.scenarios.map((scenario) => {
              const isActive = activeScenarios.includes(scenario.id);
              return (
                <button
                  key={scenario.id}
                  type="button"
                  aria-pressed={isActive}
                  data-scenario-id={scenario.id}
                  onClick={() => dispatch({ type: 'toggleScenario', scenarioId: scenario.id })}
                  className={cn(
                    'flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
                    isActive
                      ? 'border-primary bg-primary/[0.07] text-foreground'
                      : 'border-border bg-card hover:bg-muted/50',
                  )}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <span className="text-sm font-medium leading-snug">{scenario.label}</span>
                    {isActive ? (
                      <Badge variant="default" className="shrink-0 gap-1 px-1.5 py-0 text-[11px]">
                        <Check aria-hidden="true" className="size-3" />
                        {copy.activeBadge}
                      </Badge>
                    ) : null}
                  </div>
                  <span className="text-xs text-muted-foreground">{scenario.description}</span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Projected balance timeline chart */}
      <DemoCashflowChart
        locale={locale}
        data={projection.series}
        currency={fixture.currency}
        accountLabel={copy.accountScopeLabel(horizonDays)}
        firstNegativeDate={projection.firstNegativeDate}
        showZeroReferenceLine={projection.lowestBalance.amountMinor <= 0n}
      />

      {/* Recurring items + schedule */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Recurring items & custom expense editor */}
        <Card size="sm" className="lg:col-span-5">
          <CardHeader className="gap-1">
            <CardTitle>{copy.recurringTitle}</CardTitle>
            <CardDescription>{copy.recurringDescription}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <ul className="divide-y divide-border/70">
              {items.map((item) => {
                const isDelayed = item.enabled && item.id === 'salary' && activeScenarios.includes('salary-delay');
                const isRentIncreased = item.enabled && item.id === 'rent' && activeScenarios.includes('rent-increase');
                return (
                  <li
                    key={item.id}
                    data-recurring-item-id={item.id}
                    className={cn(
                      'flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0',
                      !item.enabled && 'opacity-60',
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <Button
                        type="button"
                        size="xs"
                        variant={item.enabled ? 'secondary' : 'outline'}
                        aria-pressed={item.enabled}
                        aria-label={copy.toggleItemAriaLabel(item.name)}
                        onClick={() => dispatch({ type: 'toggleItem', itemId: item.id })}
                        className="mt-0.5 h-6 min-w-12 shrink-0 px-2 text-[11px]"
                      >
                        {item.enabled ? copy.itemIncluded : copy.itemExcluded}
                      </Button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-foreground">{item.name}</span>
                          {item.isCustom ? (
                            <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                              {copy.customBadge}
                            </Badge>
                          ) : null}
                          {isDelayed ? (
                            <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                              {copy.delayedBadge}
                            </Badge>
                          ) : null}
                          {isRentIncreased ? (
                            <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                              {copy.rentIncreaseBadge}
                            </Badge>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Calendar aria-hidden="true" className="size-3 shrink-0" />
                          <span>
                            {copy.dayOfMonth(item.dayOfMonth)} ·{' '}
                            {item.direction === 'inflow' ? copy.directionInflow : copy.directionOutflow}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <RecurringAmountInput
                        item={item}
                        locale={locale}
                        draftValue={activeRecurringDrafts[item.id]}
                        onDraftChange={(value) => setRecurringDraft(item.id, value)}
                        onDraftClear={() => clearRecurringDraft(item.id)}
                        onCommit={(amountMinor) =>
                          dispatch({ type: 'setItemAmount', itemId: item.id, amountMinor })
                        }
                      />

                      {item.isCustom ? (
                        <Button
                          ref={(node) => {
                            if (node) {
                              removeButtonRefs.current.set(item.id, node);
                            } else {
                              removeButtonRefs.current.delete(item.id);
                            }
                          }}
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={copy.removeCustomAriaLabel(item.name)}
                          onClick={() => handleRemoveCustomExpense(item.id)}
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 aria-hidden="true" className="size-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Add custom recurring monthly expense */}
            <div className="border-t pt-4">
              <div className="mb-2 space-y-0.5">
                <h3 className="text-sm font-medium">{copy.addCustomTitle}</h3>
                <p className="text-xs text-muted-foreground">
                  {isAtCustomLimit
                    ? copy.addCustomLimitReached(MAX_CUSTOM_CASHFLOW_EXPENSES)
                    : copy.addCustomHint(customCount, MAX_CUSTOM_CASHFLOW_EXPENSES)}
                </p>
              </div>

              <form onSubmit={handleAddCustomExpense} noValidate className="flex flex-col gap-2.5">
                <div className="grid gap-2 sm:grid-cols-12">
                  <div className="space-y-1 sm:col-span-7">
                    <Label htmlFor={customNameId} className="text-xs">
                      {copy.customNameLabel}
                    </Label>
                    <Input
                      ref={customNameInputRef}
                      id={customNameId}
                      type="text"
                      maxLength={MAX_CUSTOM_EXPENSE_NAME_LENGTH}
                      placeholder={copy.customNamePlaceholder}
                      value={customName}
                      disabled={isAtCustomLimit}
                      aria-invalid={formError !== null && !validateCustomExpenseName(customName).ok ? true : undefined}
                      aria-describedby={formError ? formErrorId : undefined}
                      onChange={(event) => {
                        setCustomName(event.target.value);
                        if (formError) setFormError(null);
                      }}
                      className="h-8 text-sm"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-5">
                    <Label htmlFor={customAmountId} className="text-xs">
                      {copy.customAmountLabel}
                    </Label>
                    <Input
                      id={customAmountId}
                      type="text"
                      inputMode="decimal"
                      maxLength={20}
                      placeholder={copy.customAmountPlaceholder}
                      value={customAmount}
                      disabled={isAtCustomLimit}
                      aria-invalid={
                        formError !== null &&
                        ((parseDemoEuroInput(customAmount) ?? 0n) <= 0n)
                          ? true
                          : undefined
                      }
                      aria-describedby={formError ? formErrorId : undefined}
                      onChange={(event) => {
                        setCustomAmount(event.target.value);
                        if (formError) setFormError(null);
                      }}
                      className="h-8 text-right text-sm tabular-nums"
                    />
                  </div>
                </div>

                {formError ? (
                  <p id={formErrorId} role="alert" className="text-xs font-medium text-destructive">
                    {formError}
                  </p>
                ) : null}

                <div>
                  <Button type="submit" size="sm" variant="secondary" disabled={isAtCustomLimit}>
                    <Plus aria-hidden="true" className="size-3.5" />
                    {copy.addCustomButton}
                  </Button>
                </div>
              </form>
            </div>
          </CardContent>
        </Card>

        {/* Accessible upcoming cash-flow schedule table */}
        <Card size="sm" className="lg:col-span-7">
          <CardHeader className="gap-1">
            <CardTitle>{copy.scheduleTitle}</CardTitle>
            <CardDescription>{copy.scheduleDescription}</CardDescription>
          </CardHeader>
          <CardContent className="px-0 sm:px-4">
            <Table>
              <TableCaption className="sr-only">{copy.scheduleCaption}</TableCaption>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col">{copy.colDate}</TableHead>
                  <TableHead scope="col">{copy.colEvent}</TableHead>
                  <TableHead scope="col" className="text-right">
                    {copy.colAmount}
                  </TableHead>
                  <TableHead scope="col" className="text-right">
                    {copy.colBalance}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow className="bg-muted/35 hover:bg-muted/35">
                  <TableCell className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                    {formattedStartDate}
                  </TableCell>
                  <th scope="row" className="p-2 text-left text-sm font-medium text-foreground">
                    {copy.startingRowLabel}
                  </th>
                  <TableCell className="text-right text-xs text-muted-foreground">—</TableCell>
                  <TableCell className="text-right font-semibold">
                    <DemoAmount money={projection.startingCash} variant="balance" />
                  </TableCell>
                </TableRow>

                {projection.events.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-6 text-center text-sm text-muted-foreground">
                      {copy.emptyScheduleRow}
                    </TableCell>
                  </TableRow>
                ) : (
                  projection.events.map((event) => {
                    const isNegative = event.runningBalance.amountMinor < 0n;
                    return (
                      <TableRow
                        key={event.id}
                        data-event-id={event.id}
                        data-negative-row={isNegative ? 'true' : undefined}
                        className={cn(isNegative && 'bg-destructive/[0.06] hover:bg-destructive/[0.09]')}
                      >
                        <TableCell className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                          {formatDemoUtcDate(event.date, intlLocale)}
                        </TableCell>
                        <th scope="row" className="p-2 text-left text-sm font-normal text-foreground">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium">{event.name}</span>
                            {event.source === 'scenario' ? (
                              <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                                {copy.sourceScenarioBadge}
                              </Badge>
                            ) : event.source === 'custom' ? (
                              <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                                {copy.sourceCustomBadge}
                              </Badge>
                            ) : null}
                            {isNegative ? (
                              <Badge variant="destructive" className="px-1.5 py-0 text-[10px]">
                                {copy.belowZeroBadge}
                              </Badge>
                            ) : null}
                          </div>
                        </th>
                        <TableCell className="whitespace-nowrap text-right text-sm font-medium">
                          <DemoAmount
                            money={event.amount}
                            variant="signed"
                            direction={event.direction === 'inflow' ? 'CRDT' : 'DBIT'}
                          />
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right text-sm font-semibold">
                          <DemoAmount money={event.runningBalance} variant="balance" />
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function DemoCashflow({ locale, today }: { locale: AppLocale; today?: Date }) {
  const [fallbackToday] = React.useState(() => today ?? new Date());
  const effectiveToday = today ?? fallbackToday;
  const fixture = React.useMemo(
    () => buildDemoCashflowFixture(effectiveToday, locale),
    [effectiveToday, locale],
  );

  return (
    <FixedLocaleProvider locale={locale}>
      <DemoCashflowContent key={`${locale}:${fixture.todayIso}`} locale={locale} fixture={fixture} />
    </FixedLocaleProvider>
  );
}
