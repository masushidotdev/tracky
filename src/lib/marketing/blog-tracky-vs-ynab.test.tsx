// @vitest-environment jsdom
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

import { MARKETING_LASTMOD } from './pages';
import { extractVisibleText } from './test-html';
import { Route as TrackyVsYnabEnRoute, TrackyVsYnabEnView } from '@/routes/blog/tracky-vs-ynab';
import { Route as TrackyVsYnabItRoute, TrackyVsYnabItView } from '@/routes/it/blog/tracky-vs-ynab';

const loggedOutAuth = {
  user: null,
  signInUrl: 'https://auth.trytracky.app/sign-in',
  signUpUrl: 'https://auth.trytracky.app/sign-up',
};

describe('Tracky vs YNAB blog article markup', () => {
  test.each([
    {
      name: 'EN',
      Component: TrackyVsYnabEnView,
      Route: TrackyVsYnabEnRoute,
      expectedDateLabel: '3 Dec 2026',
      expectedVerificationDate: '3 December 2026',
      expectedDisclosure: 'I maintain Tracky.',
      expectedDemoHref: 'https://www.trytracky.app/demo',
      expectedFinalDemoHref: '/demo',
      expectedCashFlowHref: 'https://www.trytracky.app/features/cash-flow',
      expectedPlanHref: 'https://www.trytracky.app/features/zero-based-plan',
      expectedDockerHref: 'https://www.trytracky.app/blog/self-hosting-tracky-docker',
      expectedVsActualArticleHref: 'https://www.trytracky.app/blog/tracky-vs-actual-budget',
      expectedSignupLabel: 'Start free',
      expectedHeroAltSubstring: 'folded paper envelopes and euro coins',
      expectedHeroCaptionSubstring: 'Zero-based envelope budgeting',
      expectedBodyAltSubstring: 'hand placing a euro coin into an envelope',
      expectedBodyCaptionSubstring: 'until the unassigned box is empty',
    },
    {
      name: 'IT',
      Component: TrackyVsYnabItView,
      Route: TrackyVsYnabItRoute,
      expectedDateLabel: '3 dic 2026',
      expectedVerificationDate: '3 dicembre 2026',
      expectedDisclosure: 'Sono il maintainer di Tracky.',
      expectedDemoHref: 'https://www.trytracky.app/it/demo',
      expectedFinalDemoHref: '/it/demo',
      expectedCashFlowHref: 'https://www.trytracky.app/it/funzioni/flusso-di-cassa',
      expectedPlanHref: 'https://www.trytracky.app/it/funzioni/piano-zero-based',
      expectedDockerHref: 'https://www.trytracky.app/it/blog/self-hosting-tracky-docker',
      expectedVsActualArticleHref: 'https://www.trytracky.app/it/blog/tracky-vs-actual-budget',
      expectedSignupLabel: 'Inizia gratis',
      expectedHeroAltSubstring: 'buste di carta ripiegate e monete euro',
      expectedHeroCaptionSubstring: 'Budget a buste a base zero',
      expectedBodyAltSubstring: 'una mano che inserisce una moneta euro',
      expectedBodyCaptionSubstring: 'finché la scatola del denaro da assegnare resta vuota',
    },
  ])(
    '$name renders one <article>, two <figure> images (eager hero + lazy body), absolute https links, disclosure, sources date, demo hook, SEO head, and CTA/related outside article',
    ({
      Component,
      Route,
      expectedDateLabel,
      expectedVerificationDate,
      expectedDisclosure,
      expectedDemoHref,
      expectedFinalDemoHref,
      expectedCashFlowHref,
      expectedPlanHref,
      expectedDockerHref,
      expectedVsActualArticleHref,
      expectedSignupLabel,
      expectedHeroAltSubstring,
      expectedHeroCaptionSubstring,
      expectedBodyAltSubstring,
      expectedBodyCaptionSubstring,
    }) => {
      const html = renderToStaticMarkup(React.createElement(Component, { auth: loggedOutAuth }));

      const articleMatches = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/g) ?? [];
      expect(articleMatches).toHaveLength(1);
      const articleHtml = articleMatches[0] ?? '';

      expect(articleHtml).toContain(`<time class="mka-stamp" dateTime="2026-12-03">${expectedDateLabel}</time>`);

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
          file: 'assign-euros',
          loading: 'lazy',
          fetchPriority: null,
          altSubstring: expectedBodyAltSubstring,
          captionSubstring: expectedBodyCaptionSubstring,
        },
      ] as const;

      for (const [index, expected] of expectedImages.entries()) {
        const figureHtml = figureMatches[index] ?? '';
        expect(figureHtml).toContain(`srcSet="https://www.trytracky.app/blog/tracky-vs-ynab/${expected.file}.webp"`);
        expect(figureHtml).toMatch(
          new RegExp(`<img\\b[^>]*src="https://www\\.trytracky\\.app/blog/tracky-vs-ynab/${expected.file}\\.jpg"`),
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

      // Every external anchor inside <article> has target="_blank" and rel="noopener noreferrer".
      const anchors = [...articleHtml.matchAll(/<a\b[^>]*>/g)].map((match) => match[0]);
      for (const tag of anchors) {
        const hrefMatch = tag.match(/href="([^"]+)"/);
        const href = hrefMatch?.[1] ?? '';
        if (!href.startsWith('https://www.trytracky.app/')) {
          expect(tag).toContain('target="_blank"');
          expect(tag).toContain('rel="noopener noreferrer"');
        }
      }

      // Required absolute links inside <article>
      expect(articleHtml).toContain(`href="${expectedDemoHref}"`);
      expect(articleHtml).toContain(`href="${expectedCashFlowHref}"`);
      expect(articleHtml).toContain(`href="${expectedPlanHref}"`);
      expect(articleHtml).toContain(`href="${expectedDockerHref}"`);
      expect(articleHtml).toContain(`href="${expectedVsActualArticleHref}"`);
      expect(articleHtml).toContain('href="https://www.ynab.com/pricing"');
      expect(articleHtml).toContain('href="https://www.ynab.com/features"');
      expect(articleHtml).toContain('href="https://api.ynab.com/"');

      // Visible text includes disclosure, verification date, and avoids forbidden claims
      const visibleText = extractVisibleText(articleHtml);
      expect(visibleText).toContain(expectedDisclosure);
      expect(visibleText).toContain(expectedVerificationDate);
      expect(visibleText).not.toMatch(/free forever/i);
      expect(visibleText).not.toMatch(/newsletter/i);

      // The final CTA poster and related links band sit outside <article>.
      expect(articleHtml).not.toContain('mka-poster-cta');
      expect(html).toContain('mka-poster-cta');
      expect(articleHtml).not.toContain('mka-b1-related');
      expect(html).toContain('mka-b1-related');

      // Final CTA links to the read-only demo and keeps signup labeled Start free / Inizia gratis
      const fullVisible = extractVisibleText(html);
      expect(fullVisible).toContain(expectedSignupLabel);
      expect(html).toContain(`class="mka-btn-outline-light" href="${expectedFinalDemoHref}"`);

      // Route head uses the 1200x630 JPEG OG/Twitter image and 2026-12-03 dates
      const head = Route.options.head!({} as never) as {
        meta: Array<{ property?: string; name?: string; content?: string }>;
        scripts: Array<{ type: string; children: string }>;
      };
      const expectedOgImage = 'https://www.trytracky.app/og/og-blog-tracky-vs-ynab.jpg';
      expect(head.meta).toContainEqual({ property: 'og:image', content: expectedOgImage });
      expect(head.meta).toContainEqual({ name: 'twitter:image', content: expectedOgImage });
      const blogLd = head.scripts
        .map((script) => JSON.parse(script.children) as Record<string, unknown>)
        .find((block) => block['@type'] === 'BlogPosting');
      expect(blogLd).toMatchObject({
        image: expectedOgImage,
        datePublished: '2026-12-03',
        dateModified: '2026-12-03',
      });
    },
  );

  test('OG JPEG exists (PNG removed) and public/sitemap.xml includes both Tracky vs YNAB URLs with current lastmod', () => {
    expect(existsSync(join(process.cwd(), 'public', 'og', 'og-blog-tracky-vs-ynab.jpg'))).toBe(true);
    expect(existsSync(join(process.cwd(), 'public', 'og', 'og-blog-tracky-vs-ynab.png'))).toBe(false);
    const sitemap = readFileSync(join(process.cwd(), 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain(
      `<loc>https://www.trytracky.app/blog/tracky-vs-ynab</loc>\n    <lastmod>${MARKETING_LASTMOD}</lastmod>`,
    );
    expect(sitemap).toContain(
      `<loc>https://www.trytracky.app/it/blog/tracky-vs-ynab</loc>\n    <lastmod>${MARKETING_LASTMOD}</lastmod>`,
    );
  });

  test('all four in-article WebP/JPEG assets exist in public/blog/tracky-vs-ynab', () => {
    for (const filename of ['cover.jpg', 'cover.webp', 'assign-euros.jpg', 'assign-euros.webp']) {
      expect(existsSync(join(process.cwd(), 'public', 'blog', 'tracky-vs-ynab', filename))).toBe(true);
    }
  });
});
