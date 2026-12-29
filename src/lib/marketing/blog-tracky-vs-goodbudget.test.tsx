// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

import { MARKETING_LASTMOD } from './pages';
import { extractVisibleText } from './test-html';
import { Route as TrackyVsGoodbudgetEnRoute, TrackyVsGoodbudgetEnView } from '@/routes/blog/tracky-vs-goodbudget';
import { Route as TrackyVsGoodbudgetItRoute, TrackyVsGoodbudgetItView } from '@/routes/it/blog/tracky-vs-goodbudget';
import { TrackyVsFireflyIiiEnView } from '@/routes/blog/tracky-vs-firefly-iii';
import { TrackyVsFireflyIiiItView } from '@/routes/it/blog/tracky-vs-firefly-iii';
import { TrackyVsActualBudgetEnView } from '@/routes/blog/tracky-vs-actual-budget';
import { TrackyVsActualBudgetItView } from '@/routes/it/blog/tracky-vs-actual-budget';
import { TrackyVsYnabEnView } from '@/routes/blog/tracky-vs-ynab';
import { TrackyVsYnabItView } from '@/routes/it/blog/tracky-vs-ynab';

const loggedOutAuth = {
  user: null,
  signInUrl: 'https://auth.trytracky.app/sign-in',
  signUpUrl: 'https://auth.trytracky.app/sign-up',
};

describe('Tracky vs Goodbudget blog article markup', () => {
  test.each([
    {
      name: 'EN',
      Component: TrackyVsGoodbudgetEnView,
      Route: TrackyVsGoodbudgetEnRoute,
      expectedDateLabel: '29 Dec 2026',
      expectedVerificationDate: '29 December 2026',
      expectedDisclosure: 'I maintain Tracky.',
      expectedDemoHref: 'https://www.trytracky.app/demo',
      expectedPlanDemoHref: 'https://www.trytracky.app/demo/plan',
      expectedCashFlowDemoHref: 'https://www.trytracky.app/demo/cash-flow',
      expectedFinalPlanDemoHref: '/demo/plan',
      expectedCashFlowHref: 'https://www.trytracky.app/features/cash-flow',
      expectedPlanHref: 'https://www.trytracky.app/features/zero-based-plan',
      expectedBankConnectionsHref: 'https://www.trytracky.app/features/bank-connections',
      expectedZeroBasedGuideHref: 'https://www.trytracky.app/guides/zero-based-budgeting',
      expectedDockerHref: 'https://www.trytracky.app/blog/self-hosting-tracky-docker',
      expectedVsYnabArticleHref: 'https://www.trytracky.app/blog/tracky-vs-ynab',
      expectedVsActualArticleHref: 'https://www.trytracky.app/blog/tracky-vs-actual-budget',
      expectedVsFireflyArticleHref: 'https://www.trytracky.app/blog/tracky-vs-firefly-iii',
      expectedCsvArticleHref: 'https://www.trytracky.app/blog/import-bank-csv-without-duplicates',
      expectedMcpArticleHref: 'https://www.trytracky.app/blog/connect-ai-assistant-mcp',
      expectedSignupLabel: 'Start free',
    },
    {
      name: 'IT',
      Component: TrackyVsGoodbudgetItView,
      Route: TrackyVsGoodbudgetItRoute,
      expectedDateLabel: '29 dic 2026',
      expectedVerificationDate: '29 dicembre 2026',
      expectedDisclosure: 'Sono il maintainer di Tracky.',
      expectedDemoHref: 'https://www.trytracky.app/it/demo',
      expectedPlanDemoHref: 'https://www.trytracky.app/it/demo/piano',
      expectedCashFlowDemoHref: 'https://www.trytracky.app/it/demo/flusso-di-cassa',
      expectedFinalPlanDemoHref: '/it/demo/piano',
      expectedCashFlowHref: 'https://www.trytracky.app/it/funzioni/flusso-di-cassa',
      expectedPlanHref: 'https://www.trytracky.app/it/funzioni/piano-zero-based',
      expectedBankConnectionsHref: 'https://www.trytracky.app/it/funzioni/collegamento-bancario',
      expectedZeroBasedGuideHref: 'https://www.trytracky.app/it/guide/budget-zero-based',
      expectedDockerHref: 'https://www.trytracky.app/it/blog/self-hosting-tracky-docker',
      expectedVsYnabArticleHref: 'https://www.trytracky.app/it/blog/tracky-vs-ynab',
      expectedVsActualArticleHref: 'https://www.trytracky.app/it/blog/tracky-vs-actual-budget',
      expectedVsFireflyArticleHref: 'https://www.trytracky.app/it/blog/tracky-vs-firefly-iii',
      expectedCsvArticleHref: 'https://www.trytracky.app/it/blog/import-bank-csv-without-duplicates',
      expectedMcpArticleHref: 'https://www.trytracky.app/it/blog/connect-ai-assistant-mcp',
      expectedSignupLabel: 'Inizia gratis',
    },
  ])(
    '$name renders one <article>, zero in-article figures, absolute https links, disclosure, sources date, demo hooks, SEO head, and CTA/related outside article',
    ({
      Component,
      Route,
      expectedDateLabel,
      expectedVerificationDate,
      expectedDisclosure,
      expectedDemoHref,
      expectedPlanDemoHref,
      expectedCashFlowDemoHref,
      expectedFinalPlanDemoHref,
      expectedCashFlowHref,
      expectedPlanHref,
      expectedBankConnectionsHref,
      expectedZeroBasedGuideHref,
      expectedDockerHref,
      expectedVsYnabArticleHref,
      expectedVsActualArticleHref,
      expectedVsFireflyArticleHref,
      expectedCsvArticleHref,
      expectedMcpArticleHref,
      expectedSignupLabel,
    }) => {
      const html = renderToStaticMarkup(React.createElement(Component, { auth: loggedOutAuth }));

      const articleMatches = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/g) ?? [];
      expect(articleMatches).toHaveLength(1);
      const articleHtml = articleMatches[0] ?? '';

      expect(articleHtml).toContain(`<time class="mka-stamp" dateTime="2026-12-29">${expectedDateLabel}</time>`);

      // No in-article figures or images (OG card only)
      const figureMatches = articleHtml.match(/<figure\b[^>]*>[\s\S]*?<\/figure>/g) ?? [];
      expect(figureMatches).toHaveLength(0);
      expect(articleHtml).not.toMatch(/<img\b/i);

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
      expect(articleHtml).toContain(`href="${expectedPlanDemoHref}"`);
      expect(articleHtml).toContain(`href="${expectedCashFlowDemoHref}"`);
      expect(articleHtml).toContain(`href="${expectedCashFlowHref}"`);
      expect(articleHtml).toContain(`href="${expectedPlanHref}"`);
      expect(articleHtml).toContain(`href="${expectedBankConnectionsHref}"`);
      expect(articleHtml).toContain(`href="${expectedZeroBasedGuideHref}"`);
      expect(articleHtml).toContain(`href="${expectedDockerHref}"`);
      expect(articleHtml).toContain(`href="${expectedVsYnabArticleHref}"`);
      expect(articleHtml).toContain(`href="${expectedVsActualArticleHref}"`);
      expect(articleHtml).toContain(`href="${expectedVsFireflyArticleHref}"`);
      expect(articleHtml).toContain(`href="${expectedCsvArticleHref}"`);
      expect(articleHtml).toContain(`href="${expectedMcpArticleHref}"`);
      expect(articleHtml).toContain('href="https://goodbudget.com/"');
      expect(articleHtml).toContain('href="https://goodbudget.com/signup/"');
      expect(articleHtml).toContain('href="https://goodbudget.com/what-you-get/"');
      expect(articleHtml).toContain('href="https://goodbudget.com/help/using-accounts/import/"');
      expect(articleHtml).toContain('href="https://goodbudget.com/help/automatic-bank-sync/"');
      expect(articleHtml).toContain(
        'href="https://goodbudget.com/help/automatic-bank-sync/which-banks-can-i-link-to-my-accounts/"',
      );
      expect(articleHtml).toContain('href="https://goodbudget.com/help/mobile-apps/share-budget-w-partner/"');
      expect(articleHtml).toContain('href="https://goodbudget.com/help/mobile-apps/"');
      expect(articleHtml).toContain('href="https://goodbudget.com/help/budgeting-with-goodbudget/goals-and-annuals/"');
      expect(articleHtml).toContain('href="https://goodbudget.com/help/customize-your-goodbudget/scheduled-not-posting/"');
      expect(articleHtml).toContain('href="https://goodbudget.com/help/tackling-debt/starting-with-debt/"');
      expect(articleHtml).toContain(
        'href="https://goodbudget.com/help/budgeting-with-goodbudget/how-can-i-select-a-currency/"',
      );

      // Visible text includes disclosure, verification date, and avoids forbidden claims
      const visibleText = extractVisibleText(articleHtml);
      expect(visibleText).toContain(expectedDisclosure);
      expect(visibleText).toContain(expectedVerificationDate);
      expect(visibleText).not.toMatch(/free forever/i);
      expect(visibleText).not.toMatch(/gratis per sempre/i);
      expect(visibleText).not.toMatch(/newsletter/i);
      expect(visibleText).not.toMatch(/\bmature\b/i);
      expect(visibleText).not.toMatch(/\bmatur[oaie]\b/i);
      expect(visibleText).not.toMatch(/dedicated support/i);
      expect(visibleText).not.toMatch(/supporto dedicato/i);

      // The final CTA poster and related links band sit outside <article>.
      expect(articleHtml).not.toContain('mka-poster-cta');
      expect(html).toContain('mka-poster-cta');
      expect(articleHtml).not.toContain('mka-b1-related');
      expect(html).toContain('mka-b1-related');

      // Final CTA links to the Plan demo and keeps signup labeled Start free / Inizia gratis
      const fullVisible = extractVisibleText(html);
      expect(fullVisible).toContain(expectedSignupLabel);
      expect(html).toContain(`class="mka-btn-outline-light" href="${expectedFinalPlanDemoHref}"`);

      // Route head uses the mapped OG/Twitter image and 2026-12-29 dates
      const head = Route.options.head!({} as never) as {
        meta: Array<{ property?: string; name?: string; content?: string }>;
        scripts: Array<{ type: string; children: string }>;
      };
      const expectedOgImage = 'https://www.trytracky.app/og/og-blog-tracky-vs-goodbudget.png';
      expect(head.meta).toContainEqual({ property: 'og:image', content: expectedOgImage });
      expect(head.meta).toContainEqual({ name: 'twitter:image', content: expectedOgImage });
      const blogLd = head.scripts
        .map((script) => JSON.parse(script.children) as Record<string, unknown>)
        .find((block) => block['@type'] === 'BlogPosting');
      expect(blogLd).toMatchObject({
        image: expectedOgImage,
        datePublished: '2026-12-29',
        dateModified: '2026-12-29',
      });
    },
  );

  test('public/sitemap.xml includes both Tracky vs Goodbudget URLs with current lastmod', () => {
    const sitemap = readFileSync(join(process.cwd(), 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain(
      `<loc>https://www.trytracky.app/blog/tracky-vs-goodbudget</loc>\n    <lastmod>${MARKETING_LASTMOD}</lastmod>`,
    );
    expect(sitemap).toContain(
      `<loc>https://www.trytracky.app/it/blog/tracky-vs-goodbudget</loc>\n    <lastmod>${MARKETING_LASTMOD}</lastmod>`,
    );
  });

  test('Firefly III, YNAB, and Actual Budget comparison articles link to the Goodbudget article in RelatedLinksSection', () => {
    expect(renderToStaticMarkup(React.createElement(TrackyVsFireflyIiiEnView, { auth: loggedOutAuth }))).toContain(
      'href="/blog/tracky-vs-goodbudget"',
    );
    expect(renderToStaticMarkup(React.createElement(TrackyVsFireflyIiiItView, { auth: loggedOutAuth }))).toContain(
      'href="/it/blog/tracky-vs-goodbudget"',
    );
    expect(renderToStaticMarkup(React.createElement(TrackyVsYnabEnView, { auth: loggedOutAuth }))).toContain(
      'href="/blog/tracky-vs-goodbudget"',
    );
    expect(renderToStaticMarkup(React.createElement(TrackyVsYnabItView, { auth: loggedOutAuth }))).toContain(
      'href="/it/blog/tracky-vs-goodbudget"',
    );
    expect(renderToStaticMarkup(React.createElement(TrackyVsActualBudgetEnView, { auth: loggedOutAuth }))).toContain(
      'href="/blog/tracky-vs-goodbudget"',
    );
    expect(renderToStaticMarkup(React.createElement(TrackyVsActualBudgetItView, { auth: loggedOutAuth }))).toContain(
      'href="/it/blog/tracky-vs-goodbudget"',
    );
  });
});
