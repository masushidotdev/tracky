import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserTimeZone, getClientTimeZone, setClientTimeZone } from './user-time-zone';

describe('client time zone', () => {
  afterEach(() => {
    setClientTimeZone(undefined);
    vi.restoreAllMocks();
  });

  it('uses the stored zone once the app has set it', () => {
    setClientTimeZone('Europe/Rome');
    expect(getClientTimeZone()).toBe('Europe/Rome');
  });

  it('ignores an unusable zone and falls back to the browser, then UTC', () => {
    setClientTimeZone('Mars/Olympus_Mons');
    expect(getClientTimeZone()).toBe(browserTimeZone() ?? 'UTC');
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: 'Nowhere/Land' } as never);
    expect(browserTimeZone()).toBeUndefined();
    expect(getClientTimeZone()).toBe('UTC');
  });

  it('reads the browser zone when none is stored', () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: 'Asia/Tokyo' } as never);
    expect(getClientTimeZone()).toBe('Asia/Tokyo');
  });
});
