import * as React from 'react';
import { Link, createFileRoute } from '@tanstack/react-router';
import { useMutation, useQuery } from 'convex/react';
import { CheckCircle2Icon, ClockIcon, ShieldAlertIcon, XCircleIcon } from 'lucide-react';
import { toast } from 'sonner';

import { api } from '../../../../../../../convex/_generated/api';
import { AppPage } from '@/components/app/app-page';
import { EmptyState } from '@/components/app/empty-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  analyticsEvents,
  buildFirstCsvImportCompletedProps,
  buildFirstTransactionCreatedProps,
  buildMcpProposalDecidedProps,
  trackEvent,
} from '@/lib/analytics/events';
import { useI18n } from '@/lib/i18n';

export const Route = createFileRoute('/_authenticated/_app/app/mcp/approve/$proposalId')({
  component: McpProposalApprovalPage,
});

function McpProposalApprovalPage() {
  const { proposalId } = Route.useParams();
  return <McpProposalApprovalContent key={proposalId} proposalId={proposalId} />;
}

function McpProposalApprovalContent({ proposalId }: { proposalId: string }) {
  const { t, locale } = useI18n();
  const proposal = useQuery(api.mcp.manage.getMcpProposalForApproval, { proposalId });
  const approveProposal = useMutation(api.mcp.manage.approveMcpProposal);
  const rejectProposal = useMutation(api.mcp.manage.rejectMcpProposal);
  const [submitting, setSubmitting] = React.useState<'approve' | 'reject' | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [csvPage, setCsvPage] = React.useState(0);
  const CSV_PAGE_SIZE = 10;

  const formatTimestamp = (ms: number) =>
    new Intl.DateTimeFormat(locale === 'it' ? 'it-IT' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ms));

  const onApprove = async () => {
    setSubmitting('approve');
    setErrorMessage(null);
    try {
      const result = await approveProposal({ proposalId });
      if (result.ok) {
        if (!result.replayed) {
          trackEvent(analyticsEvents.mcpProposalDecided, buildMcpProposalDecidedProps(result.kind, 'approved'));
          if (result.milestonesEmitted?.firstCsvImport) {
            trackEvent(
              analyticsEvents.firstCsvImportCompleted,
              buildFirstCsvImportCompletedProps(result.milestonesEmitted.importedCount),
            );
          }
          if (result.milestonesEmitted?.firstTransaction) {
            trackEvent(analyticsEvents.firstTransactionCreated, buildFirstTransactionCreatedProps('csv'));
          }
        }
        toast.success(t('mcp.approve.approvedToast'));
      } else {
        setErrorMessage(result.message);
      }
    } catch {
      setErrorMessage(t('common.actionFailed'));
    } finally {
      setSubmitting(null);
    }
  };

  const onReject = async () => {
    setSubmitting('reject');
    setErrorMessage(null);
    try {
      const result = await rejectProposal({ proposalId });
      if (result.ok) {
        trackEvent(analyticsEvents.mcpProposalDecided, buildMcpProposalDecidedProps(result.kind, 'rejected'));
        toast.success(t('mcp.approve.rejectedToast'));
      } else {
        setErrorMessage(result.message);
      }
    } catch {
      setErrorMessage(t('common.actionFailed'));
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <AppPage title={t('mcp.approve.title')} description={t('mcp.approve.description')}>
      <div className="flex w-full max-w-2xl flex-col gap-4">
        {proposal === undefined ? (
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-72" />
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-24 w-full" />
            </CardContent>
          </Card>
        ) : !proposal.found ? (
          <Card>
            <CardContent className="py-8">
              <EmptyState
                icon={ShieldAlertIcon}
                title={t('mcp.approve.notFoundTitle')}
                hint={t('mcp.approve.notFoundHint')}
              />
            </CardContent>
            <CardFooter className="justify-center">
              <Link to="/app/settings">
                <Button type="button" variant="outline">
                  {t('mcp.approve.backToSettings')}
                </Button>
              </Link>
            </CardFooter>
          </Card>
        ) : (
          <Card data-ph-mask>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>{proposal.preview}</CardTitle>
                <Badge
                  variant={
                    proposal.status === 'executed' ? 'default' : proposal.status === 'pending' ? 'secondary' : 'outline'
                  }
                >
                  {proposal.status}
                </Badge>
              </div>
              <CardDescription>
                {t('mcp.approve.requestedBy')}: {proposal.clientName || proposal.clientId} ·{' '}
                {t('mcp.approve.expiresAt')}: {formatTimestamp(proposal.expiresAtMs)}
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-4">
              {proposal.accountDetails ? (
                <dl className="grid grid-cols-1 gap-3 rounded-2xl border p-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">{t('mcp.approve.accountName')}</dt>
                    <dd className="font-medium">{proposal.accountDetails.name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t('mcp.approve.accountType')}</dt>
                    <dd className="font-medium">{proposal.accountDetails.accountType}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t('mcp.approve.currency')}</dt>
                    <dd className="font-medium">{proposal.accountDetails.currency}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t('mcp.approve.initialBalance')}</dt>
                    <dd className="font-medium">{proposal.accountDetails.initialBalanceFormatted}</dd>
                  </div>
                  {proposal.accountDetails.alias ? (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-muted-foreground">{t('mcp.approve.alias')}</dt>
                      <dd className="font-medium">{proposal.accountDetails.alias}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}

              {proposal.transactionDetails ? (
                <dl className="grid grid-cols-1 gap-3 rounded-2xl border p-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">{t('mcp.approve.account')}</dt>
                    <dd className="font-medium">{proposal.transactionDetails.accountName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t('mcp.approve.direction')}</dt>
                    <dd className="font-medium">
                      {proposal.transactionDetails.direction === 'DBIT'
                        ? t('mcp.approve.directionExpense')
                        : t('mcp.approve.directionIncome')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t('common.amount')}</dt>
                    <dd className="font-medium">{proposal.transactionDetails.amountFormatted}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t('mcp.approve.date')}</dt>
                    <dd className="font-medium">{proposal.transactionDetails.bookingDate}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-muted-foreground">{t('mcp.approve.descriptionLabel')}</dt>
                    <dd className="font-medium">{proposal.transactionDetails.description}</dd>
                  </div>
                  {proposal.transactionDetails.counterpartyName ? (
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('mcp.approve.counterparty')}</dt>
                      <dd className="font-medium">{proposal.transactionDetails.counterpartyName}</dd>
                    </div>
                  ) : null}
                  {proposal.transactionDetails.categoryName ? (
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('mcp.approve.category')}</dt>
                      <dd className="font-medium">{proposal.transactionDetails.categoryName}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}

              {proposal.csvImportDetails ? (
                <div className="flex flex-col gap-4">
                  <dl className="grid grid-cols-1 gap-3 rounded-2xl border p-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('mcp.approve.account')}</dt>
                      <dd className="font-medium">{proposal.csvImportDetails.accountName}</dd>
                    </div>
                    {proposal.csvImportDetails.sourceName ? (
                      <div>
                        <dt className="text-xs text-muted-foreground">{t('mcp.approve.csvSource')}</dt>
                        <dd className="font-medium break-words">{proposal.csvImportDetails.sourceName}</dd>
                      </div>
                    ) : null}
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('mcp.approve.csvCounts')}</dt>
                      <dd className="font-medium">
                        {t('mcp.approve.csvCountsSummary', {
                          valid: proposal.csvImportDetails.validCount,
                          duplicates: proposal.csvImportDetails.duplicateCount,
                          errors: proposal.csvImportDetails.errorCount,
                        })}
                      </dd>
                    </div>
                    {proposal.csvImportDetails.dateMin && proposal.csvImportDetails.dateMax ? (
                      <div>
                        <dt className="text-xs text-muted-foreground">{t('mcp.approve.csvDateRange')}</dt>
                        <dd className="font-medium">
                          {proposal.csvImportDetails.dateMin === proposal.csvImportDetails.dateMax
                            ? proposal.csvImportDetails.dateMin
                            : `${proposal.csvImportDetails.dateMin} – ${proposal.csvImportDetails.dateMax}`}
                        </dd>
                      </div>
                    ) : null}
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('mcp.approve.csvTotalCredits')}</dt>
                      <dd className="font-medium" data-amount>
                        +{proposal.csvImportDetails.totalCreditsFormatted}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('mcp.approve.csvTotalDebits')}</dt>
                      <dd className="font-medium" data-amount>
                        -{proposal.csvImportDetails.totalDebitsFormatted}
                      </dd>
                    </div>
                  </dl>

                  {proposal.csvImportDetails.errors.length > 0 ? (
                    <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
                      <div className="font-medium text-destructive">
                        {t('mcp.approve.csvErrorsHeading', { count: proposal.csvImportDetails.errorCount })}
                      </div>
                      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                        {proposal.csvImportDetails.errors.map((err) => (
                          <li key={`${err.index}-${err.reason}`}>
                            #{err.index + 1}: {err.reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {proposal.csvImportDetails.rows.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('mcp.approve.csvNoRows')}</p>
                  ) : (
                    (() => {
                      const rows = proposal.csvImportDetails.rows;
                      const totalPages = Math.max(1, Math.ceil(rows.length / CSV_PAGE_SIZE));
                      const safePage = Math.min(csvPage, totalPages - 1);
                      const pageRows = rows.slice(safePage * CSV_PAGE_SIZE, (safePage + 1) * CSV_PAGE_SIZE);
                      return (
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">
                              {t('mcp.approve.csvRowsHeading', { count: rows.length })}
                            </span>
                            {totalPages > 1 ? (
                              <span>{t('mcp.approve.csvPage', { page: safePage + 1, totalPages })}</span>
                            ) : null}
                          </div>
                          <div className="divide-y divide-border/60 rounded-xl border text-sm">
                            {pageRows.map((row, idx) => (
                              <div
                                key={`${safePage * CSV_PAGE_SIZE + idx}-${row.bookingDate}-${row.amountFormatted}`}
                                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="truncate font-medium">{row.description}</div>
                                  <div className="text-xs text-muted-foreground">
                                    {row.bookingDate}
                                    {row.counterpartyName ? ` · ${row.counterpartyName}` : ''}
                                  </div>
                                </div>
                                <div className="font-medium whitespace-nowrap" data-amount>
                                  {row.direction === 'CRDT' ? '+' : '-'}
                                  {row.amountFormatted}
                                </div>
                              </div>
                            ))}
                          </div>
                          {totalPages > 1 ? (
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={safePage === 0}
                                onClick={() => setCsvPage(Math.max(0, safePage - 1))}
                              >
                                {t('mcp.approve.csvPrevPage')}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={safePage >= totalPages - 1}
                                onClick={() => setCsvPage(Math.min(totalPages - 1, safePage + 1))}
                              >
                                {t('mcp.approve.csvNextPage')}
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      );
                    })()
                  )}
                </div>
              ) : null}

              {proposal.assignmentDetails ? (
                <dl className="grid grid-cols-1 gap-3 rounded-2xl border p-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">{t('mcp.approve.plan')}</dt>
                    <dd className="font-medium">{proposal.assignmentDetails.planName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t('mcp.approve.bucket')}</dt>
                    <dd className="font-medium">{proposal.assignmentDetails.bucketName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t('mcp.approve.period')}</dt>
                    <dd className="font-medium">{proposal.assignmentDetails.period}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t('common.amount')}</dt>
                    <dd className="font-medium">
                      {proposal.assignmentDetails.amountFormatted}
                      {proposal.assignmentDetails.clearsMonth ? (
                        <span className="ml-2 text-xs text-muted-foreground">({t('mcp.approve.clearsMonth')})</span>
                      ) : null}
                    </dd>
                  </div>
                </dl>
              ) : null}

              {proposal.status === 'executed' ? (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">
                  <CheckCircle2Icon className="size-4 shrink-0 text-emerald-600" />
                  <span>{proposal.resultSummary || t('mcp.approve.executedTitle')}</span>
                </div>
              ) : null}

              {proposal.status === 'rejected' ? (
                <div className="flex items-center gap-2 rounded-xl border p-3 text-sm text-muted-foreground">
                  <XCircleIcon className="size-4 shrink-0" />
                  <span>{t('mcp.approve.rejectedHint')}</span>
                </div>
              ) : null}

              {proposal.status === 'expired' ? (
                <div className="flex items-center gap-2 rounded-xl border p-3 text-sm text-muted-foreground">
                  <ClockIcon className="size-4 shrink-0" />
                  <span>{t('mcp.approve.expiredHint')}</span>
                </div>
              ) : null}

              {proposal.status === 'pending' && !proposal.writesEnabled ? (
                <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-muted-foreground">
                  <ShieldAlertIcon className="size-4 shrink-0 text-amber-600" />
                  <span>{t('mcp.approve.writesDisabled')}</span>
                </div>
              ) : null}

              {proposal.status === 'pending' && (proposal.grantRevoked || !proposal.grantHasWriteScope) ? (
                <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                  <ShieldAlertIcon className="size-4 shrink-0" />
                  <span>{t('mcp.approve.grantRevoked')}</span>
                </div>
              ) : null}

              {errorMessage ? (
                <p className="text-sm text-destructive" role="alert">
                  {errorMessage}
                </p>
              ) : null}
            </CardContent>

            <CardFooter className="flex flex-wrap items-center justify-between gap-2">
              <Link to="/app/settings">
                <Button type="button" variant="ghost">
                  {t('mcp.approve.backToSettings')}
                </Button>
              </Link>

              {proposal.status === 'pending' ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={submitting !== null}
                    onClick={() => void onReject()}
                  >
                    {t('mcp.approve.rejectButton')}
                  </Button>
                  <Button
                    type="button"
                    disabled={
                      submitting !== null ||
                      !proposal.writesEnabled ||
                      proposal.grantRevoked ||
                      !proposal.grantHasWriteScope
                    }
                    onClick={() => void onApprove()}
                  >
                    {t('mcp.approve.approveButton')}
                  </Button>
                </div>
              ) : null}
            </CardFooter>
          </Card>
        )}
      </div>
    </AppPage>
  );
}
