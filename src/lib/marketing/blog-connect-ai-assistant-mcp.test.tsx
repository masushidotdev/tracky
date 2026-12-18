// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

import { MARKETING_LASTMOD } from './pages';
import { extractVisibleText } from './test-html';
import {
  Route as ConnectAiAssistantMcpEnRoute,
  ConnectAiAssistantMcpEnView,
} from '@/routes/blog/connect-ai-assistant-mcp';
import {
  Route as ConnectAiAssistantMcpItRoute,
  ConnectAiAssistantMcpItView,
} from '@/routes/it/blog/connect-ai-assistant-mcp';

const loggedOutAuth = {
  user: null,
  signInUrl: 'https://auth.trytracky.app/sign-in',
  signUpUrl: 'https://auth.trytracky.app/sign-up',
};

const requiredTools = [
  'list_accounts',
  'get_budget',
  'search_transactions',
  'get_cash_forecast',
  'get_long_term_projection',
  'get_profile',
  'list_categories',
  'get_proposal',
  'create_manual_account',
  'add_manual_transaction',
  'assign_to_category',
  'propose_csv_import',
];

const requiredRuntimeTokens = [
  'MCP_ENABLED',
  'MCP_WRITES_ENABLED',
  'WORKOS_AUTHKIT_DOMAIN',
  'MCP_RESOURCE_URL',
  'all_rows_duplicates',
  'idempotencyKey',
  'requiresUserApproval',
  '/app/mcp/approve/$proposalId',
];

describe('Connect AI assistant with MCP blog article markup', () => {
  test.each([
    {
      name: 'EN',
      Component: ConnectAiAssistantMcpEnView,
      Route: ConnectAiAssistantMcpEnRoute,
      expectedDateLabel: '18 Dec 2026',
      expectedUserDocHref:
        'https://github.com/masushidotdev/tracky/blob/main/src/content/user-docs/en/connect-ai-assistant.mdx',
      expectedSelfHostHref:
        'https://github.com/masushidotdev/tracky/blob/main/docs/self-hosting.md#ai-assistants-mcp-server',
      expectedDockerGuideHref: 'https://www.trytracky.app/blog/self-hosting-tracky-docker',
      expectedSignupLabel: 'Start free',
    },
    {
      name: 'IT',
      Component: ConnectAiAssistantMcpItView,
      Route: ConnectAiAssistantMcpItRoute,
      expectedDateLabel: '18 dic 2026',
      expectedUserDocHref:
        'https://github.com/masushidotdev/tracky/blob/main/src/content/user-docs/it/connect-ai-assistant.mdx',
      expectedSelfHostHref:
        'https://github.com/masushidotdev/tracky/blob/main/docs/self-hosting.it.md#assistenti-ai-server-mcp',
      expectedDockerGuideHref: 'https://www.trytracky.app/it/blog/self-hosting-tracky-docker',
      expectedSignupLabel: 'Inizia gratis',
    },
  ])(
    '$name renders one <article>, zero <figure>/<img>, absolute https links, all 12 tools, discovery links, SEO head, and CTA/related outside article',
    ({
      Component,
      Route,
      expectedDateLabel,
      expectedUserDocHref,
      expectedSelfHostHref,
      expectedDockerGuideHref,
      expectedSignupLabel,
    }) => {
      const html = renderToStaticMarkup(React.createElement(Component, { auth: loggedOutAuth }));

      const articleMatches = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/g) ?? [];
      expect(articleMatches).toHaveLength(1);
      const articleHtml = articleMatches[0] ?? '';

      expect(articleHtml).toContain(`<time class="mka-stamp" dateTime="2026-12-18">${expectedDateLabel}</time>`);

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
      expect(articleHtml).toContain('href="https://github.com/masushidotdev/tracky/releases/tag/v0.6.0"');
      expect(articleHtml).toContain(`href="${expectedUserDocHref}"`);
      expect(articleHtml).toContain(`href="${expectedSelfHostHref}"`);
      expect(articleHtml).toContain(`href="${expectedDockerGuideHref}"`);
      expect(articleHtml).toContain('href="https://www.trytracky.app/llms.txt"');
      expect(articleHtml).toContain('href="https://www.trytracky.app/assistant/tracky/SKILL.md"');

      // All 12 MCP tools and key contract tokens appear in the article.
      const visibleText = extractVisibleText(articleHtml);
      for (const tool of requiredTools) {
        expect(visibleText).toContain(tool);
      }
      for (const token of requiredRuntimeTokens) {
        expect(visibleText).toContain(token);
      }

      // Avoid forbidden claims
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

      // Route head uses the dedicated OG/Twitter image and 2026-12-18 dates
      const head = Route.options.head!({} as never) as {
        meta: Array<{ property?: string; name?: string; content?: string }>;
        scripts: Array<{ type: string; children: string }>;
      };
      const expectedOgImage = 'https://www.trytracky.app/og/og-blog-connect-ai-assistant-mcp.png';
      expect(head.meta).toContainEqual({ property: 'og:image', content: expectedOgImage });
      expect(head.meta).toContainEqual({ name: 'twitter:image', content: expectedOgImage });
      const blogLd = head.scripts
        .map((script) => JSON.parse(script.children) as Record<string, unknown>)
        .find((block) => block['@type'] === 'BlogPosting');
      expect(blogLd).toMatchObject({
        image: expectedOgImage,
        datePublished: '2026-12-18',
        dateModified: '2026-12-18',
      });
    },
  );

  test('public/sitemap.xml includes both MCP blog URLs with current lastmod', () => {
    const sitemap = readFileSync(join(process.cwd(), 'public', 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain(
      `<loc>https://www.trytracky.app/blog/connect-ai-assistant-mcp</loc>\n    <lastmod>${MARKETING_LASTMOD}</lastmod>`,
    );
    expect(sitemap).toContain(
      `<loc>https://www.trytracky.app/it/blog/connect-ai-assistant-mcp</loc>\n    <lastmod>${MARKETING_LASTMOD}</lastmod>`,
    );
  });
});
