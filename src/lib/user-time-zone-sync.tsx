import * as React from 'react';
import { useMutation } from 'convex/react';

import { api } from '../../convex/_generated/api';
import { browserTimeZone, setClientTimeZone } from './user-time-zone';
import { useAuthedQuery } from '@/hooks/use-authed-query';

/**
 * Hands the user's stored time zone to the date helpers in `@/lib/format` (decision 0027) and seeds it
 * from the browser the first time the app loads, when none is stored yet. Nothing is shown and no
 * analytics property is involved.
 *
 * The store is set while rendering, before the children read it, and the subtree is keyed by the zone
 * so a change of zone (the settings selector) remounts it and every screen recomputes "today".
 */
export function UserTimeZoneBoundary({ children }: { children: React.ReactNode }) {
  const settings = useAuthedQuery(api.userSettings.getMySettings, {});
  const seedTimeZone = useMutation(api.userSettings.seedTimeZone);
  const seedAttemptedRef = React.useRef(false);

  const storedTimeZone = settings?.hasStoredTimeZone ? settings.timeZone : undefined;
  setClientTimeZone(storedTimeZone);
  const effectiveTimeZone = storedTimeZone ?? browserTimeZone() ?? 'UTC';

  const needsSeed = settings !== undefined && !settings.hasStoredTimeZone;
  React.useEffect(() => {
    if (!needsSeed || seedAttemptedRef.current) return;
    const browserZone = browserTimeZone();
    if (!browserZone) return;
    seedAttemptedRef.current = true;
    void seedTimeZone({ timeZone: browserZone }).catch(() => {
      seedAttemptedRef.current = false;
    });
  }, [needsSeed, seedTimeZone]);

  React.useEffect(() => {
    setClientTimeZone(storedTimeZone);
    return () => setClientTimeZone(undefined);
  }, [storedTimeZone]);

  return <React.Fragment key={effectiveTimeZone}>{children}</React.Fragment>;
}
