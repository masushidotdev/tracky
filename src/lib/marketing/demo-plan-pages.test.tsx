// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

import { SITE_ORIGIN, marketingPages } from './pages';
import { extractVisibleText } from './test-html';
import { buildDemoPlanData } from '@/lib/demo/demo-plan-data';
import { DemoEnView, Route as DemoRoute } from '@/routes/demo';
import { Route as DemoPlanEnRoute, DemoPlanEnView } from '@/routes/demo_.plan';
import { Route as DemoPlanItRoute, DemoPlanItView } from '@/routes/it/demo_.piano';

const FIXED_DATE = new Date('2026-05-14T10:00:00.000Z');

const loggedOutAuth = {
  user: null,
  signInUrl: 'https://auth.trytracky.app/sign-in',
  signUpUrl: 'https://auth.trytracky.app/sign-up',
};
const loggedInAuth = { ...loggedOutAuth, user: { id: 'user_test_demo_plan' } };

describe('buildDemoPlanData', () => {
  test.each(['en', 'it'] as const)('is a zero-based month: every euro of income has a job (%s)', (locale) => {
    const data = buildDemoPlanData(FIXED_DATE, locale);
    expect(data.period).toBe('2026-05');
    expect(data.currency).toBe('EUR');

    const buckets = data.groups.flatMap((group) => group.buckets);
    expect(buckets.length).toBeGreaterThanOrEqual(8);
    const assignedTotal = buckets.reduce((sum, bucket) => sum + bucket.assigned.amountMinor, 0n);
    expect(data.totals.assigned.amountMinor).toBe(assignedTotal);
    expect(data.income.amountMinor - assignedTotal).toBe(data.readyToAssign.amountMinor);
    expect(data.readyToAssign.amountMinor).toBe(0n);

    for (const bucket of buckets) {
      expect(bucket.assigned.amountMinor).toBeGreaterThan(0n);
      expect(bucket.available.amountMinor).toBe(bucket.assigned.amountMinor - bucket.spent.amountMinor);
    }
    expect(data.totals.available.amountMinor).toBe(
      buckets.reduce((sum, bucket) => sum + bucket.available.amountMinor, 0n),
    );
  });

  test('is deterministic for the same day and tracks the month of the given date', () => {
    expect(buildDemoPlanData(FIXED_DATE, 'en')).toEqual(buildDemoPlanData(FIXED_DATE, 'en'));
    expect(buildDemoPlanData(new Date('2026-12-07T10:00:00.000Z'), 'en').period).toBe('2026-12');
  });
});

describe('Public interactive plan demo routes (/demo/plan and /it/demo/piano)', () => {
  test('registry pairs the two paths and the sitemap lists both', () => {
    const page = marketingPages.find((entry) => entry.key === 'demo-plan');
    expect(page).toMatchObject({ en: '/demo/plan', it: '/it/demo/piano' });
    const sitemap = readFileSync(join(process.cwd(), 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<loc>https://www.trytracky.app/demo/plan</loc>');
    expect(sitemap).toContain('<loc>https://www.trytracky.app/it/demo/piano</loc>');
  });

  test.each([
    {
      name: 'EN',
      locale: 'en' as const,
      path: '/demo/plan',
      altPath: '/it/demo/piano',
      altLang: 'it',
      demoHref: '/demo',
      Component: DemoPlanEnView,
      Route: DemoPlanEnRoute,
      banner: 'Demo – fake data. Nothing here is real and nothing is saved.',
      sandboxBadge: 'Interactive sandbox · Sample data',
      heading: 'Zero-based plan demo',
      labels: ['Ready to assign', 'Assigned', 'Activity', 'Available', '+€250 bonus', 'Clear all', 'Undo', 'Reset sample'],
      titleNeedle: 'Interactive',
      cta: 'Create your free account',
    },
    {
      name: 'IT',
      locale: 'it' as const,
      path: '/it/demo/piano',
      altPath: '/demo/plan',
      altLang: 'en',
      demoHref: '/it/demo',
      Component: DemoPlanItView,
      Route: DemoPlanItRoute,
      banner: 'Demo – dati finti. Niente qui è reale e niente viene salvato.',
      sandboxBadge: 'Sandbox interattiva · Dati di esempio',
      heading: 'Demo del piano zero-based',
      labels: ['Da assegnare', 'Assegnato', 'Attività', 'Disponibile', '+250 € bonus', 'Azzera tutto', 'Annulla', 'Ripristina esempio'],
      titleNeedle: 'Sandbox interattiva',
      cta: 'Crea il tuo account gratuito',
    },
  ])('$name page renders the interactive plan sandbox with fake data, CTA, SEO head and clean links', (c) => {
    const html = renderToStaticMarkup(React.createElement(c.Component, { auth: loggedOutAuth, today: FIXED_DATE }));
    const text = extractVisibleText(html);
    expect(text).toContain(c.banner);
    expect(text).toContain(c.sandboxBadge);
    expect(text).toContain(c.heading);
    for (const label of c.labels) expect(text).toContain(label);
    expect(text).toContain(c.cta);
    expect(html).toContain(`href="${loggedOutAuth.signUpUrl}`);
    expect(html).toContain(`href="${c.demoHref}"`);
    expect(html).toContain(`href="${c.altPath}" lang="${c.altLang}"`);

    const known = new Set(marketingPages.flatMap((page) => [page.en, page.it]));
    for (const href of [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1])) {
      if (href.startsWith('https://') || href.startsWith('#')) continue;
      expect(known.has(href.split('#')[0])).toBe(true);
    }

    const loggedIn = renderToStaticMarkup(React.createElement(c.Component, { auth: loggedInAuth, today: FIXED_DATE }));
    expect(loggedIn).toContain('href="/app"');

    const head = c.Route.options.head!({} as never) as {
      meta: Array<{ title?: string; name?: string; content?: string }>;
      links: Array<{ rel: string; hrefLang?: string; href: string }>;
    };
    expect(head.meta.find((entry) => entry.name === 'robots')?.content).toBe('index, follow');
    const title = head.meta.find((entry) => typeof entry.title === 'string')?.title ?? '';
    expect(title).toContain('Tracky');
    expect(title).toContain(c.titleNeedle);
    expect(title.toLowerCase()).not.toContain('read-only');
    expect(title.toLowerCase()).not.toContain('sola lettura');
    const description = head.meta.find((entry) => entry.name === 'description')?.content ?? '';
    expect(description.length).toBeGreaterThan(0);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(head.links).toContainEqual({ rel: 'canonical', href: `${SITE_ORIGIN}${c.path}` });
    expect(head.links).toContainEqual({ rel: 'alternate', hrefLang: 'en', href: `${SITE_ORIGIN}/demo/plan` });
    expect(head.links).toContainEqual({ rel: 'alternate', hrefLang: 'it', href: `${SITE_ORIGIN}/it/demo/piano` });
  });

  test('the dashboard demo links to the plan demo', () => {
    expect(DemoRoute).toBeDefined();
    const html = renderToStaticMarkup(React.createElement(DemoEnView, { auth: loggedOutAuth, today: FIXED_DATE }));
    expect(html).toContain('href="/demo/plan"');
  });
});
