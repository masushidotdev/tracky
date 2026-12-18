import * as React from 'react';
import { useMutation, useQuery } from 'convex/react';
import { BotIcon, ShieldAlertIcon, ShieldCheckIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';

import { api } from '../../../convex/_generated/api';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/app/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import {
  analyticsEvents,
  buildMcpAssistantWriteEnabledProps,
  buildMcpGrantRevokedProps,
  trackEvent,
} from '@/lib/analytics/events';
import { useI18n } from '@/lib/i18n';

export function ConnectedAssistantsCard() {
  const { t, locale } = useI18n();
  const data = useQuery(api.mcp.manage.listMyMcpGrants, {});
  const setWriteAccess = useMutation(api.mcp.manage.setMcpGrantWriteAccess);
  const revokeGrant = useMutation(api.mcp.manage.revokeMcpGrant);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const formatTimestamp = (ms: number) =>
    new Intl.DateTimeFormat(locale === 'it' ? 'it-IT' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ms));

  const onToggleWrite = async (
    grantDocId: (NonNullable<typeof data>)['grants'][number]['grantDocId'],
    clientId: string,
    enableWrite: boolean,
  ) => {
    setBusyId(String(grantDocId));
    try {
      await setWriteAccess({ grantDocId, enableWrite });
      if (enableWrite) {
        trackEvent(analyticsEvents.mcpAssistantWriteEnabled, buildMcpAssistantWriteEnabledProps(clientId));
        toast.success(t('settings.assistants.writeEnabledToast'));
      } else {
        toast.success(t('settings.assistants.writeDisabledToast'));
      }
    } catch {
      toast.error(t('settings.assistants.actionFailed'));
    } finally {
      setBusyId(null);
    }
  };

  const onRevoke = async (
    grantDocId: (NonNullable<typeof data>)['grants'][number]['grantDocId'],
    clientId: string,
  ) => {
    setBusyId(String(grantDocId));
    try {
      await revokeGrant({ grantDocId });
      trackEvent(analyticsEvents.mcpGrantRevoked, buildMcpGrantRevokedProps(clientId));
      toast.success(t('settings.assistants.revokedToast'));
    } catch {
      toast.error(t('settings.assistants.actionFailed'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('settings.assistants.title')}</CardTitle>
        <CardDescription>{t('settings.assistants.description')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {data !== undefined && !data.writesEnabled && data.grants.length > 0 ? (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-muted-foreground">
            <ShieldAlertIcon className="size-4 shrink-0 text-amber-600" />
            <span>{t('settings.assistants.writesDisabledBanner')}</span>
          </div>
        ) : null}

        {data === undefined ? (
          <div className="flex flex-col gap-3" aria-label={t('common.loading')}>
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : data.grants.length === 0 ? (
          <EmptyState
            icon={BotIcon}
            title={t('settings.assistants.empty')}
            hint={t('settings.assistants.emptyHint')}
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {data.grants.map((grant) => {
              const isRevoked = grant.revokedAtMs !== undefined;
              const hasWrite = grant.scopes.includes('tracky:write');
              const isBusy = busyId === String(grant.grantDocId);

              return (
                <li
                  key={grant.grantDocId}
                  className="flex flex-col gap-3 rounded-2xl border p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium">
                        {grant.clientName || grant.clientId}
                      </span>
                      {isRevoked ? (
                        <Badge variant="destructive">{t('settings.assistants.revokedBadge')}</Badge>
                      ) : (
                        <>
                          <Badge variant="secondary">{t('settings.assistants.scopeRead')}</Badge>
                          {hasWrite ? (
                            <Badge variant="default" className="gap-1">
                              <ShieldCheckIcon className="size-3" />
                              {t('settings.assistants.scopeWrite')}
                            </Badge>
                          ) : null}
                        </>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {t('settings.assistants.lastUsed', { date: formatTimestamp(grant.lastUsedAtMs) })}
                    </p>
                  </div>

                  {!isRevoked ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={hasWrite ? 'outline' : 'secondary'}
                        disabled={isBusy}
                        onClick={() => void onToggleWrite(grant.grantDocId, grant.clientId, !hasWrite)}
                      >
                        {hasWrite
                          ? t('settings.assistants.disableWrite')
                          : t('settings.assistants.enableWrite')}
                      </Button>

                      <AlertDialog>
                        <AlertDialogTrigger
                          render={
                            <Button type="button" size="sm" variant="destructive" disabled={isBusy}>
                              <Trash2Icon className="size-3.5" />
                              {t('settings.assistants.revoke')}
                            </Button>
                          }
                        />
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>{t('settings.assistants.revokeTitle')}</AlertDialogTitle>
                            <AlertDialogDescription>
                              {t('settings.assistants.revokeDescription')}
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => void onRevoke(grant.grantDocId, grant.clientId)}
                            >
                              {t('settings.assistants.revokeConfirm')}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
