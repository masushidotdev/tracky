// @vitest-environment jsdom
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

import { extractVisibleText } from './test-html';
import { TrackyVsActualBudgetEnView } from '@/routes/blog/tracky-vs-actual-budget';
import { TrackyVsActualBudgetItView } from '@/routes/it/blog/tracky-vs-actual-budget';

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
      expectedDateLabel: '1 Dec 2026',
      expectedVerificationDate: '1 December 2026',
      expectedVsActualHref: 'https://www.trytracky.app/vs-actual-budget',
      expectedDockerHref: 'https://www.trytracky.app/blog/self-hosting-tracky-docker',
    },
    {
      name: 'IT',
      Component: TrackyVsActualBudgetItView,
      expectedDateLabel: '1 dic 2026',
      expectedVerificationDate: '1 dicembre 2026',
      expectedVsActualHref: 'https://www.trytracky.app/it/vs-actual-budget',
      expectedDockerHref: 'https://www.trytracky.app/it/blog/self-hosting-tracky-docker',
    },
  ])(
    '$name renders one <article>, zero <figure>, absolute https links, sources date, and CTA/related outside article',
    ({
      Component,
      expectedDateLabel,
      expectedVerificationDate,
      expectedVsActualHref,
      expectedDockerHref,
    }) => {
      const html = renderToStaticMarkup(React.createElement(Component, { auth: loggedOutAuth }));

      const articleMatches = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/g) ?? [];
      expect(articleMatches).toHaveLength(1);
      const articleHtml = articleMatches[0] ?? '';

      expect(articleHtml).toContain(`<time class="mka-stamp" dateTime="2026-12-01">${expectedDateLabel}</time>`);

      const figureMatches = articleHtml.match(/<figure\b[^>]*>[\s\S]*?<\/figure>/g) ?? [];
      expect(figureMatches).toHaveLength(0);

      // All links inside <article> should be absolute HTTPS URLs (never relative or plain http).
      const hrefs = [...articleHtml.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
      expect(hrefs.length).toBeGreaterThan(0);
      for (const href of hrefs) {
        expect(href.startsWith('https://')).toBe(true);
      }

      // Required absolute links inside <article>
      expect(articleHtml).toContain(`href="${expectedVsActualHref}"`);
      expect(articleHtml).toContain(`href="${expectedDockerHref}"`);

      // Visible text includes the sources verification date
      const visibleText = extractVisibleText(articleHtml);
      expect(visibleText).toContain(expectedVerificationDate);

      // The final CTA poster and related links band sit outside <article>.
      expect(articleHtml).not.toContain('mka-poster-cta');
      expect(html).toContain('mka-poster-cta');
      expect(articleHtml).not.toContain('mka-b1-related');
      expect(html).toContain('mka-b1-related');
    },
  );
});
