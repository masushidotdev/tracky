// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  ANALYTICS_CONSENT_EVENT,
  PENDING_ONBOARDING_EVENTS_KEY,
  analyticsEvents,
  buildDemoCtaClickedProps,
  buildDemoViewedProps,
  buildFirstBankAccountConnectedProps,
  buildFirstCsvImportCompletedProps,
  buildFirstPlanCreatedProps,
  buildFirstTransactionCreatedProps,
  buildSignupCompletedProps,
  clearDeferredOnboardingEvents,
  countBucket,
  enqueueDeferredOnboardingEvent,
  flushDeferredOnboardingEvents,
  lengthBucket,
  normalizeRouteId,
  readConsent,
  readDeferredOnboardingEvents,
  resetAnalyticsUser,
  sanitizeDeferredOnboardingEvent,
  sanitizeEventUrls,
  setAnalyticsConsent,
  shouldDeferOnboardingEvent,
} from './events';

vi.mock('posthog-js', () => ({
  default: {
    init: vi.fn(),
    capture: vi.fn(),
    identify: vi.fn(),
    reset: vi.fn(),
    register: vi.fn(),
    optedOut: () => false,
  },
}));

describe('normalizeRouteId', () => {
  test('static routes pass through', () => {
    expect(normalizeRouteId('/app/plan')).toBe('/app/plan');
    expect(normalizeRouteId('/')).toBe('/');
  });

  test('dynamic segments collapse to :id', () => {
    expect(normalizeRouteId('/app/loans/abc123')).toBe('/app/loans/:id');
    expect(normalizeRouteId('/app/accounts/xyz')).toBe('/app/accounts/:id');
    expect(normalizeRouteId('/app/docs/some-slug')).toBe('/app/docs/:id');
  });
});

describe('consent store', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  test('unknown by default', () => {
    expect(readConsent()).toBe('unknown');
  });

  test('setAnalyticsConsent persists without env configured', () => {
    setAnalyticsConsent(true);
    expect(readConsent()).toBe('accepted');
    setAnalyticsConsent(false);
    expect(readConsent()).toBe('rejected');
  });

  test('setAnalyticsConsent notifies same-tab listeners', () => {
    const listener = vi.fn();
    window.addEventListener(ANALYTICS_CONSENT_EVENT, listener);
    setAnalyticsConsent(true);
    expect(listener).toHaveBeenCalledTimes(1);
    setAnalyticsConsent(false);
    expect(listener).toHaveBeenCalledTimes(2);
    window.removeEventListener(ANALYTICS_CONSENT_EVENT, listener);
  });
});

describe('buckets', () => {
  test('count buckets', () => {
    expect(countBucket(0)).toBe('1');
    expect(countBucket(5)).toBe('2-10');
    expect(countBucket(30)).toBe('11-50');
    expect(countBucket(500)).toBe('50+');
  });

  test('length buckets', () => {
    expect(lengthBucket(10)).toBe('0-50');
    expect(lengthBucket(100)).toBe('51-200');
    expect(lengthBucket(500)).toBe('201-1000');
    expect(lengthBucket(5000)).toBe('1000+');
  });
});

describe('sanitizeEventUrls', () => {
  test('rewrites SDK URL props to the normalized route id', () => {
    const event = {
      properties: {
        $current_url: 'https://app.trytracky.app/app/loans/abc123?x=1#y',
        $pathname: '/app/loans/abc123',
        $referrer: 'https://google.com/',
        $referring_domain: 'google.com',
        route_id: '/app/loans/:id',
      },
    };
    sanitizeEventUrls(event);
    expect(event.properties.$pathname).toBe('/app/loans/:id');
    expect(event.properties.$current_url).toBe('https://app.trytracky.app/app/loans/:id');
    expect(event.properties.$referrer).toBeUndefined();
    expect(event.properties.$referring_domain).toBeUndefined();
    expect(event.properties.route_id).toBe('/app/loans/:id');
  });

  test('drops URL props when no pathname is present', () => {
    const event: { properties: Record<string, unknown> } = {
      properties: { $current_url: 'https://example.com/', foo: 'bar' },
    };
    sanitizeEventUrls(event);
    expect(event.properties.$current_url).toBeUndefined();
    expect(event.properties.$pathname).toBeUndefined();
    expect(event.properties.foo).toBe('bar');
  });

  test('tolerates null events', () => {
    expect(sanitizeEventUrls(null)).toBeNull();
  });
});

const FORBIDDEN_PII_KEYS = [
  'amount',
  'amountMinor',
  'balance',
  'description',
  'accountName',
  'account_name',
  'name',
  'iban',
  'ibanMasked',
  'email',
  'note',
  'counterpartyName',
  'bankName',
  'aspspName',
  'userId',
  'rowCount',
] as const;

describe('onboarding first-time milestone events', () => {
  test('defines snake_case first-time event names while keeping existing recurring events', () => {
    expect(analyticsEvents.signupCompleted).toBe('signup_completed');
    expect(analyticsEvents.firstCsvImportCompleted).toBe('first_csv_import_completed');
    expect(analyticsEvents.firstPlanCreated).toBe('first_plan_created');
    expect(analyticsEvents.firstTransactionCreated).toBe('first_transaction_created');
    expect(analyticsEvents.firstBankAccountConnected).toBe('first_bank_account_connected');

    // Existing recurring events must remain untouched.
    expect(analyticsEvents.signupStarted).toBe('signup_started');
    expect(analyticsEvents.loginCompleted).toBe('login_completed');
    expect(analyticsEvents.manualAccountCreated).toBe('manual_account_created');
    expect(analyticsEvents.csvImportStarted).toBe('csv_import_started');
    expect(analyticsEvents.csvImportCompleted).toBe('csv_import_completed');
    expect(analyticsEvents.csvImportFailed).toBe('csv_import_failed');
    expect(analyticsEvents.bankConnectionStarted).toBe('bank_connection_started');
    expect(analyticsEvents.bankConnectionCompleted).toBe('bank_connection_completed');
    expect(analyticsEvents.bankConnectionFailed).toBe('bank_connection_failed');
    expect(analyticsEvents.planBucketCreated).toBe('plan_bucket_created');
  });

  test('first_csv_import_completed props contain only row_count_bucket and surface', () => {
    const props = buildFirstCsvImportCompletedProps(25);
    expect(props).toEqual({ row_count_bucket: '11-50', surface: 'import' });
    expect(Object.keys(props).sort()).toEqual(['row_count_bucket', 'surface']);
    for (const key of FORBIDDEN_PII_KEYS) {
      expect(props).not.toHaveProperty(key);
    }
  });

  test('first_plan_created props contain only surface', () => {
    const props = buildFirstPlanCreatedProps();
    expect(props).toEqual({ surface: 'plan' });
    expect(Object.keys(props)).toEqual(['surface']);
    for (const key of FORBIDDEN_PII_KEYS) {
      expect(props).not.toHaveProperty(key);
    }
  });

  test.each(['csv', 'manual', 'bank'] as const)(
    'first_transaction_created props contain only allowed source=%s',
    (source) => {
      const props = buildFirstTransactionCreatedProps(source);
      expect(props).toEqual({ source });
      expect(Object.keys(props)).toEqual(['source']);
      for (const key of FORBIDDEN_PII_KEYS) {
        expect(props).not.toHaveProperty(key);
      }
    },
  );

  test('first_bank_account_connected props contain only surface', () => {
    const props = buildFirstBankAccountConnectedProps();
    expect(props).toEqual({ surface: 'bank-connections' });
    expect(Object.keys(props)).toEqual(['surface']);
    for (const key of FORBIDDEN_PII_KEYS) {
      expect(props).not.toHaveProperty(key);
    }
  });

  test('signup_completed props contain only allowed enum surface', () => {
    const props = buildSignupCompletedProps();
    expect(props).toEqual({ surface: 'app_bootstrap' });
    expect(Object.keys(props)).toEqual(['surface']);
    for (const key of FORBIDDEN_PII_KEYS) {
      expect(props).not.toHaveProperty(key);
    }
  });
});

describe('deferred onboarding milestone queue', () => {
  const configured = {
    enabled: true,
    key: 'phc_test',
    apiHost: 'https://e.trytracky.app',
  };

  beforeEach(() => {
    window.localStorage.clear();
  });

  test.each([
    analyticsEvents.firstCsvImportCompleted,
    analyticsEvents.firstPlanCreated,
    analyticsEvents.firstTransactionCreated,
    analyticsEvents.firstBankAccountConnected,
  ] as const)(
    'shouldDeferOnboardingEvent is true for %s when configured, consent is unknown or accepted, and canTrackNow is false',
    (event) => {
      expect(
        shouldDeferOnboardingEvent({
          event,
          config: configured,
          consent: 'unknown',
          canTrackNow: false,
        }),
      ).toBe(true);
      expect(
        shouldDeferOnboardingEvent({
          event,
          config: configured,
          consent: 'accepted',
          canTrackNow: false,
        }),
      ).toBe(true);
    },
  );

  test('shouldDeferOnboardingEvent is false when consent is rejected', () => {
    expect(
      shouldDeferOnboardingEvent({
        event: analyticsEvents.firstPlanCreated,
        config: configured,
        consent: 'rejected',
        canTrackNow: false,
      }),
    ).toBe(false);
  });

  test('shouldDeferOnboardingEvent is false when analytics is unconfigured', () => {
    expect(
      shouldDeferOnboardingEvent({
        event: analyticsEvents.firstCsvImportCompleted,
        config: { enabled: false, key: 'phc_test', apiHost: 'https://e.trytracky.app' },
        consent: 'unknown',
        canTrackNow: false,
      }),
    ).toBe(false);
    expect(
      shouldDeferOnboardingEvent({
        event: analyticsEvents.firstCsvImportCompleted,
        config: { enabled: true, key: undefined, apiHost: 'https://e.trytracky.app' },
        consent: 'unknown',
        canTrackNow: false,
      }),
    ).toBe(false);
    expect(
      shouldDeferOnboardingEvent({
        event: analyticsEvents.firstCsvImportCompleted,
        config: { enabled: true, key: 'phc_test', apiHost: undefined },
        consent: 'unknown',
        canTrackNow: false,
      }),
    ).toBe(false);
  });

  test('shouldDeferOnboardingEvent is false when canTrackNow is true', () => {
    expect(
      shouldDeferOnboardingEvent({
        event: analyticsEvents.firstTransactionCreated,
        config: configured,
        consent: 'accepted',
        canTrackNow: true,
      }),
    ).toBe(false);
  });

  test.each([
    analyticsEvents.csvImportCompleted,
    analyticsEvents.loginCompleted,
    analyticsEvents.signupCompleted,
    analyticsEvents.dashboardViewed,
    analyticsEvents.demoViewed,
    analyticsEvents.demoCtaClicked,
  ] as const)('shouldDeferOnboardingEvent is false for non-first event %s', (event) => {
    expect(
      shouldDeferOnboardingEvent({
        event,
        config: configured,
        consent: 'unknown',
        canTrackNow: false,
      }),
    ).toBe(false);
  });

  test('enqueue deduplicates by event name and reject-consent discards the queue', () => {
    enqueueDeferredOnboardingEvent(
      analyticsEvents.firstCsvImportCompleted,
      buildFirstCsvImportCompletedProps(12),
    );
    enqueueDeferredOnboardingEvent(
      analyticsEvents.firstCsvImportCompleted,
      buildFirstCsvImportCompletedProps(99),
    );
    enqueueDeferredOnboardingEvent(analyticsEvents.firstPlanCreated, buildFirstPlanCreatedProps());

    const queued = readDeferredOnboardingEvents();
    expect(queued).toEqual([
      {
        event: analyticsEvents.firstCsvImportCompleted,
        properties: { row_count_bucket: '11-50', surface: 'import' },
      },
      {
        event: analyticsEvents.firstPlanCreated,
        properties: { surface: 'plan' },
      },
    ]);

    setAnalyticsConsent(false);

    expect(readDeferredOnboardingEvents()).toEqual([]);
    expect(window.localStorage.getItem(PENDING_ONBOARDING_EVENTS_KEY)).toBeNull();
  });

  test('flush leaves queue intact when not ready, then sends each event once with original props and clears storage when ready', () => {
    const capture = vi.fn();

    enqueueDeferredOnboardingEvent(
      analyticsEvents.firstTransactionCreated,
      buildFirstTransactionCreatedProps('manual'),
    );
    enqueueDeferredOnboardingEvent(
      analyticsEvents.firstBankAccountConnected,
      buildFirstBankAccountConnectedProps(),
    );

    expect(flushDeferredOnboardingEvents({ canTrackNow: false, capture })).toBe(0);
    expect(capture).not.toHaveBeenCalled();
    expect(readDeferredOnboardingEvents()).toHaveLength(2);

    expect(flushDeferredOnboardingEvents({ canTrackNow: true, capture })).toBe(2);
    expect(capture).toHaveBeenCalledTimes(2);
    expect(capture).toHaveBeenNthCalledWith(1, analyticsEvents.firstTransactionCreated, {
      source: 'manual',
    });
    expect(capture).toHaveBeenNthCalledWith(2, analyticsEvents.firstBankAccountConnected, {
      surface: 'bank-connections',
    });
    expect(readDeferredOnboardingEvents()).toEqual([]);
    expect(window.localStorage.getItem(PENDING_ONBOARDING_EVENTS_KEY)).toBeNull();

    // Subsequent flush is a no-op.
    expect(flushDeferredOnboardingEvents({ canTrackNow: true, capture })).toBe(0);
    expect(capture).toHaveBeenCalledTimes(2);
  });

  test('resetAnalyticsUser discards the deferred queue so a later session cannot flush it', () => {
    enqueueDeferredOnboardingEvent(analyticsEvents.firstPlanCreated, buildFirstPlanCreatedProps());
    enqueueDeferredOnboardingEvent(
      analyticsEvents.firstTransactionCreated,
      buildFirstTransactionCreatedProps('manual'),
    );
    expect(readDeferredOnboardingEvents()).toHaveLength(2);

    resetAnalyticsUser();

    expect(readDeferredOnboardingEvents()).toEqual([]);
    expect(window.localStorage.getItem(PENDING_ONBOARDING_EVENTS_KEY)).toBeNull();
  });

  test('clearDeferredOnboardingEvents empties storage', () => {
    enqueueDeferredOnboardingEvent(analyticsEvents.firstPlanCreated, buildFirstPlanCreatedProps());
    expect(readDeferredOnboardingEvents()).toHaveLength(1);
    clearDeferredOnboardingEvents();
    expect(readDeferredOnboardingEvents()).toEqual([]);
    expect(window.localStorage.getItem(PENDING_ONBOARDING_EVENTS_KEY)).toBeNull();
  });

  test('sanitizeDeferredOnboardingEvent keeps only allowlisted enums and drops invalid or extra properties', () => {
    expect(
      sanitizeDeferredOnboardingEvent(analyticsEvents.firstPlanCreated, {
        surface: 'plan',
        accountName: 'secret',
      }),
    ).toEqual({ event: analyticsEvents.firstPlanCreated, properties: { surface: 'plan' } });
    expect(
      sanitizeDeferredOnboardingEvent(analyticsEvents.firstBankAccountConnected, {
        iban: 'REDACTED_ACCOUNT_IDENTIFIER',
      }),
    ).toEqual({
      event: analyticsEvents.firstBankAccountConnected,
      properties: { surface: 'bank-connections' },
    });
    expect(
      sanitizeDeferredOnboardingEvent(analyticsEvents.firstCsvImportCompleted, {
        row_count_bucket: '11-50',
        amount: 123,
      }),
    ).toEqual({
      event: analyticsEvents.firstCsvImportCompleted,
      properties: { row_count_bucket: '11-50', surface: 'import' },
    });
    expect(
      sanitizeDeferredOnboardingEvent(analyticsEvents.firstCsvImportCompleted, {
        row_count_bucket: 'not-a-bucket',
      }),
    ).toBeNull();
    expect(
      sanitizeDeferredOnboardingEvent(analyticsEvents.firstTransactionCreated, { source: 'wire' }),
    ).toBeNull();
    expect(sanitizeDeferredOnboardingEvent(analyticsEvents.loginCompleted)).toBeNull();
  });

  test('queued JSON never contains forbidden PII keys', () => {
    enqueueDeferredOnboardingEvent(
      analyticsEvents.firstCsvImportCompleted,
      buildFirstCsvImportCompletedProps(25),
    );
    enqueueDeferredOnboardingEvent(analyticsEvents.firstPlanCreated, buildFirstPlanCreatedProps());
    enqueueDeferredOnboardingEvent(
      analyticsEvents.firstTransactionCreated,
      buildFirstTransactionCreatedProps('csv'),
    );
    enqueueDeferredOnboardingEvent(
      analyticsEvents.firstBankAccountConnected,
      buildFirstBankAccountConnectedProps(),
    );

    const raw = window.localStorage.getItem(PENDING_ONBOARDING_EVENTS_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!) as Array<{ event: string; properties?: Record<string, unknown> }>;
    expect(parsed).toHaveLength(4);
    for (const entry of parsed) {
      for (const key of FORBIDDEN_PII_KEYS) {
        expect(entry).not.toHaveProperty(key);
        expect(entry.properties ?? {}).not.toHaveProperty(key);
      }
    }
    for (const key of FORBIDDEN_PII_KEYS) {
      expect(raw).not.toContain(`"${key}"`);
    }
    // Opaque storage codes only — never persist event names (CodeQL treats
    // first_bank_account_connected as sensitive clear-text).
    expect(raw).not.toContain('first_');
    expect(raw).not.toContain('bank');
    expect(raw).not.toContain('account');
    expect(raw).not.toContain('csv_import');
  });
});

describe('public demo analytics events and prop builders', () => {
  test('defines snake_case demo event names', () => {
    expect(analyticsEvents.demoViewed).toBe('demo_viewed');
    expect(analyticsEvents.demoCtaClicked).toBe('demo_cta_clicked');
  });

  test.each(['en', 'it'] as const)('buildDemoViewedProps returns only allowlisted locale=%s', (locale) => {
    const props = buildDemoViewedProps(locale);
    expect(props).toEqual({ locale });
    expect(Object.keys(props)).toEqual(['locale']);
    for (const key of FORBIDDEN_PII_KEYS) {
      expect(props).not.toHaveProperty(key);
    }
  });

  test('buildDemoViewedProps rejects invalid locales', () => {
    for (const bad of ['fr', '', 'en-US', 'https://trytracky.app/demo', null, undefined, 123]) {
      expect(() => buildDemoViewedProps(bad as never)).toThrow(RangeError);
    }
  });

  test('buildDemoCtaClickedProps returns only allowlisted enum props for every valid combination', () => {
    const locales = ['en', 'it'] as const;
    const ctas = ['signup', 'open_app', 'home', 'docker'] as const;
    const placements = ['banner', 'final'] as const;

    for (const locale of locales) {
      for (const cta of ctas) {
        for (const placement of placements) {
          const props = buildDemoCtaClickedProps({ locale, cta, placement });
          expect(props).toEqual({ locale, cta, placement });
          expect(Object.keys(props).sort()).toEqual(['cta', 'locale', 'placement']);
          for (const key of FORBIDDEN_PII_KEYS) {
            expect(props).not.toHaveProperty(key);
          }
        }
      }
    }
  });

  test('buildDemoCtaClickedProps strips extra or PII keys beyond the allowlist', () => {
    const props = buildDemoCtaClickedProps({
      locale: 'en',
      cta: 'signup',
      placement: 'banner',
      email: 'alice@example.com',
      url: 'https://trytracky.app/demo?token=secret',
      label: 'Create your free account',
    } as never);
    expect(props).toEqual({ locale: 'en', cta: 'signup', placement: 'banner' });
    expect(Object.keys(props).sort()).toEqual(['cta', 'locale', 'placement']);
  });

  test('buildDemoCtaClickedProps rejects unknown locale, cta, or placement values', () => {
    expect(() =>
      buildDemoCtaClickedProps({ locale: 'de' as never, cta: 'signup', placement: 'banner' }),
    ).toThrow(RangeError);
    expect(() =>
      buildDemoCtaClickedProps({ locale: 'en', cta: 'unknown' as never, placement: 'banner' }),
    ).toThrow(RangeError);
    expect(() =>
      buildDemoCtaClickedProps({ locale: 'en', cta: 'signup', placement: 'footer-free' as never }),
    ).toThrow(RangeError);
    expect(() =>
      buildDemoCtaClickedProps({ locale: 'en', cta: 'signup', placement: 'header' as never }),
    ).toThrow(RangeError);
    expect(() => buildDemoCtaClickedProps(null as never)).toThrow(RangeError);
  });
});
