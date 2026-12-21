import * as React from 'react';
import { useMutation, useQuery } from 'convex/react';
import { BotIcon, ShieldAlertIcon, ShieldCheckIcon, Trash2Icon, ZapIcon } from 'lucide-react';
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

type AccessLevel = 'read_only' | 'write_proposals' | 'direct_writes';

function resolveAccessLevel(scopes: ReadonlyArray<string>): AccessLevel {
  if (scopes.includes('tracky:direct_write') && scopes.includes('tracky:write')) {
    return 'direct_writes';
  }
  if (scopes.includes('tracky:write')) {
    return 'write_proposals';
  }
  return 'read_only';
}

export function ConnectedAssistantsCard() {
  const { t, locale } = useI18n();
  const data = useQuery(api.mcp.manage.listMyMcpGrants, {});
  const setAccessLevel = useMutation(api.mcp.manage.setMcpGrantAccessLevel);
  const revokeGrant = useMutation(api.mcp.manage.revokeMcpGrant);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const formatTimestamp = (ms: number) =>
    new Intl.DateTimeFormat(locale === 'it' ? 'it-IT' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ms));

  const onChangeAccessLevel = async (
    grantDocId: (NonNullable<typeof data>)['grants'][number]['grantDocId'],
    clientId: string,
    previousLevel: AccessLevel,
    accessLevel: AccessLevel,
  ) => {
    if (previousLevel === accessLevel) return;
    setBusyId(String(grantDocId));
    try {
      await setAccessLevel({ grantDocId, accessLevel });
      if (accessLevel === 'direct_writes') {
        if (previousLevel === 'read_only') {
          trackEvent(analyticsEvents.mcpAssistantWriteEnabled, buildMcpAssistantWriteEnabledProps(clientId));
        }
        toast.success(t('settings.assistants.directWriteEnabledToast'));
      } else if (accessLevel === 'write_proposals') {
        if (previousLevel === 'read_only') {
          trackEvent(analyticsEvents.mcpAssistantWriteEnabled, buildMcpAssistantWriteEnabledProps(clientId));
        }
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
    clientId?: string,
  ) => {
    setBusyId(String(grantDocId));
    try {
      await revokeGrant({ grantDocId });
      if (clientId) {
        trackEvent(analyticsEvents.mcpGrantRevoked, buildMcpGrantRevokedProps(clientId));
        toast.success(t('settings.assistants.revokedToast'));
      }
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
          <ul className="flex flex-col gap-3" data-ph-mask>
            {data.grants.map((grant) => {
              const isRevoked = grant.revokedAtMs !== undefined;
              const currentLevel = resolveAccessLevel(grant.scopes);
              const isBusy = busyId === String(grant.grantDocId);

              return (
                <li
                  key={grant.grantDocId}
                  className="flex flex-col gap-3 rounded-2xl border p-3"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium">
                          {grant.clientName || grant.clientId}
                        </span>
                        {isRevoked ? (
                          <Badge variant="destructive">{t('settings.assistants.revokedBadge')}</Badge>
                        ) : currentLevel === 'direct_writes' ? (
                          <Badge variant="default" className="gap-1">
                            <ZapIcon className="size-3" />
                            {t('settings.assistants.scopeDirectWrite')}
                          </Badge>
                        ) : currentLevel === 'write_proposals' ? (
                          <Badge variant="default" className="gap-1">
                            <ShieldCheckIcon className="size-3" />
                            {t('settings.assistants.scopeWrite')}
                          </Badge>
                        ) : (
                          <Badge variant="secondary">{t('settings.assistants.scopeRead')}</Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {t('settings.assistants.lastUsed', { date: formatTimestamp(grant.lastUsedAtMs) })}
                      </p>
                    </div>

                    {!isRevoked ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border bg-muted/40 p-1" role="group">
                          <Button
                            type="button"
                            size="sm"
                            variant={currentLevel === 'read_only' ? 'secondary' : 'ghost'}
                            aria-pressed={currentLevel === 'read_only'}
                            disabled={isBusy}
                            onClick={() =>
                              void onChangeAccessLevel(grant.grantDocId, grant.clientId, currentLevel, 'read_only')
                            }
                          >
                            {t('settings.assistants.levelReadOnly')}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={currentLevel === 'write_proposals' ? 'secondary' : 'ghost'}
                            aria-pressed={currentLevel === 'write_proposals'}
                            disabled={isBusy}
                            onClick={() =>
                              void onChangeAccessLevel(
                                grant.grantDocId,
                                grant.clientId,
                                currentLevel,
                                'write_proposals',
                              )
                            }
                          >
                            {t('settings.assistants.levelWriteProposals')}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={currentLevel === 'direct_writes' ? 'default' : 'ghost'}
                            aria-pressed={currentLevel === 'direct_writes'}
                            disabled={isBusy}
                            onClick={() =>
                              void onChangeAccessLevel(
                                grant.grantDocId,
                                grant.clientId,
                                currentLevel,
                                'direct_writes',
                              )
                            }
                          >
                            {t('settings.assistants.levelDirectWrites')}
                          </Button>
                        </div>

                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button type="button" size="sm" variant="destructive" disabled={isBusy}>
                              <Trash2Icon className="size-3.5" />
                              {t('settings.assistants.revoke')}
                            </Button>
                          </AlertDialogTrigger>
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
                  </div>

                  {isRevoked && grant.workosRevocation ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span role="status" className="min-w-48 flex-1">
                        {t(`settings.assistants.revocation.${grant.workosRevocation}`)}
                      </span>
                      {grant.workosRevocation === 'retry' ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => void onRevoke(grant.grantDocId)}
                        >
                          {t('settings.assistants.finishRevocation')}
                        </Button>
                      ) : null}
                    </div>
                  ) : null}

                  {!isRevoked && currentLevel === 'direct_writes' ? (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-muted-foreground">
                      <ShieldAlertIcon className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                      <span>{t('settings.assistants.directWritesNote')}</span>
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
