import * as React from 'react';

import type { DemoLocale } from '@/lib/analytics/events';
import {
  analyticsEvents,
  buildDemoViewedProps,
  getAnalyticsConfigSnapshot,
  isAnalyticsReady,
  readConsent,
  trackEvent,
} from '@/lib/analytics/events';

const READY_POLL_INTERVAL_MS = 1000;

/**
 * Emits `demo_viewed` once per mount when consent-gated analytics is ready.
 * Polls every 1s if mounted before consent is granted, stops immediately once
 * sent or rejected, and stays a complete no-op (no interval, no storage writes)
 * in self-hosted / unconfigured builds.
 */
export function DemoAnalytics({ locale }: { locale: DemoLocale }) {
  const sentRef = React.useRef(false);

  React.useEffect(() => {
    if (sentRef.current) return;

    const config = getAnalyticsConfigSnapshot();
    if (!config.enabled || !config.key || !config.apiHost) return;
    if (readConsent() === 'rejected') return;

    const tryEmit = (): boolean => {
      if (sentRef.current) return true;
      if (readConsent() === 'rejected') return true;
      if (!isAnalyticsReady()) return false;
      sentRef.current = true;
      trackEvent(analyticsEvents.demoViewed, buildDemoViewedProps(locale));
      return true;
    };

    if (tryEmit()) return;

    const intervalId = window.setInterval(() => {
      if (tryEmit()) {
        window.clearInterval(intervalId);
      }
    }, READY_POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [locale]);

  return null;
}
