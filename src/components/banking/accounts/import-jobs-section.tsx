import * as React from 'react';
import { ChevronDownIcon, HistoryIcon, Undo2Icon } from 'lucide-react';
import { useConvex, useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import { toast } from 'sonner';

import { api } from '../../../../convex/_generated/api';
import { ImportJobsCard } from './import-jobs-card';
import type { FunctionReturnType } from 'convex/server';
import type { Id } from '../../../../convex/_generated/dataModel';

import type { TranslationKey } from '@/lib/i18n';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { analyticsEvents, buildCsvImportUndoneProps, trackEvent } from '@/lib/analytics/events';
import { formatDateTime } from '@/lib/format';
import { useI18n } from '@/lib/i18n';

type CsvImportHistoryItem = FunctionReturnType<typeof api.banking.csvImport.listCsvImports>['items'][number];

export function ImportJobsSection() {
  const { intlLocale, t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const [activeOnly, setActiveOnly] = React.useState(false);
  const [olderItems, setOlderItems] = React.useState<Array<CsvImportHistoryItem>>([]);
  const [olderCursor, setOlderCursor] = React.useState<number | null | undefined>(undefined);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [undoingId, setUndoingId] = React.useState<Id<'csvImports'> | null>(null);
  const [undoError, setUndoError] = React.useState<{ batchId: Id<'csvImports'>; message: string } | null>(null);
  const importJobs = useQuery(api.banking.accounts.listImportJobs, open ? { limit: 12 } : 'skip');
  const convex = useConvex();
  const csvImportsPage = useQuery(
    api.banking.csvImport.listCsvImports,
    open ? { limit: 20, activeOnly } : 'skip',
  );
  const undoCsvImport = useMutation(api.banking.csvImport.undoCsvImport);
  const title = t('accounts.importJobs.title');
  const csvImports = csvImportsPage
    ? [
        ...csvImportsPage.items,
        ...olderItems.filter((older) => !csvImportsPage.items.some((item) => item._id === older._id)),
      ]
    : undefined;
  const nextCursor = olderCursor === undefined ? csvImportsPage?.nextCursor : (olderCursor ?? undefined);

  const resetOlder = () => {
    setOlderItems([]);
    setOlderCursor(undefined);
  };

  const handleLoadMore = async () => {
    if (nextCursor === undefined) return;
    setLoadingMore(true);
    try {
      const page = await convex.query(api.banking.csvImport.listCsvImports, {
        limit: 20,
        activeOnly,
        beforeCreatedAtMs: nextCursor,
      });
      setOlderItems((current) => [...current, ...page.items]);
      setOlderCursor(page.nextCursor ?? null);
    } catch {
      toast.error(t('common.actionFailed'));
    } finally {
      setLoadingMore(false);
    }
  };

  const handleUndo = async (batchId: Id<'csvImports'>) => {
    setUndoingId(batchId);
    setUndoError(null);
    try {
      const result = await undoCsvImport({ importBatchId: batchId });
      if (result.status === 'already_undone') {
        toast.info(t('accounts.importJobs.csvUndoAlreadyDone'));
      } else {
        trackEvent(analyticsEvents.csvImportUndone, buildCsvImportUndoneProps(result.source, result.rowCount));
        toast.success(t('accounts.importJobs.csvUndoSuccess', { count: result.deletedCount }));
      }
    } catch (error) {
      const message =
        error instanceof ConvexError && typeof error.data === 'string'
          ? error.data
          : error instanceof Error
            ? error.message
            : t('common.actionFailed');
      setUndoError({ batchId, message });
      toast.error(message);
    } finally {
      setUndoingId(null);
    }
  };

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card size="sm">
        <CardHeader className="p-0">
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-2 font-heading text-base font-medium">
                <HistoryIcon />
                {title}
              </span>
              <ChevronDownIcon
                className={open ? 'size-4 rotate-180 transition-transform' : 'size-4 transition-transform'}
              />
            </button>
          </CollapsibleTrigger>
        </CardHeader>
        <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
          <CardContent className="flex flex-col gap-6">
            {csvImports !== undefined ? (
              <div className="flex flex-col gap-3" data-ph-mask>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-medium">{t('accounts.importJobs.csvTitle')}</h3>
                    <Button
                      type="button"
                      size="sm"
                      variant={activeOnly ? 'default' : 'outline'}
                      onClick={() => {
                        setActiveOnly((v) => !v);
                        resetOlder();
                      }}
                    >
                      {t('accounts.importJobs.csvActiveOnly')}
                    </Button>
                  </div>
                  <span className="text-xs text-muted-foreground">{t('accounts.importJobs.csvLegacyNote')}</span>
                </div>
                {csvImports.length > 0 ? (
                  <div className="divide-y divide-border/60 rounded-xl border px-3">
                    {csvImports.map((batch) => {
                      const sourceKey = `accounts.importJobs.csvSource.${batch.source}` as TranslationKey;
                      const statusKey = `accounts.importJobs.csvStatus.${batch.status}` as TranslationKey;
                      const isUndoing = undoingId === batch._id;
                      return (
                        <div key={batch._id} className="py-3 first:pt-3 last:pb-3">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant={batch.status === 'active' ? 'default' : 'secondary'}>
                                  {t(statusKey)}
                                </Badge>
                                <Badge variant="outline">{t(sourceKey)}</Badge>
                                <span className="font-medium">{batch.accountName}</span>
                              </div>
                              <div className="mt-1 text-sm text-muted-foreground">
                                {t('accounts.importJobs.csvRows', { count: batch.rowCount })}
                                {batch.skippedDuplicates
                                  ? ` · ${t('accounts.importJobs.csvDuplicates', { count: batch.skippedDuplicates })}`
                                  : ''}
                                {batch.sourceName ? ` · ${batch.sourceName}` : ''}
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-2">
                              <div className="text-xs text-muted-foreground">
                                {formatDateTime(batch.createdAtMs, intlLocale)}
                              </div>
                              {batch.status === 'active' ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={undoingId !== null}
                                  onClick={() => void handleUndo(batch._id)}
                                >
                                  <Undo2Icon className="size-3.5" />
                                  {isUndoing
                                    ? t('accounts.importJobs.csvUndoing')
                                    : t('accounts.importJobs.csvUndoButton')}
                                </Button>
                              ) : batch.undoneAtMs ? (
                                <span className="text-xs text-muted-foreground">
                                  {t('accounts.importJobs.csvUndoneAt', {
                                    date: formatDateTime(batch.undoneAtMs, intlLocale),
                                  })}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          {undoError?.batchId === batch._id ? (
                            <div className="mt-2 text-xs text-destructive">{undoError.message}</div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                {nextCursor !== undefined ? (
                  <div className="flex justify-center">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={loadingMore}
                      onClick={() => void handleLoadMore()}
                    >
                      {t('accounts.importJobs.csvLoadMore')}
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}

            <ImportJobsCard
              importJobs={importJobs}
              intlLocale={intlLocale}
              labels={{
                balances: t('accounts.importJobs.balances', { imported: '{imported}', seen: '{seen}' }),
                completed: t('accounts.importJobs.completed', { date: '{date}' }),
                empty: t('accounts.importJobs.empty'),
                pages: t('accounts.importJobs.pages', { count: '{count}' }),
                retryAt: t('accounts.importJobs.retryAt', { date: '{date}' }),
                started: t('accounts.importJobs.started', { date: '{date}' }),
                targetUnknown: t('accounts.importJobs.targetUnknown'),
                transactions: t('accounts.importJobs.transactions', { imported: '{imported}', seen: '{seen}' }),
              }}
              t={t}
            />
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
