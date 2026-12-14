// @vitest-environment jsdom

import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { TimeZoneCard, timeZoneOptions } from './time-zone-card';
import type { Root } from 'react-dom/client';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => ({
  settings: undefined as { timeZone: string; hasStoredTimeZone: boolean } | undefined,
  setTimeZone: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('convex/react', () => ({ useQuery: () => mocks.settings, useMutation: () => mocks.setTimeZone }));
vi.mock('sonner', () => ({ toast: { success: mocks.toastSuccess, error: mocks.toastError } }));
vi.mock('@/lib/i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }));

let root: Root | null = null;
let container: HTMLElement | null = null;

function render() {
  act(() => root?.render(<TimeZoneCard />));
}

function select() {
  return container?.querySelector('select') as HTMLSelectElement;
}

function choose(value: string) {
  const element = select();
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
  act(() => {
    setter?.call(element, value);
    element.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  mocks.setTimeZone.mockResolvedValue({});
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: 'Europe/Rome' } as never);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('timeZoneOptions', () => {
  test('lists real IANA zones, always offers UTC and the current value, once each', () => {
    const options = timeZoneOptions('Mars/Olympus_Mons');
    expect(options).toContain('Europe/Rome');
    expect(options).toContain('UTC');
    expect(options).toContain('Mars/Olympus_Mons');
    expect(new Set(options).size).toBe(options.length);
  });
});

describe('TimeZoneCard', () => {
  test('shows a skeleton-free loading card until the settings arrive', () => {
    mocks.settings = undefined;
    render();
    expect(select()).toBeNull();
  });

  test('shows the stored zone', () => {
    mocks.settings = { timeZone: 'America/Los_Angeles', hasStoredTimeZone: true };
    render();
    expect(select().value).toBe('America/Los_Angeles');
  });

  test('shows the browser zone while none is stored yet, not the UTC default', () => {
    mocks.settings = { timeZone: 'UTC', hasStoredTimeZone: false };
    render();
    expect(select().value).toBe('Europe/Rome');
  });

  test('saves the chosen zone and confirms', async () => {
    mocks.settings = { timeZone: 'Europe/Rome', hasStoredTimeZone: true };
    render();
    choose('Asia/Tokyo');
    await act(async () => {
      await Promise.resolve();
    });
    expect(mocks.setTimeZone).toHaveBeenCalledWith({ timeZone: 'Asia/Tokyo' });
    expect(mocks.toastSuccess).toHaveBeenCalledWith('settings.timeZone.saved');
  });

  test('tells the user when saving fails', async () => {
    mocks.settings = { timeZone: 'Europe/Rome', hasStoredTimeZone: true };
    mocks.setTimeZone.mockRejectedValue(new Error('nope'));
    render();
    choose('Asia/Tokyo');
    await act(async () => {
      await Promise.resolve();
    });
    expect(mocks.toastError).toHaveBeenCalledWith('settings.timeZone.saveFailed');
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });
});
