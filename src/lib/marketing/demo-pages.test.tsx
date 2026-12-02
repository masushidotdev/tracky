// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

import { SITE_ORIGIN, marketingPages } from './pages';
import { extractVisibleText } from './test-html';
import { Route as DemoEnRoute, DemoEnView } from '@/routes/demo';
import { Route as DemoItRoute, DemoItView } from '@/routes/it/demo';
import { HomeEnView } from '@/routes/index';
import { HomeItView } from '@/routes/it/index';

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

const knownMarketingPaths = new Set(marketingPages.flatMap((page) => [page.en, page.it]));

describe('Public read-only demo routes (/demo and /it/demo)', () => {
  test.each([
    {
      name: 'EN /demo',
      locale: 'en' as const,
      path: '/demo',
      altPath: '/it/demo',
      altLang: 'it',
      homeHref: '/',
      Component: DemoEnView,
      Route: DemoEnRoute,
      expectedBanner: 'Demo – fake data. Nothing here is real and nothing is saved.',
      expectedCtaLabel: 'Create your free account',
      expectedBackHomeLabel: 'Back to home',
      expectedDashboardLabels: [
        'Safe to spend',
        'Available cash',
        'Net worth',
        'Projected balance',
        'Upcoming payments',
        'Recent transactions',
        'Demo Checking',
        'Demo Savings',
      ],
    },
    {
      name: 'IT /it/demo',
      locale: 'it' as const,
      path: '/it/demo',
      altPath: '/demo',
      altLang: 'en',
      homeHref: '/it/',
      Component: DemoItView,
      Route: DemoItRoute,
      expectedBanner: 'Demo – dati finti. Niente qui è reale e niente viene salvato.',
      expectedCtaLabel: 'Crea il tuo account gratuito',
      expectedBackHomeLabel: 'Torna alla home',
      expectedDashboardLabels: [
        'Disponibile dopo le spese',
        'Liquidità disponibile',
        'Patrimonio netto',
        'Saldo proiettato',
        'Pagamenti in arrivo',
        'Transazioni recenti',
        'Demo Checking',
        'Demo Savings',
      ],
    },
  ])(
    '$name renders banner, signup CTA, localized dashboard labels, clean links, and indexable SEO head',
    ({
      locale,
      path,
      altPath,
      altLang,
      homeHref,
      Component,
      Route,
      expectedBanner,
      expectedCtaLabel,
      expectedBackHomeLabel,
      expectedDashboardLabels,
    }) => {
      const html = renderToStaticMarkup(React.createElement(Component, { auth: loggedOutAuth, today: FIXED_DATE }));
      const visibleText = extractVisibleText(html);

      // Atelier landmarks & single h1
      expect(html.startsWith('<div class="mka">')).toBe(true);
      expect(html).toContain('<header class="mka-header">');
      expect(html).toContain('<main id="main">');
      expect(html).toContain('<footer class="mka-footer">');
      const h1Matches = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) ?? [];
      expect(h1Matches).toHaveLength(1);

      // Visible demo banner, signup CTA, and back-to-home link
      expect(visibleText).toContain(expectedBanner);
      expect(visibleText).toContain(expectedCtaLabel);
      expect(visibleText).toContain(expectedBackHomeLabel);
      expect(html).toContain(`href="${loggedOutAuth.signUpUrl}"`);
      expect(html).toContain(`href="${homeHref}"`);

      // Demo is read-only and never links logged-out visitors into /app
      expect(html).not.toMatch(/href="\/app(?:\/|")/);

      // App dashboard components receive the route's locale
      for (const label of expectedDashboardLabels) {
        expect(visibleText).toContain(label);
      }

      // Language switch targets counterpart demo route
      expect(html).toContain(`href="${altPath}" lang="${altLang}"`);

      // Nav marks Demo as current page
      expect(html).toContain(`<a href="${path}" aria-current="page">Demo</a>`);

      // Internal link hygiene
      const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
      for (const href of hrefs) {
        if (href.startsWith('https://') || href.startsWith('#')) continue;
        const basePath = href.split('#')[0];
        expect(knownMarketingPaths.has(basePath)).toBe(true);
        if (locale === 'it' && basePath !== altPath) {
          expect(basePath.startsWith('/it/')).toBe(true);
        }
      }

      // Logged-in state routes primary CTA to /app
      const loggedInHtml = renderToStaticMarkup(
        React.createElement(Component, { auth: loggedInAuth, today: FIXED_DATE }),
      );
      expect(loggedInHtml).toContain('href="/app"');
      expect(loggedInHtml).not.toContain(`href="${loggedInAuth.signUpUrl}"`);

      // SEO head: indexable (NOT noindex), canonical, hreflang pair, title, description <= 160 chars
      const head = Route.options.head!({} as never) as {
        meta: Array<{ title?: string; name?: string; property?: string; content?: string }>;
        links: Array<{ rel: string; hrefLang?: string; href: string }>;
        scripts: Array<{ type: string; children: string }>;
      };

      const robots = head.meta.find((entry) => entry.name === 'robots');
      expect(robots?.content).toBe('index, follow');
      expect(robots?.content).not.toContain('noindex');

      const titleEntry = head.meta.find((entry) => typeof entry.title === 'string');
      expect(titleEntry?.title).toContain('Tracky');

      const descEntry = head.meta.find((entry) => entry.name === 'description');
      expect(descEntry?.content).toBeTruthy();
      expect((descEntry?.content ?? '').length).toBeLessThanOrEqual(160);

      expect(head.links).toContainEqual({ rel: 'canonical', href: `${SITE_ORIGIN}${path}` });
      expect(head.links).toContainEqual({ rel: 'alternate', hrefLang: 'en', href: `${SITE_ORIGIN}/demo` });
      expect(head.links).toContainEqual({ rel: 'alternate', hrefLang: 'it', href: `${SITE_ORIGIN}/it/demo` });
      expect(head.links).toContainEqual({ rel: 'alternate', hrefLang: 'x-default', href: `${SITE_ORIGIN}/demo` });
    },
  );

  test('landing pages expose Try the demo / Prova la demo hero CTA and sitemap includes both demo URLs', () => {
    const enHomeHtml = renderToStaticMarkup(React.createElement(HomeEnView, { auth: loggedOutAuth }));
    expect(enHomeHtml).toContain('href="/demo"');
    expect(extractVisibleText(enHomeHtml)).toContain('Try the demo');

    const itHomeHtml = renderToStaticMarkup(React.createElement(HomeItView, { auth: loggedOutAuth }));
    expect(itHomeHtml).toContain('href="/it/demo"');
    expect(extractVisibleText(itHomeHtml)).toContain('Prova la demo');

    const sitemap = readFileSync(join(process.cwd(), 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<loc>https://www.trytracky.app/demo</loc>');
    expect(sitemap).toContain('<loc>https://www.trytracky.app/it/demo</loc>');
  });
});
