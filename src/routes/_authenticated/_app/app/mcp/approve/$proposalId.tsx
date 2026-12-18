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
import { analyticsEvents, buildMcpProposalDecidedProps, trackEvent } from '@/lib/analytics/events';
import { useI18n } from '@/lib/i18n';

export const Route = createFileRoute('/_authenticated/_app/app/mcp/approve/$proposalId')({
  component: McpProposalApprovalPage,
});

function McpProposalApprovalPage() {
  const { proposalId } = Route.useParams();
  const { t, locale } = useI18n();
  const proposal = useQuery(api.mcp.manage.getMcpProposalForApproval, { proposalId });
  const approveProposal = useMutation(api.mcp.manage.approveMcpProposal);
  const rejectProposal = useMutation(api.mcp.manage.rejectMcpProposal);
  const [submitting, setSubmitting] = React.useState<'approve' | 'reject' | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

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
        trackEvent(analyticsEvents.mcpProposalDecided, buildMcpProposalDecidedProps(result.kind, 'approved'));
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
                    proposal.status === 'executed'
                      ? 'default'
                      : proposal.status === 'pending'
                        ? 'secondary'
                        : 'outline'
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
                        <span className="ml-2 text-xs text-muted-foreground">
                          ({t('mcp.approve.clearsMonth')})
                        </span>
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
