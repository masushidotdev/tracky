// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

import { MARKETING_LASTMOD } from './pages';
import { extractVisibleText } from './test-html';
import {
  Route as ImportBankCsvEnRoute,
  ImportBankCsvEnView,
} from '@/routes/blog/import-bank-csv-without-duplicates';
import {
  Route as ImportBankCsvItRoute,
  ImportBankCsvItView,
} from '@/routes/it/blog/import-bank-csv-without-duplicates';

const loggedOutAuth = {
  user: null,
  signInUrl: 'https://auth.trytracky.app/sign-in',
  signUpUrl: 'https://auth.trytracky.app/sign-up',
};

const requiredTechnicalTokens = [
  'src/lib/csv/parse.ts',
  'convex/lib/csvDedupe.ts',
  'convex/banking/csvImport.ts',
  'NFKC',
  'SHA-256',
  'findExistingDedupeKeys',
  'matchesExistingTransactionContent',
  'importBatchId',
  'finalizeCsvImportBatch',
  'undoCsvImport',
  'manualBalanceResetAtMs',
  'userModifiedAtMs',
  'lastSystemTriageAtMs',
  'propose_csv_import',
  'all_rows_duplicates',
  'strictApprovedWrite',
  '[A-Za-z0-9._:-]',
  'UTC',
  'OpenRouter',
  '/app/settings/import',
];

describe('Import bank CSV without duplicates blog article markup', () => {
  test.each([
    {
      name: 'EN',
      locale: 'en' as const,
      Component: ImportBankCsvEnView,
      Route: ImportBankCsvEnRoute,
      expectedCanonical: 'https://www.trytracky.app/blog/import-bank-csv-without-duplicates',
      expectedTitle: 'Import bank CSVs into Tracky without duplicates or broken decimals',
      expectedOgLocale: 'en_US',
      expectedOgLocaleAlternate: 'it_IT',
      expectedDateLabel: '24 Dec 2026',
      expectedUserDocHref:
        'https://github.com/masushidotdev/tracky/blob/main/src/content/user-docs/en/csv-import.mdx',
      expectedZeroBasedHref: 'https://www.trytracky.app/guides/zero-based-budgeting',
      expectedBankConnectionsHref: 'https://www.trytracky.app/features/bank-connections',
      expectedMcpHref: 'https://www.trytracky.app/blog/connect-ai-assistant-mcp',
      expectedDockerGuideHref: 'https://www.trytracky.app/blog/self-hosting-tracky-docker',
      expectedDemoHref: 'https://www.trytracky.app/demo',
      expectedSignupLabel: 'Start free',
      expectedSettingsNav: 'Settings → Import history',
      forbiddenSettingsNavPatterns: [/Settings\s*(?:->|→)\s*Import\s*(?:->|→)\s*Import history/i],
      expectedBehaviorPhrases: [
        /appear Valid in Preview/i,
        /500 keys/i,
        /chunks of 100/i,
        /best-effort/i,
        /at most one synthetic accountBalances snapshot/i,
        /up to 200 transactions/i,
        /excluding scheduled SCHD rows/i,
        /until the transfer is confirmed/i,
        /updatedAtMs/i,
        /120 characters/i,
      ],
      forbiddenOverstatementPatterns: [
        /never inflate/i,
        /blocks Undo until unlinked/i,
        /primary way most people feed Tracky/i,
        /Already imported CSV rows and matching manually entered transactions are marked Duplicate/i,
      ],
      expectedFaqChecks: [/appear Valid in Preview/i, /Settings → Import history/i, /OpenRouter/i],
    },
    {
      name: 'IT',
      locale: 'it' as const,
      Component: ImportBankCsvItView,
      Route: ImportBankCsvItRoute,
      expectedCanonical: 'https://www.trytracky.app/it/blog/import-bank-csv-without-duplicates',
      expectedTitle: 'Importare CSV bancari in Tracky senza duplicati né errori negli importi',
      expectedOgLocale: 'it_IT',
      expectedOgLocaleAlternate: 'en_US',
      expectedDateLabel: '24 dic 2026',
      expectedUserDocHref:
        'https://github.com/masushidotdev/tracky/blob/main/src/content/user-docs/it/csv-import.mdx',
      expectedZeroBasedHref: 'https://www.trytracky.app/it/guide/budget-zero-based',
      expectedBankConnectionsHref: 'https://www.trytracky.app/it/funzioni/collegamento-bancario',
      expectedMcpHref: 'https://www.trytracky.app/it/blog/connect-ai-assistant-mcp',
      expectedDockerGuideHref: 'https://www.trytracky.app/it/blog/self-hosting-tracky-docker',
      expectedDemoHref: 'https://www.trytracky.app/it/demo',
      expectedSignupLabel: 'Inizia gratis',
      expectedSettingsNav: 'Impostazioni → Cronologia import',
      forbiddenSettingsNavPatterns: [/Impostazioni\s*(?:->|→)\s*Importa/i],
      expectedBehaviorPhrases: [
        /apparire Valida/i,
        /500 chiavi/i,
        /blocchi di 100/i,
        /best-effort/i,
        /al massimo uno snapshot sintetico in accountBalances/i,
        /al massimo 200 movimenti/i,
        /escludendo le righe programmate SCHD/i,
        /finché il giroconto non viene confermato/i,
        /updatedAtMs/i,
        /120 caratteri/i,
      ],
      forbiddenOverstatementPatterns: [
        /non gonfiano mai/i,
        /finché non viene scollegata/i,
        /flusso principale con cui molti alimentano Tracky/i,
        /decimali rotti/i,
        /decimali europei sballati/i,
        /annulla atomico/i,
        /rollback di un batch/i,
        /ripiego cieco/i,
        /degradando in sicurezza/i,
      ],
      expectedFaqChecks: [/apparire Valida in Anteprima/i, /Impostazioni → Cronologia import/i, /OpenRouter/i],
    },
  ])(
    '$name renders accurate CSV/dedupe/Undo claims, exact route canonical/hreflang/JSON-LD, and clean Atelier layout',
    ({
      locale,
      Component,
      Route,
      expectedCanonical,
      expectedTitle,
      expectedOgLocale,
      expectedOgLocaleAlternate,
      expectedDateLabel,
      expectedUserDocHref,
      expectedZeroBasedHref,
      expectedBankConnectionsHref,
      expectedMcpHref,
      expectedDockerGuideHref,
      expectedDemoHref,
      expectedSignupLabel,
      expectedSettingsNav,
      forbiddenSettingsNavPatterns,
      expectedBehaviorPhrases,
      forbiddenOverstatementPatterns,
      expectedFaqChecks,
    }) => {
      const html = renderToStaticMarkup(React.createElement(Component, { auth: loggedOutAuth }));

      const articleMatches = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/g) ?? [];
      expect(articleMatches).toHaveLength(1);
      const articleHtml = articleMatches[0] ?? '';

      expect(articleHtml).toContain(`<time class="mka-stamp" dateTime="2026-12-24">${expectedDateLabel}</time>`);

      // No in-article figures or images (OG card only)
      const figureMatches = articleHtml.match(/<figure\b[^>]*>[\s\S]*?<\/figure>/g) ?? [];
      expect(figureMatches).toHaveLength(0);
      expect(articleHtml).not.toMatch(/<img\b/i);

      // All links inside <article> must be absolute HTTPS URLs.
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

      // Required links inside <article>
      expect(articleHtml).toContain('href="https://github.com/masushidotdev/tracky"');
      expect(articleHtml).toContain(`href="${expectedUserDocHref}"`);
      expect(articleHtml).toContain(`href="${expectedZeroBasedHref}"`);
      expect(articleHtml).toContain(`href="${expectedBankConnectionsHref}"`);
      expect(articleHtml).toContain(`href="${expectedMcpHref}"`);
      expect(articleHtml).toContain(`href="${expectedDockerGuideHref}"`);
      expect(articleHtml).toContain(`href="${expectedDemoHref}"`);

      // Key codebase tokens and behavior-linked accuracy checks appear in the article.
      const visibleText = extractVisibleText(articleHtml);
      for (const token of requiredTechnicalTokens) {
        expect(visibleText).toContain(token);
      }
      expect(visibleText).toContain(expectedSettingsNav);
      for (const forbiddenNav of forbiddenSettingsNavPatterns) {
        expect(visibleText).not.toMatch(forbiddenNav);
      }
      for (const phrase of expectedBehaviorPhrases) {
        expect(visibleText).toMatch(phrase);
      }
      for (const overstatement of forbiddenOverstatementPatterns) {
        expect(visibleText).not.toMatch(overstatement);
      }

      // Avoid forbidden marketing claims
      expect(visibleText).not.toMatch(/free forever/i);
      expect(visibleText).not.toMatch(/gratis per sempre/i);
      expect(visibleText).not.toMatch(/newsletter/i);

      // The final CTA poster and related links band sit outside <article>.
      expect(articleHtml).not.toContain('mka-poster-cta');
      expect(html).toContain('mka-poster-cta');
      expect(articleHtml).not.toContain('mka-b1-related');
      expect(html).toContain('mka-b1-related');

      const fullVisible = extractVisibleText(html);
      expect(fullVisible).toContain(expectedSignupLabel);

      // Route head: actual canonical, hreflang triple, locale, OG/Twitter image, BlogPosting & FAQPage JSON-LD
      const head = Route.options.head!({} as never) as {
        meta: Array<{ title?: string; property?: string; name?: string; content?: string }>;
        links: Array<{ rel: string; hrefLang?: string; href: string }>;
        scripts: Array<{ type: string; children: string }>;
      };
      const expectedOgImage = 'https://www.trytracky.app/og/og-blog-import-bank-csv-without-duplicates.png';

      expect(head.links).toContainEqual({ rel: 'canonical', href: expectedCanonical });
      expect(head.links).toContainEqual({
        rel: 'alternate',
        hrefLang: 'en',
        href: 'https://www.trytracky.app/blog/import-bank-csv-without-duplicates',
      });
      expect(head.links).toContainEqual({
        rel: 'alternate',
        hrefLang: 'it',
        href: 'https://www.trytracky.app/it/blog/import-bank-csv-without-duplicates',
      });
      expect(head.links).toContainEqual({
        rel: 'alternate',
        hrefLang: 'x-default',
        href: 'https://www.trytracky.app/blog/import-bank-csv-without-duplicates',
      });

      expect(head.meta).toContainEqual({ title: expectedTitle });
      expect(head.meta).toContainEqual({ property: 'og:url', content: expectedCanonical });
      expect(head.meta).toContainEqual({ property: 'og:locale', content: expectedOgLocale });
      expect(head.meta).toContainEqual({ property: 'og:locale:alternate', content: expectedOgLocaleAlternate });
      expect(head.meta).toContainEqual({ property: 'og:image', content: expectedOgImage });
      expect(head.meta).toContainEqual({ name: 'twitter:image', content: expectedOgImage });

      const jsonLdBlocks = head.scripts.map((script) => JSON.parse(script.children) as Record<string, unknown>);
      const blogLd = jsonLdBlocks.find((block) => block['@type'] === 'BlogPosting');
      expect(blogLd).toMatchObject({
        headline: expectedTitle,
        url: expectedCanonical,
        mainEntityOfPage: { '@type': 'WebPage', '@id': expectedCanonical },
        image: expectedOgImage,
        datePublished: '2026-12-24',
        dateModified: '2026-12-24',
        inLanguage: locale,
      });

      const faqLd = jsonLdBlocks.find((block) => block['@type'] === 'FAQPage') as
        | { mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> }
        | undefined;
      expect(faqLd).toBeTruthy();
      const faqText = faqLd?.mainEntity.map((item) => `${item.name} ${item.acceptedAnswer.text}`).join(' ') ?? '';
      for (const pattern of expectedFaqChecks) {
        expect(faqText).toMatch(pattern);
      }
      for (const forbiddenNav of forbiddenSettingsNavPatterns) {
        expect(faqText).not.toMatch(forbiddenNav);
      }
      for (const overstatement of forbiddenOverstatementPatterns) {
        expect(faqText).not.toMatch(overstatement);
      }
    },
  );

  test('linked EN and IT user docs agree on supported manual account types (CACC, CARD, CASH, SVGS)', () => {
    const enDoc = readFileSync(join(process.cwd(), 'src', 'content', 'user-docs', 'en', 'csv-import.mdx'), 'utf8');
    const itDoc = readFileSync(join(process.cwd(), 'src', 'content', 'user-docs', 'it', 'csv-import.mdx'), 'utf8');

    for (const doc of [enDoc, itDoc]) {
      expect(doc).toContain('CACC');
      expect(doc).toContain('CARD');
      expect(doc).toContain('CASH');
      expect(doc).toContain('SVGS');
      expect(doc).not.toMatch(/only for active manual CACC and CARD accounts/i);
      expect(doc).not.toMatch(/solo su conti manuali CACC o CARD attivi/i);
      expect(doc).not.toMatch(/create an active CACC or CARD manual account/i);
      expect(doc).not.toMatch(/crea un conto CACC o CARD attivo/i);
    }
  });

  test('public/sitemap.xml includes both CSV import blog URLs with current lastmod', () => {
    const sitemap = readFileSync(join(process.cwd(), 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain(
      `<loc>https://www.trytracky.app/blog/import-bank-csv-without-duplicates</loc>\n    <lastmod>${MARKETING_LASTMOD}</lastmod>`,
    );
    expect(sitemap).toContain(
      `<loc>https://www.trytracky.app/it/blog/import-bank-csv-without-duplicates</loc>\n    <lastmod>${MARKETING_LASTMOD}</lastmod>`,
    );
  });
});
