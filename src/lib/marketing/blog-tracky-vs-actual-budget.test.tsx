// @vitest-environment jsdom
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

import { extractVisibleText } from './test-html';
import {
  Route as TrackyVsActualBudgetEnRoute,
  TrackyVsActualBudgetEnView,
} from '@/routes/blog/tracky-vs-actual-budget';
import {
  Route as TrackyVsActualBudgetItRoute,
  TrackyVsActualBudgetItView,
} from '@/routes/it/blog/tracky-vs-actual-budget';

const loggedOutAuth = {
  user: null,
  signInUrl: 'https://auth.trytracky.app/sign-in',
  signUpUrl: 'https://auth.trytracky.app/sign-up',
};

describe('Tracky vs Actual Budget blog article markup', () => {
  test.each([
    {
      name: 'EN',
      Component: TrackyVsActualBudgetEnView,
      Route: TrackyVsActualBudgetEnRoute,
      expectedDateLabel: '1 Dec 2026',
      expectedVerificationDate: '3 December 2026',
      expectedVsActualHref: 'https://www.trytracky.app/vs-actual-budget',
      expectedDockerHref: 'https://www.trytracky.app/blog/self-hosting-tracky-docker',
      expectedYnabRelatedHref: '/blog/tracky-vs-ynab',
      expectedHeroAltSubstring: 'retro desktop computer',
      expectedHeroCaptionSubstring: 'Local-first desktop envelope budgeting',
      expectedBodyAltSubstring: 'payday cell with a euro coin',
      expectedBodyCaptionSubstring: 'dated paydays and upcoming commitments',
    },
    {
      name: 'IT',
      Component: TrackyVsActualBudgetItView,
      Route: TrackyVsActualBudgetItRoute,
      expectedDateLabel: '1 dic 2026',
      expectedVerificationDate: '3 dicembre 2026',
      expectedVsActualHref: 'https://www.trytracky.app/it/vs-actual-budget',
      expectedDockerHref: 'https://www.trytracky.app/it/blog/self-hosting-tracky-docker',
      expectedYnabRelatedHref: '/it/blog/tracky-vs-ynab',
      expectedHeroAltSubstring: 'computer desktop rétro',
      expectedHeroCaptionSubstring: 'Budget a buste local-first su desktop',
      expectedBodyAltSubstring: 'casella blu payday con una moneta euro',
      expectedBodyCaptionSubstring: 'stipendi datati e uscite in arrivo',
    },
  ])(
    '$name renders one <article>, two <figure> images (eager hero + lazy body), absolute https links, sources date, SEO head, and CTA/related outside article',
    ({
      Component,
      Route,
      expectedDateLabel,
      expectedVerificationDate,
      expectedVsActualHref,
      expectedDockerHref,
      expectedYnabRelatedHref,
      expectedHeroAltSubstring,
      expectedHeroCaptionSubstring,
      expectedBodyAltSubstring,
      expectedBodyCaptionSubstring,
    }) => {
      const html = renderToStaticMarkup(React.createElement(Component, { auth: loggedOutAuth }));

      const articleMatches = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/g) ?? [];
      expect(articleMatches).toHaveLength(1);
      const articleHtml = articleMatches[0] ?? '';

      expect(articleHtml).toContain(`<time class="mka-stamp" dateTime="2026-12-01">${expectedDateLabel}</time>`);

      const figureMatches = articleHtml.match(/<figure\b[^>]*>[\s\S]*?<\/figure>/g) ?? [];
      expect(figureMatches).toHaveLength(2);

      const expectedImages = [
        {
          file: 'cover',
          loading: 'eager',
          fetchPriority: 'high',
          altSubstring: expectedHeroAltSubstring,
          captionSubstring: expectedHeroCaptionSubstring,
        },
        {
          file: 'cash-flow-calendar',
          loading: 'lazy',
          fetchPriority: null,
          altSubstring: expectedBodyAltSubstring,
          captionSubstring: expectedBodyCaptionSubstring,
        },
      ] as const;

      for (const [index, expected] of expectedImages.entries()) {
        const figureHtml = figureMatches[index] ?? '';
        expect(figureHtml).toContain(
          `srcSet="https://www.trytracky.app/blog/tracky-vs-actual-budget/${expected.file}.webp"`,
        );
        expect(figureHtml).toMatch(
          new RegExp(
            `<img\\b[^>]*src="https://www\\.trytracky\\.app/blog/tracky-vs-actual-budget/${expected.file}\\.jpg"`,
          ),
        );
        expect(figureHtml).toMatch(/<img\b[^>]*alt="[^"]+"/);
        expect(figureHtml).toMatch(/<img\b[^>]*width="1200"/);
        expect(figureHtml).toMatch(/<img\b[^>]*height="675"/);
        expect(figureHtml).toContain(`loading="${expected.loading}"`);
        if (expected.fetchPriority) {
          expect(figureHtml).not.toContain('loading="lazy"');
          expect(figureHtml).toMatch(new RegExp(`fetchpriority="${expected.fetchPriority}"`, 'i'));
        }
        expect(figureHtml).toContain(expected.altSubstring);
        expect(figureHtml).toContain('<figcaption>');
        expect(figureHtml).toContain(expected.captionSubstring);
      }

      // All links inside <article> should be absolute HTTPS URLs (never relative or plain http).
      const hrefs = [...articleHtml.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
      expect(hrefs.length).toBeGreaterThan(0);
      for (const href of hrefs) {
        expect(href.startsWith('https://')).toBe(true);
      }

      // Required absolute links inside <article>
      expect(articleHtml).toContain(`href="${expectedVsActualHref}"`);
      expect(articleHtml).toContain(`href="${expectedDockerHref}"`);
      expect(articleHtml).toContain('href="https://actualbudget.org/docs/releases/"');

      // Visible text includes the sources verification date
      const visibleText = extractVisibleText(articleHtml);
      expect(visibleText).toContain(expectedVerificationDate);

      // The final CTA poster and related links band sit outside <article>.
      expect(articleHtml).not.toContain('mka-poster-cta');
      expect(html).toContain('mka-poster-cta');
      expect(articleHtml).not.toContain('mka-b1-related');
      expect(html).toContain('mka-b1-related');
      expect(html).toContain(`href="${expectedYnabRelatedHref}"`);

      // Route head uses the 1200x630 JPEG OG/Twitter image and updated JSON-LD dateModified.
      const head = Route.options.head!({} as never) as {
        meta: Array<{ property?: string; name?: string; content?: string }>;
        scripts: Array<{ type: string; children: string }>;
      };
      const expectedOgImage = 'https://www.trytracky.app/og/og-blog-tracky-vs-actual-budget.jpg';
      expect(head.meta).toContainEqual({ property: 'og:image', content: expectedOgImage });
      expect(head.meta).toContainEqual({ name: 'twitter:image', content: expectedOgImage });
      const blogLd = head.scripts
        .map((script) => JSON.parse(script.children) as Record<string, unknown>)
        .find((block) => block['@type'] === 'BlogPosting');
      expect(blogLd).toMatchObject({
        image: expectedOgImage,
        datePublished: '2026-12-01',
        dateModified: '2026-12-03',
      });
    },
  );

  test('all four in-article WebP/JPEG assets exist in public/blog/tracky-vs-actual-budget', () => {
    for (const filename of ['cover.jpg', 'cover.webp', 'cash-flow-calendar.jpg', 'cash-flow-calendar.webp']) {
      expect(existsSync(join(process.cwd(), 'public', 'blog', 'tracky-vs-actual-budget', filename))).toBe(true);
    }
  });
});
