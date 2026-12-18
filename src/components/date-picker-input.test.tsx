// @vitest-environment jsdom

import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { DatePickerInput } from './date-picker-input';
import { pickerDateToIsoDate } from '@/lib/picker-date';
import type { Root } from 'react-dom/client';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const originalTimeZone = process.env.TZ;

let root: Root | null = null;
let container: HTMLElement | null = null;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  vi.restoreAllMocks();
});

afterAll(() => {
  if (originalTimeZone === undefined) delete process.env.TZ;
  else process.env.TZ = originalTimeZone;
});

describe.each(['America/Los_Angeles', 'America/New_York', 'Europe/Rome', 'UTC'])(
  'DatePickerInput in %s',
  (timeZone) => {
    beforeAll(() => {
      process.env.TZ = timeZone;
    });

    test('renders an initial YYYY-MM-DD value without shifting back a day west of Greenwich', () => {
      act(() => {
        root?.render(<DatePickerInput name="startDate" value="2026-12-15" locale="en-US" />);
      });
      const input = container?.querySelector('input') as HTMLInputElement;
      expect(input.value).toBe('12/15/2026');
    });

    test('parses a typed YYYY-MM-DD date as the local calendar day', () => {
      const onChange = vi.fn();
      act(() => {
        root?.render(<DatePickerInput name="startDate" locale="en-US" onChange={onChange} />);
      });
      const input = container?.querySelector('input') as HTMLInputElement;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      act(() => {
        setter?.call(input, '2026-12-15');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      expect(onChange).toHaveBeenCalledTimes(1);
      const emitted = onChange.mock.calls[0]?.[0] as Date;
      expect(pickerDateToIsoDate(emitted)).toBe('2026-12-15');
    });
  },
);
