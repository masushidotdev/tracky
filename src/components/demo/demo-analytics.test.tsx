// @vitest-environment jsdom

import React, { StrictMode, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { DemoAnalytics } from './demo-analytics';
import { DemoPageView } from './demo-page';
import type { Mock } from 'vitest';
import type * as EventsModule from '@/lib/analytics/events';
import type { Root } from 'react-dom/client';
import { AuthCta } from '@/components/marketing/atelier/primitives';
import { analyticsEvents } from '@/lib/analytics/events';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

type DemoAnalyticsMocks = {
  config: {
    enabled: boolean;
    key: string | undefined;
    apiHost: string | undefined;
    appEnv: string;
    replaySampleRate: number;
  };
  consent: 'unknown' | 'accepted' | 'rejected';
  ready: boolean;
  trackEvent: Mock<(...args: Array<unknown>) => void>;
};

const mocks: DemoAnalyticsMocks = vi.hoisted(() => ({
  config: {
    enabled: true,
    key: 'phc_test',
    apiHost: 'https://e.trytracky.app',
    appEnv: 'test',
    replaySampleRate: 1,
  },
  consent: 'accepted',
  ready: true,
  trackEvent: vi.fn(),
}));

vi.mock('@/lib/analytics/events', async () => {
  const actual = await vi.importActual<typeof EventsModule>('@/lib/analytics/events');
  return {
    ...actual,
    getAnalyticsConfigSnapshot: () => mocks.config,
    readConsent: () => mocks.consent,
    isAnalyticsReady: () => mocks.ready,
    trackEvent: (...args: Array<unknown>) => mocks.trackEvent(...args),
  };
});

const FIXED_DATE = new Date('2026-05-14T10:00:00.000Z');

const loggedOutAuth = {
  user: null,
  signInUrl: 'https://auth.trytracky.app/sign-in',
  signUpUrl: 'https://auth.trytracky.app/sign-up',
};

const loggedInAuth = {
  user: { id: 'user_test_demo' },
  signInUrl: 'https://auth.trytracky.app/sign-in',
  signUpUrl: 'https://auth.trytracky.app/sign-up',
};

let root: Root | null = null;
let container: HTMLElement | null = null;

function mount(element: React.ReactElement) {
  container = document.createElement('div');
  // Prevent jsdom "Not implemented: navigation" warnings when clicking <a> links
  // while still letting React's onClick handlers run first.
  container.addEventListener('click', (event) => {
    event.preventDefault();
  });
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(element);
  });
  return container;
}

beforeEach(() => {
  mocks.config = {
    enabled: true,
    key: 'phc_test',
    apiHost: 'https://e.trytracky.app',
    appEnv: 'test',
    replaySampleRate: 1,
  };
  mocks.consent = 'accepted';
  mocks.ready = true;
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  window.localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('DemoAnalytics view event', () => {
  test('fires demo_viewed once on mount when ready=true and remains single-fire under StrictMode', () => {
    vi.useFakeTimers();
    const setIntervalSpy = vi.spyOn(window, 'setInterval');

    mount(
      <StrictMode>
        <DemoAnalytics locale="en" />
      </StrictMode>,
    );

    expect(mocks.trackEvent).toHaveBeenCalledTimes(1);
    expect(mocks.trackEvent).toHaveBeenCalledWith(analyticsEvents.demoViewed, { locale: 'en' });
    expect(setIntervalSpy).not.toHaveBeenCalled();

    // Italian locale works identically.
    act(() => root?.unmount());
    container?.remove();
    mocks.trackEvent.mockClear();

    mount(
      <StrictMode>
        <DemoAnalytics locale="it" />
      </StrictMode>,
    );

    expect(mocks.trackEvent).toHaveBeenCalledTimes(1);
    expect(mocks.trackEvent).toHaveBeenCalledWith(analyticsEvents.demoViewed, { locale: 'it' });
    expect(setIntervalSpy).not.toHaveBeenCalled();
  });

  test('waits when ready=false and consent=unknown, then fires once after timer tick when ready flips true', async () => {
    vi.useFakeTimers();
    const setIntervalSpy = vi.spyOn(window, 'setInterval');
    const clearIntervalSpy = vi.spyOn(window, 'clearInterval');
    mocks.consent = 'unknown';
    mocks.ready = false;

    mount(<DemoAnalytics locale="en" />);

    expect(mocks.trackEvent).not.toHaveBeenCalled();
    expect(setIntervalSpy).toHaveBeenCalledTimes(1);
    expect(setIntervalSpy).toHaveBeenCalledWith(expect.any(Function), 1000);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(mocks.trackEvent).not.toHaveBeenCalled();

    // User accepts consent and SDK becomes ready.
    mocks.consent = 'accepted';
    mocks.ready = true;

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(mocks.trackEvent).toHaveBeenCalledTimes(1);
    expect(mocks.trackEvent).toHaveBeenCalledWith(analyticsEvents.demoViewed, { locale: 'en' });
    expect(clearIntervalSpy).toHaveBeenCalled();

    // Subsequent ticks never re-emit.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(mocks.trackEvent).toHaveBeenCalledTimes(1);
  });

  test('stops polling if consent flips from unknown to rejected', async () => {
    vi.useFakeTimers();
    const clearIntervalSpy = vi.spyOn(window, 'clearInterval');
    mocks.consent = 'unknown';
    mocks.ready = false;

    mount(<DemoAnalytics locale="it" />);
    expect(mocks.trackEvent).not.toHaveBeenCalled();

    mocks.consent = 'rejected';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(clearIntervalSpy).toHaveBeenCalled();

    // Even if ready later flipped, polling has stopped.
    mocks.ready = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(mocks.trackEvent).not.toHaveBeenCalled();
  });

  test('never fires and schedules no interval when consent is rejected', async () => {
    vi.useFakeTimers();
    const setIntervalSpy = vi.spyOn(window, 'setInterval');
    mocks.consent = 'rejected';
    mocks.ready = false;

    mount(<DemoAnalytics locale="en" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });

    expect(setIntervalSpy).not.toHaveBeenCalled();
    expect(mocks.trackEvent).not.toHaveBeenCalled();
  });

  test.each([
    {
      name: 'enabled=false (self-host)',
      config: { enabled: false, key: undefined, apiHost: undefined, appEnv: 'production', replaySampleRate: 1 },
    },
    {
      name: 'missing key',
      config: { enabled: true, key: undefined, apiHost: 'https://e.trytracky.app', appEnv: 'production', replaySampleRate: 1 },
    },
    {
      name: 'missing apiHost',
      config: { enabled: true, key: 'phc_test', apiHost: undefined, appEnv: 'production', replaySampleRate: 1 },
    },
  ])('stays completely silent with no interval and no localStorage writes when analytics is $name', async ({ config }) => {
    vi.useFakeTimers();
    const setIntervalSpy = vi.spyOn(window, 'setInterval');
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    mocks.config = config;
    mocks.consent = 'unknown';
    mocks.ready = false;

    mount(<DemoAnalytics locale="en" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });

    expect(setIntervalSpy).not.toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(mocks.trackEvent).not.toHaveBeenCalled();
  });
});

describe('DemoPageView CTA click tracking', () => {
  test.each([
    { locale: 'en' as const, auth: loggedOutAuth, isLoggedIn: false },
    { locale: 'en' as const, auth: loggedInAuth, isLoggedIn: true },
    { locale: 'it' as const, auth: loggedOutAuth, isLoggedIn: false },
    { locale: 'it' as const, auth: loggedInAuth, isLoggedIn: true },
  ])(
    'fires exact demo_cta_clicked props for all 4 demo CTAs (locale=$locale, loggedIn=$isLoggedIn)',
    ({ locale, auth, isLoggedIn }) => {
      const host = mount(<DemoPageView auth={auth} locale={locale} today={FIXED_DATE} />);

      // DemoPageView mounts DemoAnalytics, which emits demo_viewed once.
      expect(mocks.trackEvent).toHaveBeenCalledTimes(1);
      expect(mocks.trackEvent).toHaveBeenCalledWith(analyticsEvents.demoViewed, { locale });
      mocks.trackEvent.mockClear();

      const expectedAuthCta = isLoggedIn ? 'open_app' : 'signup';

      // 1. Banner primary AuthCta
      const bannerPrimary = host.querySelector('.mka-demo-banner-actions a.mka-btn-primary');
      expect(bannerPrimary).not.toBeNull();
      act(() => {
        bannerPrimary?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      });
      if (isLoggedIn) {
        expect(mocks.trackEvent).toHaveBeenCalledTimes(1);
      } else {
        expect(mocks.trackEvent).toHaveBeenCalledTimes(2);
        expect(mocks.trackEvent).toHaveBeenCalledWith(
          analyticsEvents.signupStarted,
          { cta_location: 'marketing' },
          { sendBeacon: true },
        );
      }
      expect(mocks.trackEvent).toHaveBeenCalledWith(
        analyticsEvents.demoCtaClicked,
        { locale, cta: expectedAuthCta, placement: 'banner' },
        { sendBeacon: true },
      );
      mocks.trackEvent.mockClear();

      // 2. Banner "Back to home" link
      const bannerHome = host.querySelector('.mka-demo-banner-actions a.mka-btn-secondary');
      expect(bannerHome).not.toBeNull();
      act(() => {
        bannerHome?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      });
      expect(mocks.trackEvent).toHaveBeenCalledTimes(1);
      expect(mocks.trackEvent).toHaveBeenCalledWith(
        analyticsEvents.demoCtaClicked,
        { locale, cta: 'home', placement: 'banner' },
        { sendBeacon: true },
      );
      mocks.trackEvent.mockClear();

      // 3. FinalCta primary AuthCta
      const finalPrimary = host.querySelector('.mka-poster-actions a.mka-btn-marigold');
      expect(finalPrimary).not.toBeNull();
      act(() => {
        finalPrimary?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      });
      if (isLoggedIn) {
        expect(mocks.trackEvent).toHaveBeenCalledTimes(1);
      } else {
        expect(mocks.trackEvent).toHaveBeenCalledTimes(2);
        expect(mocks.trackEvent).toHaveBeenCalledWith(
          analyticsEvents.signupStarted,
          { cta_location: 'marketing' },
          { sendBeacon: true },
        );
      }
      expect(mocks.trackEvent).toHaveBeenCalledWith(
        analyticsEvents.demoCtaClicked,
        { locale, cta: expectedAuthCta, placement: 'final' },
        { sendBeacon: true },
      );
      mocks.trackEvent.mockClear();

      // 4. FinalCta Docker link
      const finalDocker = host.querySelector('.mka-poster-actions a.mka-btn-outline-light');
      expect(finalDocker).not.toBeNull();
      act(() => {
        finalDocker?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      });
      expect(mocks.trackEvent).toHaveBeenCalledTimes(1);
      expect(mocks.trackEvent).toHaveBeenCalledWith(
        analyticsEvents.demoCtaClicked,
        { locale, cta: 'docker', placement: 'final' },
        { sendBeacon: true },
      );
    },
  );

  test('AuthCta without onCtaClick preserves existing signup_started behaviour (no regression)', () => {
    const loggedOutHost = mount(<AuthCta auth={loggedOutAuth} locale="en" ctaLocation="landing" />);
    const loggedOutLink = loggedOutHost.querySelector('a');
    expect(loggedOutLink).not.toBeNull();
    act(() => {
      loggedOutLink?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    expect(mocks.trackEvent).toHaveBeenCalledTimes(1);
    expect(mocks.trackEvent).toHaveBeenCalledWith(
      analyticsEvents.signupStarted,
      { cta_location: 'landing' },
      { sendBeacon: true },
    );

    act(() => root?.unmount());
    container?.remove();
    mocks.trackEvent.mockClear();

    const loggedInHost = mount(<AuthCta auth={loggedInAuth} locale="en" ctaLocation="landing" />);
    const loggedInLink = loggedInHost.querySelector('a');
    expect(loggedInLink).not.toBeNull();
    act(() => {
      loggedInLink?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    expect(mocks.trackEvent).not.toHaveBeenCalled();
  });
});
