// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test, vi } from 'vitest';
import { ConnectedAssistantsCard } from './connected-assistants-card';
import { FixedLocaleProvider } from '@/lib/i18n';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => ({ workosRevocation: 'retry', mutate: vi.fn(), track: vi.fn() }));
vi.mock('convex/react', () => ({
  useMutation: () => mocks.mutate,
  useQuery: () => ({
    writesEnabled: true,
    grants: [
      {
        grantDocId: 'old',
        clientId: 'client',
        clientName: 'Assistant',
        scopes: ['tracky:read', 'tracky:write'],
        lastUsedAtMs: 1,
        revokedAtMs: 2,
        workosRevocation: mocks.workosRevocation,
      },
    ],
  }),
}));
vi.mock('@/lib/analytics/events', () => ({ trackEvent: mocks.track }));

test.each([
  ['it', 'Completa revoca', 'Revoca in corso', 'sola lettura'],
  ['en', 'Finish revocation', 'Finishing revocation', 'read-only'],
] as const)('only offers a retry for an unfinished revocation in %s', async (locale, retry, pending, done) => {
  const container = document.createElement('div');
  const root = createRoot(container);
  const render = (status: string) => {
    mocks.workosRevocation = status;
    act(() =>
      root.render(
        <FixedLocaleProvider locale={locale}>
          <ConnectedAssistantsCard />
        </FixedLocaleProvider>,
      ),
    );
  };
  try {
    render('retry');
    const buttons = container.querySelectorAll('button');
    expect(buttons).toHaveLength(1);
    expect(buttons[0].textContent).toBe(retry);
    await act(async () => {
      buttons[0].click();
      await Promise.resolve();
    });
    expect(mocks.mutate).toHaveBeenCalledWith({ grantDocId: 'old' });
    expect(mocks.track).not.toHaveBeenCalled();
    render('pending');
    expect(container.querySelector('button')).toBeNull();
    expect(container.textContent).toContain(pending);
    render('complete');
    expect(container.querySelector('button')).toBeNull();
    expect(container.textContent).toContain(done);
  } finally {
    act(() => root.unmount());
    vi.clearAllMocks();
  }
});
