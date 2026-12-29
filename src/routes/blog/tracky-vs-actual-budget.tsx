import * as React from 'react';
import { createFileRoute } from '@tanstack/react-router';

import type { FaqItem, MarketingAuth } from '@/components/marketing/atelier';
import {
  AtelierSite,
  AuthCta,
  Breadcrumb,
  Chip,
  ChipRow,
  FinalCta,
  Section,
  SectionHead,
} from '@/components/marketing/atelier';
import {
  B1ArticleEntry,
  B1ArticleFaqList,
  B1Figure,
  RelatedLinksSection,
} from '@/components/marketing/atelier/b1-components';
import { loadMarketingAuth } from '@/lib/marketing/auth';
import { SITE_ORIGIN } from '@/lib/marketing/pages';
import {
  blogPostingJsonLd,
  breadcrumbJsonLd,
  buildMarketingHead,
  faqJsonLd,
  ogImageFor,
  softwareAppJsonLd,
} from '@/lib/marketing/seo';

const PUBLISH_DATE = '2026-12-01';
const MODIFIED_DATE = '2026-12-03';
const ARTICLE_PATH = '/blog/tracky-vs-actual-budget';
const ARTICLE_TITLE = 'Tracky vs Actual Budget: which should you choose?';
const BLOG_IMAGE_BASE = `${SITE_ORIGIN}/blog/tracky-vs-actual-budget`;

const VS_ACTUAL_URL = `${SITE_ORIGIN}/vs-actual-budget`;
const DOCKER_GUIDE_URL = `${SITE_ORIGIN}/blog/self-hosting-tracky-docker`;
const BANK_CONNECTIONS_URL = `${SITE_ORIGIN}/features/bank-connections`;
const CASH_FLOW_URL = `${SITE_ORIGIN}/features/cash-flow`;
const OPEN_SOURCE_URL = `${SITE_ORIGIN}/open-source`;

export const trackyVsActualBudgetArticleEnFaq: Array<FaqItem> = [
  {
    q: 'Can I try Tracky without self-hosting?',
    a: 'Yes. The €0 hosted app includes Plan, browser-side CSV import, Cash Flow, and Reports, with no credit card or checkout. Bank sync and AI Analyst are disabled on the hosted app and require a configured self-hosted instance.',
  },
  {
    q: 'Can I use Actual Budget without a server?',
    a: 'Yes. Actual Budget’s desktop apps for Windows, Mac, and Linux handle core budgeting, schedules, file imports, and reports offline with no server. Running a server is optional and adds device sync, bank sync, the public API, and browser or mobile web access.',
  },
  {
    q: 'I bank in Europe — what bank sync can I use?',
    a: 'Actual Budget documents Enable Banking for European banks (as well as GoCardless BankAccountData, which is no longer accepting new accounts) via actual-server. Tracky documents Enable Banking only, on a self-hosted instance with your own app ID, PEM key, and HTTPS callback. Both require your own provider credentials.',
  },
  {
    q: 'Is Tracky fully self-hosted and offline?',
    a: 'No. Docker Compose runs Tracky’s app and Convex backend on your own machine and disables product telemetry in the self-hosted build, but sign-in still relies on WorkOS AuthKit, which is an external service.',
  },
];

export const Route = createFileRoute('/blog/tracky-vs-actual-budget')({
  loader: loadMarketingAuth,
  head: () => {
    const description =
      'A practical guide from the Tracky maintainer comparing Tracky and Actual Budget on daily budgeting, desktop offline use, imports, bank sync, and Cash Flow.';
    const url = `${SITE_ORIGIN}${ARTICLE_PATH}`;
    const image = ogImageFor('blog-tracky-vs-actual-budget');

    return buildMarketingHead({
      title: ARTICLE_TITLE,
      description,
      locale: 'en',
      path: ARTICLE_PATH,
      ogImage: image,
      jsonLd: [
        softwareAppJsonLd({ url, inLanguage: ['en', 'it'] }),
        blogPostingJsonLd({
          headline: ARTICLE_TITLE,
          description,
          url,
          image,
          datePublished: PUBLISH_DATE,
          dateModified: MODIFIED_DATE,
          inLanguage: 'en',
        }),
        faqJsonLd(trackyVsActualBudgetArticleEnFaq.map((entry) => ({ question: entry.q, answer: entry.a }))),
        breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' },
          { name: ARTICLE_TITLE, path: ARTICLE_PATH },
        ]),
      ],
    });
  },
  component: TrackyVsActualBudgetEn,
});

function TrackyVsActualBudgetEn() {
  const auth = Route.useLoaderData();
  return <TrackyVsActualBudgetEnView auth={auth} />;
}

export function TrackyVsActualBudgetEnView({ auth }: { auth: MarketingAuth }) {
  return (
    <AtelierSite locale="en" auth={auth} currentPath={ARTICLE_PATH}>
      <article>
        {/* 1. ARTICLE HERO */}
        <header className="mka-hero mka-hero--page">
          <div className="mka-container">
            <div className="mka-hero-single">
              <Breadcrumb
                ariaLabel="Breadcrumb"
                items={[
                  { label: 'Home', href: `${SITE_ORIGIN}/` },
                  { label: 'Blog', href: `${SITE_ORIGIN}/blog` },
                  { label: ARTICLE_TITLE },
                ]}
              />

              <ChipRow>
                <Chip tone="sage">Comparison</Chip>
                <Chip tone="cobalt">Open source</Chip>
                <Chip tone="marigold">MIT</Chip>
                <time className="mka-stamp" dateTime={PUBLISH_DATE}>
                  1 Dec 2026
                </time>
              </ChipRow>

              <h1 className="mka-hero-headline">
                Tracky vs Actual Budget: <span className="mka-accent-ink">which should you choose?</span>
              </h1>

              <p className="mka-hero-dek">
                Both tools are MIT-licensed, open-source, zero-based envelope budgeters. This guide walks through how
                each works day to day so you can pick the right one — or jump straight to the{' '}
                <a href={VS_ACTUAL_URL}>short side-by-side comparison page</a> if you only want the matrix.
              </p>

              <aside aria-label="Comparison links" className="mka-hero-actions">
                <a className="mka-btn-primary mka-btn-primary--lg" href={VS_ACTUAL_URL}>
                  View the comparison matrix →
                </a>
                <a className="mka-btn-secondary" href={DOCKER_GUIDE_URL}>
                  Read the Docker setup guide →
                </a>
              </aside>
            </div>

            <B1Figure
              src={`${BLOG_IMAGE_BASE}/cover.jpg`}
              webpSrc={`${BLOG_IMAGE_BASE}/cover.webp`}
              alt="Paper-craft illustration contrasting a retro desktop computer surrounded by folded envelopes on the left with a web browser showing a calendar and wavy cash-flow ribbon on the right, separated by VS."
              caption="Local-first desktop envelope budgeting versus a web-based dated cash-flow calendar."
              width={1200}
              height={675}
              loading="eager"
              fetchPriority="high"
              style={{ marginTop: '2rem' }}
            />
          </div>
        </header>

        {/* A. START HERE */}
        <Section id="start-here" tone="parchment">
          <SectionHead
            kicker="Start here"
            title="Two honest tools, different shapes"
            subtitle="Why this post exists alongside the comparison matrix, and where the facts come from."
          />

          <div className="mka-b1-prose">
            <p>
              If you want a quick feature table, start with our{' '}
              <a href={VS_ACTUAL_URL}>Tracky vs. Actual Budget comparison page</a>. This article goes one level deeper:
              how each tool feels when you assign money, import bank statements, check upcoming bills, and decide how
              you want to host your ledger.
            </p>
            <p>
              A clear disclosure upfront: I maintain Tracky. Every fact about Actual Budget in this post comes from its
              official documentation and MIT repository, re-verified on <strong>3 December 2026</strong>. Actual Budget
              is stronger in several important areas, and this guide spells those out plainly rather than hiding them.
            </p>
          </div>
        </Section>

        {/* B, C, D. DAY-TO-DAY WORKFLOWS */}
        <Section id="daily-workflows">
          <SectionHead
            kicker="Day to day"
            title="Budgeting, history imports, and seeing what is coming"
            subtitle="Where the two workflows overlap, and where their daily habits diverge."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="01" title="How you budget day to day">
              <p>
                <strong>Actual Budget</strong> follows classic envelope budgeting. You can only budget money you already
                have. Each month you assign your <em>To budget</em> balance down to zero across envelope categories, and
                unspent funds roll over into the next month. As of release 26.12.0, you can budget up to 5 years ahead.
              </p>
              <p>
                <strong>Tracky</strong> uses a zero-based Plan funded from observed, dated balances until{' '}
                <em>Ready to Assign</em> reaches zero. Each bucket shows <em>Assigned</em>, <em>Activity</em>, and{' '}
                <em>Available</em>. Every Plan uses a single currency so balances stay separate with no silent
                conversion, and credit card limits stay outside the cash you can assign.
              </p>
              <p>
                Neither approach is more &ldquo;correct&rdquo;. Both keep your budget tied to real money on hand rather
                than projected paycheques. The difference shows up in how you prefer to review upcoming cash and how you
                run the app.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="02" title="Getting your history in">
              <p>
                <strong>Actual Budget</strong> supports importing CSV, QIF, OFX, QFX, and CAMT files, and ships official
                YNAB4 and nYNAB importers. If you have years of exports from another tool or a bank that offers
                structured statement files, Actual Budget handles those formats directly.
              </p>
              <p>
                <strong>Tracky</strong> documents CSV import only. Parsing happens in the browser with guided column
                mapping, a <em>Valid / Duplicate / Error</em> preview before anything is written, and duplicate
                skipping.
              </p>
              <p>
                That is a real gap today. If your bank only exports OFX, QFX, QIF, or CAMT files — or you want a built-in
                YNAB importer — Actual Budget saves you manual conversion work that Tracky does not handle.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="03" title="Seeing what is coming">
              <p>
                <strong>Actual Budget</strong> gives you scheduled transactions alongside cash-flow and net-worth
                reports and a custom report engine. If you like building tailored charts and tables across categories,
                payees, and accounts, its reporting layer is much more flexible. Release 26.12.0 also adds experimental
                options to compare up to four balance forecast lines and include one-off withdrawals in the Monte Carlo
                report.
              </p>
              <p>
                <strong>Tracky</strong> puts upcoming commitments on a dated{' '}
                <a href={CASH_FLOW_URL}>Cash Flow calendar</a> inside the English and Italian web app. Paydays, bills,
                confirmed subscriptions, instalments, and card statements sit against your observed cash.{' '}
                <em>Safe to spend</em> and the <em>first negative date</em> are shown as estimates derived from recorded
                items. For exports, Tracky provides per-currency CSV reports and JSON backup.
              </p>
              <B1Figure
                src={`${BLOG_IMAGE_BASE}/cash-flow-calendar.jpg`}
                webpSrc={`${BLOG_IMAGE_BASE}/cash-flow-calendar.webp`}
                alt="Paper-craft illustration of a calendar grid where a hand places an envelope next to a navy payday cell with a euro coin, while a paper balance line rises on payday and slopes down with spending toward a flag."
                caption="Illustration of how dated paydays and upcoming commitments shape a running balance across the month."
                width={1200}
                height={675}
                loading="lazy"
              />
              <p>
                In practice, the split is straightforward: reports and schedules let you analyse patterns and track
                recurring bills, while a dated cash-flow calendar answers a narrower question — whether the order of
                bills before your next payday leaves you short on a specific date.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* E, F. HOSTING & BANK CONNECTIONS */}
        <Section id="hosting-and-banks" tone="parchment">
          <SectionHead
            kicker="Hosting &amp; bank sync"
            title="How you run it, and where bank sync stops"
            subtitle="Desktop-first with an optional server versus a web app with Docker Compose and WorkOS."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="04" title="How you run it">
              <p>
                <strong>Actual Budget</strong> is local-first. Its desktop apps for Windows, Mac, and Linux let you
                budget, import files, run reports, and manage schedules offline without running a server at all. A
                server is optional: adding one unlocks device sync, bank sync, the public API, and browser or mobile web
                access. Official installation docs provide Docker images for the optional sync server and also list
                PikaPods as a paid hosted option.
              </p>
              <p>
                <strong>Tracky</strong> is a web app. It always needs a server stack and WorkOS AuthKit sign-in,
                including when you self-host with Docker Compose. Self-hosting Tracky is not 100% offline or independent
                today because WorkOS remains an external SaaS (a free developer tier is available). The self-hosted
                build disables product telemetry. For the exact Compose commands and trade-offs, read our{' '}
                <a href={DOCKER_GUIDE_URL}>step-by-step Docker self-hosting guide</a>.
              </p>
              <p>
                If you want to try Tracky before touching Docker, the €0 hosted app includes Plan, CSV import, Cash
                Flow, and Reports with no credit card or checkout. Bank sync and AI Analyst are self-host only — Analyst
                requires environment setup, your own AI gateway key, and explicit approval before writes.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="05" title="Bank connections, with the limits">
              <p>
                <strong>Actual Budget</strong> covers more bank-sync providers and regions: Enable Banking (European
                banks), SimpleFIN Bridge (North American banks), Akahu (New Zealand), Pluggy.ai (Brazilian banks), and
                GoCardless BankAccountData (European banks, though no longer accepting new accounts). From release
                26.12.0, Enable Banking and Akahu are available to everyone with no experimental feature to turn on.
                Bank sync requires <code>actual-server</code> and your own provider credentials.
              </p>
              <p>
                Actual Budget also documents an important security boundary: optional end-to-end encryption protects
                your budget data, while bank-sync credentials are stored on the server outside that protection.
              </p>
              <p>
                <strong>Tracky</strong> documents <a href={BANK_CONNECTIONS_URL}>Enable Banking only</a>, and only on a
                configured self-hosted instance. You bring your own Enable Banking app ID, PEM key, and an HTTPS
                callback URL.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* G. WHERE ACTUAL BUDGET IS STRONGER */}
        <Section id="where-actual-is-stronger">
          <SectionHead
            kicker="Honest trade-offs"
            title="Where Actual Budget is stronger"
            subtitle="Capabilities Actual Budget documents today that Tracky does not match."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="06" title="Clear advantages in Actual Budget today">
              <p>
                If any of the capabilities below are non-negotiable for your setup, Actual Budget is the stronger tool
                today:
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Local-first offline desktop use:</strong> Windows, Mac, and Linux desktop apps work without a
                  server for core budgeting, imports, schedules, and reports.
                </li>
                <li>
                  <strong>Broader file imports and YNAB migration:</strong> CSV, QIF, OFX, QFX, and CAMT files, plus
                  official YNAB4 and nYNAB importers.
                </li>
                <li>
                  <strong>Broader bank-sync coverage:</strong> SimpleFIN Bridge, Akahu, Pluggy.ai, and Enable Banking
                  (plus existing GoCardless BankAccountData accounts).
                </li>
                <li>
                  <strong>Optional end-to-end encryption:</strong> available for your budget data (with bank-sync
                  credentials stored separately on the server).
                </li>
                <li>
                  <strong>Public API, undo/redo, and custom reports:</strong> documented programmatic access (with
                  per-budget API keys you can create and revoke from Security settings since 26.12.0), undo and redo
                  support, and a custom report engine.
                </li>
              </ul>
              <p>Tracky does not match these areas today.</p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* H. WHICH SHOULD YOU CHOOSE? */}
        <Section id="which-should-you-choose" tone="parchment">
          <SectionHead
            kicker="Decision guide"
            title="Which should you choose?"
            subtitle="Match the tool to how you actually budget and host software."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="07" title="Choose Actual Budget if…">
              <ul className="mka-b1-plain-list">
                <li>You want a mature envelope budgeting workflow on the desktop that works offline without a server.</li>
                <li>You want optional end-to-end encryption for your budget data.</li>
                <li>You rely on QIF, OFX, QFX, or CAMT bank exports, or official YNAB4 / nYNAB importers.</li>
                <li>You need bank sync outside Enable Banking / Europe, a public API, undo/redo, or custom reports.</li>
                <li>
                  You want the option to self-host only the sync server with Docker or use a hosted option such as
                  PikaPods.
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="08" title="Choose Tracky if…">
              <ul className="mka-b1-plain-list">
                <li>You want a bilingual English and Italian web app rather than a desktop-first setup.</li>
                <li>
                  You want a dated Cash Flow calendar that places paydays, bills, subscriptions, instalments, and card
                  statements against observed cash to estimate Safe to spend and the first negative date.
                </li>
                <li>
                  You are comfortable running a web server stack with WorkOS AuthKit sign-in when self-hosting, or you
                  want to start in the €0 hosted app first.
                </li>
                <li>CSV import (or self-hosted Enable Banking in Europe) already covers how your bank data arrives.</li>
              </ul>
            </B1ArticleEntry>

            <div className="mka-b1-prose">
              <p>
                It is completely honest to pick Actual Budget for local-first budgeting and not switch. Both projects
                are MIT-licensed and open source — choose the architecture and daily screen you will actually keep
                updating every week.
              </p>
            </div>
          </div>
        </Section>

        {/* I. FAQ */}
        <Section id="faq">
          <SectionHead
            kicker="FAQ"
            title="Common questions before choosing"
            subtitle="Direct answers on the hosted app, offline use, European banks, and self-hosting limits."
          />
          <B1ArticleFaqList items={trackyVsActualBudgetArticleEnFaq} />
        </Section>

        {/* J. SOURCES */}
        <Section id="sources" tone="parchment">
          <SectionHead kicker="Documentation" title="Sources" subtitle="Verified on 3 December 2026" />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="A" title="Actual Budget official documentation">
              <ul className="mka-b1-plain-list">
                <li>
                  <a href="https://github.com/actualbudget/actual" target="_blank" rel="noopener noreferrer">
                    GitHub repository and MIT license ↗
                  </a>
                </li>
                <li>
                  <a href="https://actualbudget.org/" target="_blank" rel="noopener noreferrer">
                    Product overview and end-to-end encryption ↗
                  </a>
                </li>
                <li>
                  <a href="https://actualbudget.org/docs/install/" target="_blank" rel="noopener noreferrer">
                    Desktop apps, optional server, Docker, and PikaPods ↗
                  </a>
                </li>
                <li>
                  <a href="https://actualbudget.org/docs/budgeting/" target="_blank" rel="noopener noreferrer">
                    Envelope budgeting ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://actualbudget.org/docs/transactions/importing/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Transaction file import formats ↗
                  </a>
                </li>
                <li>
                  <a href="https://actualbudget.org/docs/advanced/bank-sync/" target="_blank" rel="noopener noreferrer">
                    Bank-sync providers and encryption scope ↗
                  </a>
                </li>
                <li>
                  <a href="https://actualbudget.org/docs/reports/" target="_blank" rel="noopener noreferrer">
                    Cash flow, net worth, and custom reports ↗
                  </a>
                </li>
                <li>
                  <a href="https://actualbudget.org/docs/api/" target="_blank" rel="noopener noreferrer">
                    Public API and YNAB importers ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://actualbudget.org/docs/getting-started/tips-tricks/#undoredo"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Undo and redo ↗
                  </a>
                </li>
                <li>
                  <a href="https://actualbudget.org/docs/releases/" target="_blank" rel="noopener noreferrer">
                    Release notes (including 26.12.0) ↗
                  </a>
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="T" title="Tracky documentation and pages">
              <ul className="mka-b1-plain-list">
                <li>
                  <a href={VS_ACTUAL_URL}>Tracky vs. Actual Budget comparison page</a>
                </li>
                <li>
                  <a href={DOCKER_GUIDE_URL}>Self-host Tracky with Docker: a step-by-step guide</a>
                </li>
                <li>
                  <a href={BANK_CONNECTIONS_URL}>Bank connections (self-hosted Enable Banking)</a>
                </li>
                <li>
                  <a href={CASH_FLOW_URL}>Cash Flow calendar and Safe to spend</a>
                </li>
                <li>
                  <a href={OPEN_SOURCE_URL}>Open-source Tracky and MIT license</a>
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>
      </article>

      {/* OUTSIDE <article>: RELATED + FINAL CTA */}
      <RelatedLinksSection
        kicker="Read next"
        title="Compare the matrix or try the stack."
        items={[
          {
            kicker: 'Comparison',
            title: 'Tracky vs. Actual Budget (matrix)',
            description: 'Side-by-side summary table of budgeting, imports, bank sync, and hosting.',
            href: '/vs-actual-budget',
            ctaLabel: 'View comparison →',
          },
          {
            kicker: 'Article',
            title: 'Tracky vs Goodbudget: which should you choose?',
            description:
              'Comparing envelope budgeting, native mobile apps, household sharing, bank sync, cash flow, and self-hosting.',
            href: '/blog/tracky-vs-goodbudget',
            ctaLabel: 'Read the article →',
          },
          {
            kicker: 'Article',
            title: 'Tracky vs Firefly III: which should you choose?',
            description:
              'Comparing zero-based budgeting and Cash Flow with Firefly III’s double-entry bookkeeping, multi-currency, and self-hosting.',
            href: '/blog/tracky-vs-firefly-iii',
            ctaLabel: 'Read the article →',
          },
          {
            kicker: 'Article',
            title: 'Tracky vs YNAB: which should you choose?',
            description: 'Zero-based assignments, true expenses, cash flow, bank sync, pricing, and ownership compared.',
            href: '/blog/tracky-vs-ynab',
            ctaLabel: 'Read the article →',
          },
          {
            kicker: 'Guide',
            title: 'Self-host Tracky with Docker',
            description: 'Exact Docker Compose commands, WorkOS setup, backups, and telemetry flags.',
            href: '/blog/self-hosting-tracky-docker',
            ctaLabel: 'Read Docker guide →',
          },
          {
            kicker: 'Feature',
            title: 'Cash Flow calendar',
            description: 'How dated bills, paydays, and card statements shape Safe to spend.',
            href: '/features/cash-flow',
            ctaLabel: 'Explore Cash Flow →',
          },
          {
            kicker: 'Project',
            title: 'Open-source Tracky',
            description: 'MIT license, repository structure, and hosted app versus self-hosted boundaries.',
            href: '/open-source',
            ctaLabel: 'Read Open Source →',
          },
        ]}
      />

      <FinalCta
        headline="Start free or inspect the Docker guide."
        meta="€0 hosted app (Plan, CSV import, Cash Flow, Reports) · MIT-licensed Docker self-host"
        primaryCta={<AuthCta auth={auth} locale="en" ctaLocation="marketing" variant="marigold" />}
        secondaryCta={
          <a className="mka-btn-outline-light" href="/blog/self-hosting-tracky-docker">
            Read the Docker guide →
          </a>
        }
      />
    </AtelierSite>
  );
}
