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

const PUBLISH_DATE = '2026-12-03';
const MODIFIED_DATE = '2026-12-03';
const ARTICLE_PATH = '/blog/tracky-vs-ynab';
const ARTICLE_TITLE = 'Tracky vs YNAB: which should you choose?';
const BLOG_IMAGE_BASE = `${SITE_ORIGIN}/blog/tracky-vs-ynab`;

const DEMO_URL = `${SITE_ORIGIN}/demo`;
const PRICING_URL = `${SITE_ORIGIN}/pricing`;
const OPEN_SOURCE_URL = `${SITE_ORIGIN}/open-source`;
const CASH_FLOW_URL = `${SITE_ORIGIN}/features/cash-flow`;
const ZERO_BASED_PLAN_URL = `${SITE_ORIGIN}/features/zero-based-plan`;
const FOR_COUPLES_URL = `${SITE_ORIGIN}/for-couples-and-families`;
const DOCKER_GUIDE_URL = `${SITE_ORIGIN}/blog/self-hosting-tracky-docker`;
const VS_ACTUAL_ARTICLE_URL = `${SITE_ORIGIN}/blog/tracky-vs-actual-budget`;

export const trackyVsYnabArticleEnFaq: Array<FaqItem> = [
  {
    q: 'Is Tracky a YNAB clone?',
    a: 'No. Both tools follow zero-based assignment — giving the money you already have a job — and share concepts such as annual targets for non-monthly bills. Tracky is its own MIT-licensed codebase with a dated Cash Flow calendar, safe-to-spend estimates, and a different product scope.',
  },
  {
    q: 'Does YNAB have a free tier?',
    a: 'YNAB offers a 34-day free trial with no credit card required when signing up directly, plus a free 365-day trial for college students. After the trial, YNAB is a paid subscription.',
  },
  {
    q: 'Can I move from YNAB to Tracky?',
    a: 'There is no dedicated YNAB importer in Tracky. You can export your plan and transactions from YNAB’s web app as CSV (or TSV for comma-decimal currencies) and import transaction CSV files into Tracky with column mapping. YNAB’s export does not include targets or category notes, so you set targets up again in Tracky.',
  },
  {
    q: 'Does Tracky have bank sync on the hosted app?',
    a: 'No. Bank sync via Enable Banking is disabled on the hosted app at trytracky.app, which runs on manual accounts and browser-side CSV import. Enable Banking is available only on a configured self-hosted instance with your own credentials.',
  },
  {
    q: 'How much does YNAB cost?',
    a: 'On YNAB’s pricing page on 3 December 2026, YNAB is listed at $14.99 USD/month on the Monthly Plan or $109 USD/year ($9.08 USD/month billed annually) on the Annual Plan, plus tax where applicable. Prices can change, so check YNAB’s pricing page for current terms.',
  },
];

export const Route = createFileRoute('/blog/tracky-vs-ynab')({
  loader: loadMarketingAuth,
  head: () => {
    const description =
      'A candid guide from the Tracky maintainer comparing Tracky and YNAB on zero-based budgeting, true expenses, cash flow, bank sync, pricing, and ownership.';
    const url = `${SITE_ORIGIN}${ARTICLE_PATH}`;
    const image = ogImageFor('blog-tracky-vs-ynab');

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
        faqJsonLd(trackyVsYnabArticleEnFaq.map((entry) => ({ question: entry.q, answer: entry.a }))),
        breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' },
          { name: ARTICLE_TITLE, path: ARTICLE_PATH },
        ]),
      ],
    });
  },
  component: TrackyVsYnabEn,
});

function TrackyVsYnabEn() {
  const auth = Route.useLoaderData();
  return <TrackyVsYnabEnView auth={auth} />;
}

export function TrackyVsYnabEnView({ auth }: { auth: MarketingAuth }) {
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
                  3 Dec 2026
                </time>
              </ChipRow>

              <h1 className="mka-hero-headline">
                Tracky vs YNAB: <span className="mka-accent-ink">which should you choose?</span>
              </h1>

              <p className="mka-hero-dek">
                Both tools use zero-based budgeting — giving the money you already have a job before you spend it. They
                differ sharply on price, ownership, bank sync, mobile apps, and how they look ahead at upcoming bills.
              </p>

              <aside aria-label="Quick links" className="mka-hero-actions">
                <a className="mka-btn-primary mka-btn-primary--lg" href={DEMO_URL}>
                  Try the read-only demo →
                </a>
                <a className="mka-btn-secondary" href={PRICING_URL}>
                  See Tracky pricing (€0 today) →
                </a>
              </aside>
            </div>

            <B1Figure
              src={`${BLOG_IMAGE_BASE}/cover.jpg`}
              webpSrc={`${BLOG_IMAGE_BASE}/cover.webp`}
              alt="Paper-craft illustration contrasting folded paper envelopes and euro coins on the left with a web browser showing a calendar and wavy cash-flow ribbon on the right, separated by VS."
              caption="Zero-based envelope budgeting versus a web-based dated cash-flow calendar."
              width={1200}
              height={675}
              loading="eager"
              fetchPriority="high"
              style={{ marginTop: '2rem' }}
            />
          </div>
        </header>

        {/* 1 & 2. START HERE + WHAT THEY SHARE */}
        <Section id="start-here" tone="parchment">
          <SectionHead
            kicker="Start here"
            title="Disclosure, sources, and what both tools share"
            subtitle="One budgeting principle, two very different products."
          />

          <div className="mka-b1-prose">
            <p>
              I maintain Tracky. I wrote this guide to help people comparing zero-based budgeters make a grounded
              choice, not to pretend Tracky beats YNAB everywhere. YNAB is a commercial product with guides, support and
              apps, and wins clearly on mobile apps, hosted bank import, and multi-user sharing.
            </p>
            <p>
              Every fact about YNAB in this post comes from YNAB’s public pages and support documentation, verified on{' '}
              <strong>3 December 2026</strong>. All YNAB prices are quoted in USD directly from YNAB’s pricing page.
            </p>
            <p>
              At the core, both tools share the same habit: <strong>zero-based budgeting</strong>, often described as
              giving every dollar (or euro) a job. You assign money that already exists in your accounts rather than
              spending against hoped-for paycheques. Both also keep currencies strictly separate per plan — YNAB’s
              pricing FAQ notes that &ldquo;you can’t use multiple currencies together in a single spending plan&rdquo;,
              and Tracky’s <a href={ZERO_BASED_PLAN_URL}>Plan</a> follows the same rule: each plan uses one currency,
              with no silent conversion.
            </p>
          </div>
        </Section>

        {/* 3, 4, 5. DAY-TO-DAY BUDGETING, TRUE EXPENSES, CASH FLOW */}
        <Section id="daily-workflow">
          <SectionHead
            kicker="Day to day"
            title="Assigning money, non-monthly bills, and seeing what is coming"
            subtitle="Where the daily budgeting rhythm overlaps, and where each tool takes a different turn."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="01" title="Assigning money, day to day">
              <p>
                <strong>YNAB</strong> centres your month on assigning cash to categories until nothing is left
                unassigned. In its 18 November 2026 sneak peek of the new Assign Mode preview, YNAB highlights
                auto-assign by category group, an <em>Add Half</em> action, and <em>Undo</em> inside Assign Mode, while
                letting users switch back to classic assign mode.
              </p>
              <p>
                In <strong>Tracky</strong>, the <a href={ZERO_BASED_PLAN_URL}>Plan</a> grid shows Assigned, Activity and
                Available for each bucket, funded from observed balances until <em>Ready to Assign</em> reaches zero.
                You type directly into the <em>Assigned</em> column, and the bucket inspector lets you move money
                between buckets without changing total Assigned. Tracky’s <em>Auto-Assign</em> offers six strategies —{' '}
                <em>Underfunded</em>, <em>Assigned last month</em>, <em>Spent last month</em>, <em>Average assigned</em>
                , <em>Reset assigned</em>, and <em>Reset available</em> — and always shows a full preview of proposed
                rows and the resulting <em>Ready to Assign</em> before you confirm.
              </p>
              <B1Figure
                src={`${BLOG_IMAGE_BASE}/assign-euros.jpg`}
                webpSrc={`${BLOG_IMAGE_BASE}/assign-euros.webp`}
                alt="Paper-craft illustration of a tray holding open category envelopes with icons and euro (€) coins, a hand placing a euro coin into an envelope, and an empty box beside the tray for unassigned money."
                caption="Zero-based assignment: placing available euros into category envelopes until the unassigned box is empty."
                width={1200}
                height={675}
                loading="lazy"
              />
            </B1ArticleEntry>

            <B1ArticleEntry num="02" title="Non-monthly bills and true expenses">
              <p>
                <strong>YNAB</strong> popularized this habit as Rule Two, &ldquo;Embrace Your True Expenses&rdquo;: break
                large, less-frequent costs into monthly slices — dividing a yearly bill by 12 or a quarterly bill by 3 —
                so the cash is waiting when the invoice lands.
              </p>
              <p>
                <strong>Tracky</strong> handles this with targets on a <em>Yearly</em> cadence, a due date, and the{' '}
                <em>Refill up to</em> behaviour (Tracky’s own walkthrough notes this is what YNAB calls a true expense).
                Instead of asking for a flat €50 every month on a €600 annual insurance bill, Tracky recomputes the need
                every month as <code>(full amount − already set aside) ÷ months left until due</code>. On €600 due in
                March, both target behaviours ask for €66.67 in July; by October, with €200 already saved,{' '}
                <em>Refill up to</em> still asks for €66.67 while <em>Set aside another</em> would ask for €100. Skip a
                month or start mid-year and the monthly figure adjusts automatically.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="03" title="Seeing what is coming">
              <p>
                <strong>YNAB’s</strong> features page lists goal tracking, a loan calculator, and spending and net worth
                reports; it does not list a dated cash-flow forecast.
              </p>
              <p>
                <strong>Tracky</strong> pairs the zero-based Plan with a dated{' '}
                <a href={CASH_FLOW_URL}>Cash Flow calendar</a> and a <em>Safe to spend</em> figure on the dashboard.
                Paydays, planned bills, active subscriptions, instalments, and card statements sit against your observed
                cash in date order so you can spot a projected dip early. Treat it as a planning estimate built from
                your recorded items, never a guarantee.
              </p>
              <p>
                If you want to see how the dashboard and upcoming payments feel before creating an account, open the{' '}
                <a href={DEMO_URL}>read-only Tracky demo</a>: it runs on sample euro data with no sign-up required.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 6, 7, 8, 9. IMPORTS, PRICING, PLATFORMS, DATA */}
        <Section id="practical-differences" tone="parchment">
          <SectionHead
            kicker="Practical differences"
            title="Transactions, price, platforms, and your data"
            subtitle="The operational trade-offs that usually decide which tool fits your life."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="04" title="Getting transactions in">
              <p>
                <strong>YNAB</strong> wins here for convenience. Its pricing FAQ states that direct import currently
                supports select US, Canadian, UK, and EU banks, backed up by file-based import when a bank is not
                connected.
              </p>
              <p>
                <strong>Tracky</strong> relies on browser-side CSV import on the hosted app: the file is parsed locally
                in your browser with guided column mapping and a <em>Valid / Duplicate / Error</em> preview before
                anything is written. PSD2 bank sync (Enable Banking) is off on the hosted app and only works on a
                configured self-hosted instance where you supply your own provider credentials.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="05" title="Price and ownership">
              <p>
                On YNAB’s pricing page on <strong>3 December 2026</strong>, <strong>YNAB</strong> offers a 34-day free
                trial with no credit card required when signing up directly, then costs <strong>$14.99 USD/month</strong>{' '}
                on the Monthly Plan or <strong>$109 USD/year</strong> ($9.08 USD/month billed annually) on the Annual
                Plan, plus tax where applicable. One subscription covers sharing with up to six people, and college
                students get a free 365-day trial. YNAB states that it makes money only from subscriptions and does not
                sell user data. YNAB’s prices can change over time, so always check its pricing page for current terms.
              </p>
              <p>
                <strong>Tracky</strong> costs <strong>€0 today</strong> on both the hosted app and MIT-licensed
                self-hosting, with no checkout and no credit card form (see <a href={PRICING_URL}>Pricing</a>). A Pro
                tier exists in the codebase as a reserved tier for higher AI Analyst limits, multiple Plans, and
                long-term Forecast scenarios, but it is not for sale today. The source code is{' '}
                <a href={OPEN_SOURCE_URL}>open source under the MIT license</a>.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="06" title="Platforms and sharing">
              <p>
                <strong>YNAB</strong> wins clearly here. It provides a web app for laptop and desktop browsers (with no
                downloadable desktop version) alongside iOS and Android apps, with offline access advertised on its
                features page (&ldquo;even offline!&rdquo;), and a single subscription can be shared with up to six
                people.
              </p>
              <p>
                <strong>Tracky</strong> is a web app only — on phones you use the browser — and it is currently a{' '}
                <a href={FOR_COUPLES_URL}>single-user workspace</a> with no separate multi-user logins yet. Couples or
                families can review one shared household Plan together under one account, but there are no per-person
                logins or permissions.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="07" title="Data, export, and hosting limits">
              <p>
                <strong>YNAB</strong> lets you export your plan and transactions from the web app only, producing two
                CSV files (or TSV files for comma-decimal currencies). Targets and category notes are not included in
                the export. For automation, YNAB provides a documented JSON REST API with personal access tokens and
                OAuth.
              </p>
              <p>
                <strong>Tracky</strong> provides a version 3 JSON data export from Settings and full MIT source code you
                can run on your own machine or VPS using the <a href={DOCKER_GUIDE_URL}>Docker self-hosting guide</a>.
                Reports can also export aggregated CSV (not individual transactions). One honest boundary: even when
                self-hosted, sign-in still relies on WorkOS AuthKit, which is an external service. Neither Tracky nor
                YNAB is a fully offline, server-free desktop tool.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 10 & 11. WHERE EACH FITS */}
        <Section id="tradeoffs">
          <SectionHead
            kicker="Honest trade-offs"
            title="Where YNAB is stronger, and where Tracky may fit"
            subtitle="A plain list of strengths on both sides — no scorecards."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="08" title="Where YNAB is stronger">
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Guides and support:</strong> YNAB publishes a guide to its Four Rules and advertises support
                  on its features page.
                </li>
                <li>
                  <strong>Bank import on the hosted service:</strong> direct import for select US, Canadian, UK, and EU
                  banks without running your own server.
                </li>
                <li>
                  <strong>iOS and Android apps with offline access:</strong> mobile apps alongside the web app, with
                  offline access advertised on its features page.
                </li>
                <li>
                  <strong>Sharing with up to six people:</strong> built into a single subscription without sharing one
                  login.
                </li>
                <li>
                  <strong>Loan planner:</strong> built-in loan calculator directly inside the product.
                </li>
                <li>
                  <strong>Age of Money and reports:</strong> YNAB’s Rule Four (&ldquo;age your money&rdquo;) plus
                  spending and net worth reports.
                </li>
                <li>
                  <strong>Public REST API:</strong> JSON API supporting personal access tokens and OAuth.
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="09" title="Where Tracky may fit">
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Open source (MIT) and self-hostable:</strong> inspect the code, fork it, or run it on your own
                  Docker host with product telemetry disabled in the self-hosted build.
                </li>
                <li>
                  <strong>€0 today with no subscription:</strong> hosted app and self-hosting available without a
                  checkout or subscription fee.
                </li>
                <li>
                  <strong>Dated Cash Flow calendar and Safe to spend:</strong> see how paydays, bills, subscriptions,
                  instalments, and card statements line up in date order against observed cash.
                </li>
                <li>
                  <strong>Yearly-cadence targets:</strong> annual bills recompute the monthly ask automatically from
                  what is already set aside and how many months remain.
                </li>
                <li>
                  <strong>Browser-side CSV import:</strong> bank exports are parsed in the browser with column mapping
                  and a Valid / Duplicate / Error preview before upload.
                </li>
                <li>
                  <strong>Bilingual English and Italian product:</strong> full UI and user documentation maintained in
                  both languages.
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 12. WHO SHOULD CHOOSE WHICH */}
        <Section id="which-should-you-choose" tone="parchment">
          <SectionHead
            kicker="Decision guide"
            title="Who should choose which?"
            subtitle="Match the tool to the habits you already rely on."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="10" title="Choose YNAB if…">
              <ul className="mka-b1-plain-list">
                <li>You want hosted direct bank import without maintaining your own server.</li>
                <li>You rely on iOS or Android apps, with offline access advertised on its features page.</li>
                <li>You want to share budgeting with up to six people under one subscription.</li>
                <li>You want YNAB’s loan calculator, Age of Money metric, guides, or public REST API.</li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="11" title="Choose Tracky if…">
              <ul className="mka-b1-plain-list">
                <li>You want MIT-licensed open-source code you can inspect or self-host with Docker.</li>
                <li>You prefer €0 today with no subscription and are happy with browser-side CSV import (or self-hosted Enable Banking).</li>
                <li>You want a dated Cash Flow calendar and Safe to spend alongside a zero-based Plan.</li>
                <li>You want an Italian- and English-language web app with yearly-cadence true-expense targets.</li>
              </ul>
            </B1ArticleEntry>

            <div className="mka-b1-prose">
              <p>
                <strong>If you already use YNAB and it works, keep it.</strong> A budget you open every week is worth
                more than switching tools for its own sake.
              </p>
              <p>
                If you want to look around Tracky first without creating an account, try the{' '}
                <a href={DEMO_URL}>no-signup demo</a> with sample euro data. If you ever decide to move transactions
                from YNAB to Tracky, export CSV from YNAB’s web app and import it through Tracky’s CSV mapper — there is
                no dedicated YNAB importer in Tracky. (If an official YNAB4 or nYNAB importer matters to you, read our{' '}
                <a href={VS_ACTUAL_ARTICLE_URL}>Tracky vs Actual Budget guide</a>, as Actual Budget documents built-in
                YNAB importers.)
              </p>
            </div>
          </div>
        </Section>

        {/* 13. FAQ */}
        <Section id="faq">
          <SectionHead
            kicker="FAQ"
            title="Common questions before choosing"
            subtitle="Short, factual answers on pricing, migration, bank sync, and how the two tools relate."
          />
          <B1ArticleFaqList items={trackyVsYnabArticleEnFaq} />
        </Section>

        {/* 14. SOURCES */}
        <Section id="sources" tone="parchment">
          <SectionHead kicker="Documentation" title="Sources" subtitle="Verified on 3 December 2026" />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="Y" title="YNAB official pages and support">
              <ul className="mka-b1-plain-list">
                <li>
                  <a href="https://www.ynab.com/pricing" target="_blank" rel="noopener noreferrer">
                    YNAB pricing, trial, sharing, currency, and bank import FAQ ↗
                  </a>
                </li>
                <li>
                  <a href="https://www.ynab.com/features" target="_blank" rel="noopener noreferrer">
                    YNAB features (offline access, goals, loan calculator, reports) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.ynab.com/whats-new/sneak-peek-the-new-way-to-assign"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    YNAB sneak peek: the new Assign Mode (18 Nov 2026) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.ynab.com/guide/stop-living-paycheck-to-paycheck"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    YNAB guide: the Four Rules (True Expenses, Age Your Money) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://support.ynab.com/en_us/how-to-export-plan-data-Sy_CouWA9"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    YNAB support: how to export plan data (CSV/TSV) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://support.ynab.com/en_us/the-ynab-app-SyP94gTjkx"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    YNAB support: web, iOS, and Android apps ↗
                  </a>
                </li>
                <li>
                  <a href="https://api.ynab.com/" target="_blank" rel="noopener noreferrer">
                    YNAB public REST API ↗
                  </a>
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="T" title="Tracky documentation and pages">
              <ul className="mka-b1-plain-list">
                <li>
                  <a href={PRICING_URL}>Tracky pricing (€0 today, reserved Pro tier)</a>
                </li>
                <li>
                  <a href={OPEN_SOURCE_URL}>Open-source Tracky and MIT license</a>
                </li>
                <li>
                  <a href={CASH_FLOW_URL}>Cash Flow calendar and Safe to spend</a>
                </li>
                <li>
                  <a href={ZERO_BASED_PLAN_URL}>Zero-based Plan, targets, and Auto-Assign</a>
                </li>
                <li>
                  <a href={FOR_COUPLES_URL}>For couples and families (single-user workspace)</a>
                </li>
                <li>
                  <a href={DOCKER_GUIDE_URL}>Self-host Tracky with Docker: a step-by-step guide</a>
                </li>
                <li>
                  <a href={VS_ACTUAL_ARTICLE_URL}>Tracky vs Actual Budget: which should you choose?</a>
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>
      </article>

      {/* OUTSIDE <article>: RELATED + FINAL CTA */}
      <RelatedLinksSection
        kicker="Read next"
        title="Explore the features, compare open-source options, or open the demo."
        items={[
          {
            kicker: 'Demo',
            title: 'Try the read-only demo',
            description: 'Explore Tracky with sample euro data — no sign-up and nothing saved.',
            href: '/demo',
            ctaLabel: 'Open the demo →',
          },
          {
            kicker: 'Feature',
            title: 'Zero-based Plan & targets',
            description: 'Ready to Assign, yearly true-expense targets, and six previewed Auto-Assign strategies.',
            href: '/features/zero-based-plan',
            ctaLabel: 'Explore the Plan →',
          },
          {
            kicker: 'Feature',
            title: 'Cash Flow calendar',
            description: 'Dated paydays, bills, subscriptions, and Safe to spend estimates.',
            href: '/features/cash-flow',
            ctaLabel: 'Explore Cash Flow →',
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
            title: 'Tracky vs Actual Budget: which should you choose?',
            description: 'Day-to-day comparison with Actual Budget, including YNAB importers and offline desktop apps.',
            href: '/blog/tracky-vs-actual-budget',
            ctaLabel: 'Read the article →',
          },
          {
            kicker: 'Comparison',
            title: 'Tracky vs. Actual Budget (matrix)',
            description: 'Quick side-by-side summary table of budgeting, imports, bank sync, and hosting.',
            href: '/vs-actual-budget',
            ctaLabel: 'View comparison →',
          },
          {
            kicker: 'Pricing',
            title: 'Pricing (€0 today)',
            description: 'What is included free on the hosted app and MIT self-host, with no checkout.',
            href: '/pricing',
            ctaLabel: 'Read Pricing →',
          },
          {
            kicker: 'Project',
            title: 'Open-source Tracky',
            description: 'MIT license, repository structure, and Docker self-hosting boundaries.',
            href: '/open-source',
            ctaLabel: 'Read Open Source →',
          },
        ]}
      />

      <FinalCta
        headline="Try the read-only demo or start free."
        meta="No-signup demo with sample euro data · €0 hosted app · MIT-licensed Docker self-host"
        primaryCta={<AuthCta auth={auth} locale="en" ctaLocation="marketing" variant="marigold" />}
        secondaryCta={
          <a className="mka-btn-outline-light" href="/demo">
            Try the demo →
          </a>
        }
      />
    </AtelierSite>
  );
}
