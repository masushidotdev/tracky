import { describe, expect, it } from 'vitest';

import { appFooterNav, appPrimaryNav, bankConnectionsNavItem, isNavItemActive } from './navigation';

const dashboard = appPrimaryNav.find((item) => item.url === '/app')!;
const plan = appPrimaryNav.find((item) => item.url === '/app/plan')!;
const settings = appFooterNav.find((item) => item.url === '/app/settings')!;

describe('isNavItemActive', () => {
  it('matches exact items only at their exact URL', () => {
    expect(dashboard.exact).toBe(true);
    expect(isNavItemActive(dashboard, '/app')).toBe(true);
    expect(isNavItemActive(dashboard, '/app/plan')).toBe(false);
    expect(isNavItemActive(dashboard, '/app?tab=plan')).toBe(false);

    expect(bankConnectionsNavItem.exact).toBe(true);
    expect(isNavItemActive(bankConnectionsNavItem, '/app/settings/bank-connections')).toBe(true);
    expect(isNavItemActive(bankConnectionsNavItem, '/app/settings/bank-connections/acme-4242')).toBe(false);
  });

  it('matches non-exact items at their URL and below a path boundary', () => {
    expect(plan.exact).toBeUndefined();
    expect(isNavItemActive(plan, '/app/plan')).toBe(true);
    expect(isNavItemActive(plan, '/app/plan/2026-12')).toBe(true);

    expect(isNavItemActive(settings, '/app/settings')).toBe(true);
    expect(isNavItemActive(settings, '/app/settings/profile')).toBe(true);
  });

  it('does not treat sibling routes with a shared prefix as active', () => {
    expect(isNavItemActive(plan, '/app/planning')).toBe(false);
    expect(isNavItemActive(plan, '/app/planning/2026-12')).toBe(false);
    expect(isNavItemActive(plan, '/app/plan-other')).toBe(false);
    expect(isNavItemActive(plan, '/app/planned')).toBe(false);
  });
});
