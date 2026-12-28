// @vitest-environment jsdom

import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { DemoPlan } from './demo-plan';
import type { Root } from 'react-dom/client';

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

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.restoreAllMocks();
});

describe('DemoPlan interactive sandbox (EN)', () => {
  test('renders initial balanced zero-based state with interactive badge and disabled Undo/Reset', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const host = mount(<DemoPlan locale="en" today={FIXED_DATE} />);

    expect(host.textContent).toContain('Interactive sandbox · Sample data');
    expect(host.textContent).toContain('Edits stay in your browser');

    // Outer sandbox root blocks PostHog session replay and contains all interactive inputs
    const sandboxRoot = host.querySelector('[data-ph-block]');
    expect(sandboxRoot).not.toBeNull();
    expect(sandboxRoot?.querySelector('input[aria-label="Assigned amount for Groceries"]')).not.toBeNull();
    expect(sandboxRoot?.querySelector('[data-rta-state]')).not.toBeNull();

    const rtaCard = host.querySelector('[data-rta-state]');
    expect(rtaCard?.getAttribute('data-rta-state')).toBe('balanced');
    expect(rtaCard?.textContent).toContain('Zero-based');
    expect(rtaCard?.textContent).toContain('€0.00');

    expect(getButtonByText(host, 'Undo').disabled).toBe(true);
    expect(getButtonByText(host, 'Reset sample').disabled).toBe(true);
    expect(getButtonByText(host, 'Clear all').disabled).toBe(false);
    expect(getButtonByText(host, '+€250 bonus').disabled).toBe(false);
    expect(host.querySelector('button[aria-label="Assign remaining to Groceries"]')).toBeNull();

    const groceriesInput = getInputByAriaLabel(host, 'Assigned amount for Groceries');
    expect(groceriesInput.value).toBe('420.00');

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('+€250 bonus moves Ready to assign to unassigned state and +Rest assigns it in one click', () => {
    const host = mount(<DemoPlan locale="en" today={FIXED_DATE} />);

    click(getButtonByText(host, '+€250 bonus'));

    const rtaCard = host.querySelector('[data-rta-state]');
    expect(rtaCard?.getAttribute('data-rta-state')).toBe('unassigned');
    expect(rtaCard?.textContent).toContain('Left to assign');
    expect(rtaCard?.textContent).toContain('€250.00');
    expect(getButtonByText(host, 'Undo').disabled).toBe(false);
    expect(getButtonByText(host, 'Reset sample').disabled).toBe(false);

    const assignRestBtn = getButtonByAriaLabel(host, 'Assign remaining to Groceries');
    expect(assignRestBtn.textContent.trim()).toBe('+Rest');
    act(() => {
      assignRestBtn.focus();
    });
    click(assignRestBtn);

    const groceriesInput = getInputByAriaLabel(host, 'Assigned amount for Groceries');
    expect(rtaCard?.getAttribute('data-rta-state')).toBe('balanced');
    expect(groceriesInput.value).toBe('670.00');
    expect(host.querySelector('button[aria-label="Assign remaining to Groceries"]')).toBeNull();
    expect(document.activeElement).toBe(groceriesInput);
  });

  test('+/-€25 nudges trigger over-assigned warning, overspent state, and disable minus at zero', () => {
    const host = mount(<DemoPlan locale="en" today={FIXED_DATE} />);

    // Nudge +€25 from balanced state -> over-assigned warning
    click(getButtonByAriaLabel(host, 'Increase Books & hobbies by €25'));
    const rtaCard = host.querySelector('[data-rta-state]');
    expect(rtaCard?.getAttribute('data-rta-state')).toBe('overassigned');
    expect(rtaCard?.textContent).toContain('Over-assigned');
    expect(rtaCard?.textContent).toContain('-€25.00');
    expect(getInputByAriaLabel(host, 'Assigned amount for Books & hobbies').value).toBe('65.00');

    // Nudge down until Books & hobbies hits 0.00 (spent is €18.50 -> overspent!)
    const minusBooks = getButtonByAriaLabel(host, 'Decrease Books & hobbies by €25');
    click(minusBooks); // 40.00
    click(minusBooks); // 15.00 -> available -€3.50 (overspent)

    const booksRow = host.querySelector('tr[data-bucket-id="books-hobbies"]');
    expect(booksRow?.textContent).toContain('Overspent');
    expect(booksRow?.textContent).toContain('-€3.50');
    const progress = booksRow?.querySelector('[role="progressbar"]');
    expect(progress?.getAttribute('data-overspent')).toBe('true');
    expect(progress?.getAttribute('aria-valuenow')).toBe('100');
    expect(progress?.getAttribute('data-state')).not.toBe('indeterminate');

    click(minusBooks); // 0.00
    expect(getInputByAriaLabel(host, 'Assigned amount for Books & hobbies').value).toBe('0.00');
    expect(minusBooks.disabled).toBe(true);
  });

  test('inline euro input commits on Enter and blur, reverts invalid on blur, and cancels on Escape', () => {
    const host = mount(<DemoPlan locale="en" today={FIXED_DATE} />);
    const groceriesInput = getInputByAriaLabel(host, 'Assigned amount for Groceries');

    // Commit on Enter with EN thousands format
    changeInput(groceriesInput, '1,000.50');
    pressKey(groceriesInput, 'Enter');
    expect(groceriesInput.value).toBe('1000.50');

    // Commit on blur
    changeInput(groceriesInput, '500.25');
    blurInput(groceriesInput);
    expect(groceriesInput.value).toBe('500.25');

    // Invalid input marks aria-invalid and reverts to current value on blur
    changeInput(groceriesInput, '12.345');
    expect(groceriesInput.getAttribute('aria-invalid')).toBe('true');
    blurInput(groceriesInput);
    expect(groceriesInput.value).toBe('500.25');
    expect(groceriesInput.getAttribute('aria-invalid')).toBeNull();

    // Escape cancels edit without committing
    changeInput(groceriesInput, '999.00');
    pressKey(groceriesInput, 'Escape');
    blurInput(groceriesInput);
    expect(groceriesInput.value).toBe('500.25');
  });

  test('focused input does not recommit stale value after Undo, and external actions clear active drafts', () => {
    const host = mount(<DemoPlan locale="en" today={FIXED_DATE} />);
    const groceriesInput = getInputByAriaLabel(host, 'Assigned amount for Groceries');
    const undoBtn = getButtonByText(host, 'Undo');

    // Increase Groceries from 420.00 -> 445.00
    click(getButtonByAriaLabel(host, 'Increase Groceries by €25'));
    expect(groceriesInput.value).toBe('445.00');

    // Focus input without typing, trigger Undo via button.click() while focus stays on input, then blur
    act(() => {
      groceriesInput.focus();
    });
    expect(document.activeElement).toBe(groceriesInput);

    act(() => {
      undoBtn.click();
    });
    expect(groceriesInput.value).toBe('420.00');

    blurInput(groceriesInput);
    expect(groceriesInput.value).toBe('420.00');
    expect(undoBtn.disabled).toBe(true);

    // Active uncommitted draft is also discarded when an external action changes plan state
    click(getButtonByAriaLabel(host, 'Increase Groceries by €25'));
    changeInput(groceriesInput, '999.00');
    expect(groceriesInput.value).toBe('999.00');

    act(() => {
      undoBtn.click();
    });
    expect(groceriesInput.value).toBe('420.00');

    blurInput(groceriesInput);
    expect(groceriesInput.value).toBe('420.00');
  });

  test('Clear all, Undo, and Reset sample restore state cleanly', () => {
    const host = mount(<DemoPlan locale="en" today={FIXED_DATE} />);

    click(getButtonByText(host, 'Clear all'));
    expect(getButtonByText(host, 'Clear all').disabled).toBe(true);
    expect(getInputByAriaLabel(host, 'Assigned amount for Housing & rent').value).toBe('0.00');
    expect(getInputByAriaLabel(host, 'Assigned amount for Emergency fund').value).toBe('0.00');

    const rtaCard = host.querySelector('[data-rta-state]');
    expect(rtaCard?.getAttribute('data-rta-state')).toBe('unassigned');
    expect(rtaCard?.textContent).toContain('€2,400.00');

    // Spent buckets become Overspent; untouched Emergency fund becomes Unassigned
    expect(host.querySelector('tr[data-bucket-id="housing-rent"]')?.textContent).toContain('Overspent');
    expect(host.querySelector('tr[data-bucket-id="emergency-fund"]')?.textContent).toContain('Unassigned');

    // Undo restores all assignments
    click(getButtonByText(host, 'Undo'));
    expect(rtaCard?.getAttribute('data-rta-state')).toBe('balanced');
    expect(getInputByAriaLabel(host, 'Assigned amount for Housing & rent').value).toBe('950.00');
    expect(getButtonByText(host, 'Undo').disabled).toBe(true);
    expect(getButtonByText(host, 'Reset sample').disabled).toBe(true);

    // Multiple edits then Reset sample
    click(getButtonByText(host, '+€250 bonus'));
    click(getButtonByAriaLabel(host, 'Increase Groceries by €25'));
    expect(getButtonByText(host, 'Reset sample').disabled).toBe(false);

    click(getButtonByText(host, 'Reset sample'));
    expect(rtaCard?.getAttribute('data-rta-state')).toBe('balanced');
    expect(getInputByAriaLabel(host, 'Assigned amount for Groceries').value).toBe('420.00');
    expect(getButtonByText(host, 'Undo').disabled).toBe(true);
    expect(getButtonByText(host, 'Reset sample').disabled).toBe(true);
  });
});

describe('DemoPlan interactive sandbox (IT parity)', () => {
  test('renders localized Italian sandbox controls, comma decimals, +Resto, and Sforato', () => {
    const host = mount(<DemoPlan locale="it" today={FIXED_DATE} />);

    expect(host.textContent).toContain('Sandbox interattiva · Dati di esempio');
    expect(host.textContent).toContain('Le modifiche restano nel browser');

    const groceriesInput = getInputByAriaLabel(host, 'Importo assegnato per Spesa alimentare');
    expect(groceriesInput.value).toBe('420,00');

    // Inline Italian formatted edit
    changeInput(groceriesInput, '1.250,50');
    pressKey(groceriesInput, 'Enter');
    expect(groceriesInput.value).toBe('1250,50');

    const rtaCard = host.querySelector('[data-rta-state]');
    expect(rtaCard?.getAttribute('data-rta-state')).toBe('overassigned');
    expect(rtaCard?.textContent).toContain('Assegnato in eccesso');

    // Undo and add +250 € bonus
    click(getButtonByText(host, 'Annulla'));
    expect(groceriesInput.value).toBe('420,00');

    click(getButtonByText(host, '+250 € bonus'));
    expect(rtaCard?.getAttribute('data-rta-state')).toBe('unassigned');

    const assignRestBtn = getButtonByAriaLabel(host, 'Assegna il resto a Spesa alimentare');
    expect(assignRestBtn.textContent.trim()).toBe('+Resto');
    click(assignRestBtn);
    expect(groceriesInput.value).toBe('670,00');
    expect(rtaCard?.getAttribute('data-rta-state')).toBe('balanced');

    // Clear all shows Sforato on spent buckets, then Ripristina esempio restores sample
    click(getButtonByText(host, 'Azzera tutto'));
    expect(host.querySelector('tr[data-bucket-id="groceries"]')?.textContent).toContain('Sforato');

    click(getButtonByText(host, 'Ripristina esempio'));
    expect(groceriesInput.value).toBe('420,00');
    expect(getButtonByText(host, 'Ripristina esempio').disabled).toBe(true);
    expect(getButtonByText(host, 'Annulla').disabled).toBe(true);
  });
});
