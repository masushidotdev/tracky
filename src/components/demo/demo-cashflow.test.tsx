// @vitest-environment jsdom

import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { DemoCashflow } from './demo-cashflow';
import { DemoCashflowChart } from './demo-cashflow-chart';
import type { Root } from 'react-dom/client';
import { FixedLocaleProvider } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FIXED_DATE = new Date('2026-05-14T10:00:00.000Z');

let root: Root | null = null;
let container: HTMLElement | null = null;

function mount(element: React.ReactElement): HTMLElement {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(element);
  });
  return container;
}

function getButtonByText(host: HTMLElement, text: string): HTMLButtonElement {
  const buttons = Array.from(host.querySelectorAll('button'));
  const found = buttons.find((btn) => btn.textContent.trim() === text);
  if (!found) {
    throw new Error(`Button with text "${text}" not found`);
  }
  return found;
}

function getButtonByAriaLabel(host: HTMLElement, label: string): HTMLButtonElement {
  const btn = host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
  if (!btn) {
    throw new Error(`Button with aria-label "${label}" not found`);
  }
  return btn;
}

function getInputByAriaLabel(host: HTMLElement, label: string): HTMLInputElement {
  const input = host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`);
  if (!input) {
    throw new Error(`Input with aria-label "${label}" not found`);
  }
  return input;
}

function getInputByLabel(host: HTMLElement, labelText: string): HTMLInputElement {
  const labels = Array.from(host.querySelectorAll('label'));
  const label = labels.find((el) => el.textContent.trim() === labelText);
  if (!label) {
    throw new Error(`Label "${labelText}" not found`);
  }
  const forId = label.getAttribute('for');
  const input = forId ? host.querySelector<HTMLInputElement>(`#${CSS.escape(forId)}`) : null;
  if (!input) {
    throw new Error(`Input for label "${labelText}" not found`);
  }
  return input;
}

function setNativeInputValue(input: HTMLInputElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
  descriptor?.set?.call(input, value);
}

function click(element: HTMLElement) {
  act(() => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  });
}

function changeInput(input: HTMLInputElement, value: string) {
  act(() => {
    input.focus();
    setNativeInputValue(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function pressKey(input: HTMLInputElement, key: string) {
  act(() => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  });
}

function blurInput(input: HTMLInputElement) {
  act(() => {
    input.blur();
    input.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
  });
}

function focusElement(element: Element) {
  act(() => {
    element.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    element.dispatchEvent(new FocusEvent('focus', { bubbles: false }));
  });
}

function pressKeyOn(element: Element, key: string) {
  act(() => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  });
}

function parseStepSvgPath(d: string): Array<{ x: number; y: number }> {
  const tokens = d.match(/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
  const points: Array<{ x: number; y: number }> = [];
  let command: string | null = null;
  let index = 0;

  while (index < tokens.length) {
    const token = tokens[index];
    if (/^[A-Za-z]$/.test(token)) {
      command = token;
      index += 1;
      if (command !== 'M' && command !== 'L' && command !== 'H' && command !== 'V') {
        throw new Error(`Unexpected non-step SVG path command "${command}" in d="${d}"`);
      }
      continue;
    }

    if (command === 'M' || command === 'L') {
      const x = Number(tokens[index]);
      const y = Number(tokens[index + 1]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        throw new Error(`Invalid coordinate pair for "${command}" in d="${d}"`);
      }
      points.push({ x, y });
      index += 2;
      if (command === 'M') {
        command = 'L';
      }
    } else if (command === 'H') {
      const prev = points.at(-1);
      const x = Number(tokens[index]);
      if (!prev || !Number.isFinite(x)) {
        throw new Error(`Invalid H coordinate in d="${d}"`);
      }
      points.push({ x, y: prev.y });
      index += 1;
    } else if (command === 'V') {
      const prev = points.at(-1);
      const y = Number(tokens[index]);
      if (!prev || !Number.isFinite(y)) {
        throw new Error(`Invalid V coordinate in d="${d}"`);
      }
      points.push({ x: prev.x, y });
      index += 1;
    } else {
      throw new Error(`Unexpected token "${token}" without valid command in d="${d}"`);
    }
  }

  return points;
}

function assertStepChartGeometry(chartEl: Element | null, expectedDays: number) {
  const curvePath = chartEl?.querySelector<SVGPathElement>('path.recharts-area-curve');
  const dAttr = curvePath?.getAttribute('d') ?? '';
  expect(dAttr.length).toBeGreaterThan(0);

  const points = parseStepSvgPath(dAttr);
  expect(points.length).toBeGreaterThan(expectedDays);

  let horizontalSegments = 0;
  let verticalSegments = 0;
  for (let i = 1; i < points.length; i += 1) {
    const dx = Math.abs(points[i].x - points[i - 1].x);
    const dy = Math.abs(points[i].y - points[i - 1].y);
    const isHorizontal = dy <= 1e-6;
    const isVertical = dx <= 1e-6;
    expect(isHorizontal || isVertical, `diagonal segment at index ${i}: dx=${dx}, dy=${dy}`).toBe(true);
    if (dx > 1e-3 && isHorizontal) horizontalSegments += 1;
    if (dy > 1e-3 && isVertical) verticalSegments += 1;
  }

  // Must contain both horizontal day runs and vertical balance jumps (so a flat or linear line cannot pass)
  expect(horizontalSegments).toBe(expectedDays - 1);
  expect(verticalSegments).toBeGreaterThan(0);

  // Distinct X coordinates correspond 1:1 with daily points and have equal horizontal spacing
  const distinctXs: Array<number> = [];
  for (const pt of points) {
    if (distinctXs.length === 0 || Math.abs(pt.x - distinctXs[distinctXs.length - 1]) > 1e-6) {
      distinctXs.push(pt.x);
    }
  }
  expect(distinctXs).toHaveLength(expectedDays);

  const expectedSpacing = distinctXs[1] - distinctXs[0];
  expect(expectedSpacing).toBeGreaterThan(0);
  for (let i = 1; i < distinctXs.length; i += 1) {
    const spacing = distinctXs[i] - distinctXs[i - 1];
    expect(Math.abs(spacing - expectedSpacing)).toBeLessThan(0.05);
  }
}

function submitForm(host: HTMLElement) {
  const form = host.querySelector('form');
  if (!form) throw new Error('Form not found');
  act(() => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.restoreAllMocks();
});

describe('DemoCashflow interactive sandbox (EN)', () => {
  test('renders initial positive baseline with interactive badge, 60-day horizon, and disabled Undo/Reset', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const host = mount(<DemoCashflow locale="en" today={FIXED_DATE} />);

    expect(host.textContent).toContain('Interactive sandbox · Sample data');
    expect(host.textContent).toContain('Edits stay in your browser');

    // Outer sandbox root blocks PostHog session replay
    const sandboxRoot = host.querySelector('[data-ph-block]');
    expect(sandboxRoot).not.toBeNull();
    expect(sandboxRoot?.querySelector('[data-cashflow-live-region="true"]')).not.toBeNull();
    expect(sandboxRoot?.querySelector('[data-demo-cashflow-chart="true"]')).not.toBeNull();

    // Demo-local chart uses step interpolation and time-proportional daily series
    const chartEl = host.querySelector('[data-demo-cashflow-chart="true"]');
    expect(chartEl?.getAttribute('data-chart-interpolation')).toBe('stepAfter');
    expect(chartEl?.getAttribute('data-chart-x-scale')).toBe('time');
    expect(chartEl?.getAttribute('data-chart-points')).toBe('61');

    // Rendered SVG curve uses true step segments (horizontal/vertical only) and equal daily X spacing
    assertStepChartGeometry(chartEl, 61);

    // Accessible localized chart <title> and <desc> are populated on the interactive SVG surface
    const chartSvg = chartEl?.querySelector<SVGSVGElement>('svg.recharts-surface[role="application"]');
    expect(chartSvg).not.toBeNull();
    expect(chartSvg?.getAttribute('tabindex')).toBe('0');
    expect(chartSvg?.querySelector('title')?.textContent).toBe(
      'Projected balance chart (Demo Checking · next 60 days)',
    );
    expect(chartSvg?.querySelector('desc')?.textContent).toContain('projected cash-flow schedule table below');
    expect(host.querySelector('table caption')?.textContent).toContain('Projected cash-flow events');

    // Chart SVG axis ticks render both UTC dates and visible € currency values (never blanked by balance privacy)
    const chartTickTexts = Array.from(chartEl?.querySelectorAll('svg text') ?? [])
      .map((el) => el.textContent.trim())
      .filter(Boolean);
    expect(chartTickTexts.some((tick) => tick.includes('€'))).toBe(true);
    expect(chartTickTexts.some((tick) => tick.includes('May') || tick.includes('Jun') || tick.includes('Jul'))).toBe(
      true,
    );

    const statusCard = host.querySelector('[data-cashflow-status]');
    expect(statusCard?.getAttribute('data-cashflow-status')).toBe('positive');
    expect(statusCard?.textContent).toContain('Stays positive');

    expect(getButtonByText(host, '60 days').getAttribute('aria-pressed')).toBe('true');
    expect(getButtonByText(host, '30 days').getAttribute('aria-pressed')).toBe('false');
    expect(getButtonByText(host, '90 days').getAttribute('aria-pressed')).toBe('false');

    expect(getButtonByText(host, 'Undo').disabled).toBe(true);
    expect(getButtonByText(host, 'Reset sample').disabled).toBe(true);

    // Live region is silent on initial mount to avoid noisy announcements
    const liveRegion = host.querySelector('[data-cashflow-live-region="true"]');
    expect(liveRegion?.textContent).toBe('');

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('toggling what-if scenarios triggers goes-negative warning, highlights rows, and updates live region', () => {
    const host = mount(<DemoCashflow locale="en" today={FIXED_DATE} />);

    const carRepairBtn = host.querySelector<HTMLButtonElement>('button[data-scenario-id="car-repair"]')!;
    const salaryDelayBtn = host.querySelector<HTMLButtonElement>('button[data-scenario-id="salary-delay"]')!;

    expect(carRepairBtn.getAttribute('aria-pressed')).toBe('false');
    expect(salaryDelayBtn.getAttribute('aria-pressed')).toBe('false');

    click(carRepairBtn);
    expect(carRepairBtn.getAttribute('aria-pressed')).toBe('true');

    click(salaryDelayBtn);
    expect(salaryDelayBtn.getAttribute('aria-pressed')).toBe('true');

    const statusCard = host.querySelector('[data-cashflow-status]');
    expect(statusCard?.getAttribute('data-cashflow-status')).toBe('negative');
    expect(statusCard?.textContent).toContain('Goes negative');
    expect(statusCard?.textContent).toContain('Jun 1, 2026');

    const negativeRows = host.querySelectorAll('tr[data-negative-row="true"]');
    expect(negativeRows.length).toBeGreaterThan(0);

    const liveRegion = host.querySelector('[data-cashflow-live-region="true"]');
    expect(liveRegion?.textContent).toContain('Warning: projected balance goes negative');
    expect(liveRegion?.textContent).toContain('Jun 1, 2026');

    // Undo removes salary-delay -> returns to positive
    click(getButtonByText(host, 'Undo'));
    expect(salaryDelayBtn.getAttribute('aria-pressed')).toBe('false');
    expect(statusCard?.getAttribute('data-cashflow-status')).toBe('positive');

    // Reset sample restores clean state
    click(getButtonByText(host, 'Reset sample'));
    expect(carRepairBtn.getAttribute('aria-pressed')).toBe('false');
    expect(getButtonByText(host, 'Undo').disabled).toBe(true);
    expect(getButtonByText(host, 'Reset sample').disabled).toBe(true);
  });

  test('horizon buttons filter the projected schedule across 30, 60, and 90 days', () => {
    const host = mount(<DemoCashflow locale="en" today={FIXED_DATE} />);
    const countRows = () => host.querySelectorAll('tr[data-event-id]').length;

    const initial60 = countRows();
    click(getButtonByText(host, '30 days'));
    expect(getButtonByText(host, '30 days').getAttribute('aria-pressed')).toBe('true');
    expect(host.querySelector('[data-demo-cashflow-chart="true"]')?.getAttribute('data-chart-points')).toBe('31');
    assertStepChartGeometry(host.querySelector('[data-demo-cashflow-chart="true"]'), 31);
    const at30 = countRows();
    expect(at30).toBeLessThan(initial60);

    click(getButtonByText(host, '90 days'));
    expect(getButtonByText(host, '90 days').getAttribute('aria-pressed')).toBe('true');
    expect(host.querySelector('[data-demo-cashflow-chart="true"]')?.getAttribute('data-chart-points')).toBe('91');
    assertStepChartGeometry(host.querySelector('[data-demo-cashflow-chart="true"]'), 91);
    const at90 = countRows();
    expect(at90).toBeGreaterThan(initial60);
  });

  test('toggling recurring items and editing inline amounts work with Enter, blur, Escape, and Undo', () => {
    const host = mount(<DemoCashflow locale="en" today={FIXED_DATE} />);

    // Disable Monthly salary -> goes negative
    const toggleSalary = getButtonByAriaLabel(host, 'Include Monthly salary');
    expect(toggleSalary.getAttribute('aria-pressed')).toBe('true');
    click(toggleSalary);
    expect(toggleSalary.getAttribute('aria-pressed')).toBe('false');
    expect(host.querySelector('[data-cashflow-status]')?.getAttribute('data-cashflow-status')).toBe('negative');

    // Undo restores salary
    click(getButtonByText(host, 'Undo'));
    expect(toggleSalary.getAttribute('aria-pressed')).toBe('true');
    expect(host.querySelector('[data-cashflow-status]')?.getAttribute('data-cashflow-status')).toBe('positive');

    // Inline amount edit
    const rentInput = getInputByAriaLabel(host, 'Monthly amount for Apartment rent');
    expect(rentInput.value).toBe('1050.00');

    changeInput(rentInput, '1,250.50');
    pressKey(rentInput, 'Enter');
    expect(rentInput.value).toBe('1250.50');

    // Invalid input marks aria-invalid and reverts on blur
    changeInput(rentInput, 'abc');
    expect(rentInput.getAttribute('aria-invalid')).toBe('true');
    blurInput(rentInput);
    expect(rentInput.value).toBe('1250.50');
    expect(rentInput.getAttribute('aria-invalid')).toBeNull();

    // Escape cancels uncommitted edit
    changeInput(rentInput, '9999.00');
    pressKey(rentInput, 'Escape');
    blurInput(rentInput);
    expect(rentInput.value).toBe('1250.50');
  });

  test('adding and removing custom expenses validates, renders plain text safely, enforces limit, and restores focus', () => {
    const host = mount(<DemoCashflow locale="en" today={FIXED_DATE} />);
    const nameInput = getInputByLabel(host, 'Expense name');
    const amountInput = getInputByLabel(host, 'Monthly amount (EUR)');

    // Empty submission shows alert
    submitForm(host);
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Enter an expense name.');

    // Invalid/zero amount shows alert
    changeInput(nameInput, 'Gym membership');
    changeInput(amountInput, '0');
    submitForm(host);
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('greater than €0.00');

    // Plain text safety + PostHog replay containment: custom names render inside [data-ph-block]
    const xssLikeName = '<script>alert(1)</script> Club';
    changeInput(nameInput, xssLikeName);
    changeInput(amountInput, '45.50');
    submitForm(host);

    expect(host.querySelector('script')).toBeNull();
    expect(host.textContent).toContain(xssLikeName);
    const sandboxRoot = host.querySelector('[data-ph-block]');
    expect(sandboxRoot).not.toBeNull();
    expect(sandboxRoot?.textContent).toContain(xssLikeName);
    expect(sandboxRoot?.querySelector('li[data-recurring-item-id="custom-expense-1"]')).not.toBeNull();
    expect(sandboxRoot?.querySelector('tr[data-event-id^="custom-expense-1:"]')).not.toBeNull();

    // Add a second custom expense
    changeInput(nameInput, 'Music lessons');
    changeInput(amountInput, '80');
    submitForm(host);

    // Removing first custom expense moves focus to the remaining custom remove button
    const removeFirst = getButtonByAriaLabel(host, `Remove ${xssLikeName}`);
    act(() => {
      removeFirst.focus();
    });
    click(removeFirst);

    const removeSecond = getButtonByAriaLabel(host, 'Remove Music lessons');
    expect(document.activeElement).toBe(removeSecond);

    // Removing the last custom expense restores focus to the custom expense name input
    click(removeSecond);
    expect(document.activeElement).toBe(nameInput);

    // Adding 10 custom expenses hits the limit and disables the submit button
    for (let i = 1; i <= 10; i += 1) {
      changeInput(nameInput, `Expense ${i}`);
      changeInput(amountInput, '10');
      submitForm(host);
    }
    expect(host.textContent).toContain('Custom expense limit reached (10/10).');
    expect(getButtonByText(host, 'Add expense').disabled).toBe(true);
  });

  test('distinct zero-balance UI state on cent boundaries -0.01 / 0.00 / +0.01 (2026-01-31, 30d)', () => {
    const host = mount(<DemoCashflow locale="en" today={new Date('2026-01-31T00:00:00.000Z')} />);
    click(getButtonByText(host, '30 days'));

    const nameInput = getInputByLabel(host, 'Expense name');
    const amountInput = getInputByLabel(host, 'Monthly amount (EUR)');
    const statusCard = host.querySelector('[data-cashflow-status]')!;
    const liveRegion = host.querySelector('[data-cashflow-live-region="true"]')!;

    // +€0.01 -> strictly positive
    changeInput(nameInput, 'Exact test');
    changeInput(amountInput, '234.99');
    submitForm(host);
    expect(statusCard.getAttribute('data-cashflow-status')).toBe('positive');
    expect(statusCard.textContent).toContain('Stays positive');
    expect(liveRegion.textContent).toContain('stays positive');

    // €0.00 -> distinct zero state (not "Stays positive", not negative)
    const customAmountInput = getInputByAriaLabel(host, 'Monthly amount for Exact test');
    changeInput(customAmountInput, '235.00');
    pressKey(customAmountInput, 'Enter');
    expect(statusCard.getAttribute('data-cashflow-status')).toBe('zero');
    expect(statusCard.textContent).toContain('Touches €0.00');
    expect(statusCard.textContent).toContain('Feb 21, 2026');
    expect(statusCard.textContent).not.toContain('Stays positive');
    expect(host.querySelectorAll('tr[data-negative-row="true"]')).toHaveLength(0);
    expect(liveRegion.textContent).toContain('touches €0.00');
    expect(liveRegion.textContent).not.toContain('stays positive');

    // -€0.01 -> negative
    changeInput(customAmountInput, '235.01');
    pressKey(customAmountInput, 'Enter');
    expect(statusCard.getAttribute('data-cashflow-status')).toBe('negative');
    expect(statusCard.textContent).toContain('Goes negative');
    expect(host.querySelectorAll('tr[data-negative-row="true"]')).toHaveLength(1);
    expect(liveRegion.textContent).toContain('Warning: projected balance goes negative');
  });

  test('ignores stored balance-privacy preference and survives localStorage throwing', () => {
    window.localStorage.setItem('tracky.balancesHidden', '1');
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem');

    const host = mount(<DemoCashflow locale="en" today={FIXED_DATE} />);
    expect(host.textContent).not.toContain('••••');
    expect(host.textContent).toContain('€2,450.00');
    const chartTickTexts = Array.from(host.querySelectorAll('[data-demo-cashflow-chart="true"] svg text'))
      .map((el) => el.textContent.trim())
      .filter(Boolean);
    expect(chartTickTexts.some((tick) => tick.includes('€'))).toBe(true);
    expect(getItemSpy).not.toHaveBeenCalled();

    // Unmount and remount with localStorage throwing SecurityError
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
    window.localStorage.removeItem('tracky.balancesHidden');

    getItemSpy.mockImplementation(() => {
      throw new DOMException('Storage denied', 'SecurityError');
    });

    const host2 = mount(<DemoCashflow locale="en" today={FIXED_DATE} />);
    expect(host2.textContent).toContain('€2,450.00');
    expect(host2.textContent).not.toContain('••••');
  });

  test('Reset enables for dirty custom expense drafts/errors and clears them', () => {
    const host = mount(<DemoCashflow locale="en" today={FIXED_DATE} />);
    const nameInput = getInputByLabel(host, 'Expense name');
    const amountInput = getInputByLabel(host, 'Monthly amount (EUR)');
    const resetBtn = getButtonByText(host, 'Reset sample');

    expect(resetBtn.disabled).toBe(true);

    // Trigger validation error on empty submit -> Reset becomes enabled
    submitForm(host);
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    expect(resetBtn.disabled).toBe(false);

    // Fill draft inputs without submitting
    changeInput(nameInput, 'Draft gym');
    changeInput(amountInput, '0');
    submitForm(host);
    expect(host.querySelector('[role="alert"]')).not.toBeNull();

    // Reset clears both draft inputs and formError and disables Reset again
    click(resetBtn);
    expect(nameInput.value).toBe('');
    expect(amountInput.value).toBe('');
    expect(host.querySelector('[role="alert"]')).toBeNull();
    expect(resetBtn.disabled).toBe(true);
  });

  test('inline editing rejects €0.00 for custom expenses and Enter followed by blur creates exactly one undo step', () => {
    const host = mount(<DemoCashflow locale="en" today={FIXED_DATE} />);

    // Enter followed by blur on a sample item creates exactly 1 undo step
    const rentInput = getInputByAriaLabel(host, 'Monthly amount for Apartment rent');
    const undoBtn = getButtonByText(host, 'Undo');
    expect(undoBtn.disabled).toBe(true);

    changeInput(rentInput, '1200.00');
    pressKey(rentInput, 'Enter');
    blurInput(rentInput);
    expect(rentInput.value).toBe('1200.00');

    click(undoBtn);
    expect(rentInput.value).toBe('1050.00');
    expect(undoBtn.disabled).toBe(true);

    // Add a custom expense, then attempt to edit it inline to €0.00
    changeInput(getInputByLabel(host, 'Expense name'), 'Piano class');
    changeInput(getInputByLabel(host, 'Monthly amount (EUR)'), '75.00');
    submitForm(host);

    const customInput = getInputByAriaLabel(host, 'Monthly amount for Piano class');
    expect(customInput.value).toBe('75.00');

    changeInput(customInput, '0.00');
    expect(customInput.getAttribute('aria-invalid')).toBe('true');
    pressKey(customInput, 'Enter');
    expect(customInput.getAttribute('aria-invalid')).toBe('true');
    blurInput(customInput);
    expect(customInput.value).toBe('75.00');
    expect(customInput.getAttribute('aria-invalid')).toBeNull();

    // Built-in sample item still allows €0.00
    const groceriesInput = getInputByAriaLabel(host, 'Monthly amount for Groceries budget');
    changeInput(groceriesInput, '0');
    expect(groceriesInput.getAttribute('aria-invalid')).toBeNull();
    pressKey(groceriesInput, 'Enter');
    expect(groceriesInput.value).toBe('0.00');
  });

  test('chart keyboard navigation renders localized EN date alongside balance on consecutive equal-balance days', () => {
    const host = mount(<DemoCashflow locale="en" today={FIXED_DATE} />);
    const chartSvg = host.querySelector<SVGSVGElement>(
      '[data-demo-cashflow-chart="true"] svg.recharts-surface[role="application"]',
    )!;
    expect(chartSvg).not.toBeNull();

    // Focus activates day 0 (May 14, 2026: €2,450.00)
    focusElement(chartSvg);
    const getTooltipText = () => host.querySelector('[data-demo-cashflow-tooltip="true"]')?.textContent ?? '';
    expect(getTooltipText()).toContain('May 14, 2026');
    expect(getTooltipText()).toContain('€2,450.00');

    // ArrowRight -> day 1 (May 15, 2026: €2,310.00 after Transit & fuel)
    pressKeyOn(chartSvg, 'ArrowRight');
    expect(getTooltipText()).toContain('May 15, 2026');
    expect(getTooltipText()).toContain('€2,310.00');

    // ArrowRight -> day 2 (May 16, 2026: carried forward €2,310.00 — date distinguishes consecutive equal days)
    pressKeyOn(chartSvg, 'ArrowRight');
    expect(getTooltipText()).toContain('May 16, 2026');
    expect(getTooltipText()).toContain('€2,310.00');
  });

  test('Reset stays enabled while undo history retains removed custom data and clears it so it cannot be restored', () => {
    const host = mount(<DemoCashflow locale="en" today={FIXED_DATE} />);
    const nameInput = getInputByLabel(host, 'Expense name');
    const amountInput = getInputByLabel(host, 'Monthly amount (EUR)');
    const undoBtn = getButtonByText(host, 'Undo');
    const resetBtn = getButtonByText(host, 'Reset sample');

    expect(undoBtn.disabled).toBe(true);
    expect(resetBtn.disabled).toBe(true);

    // Add "PrivateFoo", then remove it: visible state matches sample, but history still holds "PrivateFoo"
    changeInput(nameInput, 'PrivateFoo');
    changeInput(amountInput, '45.00');
    submitForm(host);
    expect(host.textContent).toContain('PrivateFoo');

    click(getButtonByAriaLabel(host, 'Remove PrivateFoo'));
    expect(host.textContent).not.toContain('PrivateFoo');
    expect(undoBtn.disabled).toBe(false);
    expect(resetBtn.disabled).toBe(false);

    // Reset clears history completely so Undo is disabled and "PrivateFoo" is no longer restorable
    click(resetBtn);
    expect(undoBtn.disabled).toBe(true);
    expect(resetBtn.disabled).toBe(true);

    click(undoBtn);
    expect(host.textContent).not.toContain('PrivateFoo');
  });

  test('Reset enables for uncommitted recurring amount drafts (valid or invalid) and clears them', () => {
    const host = mount(<DemoCashflow locale="en" today={FIXED_DATE} />);
    const rentInput = getInputByAriaLabel(host, 'Monthly amount for Apartment rent');
    const resetBtn = getButtonByText(host, 'Reset sample');

    expect(resetBtn.disabled).toBe(true);

    // Valid uncommitted draft enables Reset immediately
    changeInput(rentInput, '1200');
    expect(resetBtn.disabled).toBe(false);

    // Pressing Escape discards the draft and disables Reset again
    pressKey(rentInput, 'Escape');
    expect(rentInput.value).toBe('1050.00');
    expect(resetBtn.disabled).toBe(true);

    // Invalid uncommitted draft also enables Reset, and clicking Reset clears it
    changeInput(rentInput, 'abc');
    expect(rentInput.getAttribute('aria-invalid')).toBe('true');
    expect(resetBtn.disabled).toBe(false);

    click(resetBtn);
    expect(rentInput.value).toBe('1050.00');
    expect(rentInput.getAttribute('aria-invalid')).toBeNull();
    expect(resetBtn.disabled).toBe(true);
  });
  test('DemoCashflowChart scales unequal day intervals proportionally and steps horizontally before jumping vertically', () => {
    const host = mount(
      <FixedLocaleProvider locale="en">
        <DemoCashflowChart
          locale="en"
          accountLabel="Demo Checking"
          currency="EUR"
          data={[
            {
              date: '2026-05-14',
              timestampMs: Date.UTC(2026, 4, 14),
              balance: 2000,
              money: { amountMinor: 200_000n, currency: 'EUR' },
            },
            {
              date: '2026-05-15',
              timestampMs: Date.UTC(2026, 4, 15),
              balance: 1500,
              money: { amountMinor: 150_000n, currency: 'EUR' },
            },
            {
              date: '2026-05-19',
              timestampMs: Date.UTC(2026, 4, 19),
              balance: 2500,
              money: { amountMinor: 250_000n, currency: 'EUR' },
            },
          ]}
        />
      </FixedLocaleProvider>,
    );

    const curvePath = host.querySelector<SVGPathElement>('path.recharts-area-curve');
    const points = parseStepSvgPath(curvePath?.getAttribute('d') ?? '');
    // Expect horizontal/vertical step segments only
    for (let i = 1; i < points.length; i += 1) {
      const dx = Math.abs(points[i].x - points[i - 1].x);
      const dy = Math.abs(points[i].y - points[i - 1].y);
      expect(dx <= 1e-6 || dy <= 1e-6).toBe(true);
    }

    // Distinct X coordinates for day 0, day 1 (+1d), day 5 (+4d): second gap must be 4x the first gap
    const distinctXs: Array<number> = [];
    for (const pt of points) {
      if (distinctXs.length === 0 || Math.abs(pt.x - distinctXs[distinctXs.length - 1]) > 1e-6) {
        distinctXs.push(pt.x);
      }
    }
    expect(distinctXs).toHaveLength(3);
    const oneDayGap = distinctXs[1] - distinctXs[0];
    const fourDayGap = distinctXs[2] - distinctXs[1];
    expect(oneDayGap).toBeGreaterThan(0);
    expect(fourDayGap / oneDayGap).toBeCloseTo(4, 2);

    // stepAfter specifically: first segment moves horizontally at y0 before jumping vertically at x1
    expect(points[1].x).toBeCloseTo(distinctXs[1], 3);
    expect(points[1].y).toBeCloseTo(points[0].y, 3);
  });
});

describe('DemoCashflow interactive sandbox (IT parity)', () => {
  test('renders Italian labels, Scenari ipotetici, zero-balance state, comma decimals, negative warning, custom expense, Undo, and Reset', () => {
    const host = mount(<DemoCashflow locale="it" today={FIXED_DATE} />);

    expect(host.textContent).toContain('Sandbox interattiva · Dati di esempio');
    expect(host.textContent).toContain('Le modifiche restano nel browser');
    expect(host.textContent).toContain('Resta positivo');
    expect(host.textContent).toContain('Scenari ipotetici');
    expect(host.textContent.toLowerCase()).not.toContain('what-if');
    expect(host.querySelector('[aria-label="Selettori scenari ipotetici"]')).not.toBeNull();

    const rentInput = getInputByAriaLabel(host, 'Importo mensile per Affitto appartamento');
    expect(rentInput.value).toBe('1050,00');

    // Edit using IT thousands + comma decimal
    changeInput(rentInput, '1.150,25');
    pressKey(rentInput, 'Enter');
    expect(rentInput.value).toBe('1150,25');

    // Toggle scenarios -> Va in negativo
    click(host.querySelector<HTMLButtonElement>('button[data-scenario-id="car-repair"]')!);
    click(host.querySelector<HTMLButtonElement>('button[data-scenario-id="salary-delay"]')!);

    const statusCard = host.querySelector('[data-cashflow-status]');
    expect(statusCard?.getAttribute('data-cashflow-status')).toBe('negative');
    expect(statusCard?.textContent).toContain('Va in negativo');
    expect(host.textContent).toContain('Sotto zero');
    expect(host.querySelector('[data-cashflow-live-region="true"]')?.textContent).toContain(
      'Avviso: il saldo proiettato va in negativo',
    );

    // Add Italian custom expense with comma amount
    const nameInput = getInputByLabel(host, 'Nome spesa');
    const amountInput = getInputByLabel(host, 'Importo mensile (EUR)');
    changeInput(nameInput, 'Palestra');
    changeInput(amountInput, '55,50');
    submitForm(host);
    expect(host.textContent).toContain('Palestra');

    // Remove custom expense
    click(getButtonByAriaLabel(host, 'Rimuovi Palestra'));
    expect(host.querySelector('li[data-recurring-item-id="custom-expense-1"]')).toBeNull();

    // Horizon switch
    click(getButtonByText(host, '30 giorni'));
    expect(getButtonByText(host, '30 giorni').getAttribute('aria-pressed')).toBe('true');

    // Undo and Reset
    click(getButtonByText(host, 'Annulla'));
    expect(getButtonByText(host, '60 giorni').getAttribute('aria-pressed')).toBe('true');

    click(getButtonByText(host, 'Ripristina esempio'));
    expect(statusCard?.getAttribute('data-cashflow-status')).toBe('positive');
    expect(rentInput.value).toBe('1050,00');
    expect(getButtonByText(host, 'Annulla').disabled).toBe(true);
    expect(getButtonByText(host, 'Ripristina esempio').disabled).toBe(true);
  });

  test('renders Italian zero-balance state on exact €0.00 boundary', () => {
    const host = mount(<DemoCashflow locale="it" today={new Date('2026-01-31T00:00:00.000Z')} />);
    click(getButtonByText(host, '30 giorni'));

    changeInput(getInputByLabel(host, 'Nome spesa'), 'Spesa limite');
    changeInput(getInputByLabel(host, 'Importo mensile (EUR)'), '235,00');
    submitForm(host);

    const statusCard = host.querySelector('[data-cashflow-status]');
    expect(statusCard?.getAttribute('data-cashflow-status')).toBe('zero');
    expect(statusCard?.textContent).toContain('Arriva a 0,00 €');
    expect(statusCard?.textContent).not.toContain('Resta positivo');
    expect(host.querySelector('[data-cashflow-live-region="true"]')?.textContent).toContain('arriva a 0,00 €');
  });

  test('renders localized Italian chart title/desc and tooltip date on keyboard navigation', () => {
    const host = mount(<DemoCashflow locale="it" today={FIXED_DATE} />);
    const chartEl = host.querySelector('[data-demo-cashflow-chart="true"]');
    assertStepChartGeometry(chartEl, 61);

    const chartSvg = chartEl?.querySelector<SVGSVGElement>('svg.recharts-surface[role="application"]');
    expect(chartSvg).not.toBeNull();
    expect(chartSvg?.querySelector('title')?.textContent).toBe(
      'Grafico del saldo proiettato (Demo Checking · prossimi 60 giorni)',
    );
    expect(chartSvg?.querySelector('desc')?.textContent).toContain('tabella del calendario proiettato sotto');

    focusElement(chartSvg!);
    const getTooltipText = () => host.querySelector('[data-demo-cashflow-tooltip="true"]')?.textContent ?? '';
    expect(getTooltipText()).toContain('14 mag 2026');
    expect(getTooltipText()).toContain(formatMoney({ amountMinor: 245_000n, currency: 'EUR' }, 'it-IT'));

    pressKeyOn(chartSvg!, 'ArrowRight');
    expect(getTooltipText()).toContain('15 mag 2026');
    expect(getTooltipText()).toContain(formatMoney({ amountMinor: 231_000n, currency: 'EUR' }, 'it-IT'));

    pressKeyOn(chartSvg!, 'ArrowRight');
    expect(getTooltipText()).toContain('16 mag 2026');
    expect(getTooltipText()).toContain(formatMoney({ amountMinor: 231_000n, currency: 'EUR' }, 'it-IT'));
  });
});
