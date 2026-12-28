import { Area, AreaChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from 'recharts';

import type { ChartConfig } from '@/components/ui/chart';
import type { DemoCashflowSeriesPoint } from '@/lib/demo/demo-cashflow-state';
import type { AppLocale } from '@/lib/i18n';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import { parseUtcIso } from '@/lib/demo/demo-cashflow-state';
import { compactMoney } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { formatMoney, moneyFromMajor } from '@/lib/money';

const demoChartCopy = {
  en: {
    title: 'Projected balance',
    description: (scope: string) => `Daily end-of-day balance across ${scope}`,
    chartTitle: (scope: string) => `Projected balance chart (${scope})`,
    chartDescription: (scope: string) =>
      `Daily end-of-day projected balance across ${scope}. Use Left and Right arrow keys to inspect daily values, or read the projected cash-flow schedule table below for the full text alternative.`,
    balanceLabel: 'Projected balance',
    firstNegative: (date: string) => `First dips below zero on ${date}.`,
  },
  it: {
    title: 'Saldo proiettato',
    description: (scope: string) => `Saldo giornaliero a fine giornata su ${scope}`,
    chartTitle: (scope: string) => `Grafico del saldo proiettato (${scope})`,
    chartDescription: (scope: string) =>
      `Saldo giornaliero proiettato a fine giornata su ${scope}. Usa le frecce sinistra e destra per esplorare i valori giornalieri, oppure consulta la tabella del calendario proiettato sotto come alternativa testuale completa.`,
    balanceLabel: 'Saldo proiettato',
    firstNegative: (date: string) => `Scende sotto zero per la prima volta il ${date}.`,
  },
} as const;

export function formatDemoChartTickUtc(timestampMs: number, intlLocale: string): string {
  return new Intl.DateTimeFormat(intlLocale, {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(timestampMs));
}

export function formatDemoChartDateUtc(isoDate: string, intlLocale: string): string {
  return new Intl.DateTimeFormat(intlLocale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parseUtcIso(isoDate));
}

export type DemoCashflowTooltipPayloadItem = {
  payload?: DemoCashflowSeriesPoint;
};

export function DemoCashflowTooltipContent({
  active,
  payload,
  intlLocale,
  balanceLabel,
}: {
  active?: boolean;
  payload?: ReadonlyArray<DemoCashflowTooltipPayloadItem>;
  intlLocale: string;
  balanceLabel: string;
}) {
  if (!active || !payload?.length) {
    return null;
  }

  const point = payload[0]?.payload;
  if (!point) {
    return null;
  }

  return (
    <div
      data-demo-cashflow-tooltip="true"
      className="grid min-w-36 items-start gap-1.5 rounded-xl bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-lg ring-1 ring-foreground/5 dark:ring-foreground/10"
    >
      <div className="font-medium text-foreground">{formatDemoChartDateUtc(point.date, intlLocale)}</div>
      <div className="flex w-full items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-2.5 w-1 shrink-0 rounded-[2px]"
            style={{ backgroundColor: 'var(--color-balance)' }}
          />
          <span className="text-muted-foreground">{balanceLabel}</span>
        </div>
        <span className="font-mono font-medium text-foreground tabular-nums">
          {formatMoney(point.money, intlLocale)}
        </span>
      </div>
    </div>
  );
}

/**
 * Demo-local daily step chart with a time-proportional numeric X axis.
 * Intentionally does NOT read BalancePrivacyProvider or browser storage so sample
 * euro figures always stay visible even if the visitor hides balances in /app or blocks storage.
 */
export function DemoCashflowChart({
  locale,
  accountLabel,
  currency,
  data,
  firstNegativeDate,
  showZeroReferenceLine = false,
}: {
  locale: AppLocale;
  accountLabel: string;
  currency: string;
  data: Array<DemoCashflowSeriesPoint>;
  firstNegativeDate?: string;
  showZeroReferenceLine?: boolean;
}) {
  const { intlLocale } = useI18n();
  const copy = demoChartCopy[locale];

  const chartConfig = {
    balance: {
      label: copy.balanceLabel,
      color: 'var(--chart-1)',
    },
  } satisfies ChartConfig;

  return (
    <div
      className="flex flex-col gap-2"
      data-demo-cashflow-chart="true"
      data-chart-interpolation="stepAfter"
      data-chart-x-scale="time"
      data-chart-points={data.length}
    >
      <Card size="sm">
        <CardHeader>
          <CardTitle>{copy.title}</CardTitle>
          <CardDescription>{copy.description(accountLabel)}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="w-full" style={{ height: 260 }}>
            <ChartContainer config={chartConfig} className="h-full w-full">
              <AreaChart
                accessibilityLayer
                title={copy.chartTitle(accountLabel)}
                desc={copy.chartDescription(accountLabel)}
                data={data}
                margin={{ left: 8, right: 16 }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="timestampMs"
                  type="number"
                  scale="time"
                  domain={['dataMin', 'dataMax']}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tickFormatter={(value) => formatDemoChartTickUtc(Number(value), intlLocale)}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tickFormatter={(value) => compactMoney(moneyFromMajor(Number(value), currency, intlLocale), intlLocale)}
                />
                {showZeroReferenceLine ? (
                  <ReferenceLine y={0} stroke="var(--destructive)" strokeDasharray="4 4" strokeOpacity={0.65} />
                ) : null}
                <ChartTooltip
                  content={<DemoCashflowTooltipContent intlLocale={intlLocale} balanceLabel={copy.balanceLabel} />}
                />
                <Area
                  dataKey="balance"
                  type="stepAfter"
                  fill="var(--color-balance)"
                  fillOpacity={0.16}
                  stroke="var(--color-balance)"
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ChartContainer>
          </div>
        </CardContent>
      </Card>
      {firstNegativeDate ? (
        <p className="text-sm text-destructive">
          {copy.firstNegative(formatDemoChartDateUtc(firstNegativeDate, intlLocale))}
        </p>
      ) : null}
    </div>
  );
}
