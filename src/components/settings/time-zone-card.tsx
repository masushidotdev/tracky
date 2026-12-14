import * as React from 'react';
import { useMutation, useQuery } from 'convex/react';
import { toast } from 'sonner';

import { api } from '../../../convex/_generated/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useI18n } from '@/lib/i18n';
import { browserTimeZone } from '@/lib/user-time-zone';

// The zones the browser knows, plus UTC (some engines leave it out) and the value in use, so the
// select never shows a blank. Decision 0027: this is what decides which day is "today" for the user.
export function timeZoneOptions(current: string) {
  let zones: Array<string> = [];
  try {
    zones = Intl.supportedValuesOf('timeZone');
  } catch {
    zones = [];
  }
  return [...new Set(['UTC', ...zones, current])].sort((left, right) => left.localeCompare(right));
}

export function TimeZoneCard() {
  const { t } = useI18n();
  const settings = useQuery(api.userSettings.getMySettings, {});
  const setTimeZone = useMutation(api.userSettings.setTimeZone);
  const [saving, setSaving] = React.useState(false);

  const current = settings?.hasStoredTimeZone ? settings.timeZone : (browserTimeZone() ?? 'UTC');

  const choose = async (timeZone: string) => {
    setSaving(true);
    try {
      await setTimeZone({ timeZone });
      toast.success(t('settings.timeZone.saved'));
    } catch {
      toast.error(t('settings.timeZone.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('settings.timeZone.title')}</CardTitle>
        <CardDescription>{t('settings.timeZone.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {settings === undefined ? null : (
          <Field>
            <FieldLabel htmlFor="settings-time-zone">{t('settings.timeZone.label')}</FieldLabel>
            <NativeSelect
              id="settings-time-zone"
              value={current}
              disabled={saving}
              onChange={(event) => void choose(event.target.value)}
            >
              {timeZoneOptions(current).map((zone) => (
                <NativeSelectOption key={zone} value={zone}>
                  {zone.replaceAll('_', ' ')}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <FieldDescription>{t('settings.timeZone.hint')}</FieldDescription>
          </Field>
        )}
      </CardContent>
    </Card>
  );
}
