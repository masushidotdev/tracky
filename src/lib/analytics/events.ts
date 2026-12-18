import posthog from 'posthog-js';

// Analytics event names. snake_case, domain-prefixed. Never add PII,
// amounts, notes, account names, IBANs, emails, or chat text to properties.
export const analyticsEvents = {
  landingViewed: 'landing_viewed',
  demoViewed: 'demo_viewed',
  demoCtaClicked: 'demo_cta_clicked',
  signupStarted: 'signup_started',
  signinStarted: 'signin_started',
  signupCompleted: 'signup_completed',
  loginCompleted: 'login_completed',
  onboardingEmptyStateViewed: 'onboarding_empty_state_viewed',
  dashboardViewed: 'dashboard_viewed',
  safeToSpendOpened: 'safe_to_spend_opened',
  kpiClicked: 'kpi_clicked',
  planBucketCreated: 'plan_bucket_created',
  planAutoAssignRun: 'plan_auto_assign_run',
  planMonthChanged: 'plan_month_changed',
  transactionCategorized: 'transaction_categorized',
  transactionTagged: 'transaction_tagged',
  transferMatched: 'transfer_matched',
  subscriptionSuggestionAccepted: 'subscription_suggestion_accepted',
  subscriptionSuggestionRejected: 'subscription_suggestion_rejected',
  plannedExpenseCreated: 'planned_expense_created',
  plannedExpensePaid: 'planned_expense_paid',
  moneyBoxCreated: 'money_box_created',
  moneyBoxFunded: 'money_box_funded',
  moneyBoxWithdrawn: 'money_box_withdrawn',
  plannedTransferCreated: 'planned_transfer_created',
  reportViewed: 'report_viewed',
  savedReportCreated: 'saved_report_created',
  forecastInitialized: 'forecast_initialized',
  scenarioCreated: 'scenario_created',
  lifeEventAdded: 'life_event_added',
  goalCreated: 'goal_created',
  goalContributionAdded: 'goal_contribution_added',
  subscriptionCreated: 'subscription_created',
  subscriptionStatusChanged: 'subscription_status_changed',
  manualAccountCreated: 'manual_account_created',
  bankConnectionStarted: 'bank_connection_started',
  bankConnectionCompleted: 'bank_connection_completed',
  bankConnectionFailed: 'bank_connection_failed',
  balanceUpdated: 'balance_updated',
  csvImportStarted: 'csv_import_started',
  csvImportCompleted: 'csv_import_completed',
  csvImportFailed: 'csv_import_failed',
  firstCsvImportCompleted: 'first_csv_import_completed',
  firstPlanCreated: 'first_plan_created',
  firstTransactionCreated: 'first_transaction_created',
  firstBankAccountConnected: 'first_bank_account_connected',
  creditFacilityCreated: 'credit_facility_created',
  installmentPlanCreated: 'installment_plan_created',
  loanCreated: 'loan_created',
  loanDeleted: 'loan_deleted',
  statementCycleClosed: 'statement_cycle_closed',
  analystOpened: 'analyst_opened',
  analystMessageSent: 'analyst_message_sent',
  docsArticleViewed: 'docs_article_viewed',
  notificationPrefsUpdated: 'notification_prefs_updated',
  dataExportRequested: 'data_export_requested',
  accountDeletionRequested: 'account_deletion_requested',
  accountDeletionFeedbackSubmitted: 'account_deletion_feedback_submitted',
  accountDeletionCancelled: 'account_deletion_cancelled',
  trackingConsentChanged: 'tracking_consent_changed',
  mcpFirstAssistantConnected: 'mcp_first_assistant_connected',
  mcpAssistantWriteEnabled: 'mcp_assistant_write_enabled',
  mcpGrantRevoked: 'mcp_grant_revoked',
  mcpProposalDecided: 'mcp_proposal_decided',
  csvImportUndone: 'csv_import_undone',
  commandMenuOpened: 'command_menu_opened',
  notificationOpened: 'notification_opened',
  upgradeCtaClicked: 'upgrade_cta_clicked',
  // Impression-only until the paywall ships: the CTA button is disabled, so
  // mounts record a view, never a click (keeps conversion data clean).
  upgradeCtaViewed: 'upgrade_cta_viewed',
  errorShown: 'error_shown',
} as const;

export type AnalyticsEventName = (typeof analyticsEvents)[keyof typeof analyticsEvents];

export type AnalyticsProperties = Record<string, string | number | boolean | null | undefined>;

const CONSENT_KEY = 'tracky.analytics-consent';
export const PENDING_ONBOARDING_EVENTS_KEY = 'tracky-analytics-pending-onboarding-events';

const DEFERRABLE_ONBOARDING_EVENTS = new Set<AnalyticsEventName>([
  analyticsEvents.firstCsvImportCompleted,
  analyticsEvents.firstPlanCreated,
  analyticsEvents.firstTransactionCreated,
  analyticsEvents.firstBankAccountConnected,
]);

export type DeferredOnboardingEvent = {
  event: AnalyticsEventName;
  properties?: AnalyticsProperties;
};

// Normalize dynamic route segments so pageviews never leak ids:
// /app/loans/abc123 -> /app/loans/:id
const DYNAMIC_SEGMENT_PREFIXES = ['/app/loans/', '/app/accounts/', '/app/docs/', '/app/mcp/approve/'] as const;

export function normalizeRouteId(pathname: string): string {
  for (const prefix of DYNAMIC_SEGMENT_PREFIXES) {
    if (pathname.startsWith(prefix) && pathname.length > prefix.length) {
      return `${prefix.slice(0, -1)}/:id`;
    }
  }

  return pathname;
}

// Defense-in-depth for SDK-added URL props: posthog-js attaches $current_url,
// $pathname, $host etc. to every capture even with autocapture off, so the
// before_send hook rewrites them to the normalized route id (no raw Convex
// ids, query, hash, or referrer ever leaves the browser). Generic so both the
// SDK's CaptureResult and unit-test fixtures satisfy the parameter type.
export function sanitizeEventUrls<T extends { properties?: Record<string, unknown> | null }>(
  event: T | null,
): T | null {
  if (!event || !event.properties) return event;
  const props = event.properties;
  const rawPath = typeof props.$pathname === 'string' ? props.$pathname : null;
  const routeId = rawPath ? normalizeRouteId(rawPath.split('?')[0].split('#')[0]) : null;
  if (routeId) {
    props.$pathname = routeId;
    if (typeof props.$current_url === 'string') {
      try {
        const url = new URL(props.$current_url);
        props.$current_url = `${url.origin}${routeId}`;
      } catch {
        props.$current_url = routeId;
      }
    }
  } else {
    delete props.$current_url;
    delete props.$pathname;
  }
  delete props.$referrer;
  delete props.$referring_domain;
  return event;
}

export type ConsentState = 'unknown' | 'accepted' | 'rejected';

export function readConsent(): ConsentState {
  if (typeof window === 'undefined') return 'unknown';
  const stored = window.localStorage.getItem(CONSENT_KEY);
  if (stored === 'accepted' || stored === 'rejected') return stored;
  return 'unknown';
}

type AnalyticsConfig = {
  enabled: boolean;
  key: string | undefined;
  apiHost: string | undefined;
  appEnv: string;
  replaySampleRate: number;
};

function readConfig(): AnalyticsConfig {
  // Strict opt-in: only the exact string 'true' enables capture. Unset or
  // anything else (incl. 'false') is a silent no-op.
  const enabled = import.meta.env.VITE_POSTHOG_ENABLED === 'true';
  const replaySampleRate = Number(import.meta.env.VITE_POSTHOG_REPLAY_SAMPLE ?? '1');
  return {
    enabled,
    key: import.meta.env.VITE_POSTHOG_KEY,
    apiHost: import.meta.env.VITE_POSTHOG_API_HOST,
    appEnv: import.meta.env.VITE_POSTHOG_ENV ?? import.meta.env.MODE ?? 'development',
    replaySampleRate: Number.isFinite(replaySampleRate) ? Math.min(1, Math.max(0, replaySampleRate)) : 1,
  };
}

let initialized = false;
let identifyPendingUserId: string | null = null;

function isTestEnv(): boolean {
  return typeof process !== 'undefined' && process.env.VITEST === 'true';
}

function canTrack(): boolean {
  if (typeof window === 'undefined') return false;
  if (isTestEnv()) return false;
  if (!initialized) return false;
  if (readConsent() !== 'accepted') return false;
  return !posthog.has_opted_out_capturing();
}

export function getAnalyticsConfigSnapshot(): AnalyticsConfig {
  return readConfig();
}

// Public readiness probe for one-shot view effects: true only when a
// trackEvent/trackPageview call would actually capture right now.
export function isAnalyticsReady(): boolean {
  return canTrack();
}

export function shouldDeferOnboardingEvent(params: {
  event: AnalyticsEventName;
  config: Pick<AnalyticsConfig, 'enabled' | 'key' | 'apiHost'>;
  consent: ConsentState;
  canTrackNow: boolean;
}): boolean {
  if (!DEFERRABLE_ONBOARDING_EVENTS.has(params.event)) return false;
  if (!params.config.enabled || !params.config.key || !params.config.apiHost) return false;
  if (params.consent === 'rejected') return false;
  if (params.canTrackNow) return false;
  return true;
}

export function sanitizeDeferredOnboardingEvent(
  event: AnalyticsEventName,
  properties?: AnalyticsProperties,
): DeferredOnboardingEvent | null {
  switch (event) {
    case analyticsEvents.firstCsvImportCompleted: {
      const raw = properties?.row_count_bucket;
      const row_count_bucket =
        raw === '1' ? '1' : raw === '2-10' ? '2-10' : raw === '11-50' ? '11-50' : raw === '50+' ? '50+' : null;
      if (row_count_bucket === null) return null;
      return {
        event: analyticsEvents.firstCsvImportCompleted,
        properties: { row_count_bucket, surface: 'import' },
      };
    }
    case analyticsEvents.firstPlanCreated:
      return {
        event: analyticsEvents.firstPlanCreated,
        properties: { surface: 'plan' },
      };
    case analyticsEvents.firstTransactionCreated: {
      const raw = properties?.source;
      const source = raw === 'csv' ? 'csv' : raw === 'manual' ? 'manual' : raw === 'bank' ? 'bank' : null;
      if (source === null) return null;
      return {
        event: analyticsEvents.firstTransactionCreated,
        properties: { source },
      };
    }
    case analyticsEvents.firstBankAccountConnected:
      return {
        event: analyticsEvents.firstBankAccountConnected,
        properties: { surface: 'bank-connections' },
      };
    default:
      return null;
  }
}

type DeferredStorageRecord =
  | { k: 'c'; b: '1' | '2-10' | '11-50' | '50+' }
  | { k: 'p' }
  | { k: 't'; s: 'c' | 'm' | 's' }
  | { k: 'l' };

// Persist opaque codes only. Event names such as first_bank_account_connected
// must never be written to localStorage: CodeQL treats that identifier as
// sensitive clear-text storage.
function toDeferredStorageRecord(entry: DeferredOnboardingEvent): DeferredStorageRecord | null {
  if (entry.event === analyticsEvents.firstCsvImportCompleted) {
    const bucket = entry.properties?.row_count_bucket;
    if (bucket !== '1' && bucket !== '2-10' && bucket !== '11-50' && bucket !== '50+') return null;
    return { k: 'c', b: bucket };
  }
  if (entry.event === analyticsEvents.firstPlanCreated) {
    return { k: 'p' };
  }
  if (entry.event === analyticsEvents.firstTransactionCreated) {
    const raw = entry.properties?.source;
    const source = raw === 'csv' ? 'c' : raw === 'manual' ? 'm' : raw === 'bank' ? 's' : null;
    if (source === null) return null;
    return { k: 't', s: source };
  }
  if (entry.event === analyticsEvents.firstBankAccountConnected) {
    return { k: 'l' };
  }
  return null;
}

function fromDeferredStorageRecord(item: unknown): DeferredOnboardingEvent | null {
  if (!item || typeof item !== 'object') return null;
  const record = item as { k?: unknown; b?: unknown; s?: unknown };
  if (record.k === 'c') {
    return sanitizeDeferredOnboardingEvent(analyticsEvents.firstCsvImportCompleted, {
      row_count_bucket: typeof record.b === 'string' ? record.b : undefined,
    });
  }
  if (record.k === 'p') {
    return sanitizeDeferredOnboardingEvent(analyticsEvents.firstPlanCreated);
  }
  if (record.k === 't') {
    const source = record.s === 'c' ? 'csv' : record.s === 'm' ? 'manual' : record.s === 's' ? 'bank' : undefined;
    return sanitizeDeferredOnboardingEvent(analyticsEvents.firstTransactionCreated, {
      source,
    });
  }
  if (record.k === 'l') {
    return sanitizeDeferredOnboardingEvent(analyticsEvents.firstBankAccountConnected);
  }
  return null;
}

export function readDeferredOnboardingEvents(): Array<DeferredOnboardingEvent> {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PENDING_ONBOARDING_EVENTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<AnalyticsEventName>();
    const result: Array<DeferredOnboardingEvent> = [];
    for (const item of parsed) {
      const sanitized = fromDeferredStorageRecord(item);
      if (!sanitized || seen.has(sanitized.event)) continue;
      seen.add(sanitized.event);
      result.push(sanitized);
    }
    return result;
  } catch {
    return [];
  }
}

export function enqueueDeferredOnboardingEvent(
  event: AnalyticsEventName,
  properties?: AnalyticsProperties,
): boolean {
  if (typeof window === 'undefined') return false;
  const entry = sanitizeDeferredOnboardingEvent(event, properties);
  if (!entry) return false;
  const existing = readDeferredOnboardingEvents();
  if (existing.some((item) => item.event === entry.event)) return false;
  const records: Array<DeferredStorageRecord> = [];
  for (const item of existing) {
    const record = toDeferredStorageRecord(item);
    if (record) records.push(record);
  }
  const next = toDeferredStorageRecord(entry);
  if (!next) return false;
  try {
    window.localStorage.setItem(PENDING_ONBOARDING_EVENTS_KEY, JSON.stringify([...records, next]));
    return true;
  } catch {
    return false;
  }
}

export function clearDeferredOnboardingEvents(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PENDING_ONBOARDING_EVENTS_KEY);
  } catch {
    // Non-fatal: storage errors must never disrupt the app.
  }
}

export function flushDeferredOnboardingEvents(options?: {
  canTrackNow?: boolean;
  capture?: (event: AnalyticsEventName, properties?: AnalyticsProperties) => void;
}): number {
  if (typeof window === 'undefined') return 0;
  const ready = options?.canTrackNow ?? canTrack();
  if (!ready) return 0;

  const queued = readDeferredOnboardingEvents();
  if (queued.length === 0) return 0;

  // Clear before capturing so a re-entrant call cannot double-emit.
  clearDeferredOnboardingEvents();

  const capture =
    options?.capture ??
    ((event: AnalyticsEventName, properties?: AnalyticsProperties) => {
      posthog.capture(event, properties);
    });

  for (const item of queued) {
    capture(item.event, item.properties);
  }
  return queued.length;
}

export function initAnalytics(): void {
  if (typeof window === 'undefined') return;
  if (initialized) {
    flushDeferredOnboardingEvents();
    return;
  }
  if (isTestEnv()) return;

  const config = readConfig();
  // Missing key/host is a silent no-op in every environment: throwing in dev
  // would crash the app for contributors without analytics configured.
  if (!config.enabled || !config.key || !config.apiHost) return;
  // Never load the SDK before the user accepts.
  if (readConsent() !== 'accepted') return;

  // Manual pageviews only (SPA + autocapture would leak financial PII).
  // opt_out_capturing_by_default: double-guarantee — SDK-level opt-out on top
  // of our localStorage gate, so no beacon precedes an explicit accept.
  posthog.init(config.key, {
    api_host: config.apiHost,
    ui_host: 'https://eu.posthog.com',
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_exceptions: true,
    opt_out_capturing_by_default: true,
    before_send: sanitizeEventUrls,
    // Consent-gated: opt-in banner accepted before init, so recording starts
    // immediately at the configured sample rate (user decision: 1.0).
    // Revocation calls reset().
    disable_session_recording: false,
    session_recording: {
      // Financial data: mask every input, mask known-sensitive blocks.
      maskAllInputs: true,
      maskTextSelector: '[data-ph-mask], [data-amount], [data-balance]',
      blockSelector: '[data-ph-block]',
      sampleRate: config.replaySampleRate,
    },
    // Single EU project for staging+prod: app_env/host separate the traffic.
    loaded: (instance) => {
      initialized = true;
      instance.opt_in_capturing();
      instance.register({ app_env: config.appEnv });
      if (identifyPendingUserId) {
        instance.identify(identifyPendingUserId);
        identifyPendingUserId = null;
      }
      flushDeferredOnboardingEvents();
    },
  });
  initialized = true;
  flushDeferredOnboardingEvents();
}

export const ANALYTICS_CONSENT_EVENT = 'tracky-analytics-consent';

export function setAnalyticsConsent(accepted: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(CONSENT_KEY, accepted ? 'accepted' : 'rejected');
  window.dispatchEvent(new Event(ANALYTICS_CONSENT_EVENT));
  if (accepted) {
    // initAnalytics may no-op when the SDK is already loaded (e.g. re-accept
    // after revocation): opt in explicitly so capture resumes.
    initAnalytics();
    if (initialized) {
      posthog.opt_in_capturing();
      flushDeferredOnboardingEvents();
    }
    trackEvent(analyticsEvents.trackingConsentChanged, { value: 'accepted' });
  } else {
    clearDeferredOnboardingEvents();
    if (initialized) {
      trackEvent(analyticsEvents.trackingConsentChanged, { value: 'rejected' });
      posthog.opt_out_capturing();
    }
  }
}

export function identifyAnalyticsUser(workosUserId: string | null): void {
  if (!workosUserId) return;
  if (typeof window === 'undefined') return;
  if (readConsent() !== 'accepted') {
    // Consent may arrive after login: remember, identify on init.
    identifyPendingUserId = workosUserId;
    return;
  }
  if (!initialized) {
    identifyPendingUserId = workosUserId;
    initAnalytics();
    return;
  }
  // Post-logout the SDK is opted out (see resetAnalyticsUser): re-opt-in
  // before identifying, otherwise identify() is a silent no-op.
  posthog.opt_in_capturing();
  posthog.register({ app_env: readConfig().appEnv });
  posthog.identify(workosUserId);
}

export function resetAnalyticsUser(): void {
  identifyPendingUserId = null;
  // Drop any same-browser deferred first_* events so a later login or
  // consent accept in this profile cannot flush them under a different user.
  clearDeferredOnboardingEvents();
  if (initialized && typeof window !== 'undefined') {
    // Consent-gated app: logout always revokes capture too (fresh opt-in on
    // next login via identifyPendingUserId + init path). With
    // opt_out_capturing_by_default, reset() alone would silently re-opt-out.
    posthog.reset();
    posthog.opt_out_capturing();
  }
}

export function trackPageview(pathname: string, extra?: AnalyticsProperties): void {
  if (!canTrack()) return;
  // route_id only: the raw pathname can embed Convex ids (/app/loans/abc123),
  // so it must never leave the browser. Protected fields go after `extra`
  // so callers cannot override them.
  posthog.capture('$pageview', {
    ...extra,
    route_id: normalizeRouteId(pathname),
  });
}

export function trackEvent(
  event: AnalyticsEventName,
  properties?: AnalyticsProperties,
  options?: { sendBeacon?: boolean },
): void {
  if (typeof window === 'undefined') return;
  if (isTestEnv()) return;
  if (!canTrack()) {
    if (
      shouldDeferOnboardingEvent({
        event,
        config: readConfig(),
        consent: readConsent(),
        canTrackNow: false,
      })
    ) {
      enqueueDeferredOnboardingEvent(event, properties);
    }
    return;
  }
  // sendBeacon: flush via navigator.sendBeacon for events fired right before a
  // full-page navigation (WorkOS redirect) that would otherwise drop them.
  posthog.capture(event, properties, options?.sendBeacon ? { transport: 'sendBeacon' } : undefined);
}

// Bucket helpers so properties stay PII-free enums.
export function countBucket(count: number): string {
  if (count <= 1) return '1';
  if (count <= 10) return '2-10';
  if (count <= 50) return '11-50';
  return '50+';
}

export function lengthBucket(length: number): string {
  if (length <= 50) return '0-50';
  if (length <= 200) return '51-200';
  if (length <= 1000) return '201-1000';
  return '1000+';
}

export type FirstTransactionSource = 'csv' | 'manual' | 'bank';

export type FirstCsvImportCompletedProps = {
  row_count_bucket: string;
  surface: 'import';
};

export type FirstPlanCreatedProps = {
  surface: 'plan';
};

export type FirstTransactionCreatedProps = {
  source: FirstTransactionSource;
};

export type FirstBankAccountConnectedProps = {
  surface: 'bank-connections';
};

export type SignupCompletedProps = {
  surface: 'app_bootstrap';
};

export function buildFirstCsvImportCompletedProps(importedCount: number): FirstCsvImportCompletedProps {
  return {
    row_count_bucket: countBucket(importedCount),
    surface: 'import',
  };
}

export function buildFirstPlanCreatedProps(): FirstPlanCreatedProps {
  return {
    surface: 'plan',
  };
}

export function buildFirstTransactionCreatedProps(source: FirstTransactionSource): FirstTransactionCreatedProps {
  return {
    source,
  };
}

export function buildFirstBankAccountConnectedProps(): FirstBankAccountConnectedProps {
  return {
    surface: 'bank-connections',
  };
}

export function buildSignupCompletedProps(): SignupCompletedProps {
  return {
    surface: 'app_bootstrap',
  };
}

export type DemoLocale = 'en' | 'it';
export type DemoCtaKind = 'signup' | 'open_app' | 'home' | 'docker';
export type DemoPlacement = 'banner' | 'final';

export type DemoViewedProps = {
  locale: DemoLocale;
};

export type DemoCtaClickedProps = {
  locale: DemoLocale;
  cta: DemoCtaKind;
  placement: DemoPlacement;
};

function assertDemoLocale(value: unknown): DemoLocale {
  if (value === 'en' || value === 'it') return value;
  throw new RangeError('Invalid demo analytics locale');
}

function assertDemoCta(value: unknown): DemoCtaKind {
  if (value === 'signup' || value === 'open_app' || value === 'home' || value === 'docker') {
    return value;
  }
  throw new RangeError('Invalid demo analytics cta');
}

function assertDemoPlacement(value: unknown): DemoPlacement {
  if (value === 'banner' || value === 'final') return value;
  throw new RangeError('Invalid demo analytics placement');
}

export function buildDemoViewedProps(locale: DemoLocale): DemoViewedProps {
  return {
    locale: assertDemoLocale(locale),
  };
}

export function buildDemoCtaClickedProps(params: {
  locale: DemoLocale;
  cta: DemoCtaKind;
  placement: DemoPlacement;
}): DemoCtaClickedProps {
  const raw: unknown = params;
  if (!raw || typeof raw !== 'object') {
    throw new RangeError('Invalid demo analytics params');
  }
  const record = raw as { locale?: unknown; cta?: unknown; placement?: unknown };
  return {
    locale: assertDemoLocale(record.locale),
    cta: assertDemoCta(record.cta),
    placement: assertDemoPlacement(record.placement),
  };
}

export type McpClientKind = 'grok' | 'muse' | 'dot' | 'other';

// Maps a client identifier to a fixed enum allowlist; never sends free-text client names to PostHog (decision 0028).
export function classifyMcpClientKind(clientId: string): McpClientKind {
  const normalized = clientId.trim().toLowerCase();
  if (normalized.includes('grok') || normalized.includes('x.ai')) return 'grok';
  if (normalized.includes('muse') || normalized.includes('meta.ai')) return 'muse';
  if (normalized.includes('dot') || normalized.includes('openai') || normalized.includes('chatgpt')) return 'dot';
  return 'other';
}

export function buildMcpAssistantWriteEnabledProps(clientId: string) {
  return { client_kind: classifyMcpClientKind(clientId) } as const;
}

export function buildMcpGrantRevokedProps(clientId: string) {
  return { client_kind: classifyMcpClientKind(clientId) } as const;
}

export function buildMcpProposalDecidedProps(
  kind: 'create_manual_account' | 'add_manual_transaction' | 'assign_to_category' | 'propose_csv_import',
  outcome: 'approved' | 'rejected',
) {
  return {
    kind:
      kind === 'create_manual_account'
        ? ('account' as const)
        : kind === 'add_manual_transaction'
          ? ('transaction' as const)
          : kind === 'propose_csv_import'
            ? ('csv_import' as const)
            : ('assignment' as const),
    outcome,
  } as const;
}

export function buildCsvImportUndoneProps(source: 'web' | 'mcp', rowCount: number) {
  const rows_bucket =
    rowCount <= 10
      ? ('1-10' as const)
      : rowCount <= 50
        ? ('11-50' as const)
        : rowCount <= 100
          ? ('51-100' as const)
          : ('100+' as const);
  return { source, rows_bucket } as const;
}
