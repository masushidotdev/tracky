import * as React from 'react';
import { useMutation } from 'convex/react';

import { api } from '../../../convex/_generated/api';
import {
  ANALYTICS_CONSENT_EVENT,
  analyticsEvents,
  buildFirstBankAccountConnectedProps,
  buildFirstTransactionCreatedProps,
  buildSignupCompletedProps,
  clearDeferredOnboardingEvents,
  flushDeferredOnboardingEvents,
  getAnalyticsConfigSnapshot,
  isAnalyticsReady,
  readConsent,
  readDeferredOnboardingEvents,
  trackEvent,
} from './events';
import { useAuthedQuery } from '@/hooks/use-authed-query';

/**
 * Delivers one-time onboarding milestones (`signup_completed` plus
 * server-originated Enable Banking callback & async bank transaction sync
 * milestones) through the client-only, consent-gated PostHog wrapper.
 *
 * Self-hosted installs without PostHog config remain silent: no settings
 * query, no timer, and no claim mutation.
 */
export function OnboardingMilestoneFlusher() {
  const config = getAnalyticsConfigSnapshot();
  const analyticsConfigured = Boolean(config.enabled && config.key && config.apiHost);
  const settings = useAuthedQuery(api.userSettings.getMySettings, analyticsConfigured ? {} : 'skip');
  const claimPending = useMutation(api.userSettings.claimPendingOnboardingMilestones);
  const claimSignup = useMutation(api.userSettings.claimSignupMilestone);
  const claimingPendingRef = React.useRef(false);
  const signupAttemptedRef = React.useRef(false);
  const signupInFlightRef = React.useRef(false);
  const signupEmittedRef = React.useRef(false);

  const pending = settings?.onboardingMilestones?.pendingClientEvents;
  const hasPending = Boolean(
    pending?.firstBankAccountConnected ||
      pending?.firstTransactionBank ||
      pending?.mcpFirstAssistantConnected,
  );
  const needsSignupClaim =
    settings !== undefined &&
    settings.onboardingMilestones?.signupAtMs === undefined &&
    !signupAttemptedRef.current;
  const hasDeferred = analyticsConfigured && readDeferredOnboardingEvents().length > 0;

  React.useEffect(() => {
    if (!analyticsConfigured) return;
    if (!hasPending && !needsSignupClaim && !hasDeferred) return;

    let disposed = false;
    let intervalId: number | undefined;

    function stopTimer() {
      if (intervalId !== undefined) {
        window.clearInterval(intervalId);
        intervalId = undefined;
      }
    }

    function ensureTimerIfAccepted() {
      if (disposed) return;
      if (intervalId !== undefined) return;
      if (readConsent() !== 'accepted') return;
      intervalId = window.setInterval(() => {
        if (tryFlush()) stopTimer();
      }, 1000);
    }

    function tryFlush(): boolean {
      if (readConsent() === 'rejected') {
        clearDeferredOnboardingEvents();
        stopTimer();
        return true;
      }
      if (!isAnalyticsReady()) return false;

      flushDeferredOnboardingEvents();

      let signupStillPending = false;
      if (needsSignupClaim && !signupAttemptedRef.current) {
        if (signupInFlightRef.current) {
          signupStillPending = true;
        } else {
          signupInFlightRef.current = true;
          void claimSignup({})
            .then((result) => {
              signupAttemptedRef.current = true;
              if (result.emit && !signupEmittedRef.current) {
                signupEmittedRef.current = true;
                trackEvent(analyticsEvents.signupCompleted, buildSignupCompletedProps());
              }
            })
            .catch(() => {
              // Non-fatal: reset and retry on the next 1s tick while consent stays accepted.
              signupAttemptedRef.current = false;
              ensureTimerIfAccepted();
            })
            .finally(() => {
              signupInFlightRef.current = false;
            });
        }
      }

      if (hasPending && !claimingPendingRef.current) {
        claimingPendingRef.current = true;
        void claimPending({})
          .then((claimed) => {
            if (claimed.firstBankAccountConnected) {
              trackEvent(analyticsEvents.firstBankAccountConnected, buildFirstBankAccountConnectedProps());
            }
            if (claimed.firstTransactionBank) {
              trackEvent(analyticsEvents.firstTransactionCreated, buildFirstTransactionCreatedProps('bank'));
            }
            if (claimed.mcpFirstAssistantConnected) {
              trackEvent(analyticsEvents.mcpFirstAssistantConnected);
            }
          })
          .catch(() => {
            // Non-fatal: analytics must never disrupt the app.
          })
          .finally(() => {
            claimingPendingRef.current = false;
          });
      }

      if (signupStillPending) {
        return false;
      }

      stopTimer();
      return true;
    }

    if (readConsent() === 'rejected') {
      clearDeferredOnboardingEvents();
    } else if (!tryFlush()) {
      ensureTimerIfAccepted();
    }

    const onConsent = () => {
      if (!tryFlush()) {
        ensureTimerIfAccepted();
      }
    };
    window.addEventListener(ANALYTICS_CONSENT_EVENT, onConsent);
    window.addEventListener('storage', onConsent);
    return () => {
      disposed = true;
      stopTimer();
      window.removeEventListener(ANALYTICS_CONSENT_EVENT, onConsent);
      window.removeEventListener('storage', onConsent);
    };
  }, [analyticsConfigured, claimPending, claimSignup, hasDeferred, hasPending, needsSignupClaim]);

  return null;
}
