// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

import { SITE_ORIGIN, marketingPages } from './pages';
import { extractVisibleText } from './test-html';
import { DemoEnView } from '@/routes/demo';
import { Route as DemoCashflowEnRoute, DemoCashflowEnView } from '@/routes/demo_.cash-flow';
import { DemoPlanEnView } from '@/routes/demo_.plan';
import { DemoItView } from '@/routes/it/demo';
import { Route as DemoCashflowItRoute, DemoCashflowItView } from '@/routes/it/demo_.flusso-di-cassa';
import { DemoPlanItView } from '@/routes/it/demo_.piano';

const FIXED_DATE = new Date('2026-05-14T10:00:00.000Z');

const loggedOutAuth = {
  user: null,
  signInUrl: 'https://auth.trytracky.app/sign-in',
  signUpUrl: 'https://auth.trytracky.app/sign-up',
};
const loggedInAuth = { ...loggedOutAuth, user: { id: 'user_test_demo_cashflow' } };

describe('Public interactive cash-flow demo routes (/demo/cash-flow and /it/demo/flusso-di-cassa)', () => {
  test('registry pairs the two paths and the sitemap lists both', () => {
    const page = marketingPages.find((entry) => entry.key === 'demo-cashflow');
    expect(page).toMatchObject({ en: '/demo/cash-flow', it: '/it/demo/flusso-di-cassa' });
    const sitemap = readFileSync(join(process.cwd(), 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<loc>https://www.trytracky.app/demo/cash-flow</loc>');
    expect(sitemap).toContain('<loc>https://www.trytracky.app/it/demo/flusso-di-cassa</loc>');
  });

  test.each([
    {
      name: 'EN',
      locale: 'en' as const,
      path: '/demo/cash-flow',
      altPath: '/it/demo/flusso-di-cassa',
      altLang: 'it',
      demoHref: '/demo',
      planHref: '/demo/plan',
      Component: DemoCashflowEnView,
      Route: DemoCashflowEnRoute,
      banner: 'Demo – fake data. Nothing here is real and nothing is saved.',
      sandboxBadge: 'Interactive sandbox · Sample data',
      heading: 'Cash-flow forecast demo',
      labels: [
        'Stays positive',
        'Lowest projected balance',
        'End-of-horizon balance',
        'What-if scenarios',
        'Recurring cash-flow items',
        'Projected cash-flow schedule',
        'Undo',
        'Reset sample',
      ],
      titleNeedle: 'Interactive',
      cta: 'Create your free account',
    },
    {
      name: 'IT',
      locale: 'it' as const,
      path: '/it/demo/flusso-di-cassa',
      altPath: '/demo/cash-flow',
      altLang: 'en',
      demoHref: '/it/demo',
      planHref: '/it/demo/piano',
      Component: DemoCashflowItView,
      Route: DemoCashflowItRoute,
      banner: 'Demo – dati finti. Niente qui è reale e niente viene salvato.',
      sandboxBadge: 'Sandbox interattiva · Dati di esempio',
      heading: 'Demo del flusso di cassa',
      labels: [
        'Resta positivo',
        'Saldo minimo proiettato',
        'Saldo a fine orizzonte',
        'Scenari ipotetici',
        'Voci ricorrenti del flusso di cassa',
        'Calendario proiettato del flusso di cassa',
        'Annulla',
        'Ripristina esempio',
      ],
      titleNeedle: 'Sandbox interattiva',
      cta: 'Crea il tuo account gratuito',
    },
  ])('$name page renders the interactive cash-flow sandbox with fake data, CTA, SEO head and clean links', (c) => {
    const html = renderToStaticMarkup(React.createElement(c.Component, { auth: loggedOutAuth, today: FIXED_DATE }));
    const text = extractVisibleText(html);

    expect(text).toContain(c.banner);
    expect(text).toContain(c.sandboxBadge);
    expect(text).toContain(c.heading);
    for (const label of c.labels) expect(text).toContain(label);
    expect(text).toContain(c.cta);
    expect(html).toContain('data-ph-block');
    if (c.locale === 'it') {
      expect(text.toLowerCase()).not.toContain('what-if');
    }

    expect(html).toContain(`href="${loggedOutAuth.signUpUrl}"`);
    expect(html).toContain(`href="${c.demoHref}"`);
    expect(html).toContain(`href="${c.planHref}"`);
    expect(html).toContain(`href="${c.altPath}" lang="${c.altLang}"`);
    expect(html).not.toMatch(/href="\/app(?:\/|")/);

    const h1Matches = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) ?? [];
    expect(h1Matches).toHaveLength(1);

    const known = new Set(marketingPages.flatMap((page) => [page.en, page.it]));
    for (const href of [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1])) {
      if (href.startsWith('https://') || href.startsWith('#')) continue;
      const basePath = href.split('#')[0];
      expect(known.has(basePath)).toBe(true);
      if (c.locale === 'it' && basePath !== c.altPath) {
        expect(basePath.startsWith('/it/')).toBe(true);
      }
    }

    const loggedIn = renderToStaticMarkup(React.createElement(c.Component, { auth: loggedInAuth, today: FIXED_DATE }));
    expect(loggedIn).toContain('href="/app"');

    const head = c.Route.options.head!({} as never) as {
      meta: Array<{ title?: string; name?: string; content?: string }>;
      links: Array<{ rel: string; hrefLang?: string; href: string }>;
      scripts: Array<{ type: string; children: string }>;
    };
    expect(head.meta.find((entry) => entry.name === 'robots')?.content).toBe('index, follow');
    const title = head.meta.find((entry) => typeof entry.title === 'string')?.title ?? '';
    expect(title).toContain('Tracky');
    expect(title).toContain(c.titleNeedle);
    expect(title.toLowerCase()).not.toContain('read-only');
    expect(title.toLowerCase()).not.toContain('sola lettura');
    if (c.locale === 'it') {
      expect(title.toLowerCase()).not.toContain('what-if');
    }

    const description = head.meta.find((entry) => entry.name === 'description')?.content ?? '';
    expect(description.length).toBeGreaterThan(0);
    expect(description.length).toBeLessThanOrEqual(160);
    if (c.locale === 'it') {
      expect(description.toLowerCase()).not.toContain('what-if');
    }

    expect(head.links).toContainEqual({ rel: 'canonical', href: `${SITE_ORIGIN}${c.path}` });
    expect(head.links).toContainEqual({ rel: 'alternate', hrefLang: 'en', href: `${SITE_ORIGIN}/demo/cash-flow` });
    expect(head.links).toContainEqual({
      rel: 'alternate',
      hrefLang: 'it',
      href: `${SITE_ORIGIN}/it/demo/flusso-di-cassa`,
    });
    expect(head.links).toContainEqual({
      rel: 'alternate',
      hrefLang: 'x-default',
      href: `${SITE_ORIGIN}/demo/cash-flow`,
    });

    const jsonLdBlocks = head.scripts.map((script) => JSON.parse(script.children) as { '@type'?: string });
    expect(jsonLdBlocks.some((block) => block['@type'] === 'BreadcrumbList')).toBe(true);
    expect(jsonLdBlocks.some((block) => block['@type'] === 'SoftwareApplication')).toBe(true);
  });

  test('dashboard demo, plan demo, and cash-flow demo have bidirectional links in both EN and IT', () => {
    const enDashboardHtml = renderToStaticMarkup(
      React.createElement(DemoEnView, { auth: loggedOutAuth, today: FIXED_DATE }),
    );
    expect(enDashboardHtml).toContain('href="/demo/plan"');
    expect(enDashboardHtml).toContain('href="/demo/cash-flow"');

    const itDashboardHtml = renderToStaticMarkup(
      React.createElement(DemoItView, { auth: loggedOutAuth, today: FIXED_DATE }),
    );
    expect(itDashboardHtml).toContain('href="/it/demo/piano"');
    expect(itDashboardHtml).toContain('href="/it/demo/flusso-di-cassa"');

    const enPlanHtml = renderToStaticMarkup(
      React.createElement(DemoPlanEnView, { auth: loggedOutAuth, today: FIXED_DATE }),
    );
    expect(enPlanHtml).toContain('href="/demo"');
    expect(enPlanHtml).toContain('href="/demo/cash-flow"');

    const itPlanHtml = renderToStaticMarkup(
      React.createElement(DemoPlanItView, { auth: loggedOutAuth, today: FIXED_DATE }),
    );
    expect(itPlanHtml).toContain('href="/it/demo"');
    expect(itPlanHtml).toContain('href="/it/demo/flusso-di-cassa"');

    const enCashflowHtml = renderToStaticMarkup(
      React.createElement(DemoCashflowEnView, { auth: loggedOutAuth, today: FIXED_DATE }),
    );
    expect(enCashflowHtml).toContain('href="/demo"');
    expect(enCashflowHtml).toContain('href="/demo/plan"');

    const itCashflowHtml = renderToStaticMarkup(
      React.createElement(DemoCashflowItView, { auth: loggedOutAuth, today: FIXED_DATE }),
    );
    expect(itCashflowHtml).toContain('href="/it/demo"');
    expect(itCashflowHtml).toContain('href="/it/demo/piano"');
  });
});
