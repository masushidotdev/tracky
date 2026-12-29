import * as React from 'react';
import { createFileRoute } from '@tanstack/react-router';

import '../../styles/marketing/blog-index.css';

import type { MarketingAuth, StampTone } from '@/components/marketing/atelier';
import {
  AtelierSite,
  AuthCta,
  Breadcrumb,
  Chip,
  Eyebrow,
  FinalCta,
  GITHUB_REPO_URL,
  Section,
} from '@/components/marketing/atelier';
import { loadMarketingAuth } from '@/lib/marketing/auth';
import { SITE_ORIGIN } from '@/lib/marketing/pages';
import { blogIndexJsonLd, breadcrumbJsonLd, buildMarketingHead, ogImageFor } from '@/lib/marketing/seo';

const RELEASES_URL = `${GITHUB_REPO_URL}/releases`;

type BlogPostSummary = {
  slug: string;
  href: string;
  title: string;
  description: string;
  datePublished: string;
  dateLabel: string;
  tag: string;
  tagTone: StampTone;
};

export const blogIndexEnPosts: Array<BlogPostSummary> = [
  {
    slug: 'tracky-vs-goodbudget',
    href: '/blog/tracky-vs-goodbudget',
    title: 'Tracky vs Goodbudget: which should you choose?',
    description:
      'A candid decision guide from the Tracky maintainer comparing Tracky and Goodbudget on envelope budgeting, price, bank sync, mobile apps, sharing, cash flow, and self-hosting.',
    datePublished: '2026-12-29',
    dateLabel: '29 Dec 2026',
    tag: 'Comparison',
    tagTone: 'sage',
  },
  {
    slug: 'import-bank-csv-without-duplicates',
    href: '/blog/import-bank-csv-without-duplicates',
    title: 'Import bank CSVs into Tracky without duplicates or broken decimals',
    description:
      'Import bank CSV exports into a zero-based budget without duplicates, broken European decimals, or messy rollbacks — local browser parsing with fail-closed Undo.',
    datePublished: '2026-12-24',
    dateLabel: '24 Dec 2026',
    tag: 'Guide',
    tagTone: 'cobalt',
  },
  {
    slug: 'connect-ai-assistant-mcp',
    href: '/blog/connect-ai-assistant-mcp',
    title: 'Connect your AI assistant to Tracky with MCP (v0.6.0)',
    description:
      'Tracky v0.6.0 adds an MCP server: OAuth 2.1 via WorkOS, 12 tools, a 3-level permission model, deduplicated CSV imports, and Docker self-hosting.',
    datePublished: '2026-12-18',
    dateLabel: '18 Dec 2026',
    tag: 'Release',
    tagTone: 'marigold',
  },
  {
    slug: 'tracky-vs-firefly-iii',
    href: '/blog/tracky-vs-firefly-iii',
    title: 'Tracky vs Firefly III: which should you choose?',
    description:
      'A candid decision guide from the Tracky maintainer comparing Tracky and Firefly III on zero-based budgeting, cash flow, currencies, imports, self-hosting, and licences.',
    datePublished: '2026-12-10',
    dateLabel: '10 Dec 2026',
    tag: 'Comparison',
    tagTone: 'sage',
  },
  {
    slug: 'tracky-vs-ynab',
    href: '/blog/tracky-vs-ynab',
    title: 'Tracky vs YNAB: which should you choose?',
    description:
      'A candid decision guide from the Tracky maintainer comparing Tracky and YNAB on zero-based budgeting, true expenses, cash flow, bank sync, and price.',
    datePublished: '2026-12-03',
    dateLabel: '3 Dec 2026',
    tag: 'Comparison',
    tagTone: 'sage',
  },
  {
    slug: 'tracky-vs-actual-budget',
    href: '/blog/tracky-vs-actual-budget',
    title: 'Tracky vs Actual Budget: which should you choose?',
    description:
      'Both tools are MIT-licensed zero-based envelope budgeters. A day-to-day workflow and decision guide from the Tracky maintainer.',
    datePublished: '2026-12-01',
    dateLabel: '1 Dec 2026',
    tag: 'Comparison',
    tagTone: 'sage',
  },
  {
    slug: 'self-hosting-tracky-docker',
    href: '/blog/self-hosting-tracky-docker',
    title: 'Self-host Tracky with Docker: a step-by-step guide',
    description:
      'Run Tracky on your machine or VPS with Docker Compose and self-hosted Convex. Zero product telemetry, clear setup steps, and honest limits.',
    datePublished: '2026-11-26',
    dateLabel: '26 Nov 2026',
    tag: 'Guide',
    tagTone: 'cobalt',
  },
  {
    slug: 'tracky-v0-1-0',
    href: '/blog/tracky-v0-1-0',
    title: 'Tracky v0.1.0 — First public open-source release',
    description:
      'Tracky v0.1.0 is tagged under the MIT license: zero-based Plan, loans, browser CSV import, Cash Flow, Reports, immediate erasure, and security hardening.',
    datePublished: '2026-11-24',
    dateLabel: '24 Nov 2026',
    tag: 'Release',
    tagTone: 'marigold',
  },
];

export const Route = createFileRoute('/blog/')({
  loader: loadMarketingAuth,
  head: () => {
    const title = 'Blog — Guides & release notes · Tracky';
    const description =
      'Release notes, Docker self-hosting guides, and engineering updates from Tracky — the MIT-licensed zero-based budget planner.';
    const url = `${SITE_ORIGIN}/blog`;

    return buildMarketingHead({
      title,
      description,
      locale: 'en',
      path: '/blog',
      ogImage: ogImageFor('blog'),
      jsonLd: [
        blogIndexJsonLd({
          name: 'Tracky Blog',
          description,
          url,
          inLanguage: 'en',
          posts: blogIndexEnPosts.map((post) => ({
            headline: post.title,
            url: `${SITE_ORIGIN}${post.href}`,
            datePublished: post.datePublished,
            inLanguage: 'en',
          })),
        }),
        breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' },
        ]),
      ],
    });
  },
  component: BlogIndexEn,
});

function BlogIndexEn() {
  const auth = Route.useLoaderData();
  return <BlogIndexEnView auth={auth} />;
}

export function BlogIndexEnView({ auth }: { auth: MarketingAuth }) {
  return (
    <AtelierSite locale="en" auth={auth} currentPath="/blog">
      <section className="mka-hero mka-hero--page">
        <div className="mka-container">
          <div className="mka-hero-single">
            <Breadcrumb ariaLabel="Breadcrumb" items={[{ label: 'Home', href: '/' }, { label: 'Blog' }]} />

            <Eyebrow>Blog</Eyebrow>
            <h1 className="mka-hero-headline">
              Guides &amp; release notes <span className="mka-accent-ink">from Tracky.</span>
            </h1>
            <p className="mka-hero-dek">
              Self-hosting walkthroughs, tagged releases, and practical notes on how Tracky is built and maintained
              under the MIT license.
            </p>
          </div>
        </div>
      </section>

      <Section id="posts" tone="parchment">
        <div className="mka-blog-list">
          {blogIndexEnPosts.map((post) => (
            <article className="mka-blog-card" key={post.slug}>
              <div className="mka-blog-card-meta">
                <Chip tone={post.tagTone}>{post.tag}</Chip>
                <time className="mka-blog-card-date" dateTime={post.datePublished}>
                  {post.dateLabel}
                </time>
              </div>
              <h2 className="mka-blog-card-title">
                <a href={post.href}>{post.title}</a>
              </h2>
              <p className="mka-blog-card-desc">{post.description}</p>
              <div className="mka-blog-card-foot">
                <a className="mka-text-link" href={post.href}>
                  Read the article →
                </a>
              </div>
            </article>
          ))}
        </div>

        <div className="mka-blog-releases">
          <p>Looking for every tag, commit, or changelog entry?</p>
          <div className="mka-blog-releases-links">
            <a className="mka-text-link" href={RELEASES_URL} target="_blank" rel="noopener noreferrer">
              GitHub releases ↗
            </a>
            <a className="mka-text-link" href={GITHUB_REPO_URL} target="_blank" rel="noopener noreferrer">
              GitHub repository ↗
            </a>
          </div>
        </div>
      </Section>

      <FinalCta
        headline="Start free or self-host Tracky."
        meta="€0 hosted app · MIT-licensed Docker self-host · No credit card or checkout"
        primaryCta={<AuthCta auth={auth} locale="en" ctaLocation="marketing" variant="marigold" />}
        secondaryCta={
          <a className="mka-btn-outline-light" href={RELEASES_URL} target="_blank" rel="noopener noreferrer">
            GitHub releases ↗
          </a>
        }
      />
    </AtelierSite>
  );
}
