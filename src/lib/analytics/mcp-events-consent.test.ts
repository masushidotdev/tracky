// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type * as EventsModule from './events';

const posthogMock = vi.hoisted(() => ({
  init: vi.fn(),
  capture: vi.fn(),
  identify: vi.fn(),
  reset: vi.fn(),
  register: vi.fn(),
  opt_in_capturing: vi.fn(),
  opt_out_capturing: vi.fn(),
  has_opted_out_capturing: vi.fn(() => false),
}));

vi.mock('posthog-js', () => ({ default: posthogMock }));

type Events = typeof EventsModule;

const MCP_CALLS: Array<(events: Events) => void> = [
  (e) => e.trackEvent(e.analyticsEvents.mcpFirstAssistantConnected),
  (e) => e.trackEvent(e.analyticsEvents.mcpAssistantWriteEnabled, e.buildMcpAssistantWriteEnabledProps('client_grok')),
  (e) => e.trackEvent(e.analyticsEvents.mcpGrantRevoked, e.buildMcpGrantRevokedProps('https://example.com/muse-client')),
  (e) =>
    e.trackEvent(
      e.analyticsEvents.mcpProposalDecided,
      e.buildMcpProposalDecidedProps('propose_csv_import', 'approved'),
    ),
  (e) => e.trackEvent(e.analyticsEvents.csvImportUndone, e.buildCsvImportUndoneProps('mcp', 42)),
];

async function loadEvents(options: {
  vitest: string;
  enabled?: string;
  configured?: boolean;
  key?: string;
  apiHost?: string;
}): Promise<Events> {
  vi.resetModules();
  vi.stubEnv('VITEST', options.vitest);
  vi.stubEnv('VITE_POSTHOG_ENABLED', options.enabled ?? 'true');
  vi.stubEnv('VITE_POSTHOG_KEY', options.key ?? (options.configured === false ? '' : 'phc_test'));
  vi.stubEnv(
    'VITE_POSTHOG_API_HOST',
    options.apiHost ?? (options.configured === false ? '' : 'https://e.trytracky.app'),
  );
  return await import('./events');
}

function emitAll(events: Events) {
  for (const call of MCP_CALLS) call(events);
}

describe('MCP PostHog events: cloud-only and consent-gated (decision 0022 path)', () => {
  beforeEach(() => {
    posthogMock.capture.mockClear();
    posthogMock.init.mockClear();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test('emits each MCP event once consent is accepted and analytics is configured', async () => {
    const events = await loadEvents({ vitest: 'false' });
    events.setAnalyticsConsent(true);
    events.initAnalytics();
    posthogMock.capture.mockClear();
    emitAll(events);
    expect(posthogMock.capture.mock.calls.map((call) => [call[0], call[1]])).toEqual([
      ['mcp_first_assistant_connected', undefined],
      ['mcp_assistant_write_enabled', { client_kind: 'grok' }],
      ['mcp_grant_revoked', { client_kind: 'muse' }],
      ['mcp_proposal_decided', { kind: 'csv_import', outcome: 'approved' }],
      ['csv_import_undone', { source: 'mcp', rows_bucket: '11-50' }],
    ]);
  });

  test('stops emitting MCP events when consent is withdrawn after analytics was initialized', async () => {
    const events = await loadEvents({ vitest: 'false' });
    events.setAnalyticsConsent(true);
    events.initAnalytics();
    posthogMock.capture.mockClear();
    emitAll(events);
    expect(posthogMock.capture).toHaveBeenCalledTimes(5);

    events.setAnalyticsConsent(false);
    posthogMock.capture.mockClear();
    emitAll(events);
    expect(posthogMock.capture).not.toHaveBeenCalled();
  });

  test('emits nothing when consent is unknown or rejected', async () => {
    const unknown = await loadEvents({ vitest: 'false' });
    unknown.initAnalytics();
    emitAll(unknown);
    expect(posthogMock.capture).not.toHaveBeenCalled();

    const rejected = await loadEvents({ vitest: 'false' });
    rejected.setAnalyticsConsent(false);
    rejected.initAnalytics();
    emitAll(rejected);
    expect(posthogMock.capture).not.toHaveBeenCalled();
  });

  test("emits nothing when VITE_POSTHOG_ENABLED is not 'true'", async () => {
    const events = await loadEvents({ vitest: 'false', enabled: 'false' });
    events.setAnalyticsConsent(true);
    events.initAnalytics();
    emitAll(events);
    expect(posthogMock.init).not.toHaveBeenCalled();
    expect(posthogMock.capture).not.toHaveBeenCalled();
  });

  test('emits nothing when enabled but the PostHog key is missing', async () => {
    const events = await loadEvents({ vitest: 'false', key: '' });
    events.setAnalyticsConsent(true);
    events.initAnalytics();
    emitAll(events);
    expect(posthogMock.init).not.toHaveBeenCalled();
    expect(posthogMock.capture).not.toHaveBeenCalled();
  });

  test('emits nothing when enabled but the PostHog host is missing', async () => {
    const events = await loadEvents({ vitest: 'false', apiHost: '' });
    events.setAnalyticsConsent(true);
    events.initAnalytics();
    emitAll(events);
    expect(posthogMock.init).not.toHaveBeenCalled();
    expect(posthogMock.capture).not.toHaveBeenCalled();
  });

  test('emits nothing on the self-hosted build (no PostHog key or host)', async () => {
    const events = await loadEvents({ vitest: 'false', enabled: 'false', configured: false });
    events.setAnalyticsConsent(true);
    events.initAnalytics();
    emitAll(events);
    expect(posthogMock.init).not.toHaveBeenCalled();
    expect(posthogMock.capture).not.toHaveBeenCalled();
  });

  test('MCP event properties are fixed enums or buckets, never amounts, names, or client text', async () => {
    const e = await loadEvents({ vitest: 'true' });
    expect(e.buildMcpAssistantWriteEnabledProps('Grok Personal 12.50 EUR')).toEqual({ client_kind: 'grok' });
    expect(e.buildMcpGrantRevokedProps('client_abc')).toEqual({ client_kind: 'other' });
    expect(e.buildMcpProposalDecidedProps('assign_to_category', 'rejected')).toEqual({
      kind: 'assignment',
      outcome: 'rejected',
    });
    expect(e.buildCsvImportUndoneProps('web', 250)).toEqual({ source: 'web', rows_bucket: '100+' });
    const all = [
      e.buildMcpAssistantWriteEnabledProps('Grok Personal 12.50 EUR'),
      e.buildMcpGrantRevokedProps('client_abc'),
      e.buildMcpProposalDecidedProps('add_manual_transaction', 'approved'),
      e.buildCsvImportUndoneProps('mcp', 3),
    ];
    for (const props of all) {
      for (const value of Object.values(props)) {
        expect(String(value)).not.toMatch(/\d+[.,]\d{2}|@|grok personal/i);
      }
    }
  });
});
