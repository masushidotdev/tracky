// @vitest-environment jsdom

import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { UserTimeZoneBoundary } from './user-time-zone-sync';
import { getClientTimeZone, setClientTimeZone } from './user-time-zone';
import type { Root } from 'react-dom/client';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => ({
  settings: undefined as { timeZone: string; hasStoredTimeZone: boolean } | undefined,
  seed: vi.fn(),
}));

vi.mock('@/hooks/use-authed-query', () => ({ useAuthedQuery: () => mocks.settings }));
vi.mock('convex/react', () => ({ useMutation: () => mocks.seed }));

let root: Root | null = null;
let container: HTMLElement | null = null;
let mounts = 0;
let seenZone = '';

function Child() {
  React.useEffect(() => {
    mounts += 1;
  }, []);
  seenZone = getClientTimeZone();
  return null;
}

function render() {
  act(() => {
    root?.render(
      <UserTimeZoneBoundary>
        <Child />
      </UserTimeZoneBoundary>,
    );
  });
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  mounts = 0;
  seenZone = '';
  mocks.seed.mockResolvedValue({ seeded: true });
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: 'Europe/Rome' } as never);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  setClientTimeZone(undefined);
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('UserTimeZoneBoundary', () => {
  test('does nothing until the settings have loaded and uses the browser zone meanwhile', () => {
    mocks.settings = undefined;
    render();
    expect(mocks.seed).not.toHaveBeenCalled();
    expect(seenZone).toBe('Europe/Rome');
  });

  test('seeds the browser zone once when the user has none stored, and keeps using it', () => {
    mocks.settings = { timeZone: 'UTC', hasStoredTimeZone: false };
    render();
    render();
    expect(mocks.seed).toHaveBeenCalledTimes(1);
    expect(mocks.seed).toHaveBeenCalledWith({ timeZone: 'Europe/Rome' });
    expect(seenZone).toBe('Europe/Rome');
  });

  test('uses the stored zone and never seeds over it', () => {
    mocks.settings = { timeZone: 'America/Los_Angeles', hasStoredTimeZone: true };
    render();
    expect(mocks.seed).not.toHaveBeenCalled();
    expect(seenZone).toBe('America/Los_Angeles');
  });

  test('remounts the app below it when the zone changes, so every screen recomputes today', () => {
    mocks.settings = { timeZone: 'Europe/Rome', hasStoredTimeZone: true };
    render();
    expect(mounts).toBe(1);
    mocks.settings = { timeZone: 'Asia/Tokyo', hasStoredTimeZone: true };
    render();
    expect(mounts).toBe(2);
    expect(seenZone).toBe('Asia/Tokyo');
    render();
    expect(mounts).toBe(2);
  });

  test('forgets the zone when it unmounts (sign-out)', () => {
    mocks.settings = { timeZone: 'Asia/Tokyo', hasStoredTimeZone: true };
    render();
    act(() => root?.render(null));
    expect(getClientTimeZone()).toBe('Europe/Rome');
  });
});
