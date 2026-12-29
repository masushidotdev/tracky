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

const PUBLISH_DATE = '2026-12-10';
const MODIFIED_DATE = '2026-12-10';
const ARTICLE_PATH = '/blog/tracky-vs-firefly-iii';
const ARTICLE_TITLE = 'Tracky vs Firefly III: which should you choose?';

const DEMO_URL = `${SITE_ORIGIN}/demo`;
const PLAN_DEMO_URL = `${SITE_ORIGIN}/demo/plan`;
const PRICING_URL = `${SITE_ORIGIN}/pricing`;
const OPEN_SOURCE_URL = `${SITE_ORIGIN}/open-source`;
const CASH_FLOW_URL = `${SITE_ORIGIN}/features/cash-flow`;
const ZERO_BASED_PLAN_URL = `${SITE_ORIGIN}/features/zero-based-plan`;
const ZERO_BASED_GUIDE_URL = `${SITE_ORIGIN}/guides/zero-based-budgeting`;
const FOR_COUPLES_URL = `${SITE_ORIGIN}/for-couples-and-families`;
const DOCKER_GUIDE_URL = `${SITE_ORIGIN}/blog/self-hosting-tracky-docker`;
const VS_YNAB_ARTICLE_URL = `${SITE_ORIGIN}/blog/tracky-vs-ynab`;
const VS_ACTUAL_ARTICLE_URL = `${SITE_ORIGIN}/blog/tracky-vs-actual-budget`;

const FIREFLY_DEMO_DOC_URL = 'https://docs.firefly-iii.org/explanation/firefly-iii/about/demo/';

export const trackyVsFireflyIiiArticleEnFaq: Array<FaqItem> = [
  {
    q: 'Does Firefly III support zero-based budgeting?',
    a: 'No. Firefly III’s documentation states that it will not support YNAB-style zero-based budgeting because it is built on a different model. You decide at the start of the month what you want to spend, set budgets around that amount, and separate income from budgeting and spending; you do not need to budget every unit of money down to zero.',
  },
  {
    q: 'Is there a hosted Firefly III?',
    a: 'No. Firefly III’s FAQ states that there is no cloud version — it is self-hosted and you install it yourself. There is an official public demo website with a demo login so you can try the interface before installing.',
  },
  {
    q: 'What licence does Firefly III use?',
    a: 'Firefly III is licensed under the GNU AGPLv3, a copyleft licence under which modifications must also be released under AGPLv3, including when running a modified version on a web server. Tracky is licensed under the permissive MIT licence.',
  },
  {
    q: 'Can I move from Firefly III to Tracky?',
    a: 'There is no dedicated Firefly III importer in Tracky. You can export transactions from Firefly III as CSV from its /export page and import that file into Tracky using Tracky’s browser-side CSV importer with column mapping.',
  },
  {
    q: 'Does Firefly III handle multiple currencies?',
    a: 'Yes. Each asset account in Firefly III has one main currency, transactions can carry a foreign amount, and optional exchange rates (disabled by default) can show amounts in your primary currency. Tracky keeps one currency per Plan with no silent conversion.',
  },
];

export const Route = createFileRoute('/blog/tracky-vs-firefly-iii')({
  loader: loadMarketingAuth,
  head: () => {
    const description =
      'Maintainer guide comparing Tracky and Firefly III on zero-based budgeting, cash flow, currencies, imports, self-hosting, and licences.';
    const url = `${SITE_ORIGIN}${ARTICLE_PATH}`;
    const image = ogImageFor('blog-tracky-vs-firefly-iii');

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
        faqJsonLd(trackyVsFireflyIiiArticleEnFaq.map((entry) => ({ question: entry.q, answer: entry.a }))),
        breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' },
          { name: ARTICLE_TITLE, path: ARTICLE_PATH },
        ]),
      ],
    });
  },
  component: TrackyVsFireflyIiiEn,
});

function TrackyVsFireflyIiiEn() {
  const auth = Route.useLoaderData();
  return <TrackyVsFireflyIiiEnView auth={auth} />;
}

export function TrackyVsFireflyIiiEnView({ auth }: { auth: MarketingAuth }) {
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
                <Chip tone="marigold">Self-hosted</Chip>
                <time className="mka-stamp" dateTime={PUBLISH_DATE}>
                  10 Dec 2026
                </time>
              </ChipRow>

              <h1 className="mka-hero-headline">
                Tracky vs Firefly III: <span className="mka-accent-ink">which should you choose?</span>
              </h1>

              <p className="mka-hero-dek">
                Both are free, open-source, self-hostable personal finance apps. They start from different ideas of
                budgeting, and they make very different trade-offs on currencies, forecasting, hosting, and licences.
              </p>

              <aside aria-label="Quick links" className="mka-hero-actions">
                <a className="mka-btn-primary mka-btn-primary--lg" href={PLAN_DEMO_URL}>
                  Try the Plan demo →
                </a>
                <a className="mka-btn-secondary" href={DEMO_URL}>
                  Try the dashboard demo →
                </a>
              </aside>
            </div>
          </div>
        </header>

        {/* 1. START HERE */}
        <Section id="start-here" tone="parchment">
          <SectionHead
            kicker="Start here"
            title="Disclosure, sources, and why these two tools diverge"
            subtitle="Open source and self-hostable on both sides, built around different mental models."
          />

          <div className="mka-b1-prose">
            <p>
              I maintain Tracky. I wrote this guide to help people comparing open-source personal finance tools make a
              grounded choice, not to pretend Tracky beats Firefly III everywhere. Firefly III is a
              self-hosted finance manager and wins clearly on multi-currency, its separate Data Importer, its API and
              third-party ecosystem, and local login.
            </p>
            <p>
              Both Tracky and Firefly III are free, open-source, self-hostable personal finance apps, yet they are built
              around different ideas of what budgeting means. That difference shapes everything from how you assign
              money to whether you run a cron container or look at a dated cash-flow calendar.
            </p>
            <p>
              Every fact about Firefly III in this post comes from its official website, documentation, and GitHub
              releases (latest stable release v6.7.15, published 1 December 2026), verified on{' '}
              <strong>10 December 2026</strong>.
            </p>
          </div>
        </Section>

        {/* 2, 3, 4. BUDGETING, LOOKING AHEAD, CURRENCIES & ACCOUNTING */}
        <Section id="budgeting-and-model">
          <SectionHead
            kicker="Core model"
            title="Budgeting philosophy, looking ahead, and currencies"
            subtitle="The biggest difference is not a feature checklist — it is how each app asks you to think about money."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="01" title="Two ideas of budgeting">
              <p>
                <strong>Firefly III’s</strong> own documentation (&ldquo;What Firefly III isn’t&rdquo;) states plainly
                that it will not support &ldquo;YNAB-style zero based budgeting&rdquo; because it is fundamentally
                different. Its approach is to decide at the start of the month what you want to spend, set a few monthly
                budgets around that amount, and put income on savings. You do not need to budget all the way to zero,
                and income is separated from budgeting and spending — you cannot assign income to a budget to
                automatically increase its amount.
              </p>
              <p>
                In Firefly III, budgets link withdrawals only and act as spending limits over a period (daily, weekly,
                monthly, quarterly, every half year, or yearly). A budget amount needs to be set each period;
                auto-budgets and budgets that grow require a working cron job. Savings goals live in{' '}
                <em>piggy banks</em>, which divide money on a single asset account — money in piggy banks is not
                subtracted from your total account balance.
              </p>
              <p>
                <strong>Tracky</strong> is built on{' '}
                <a href={ZERO_BASED_GUIDE_URL}>zero-based assignment</a>. On the{' '}
                <a href={ZERO_BASED_PLAN_URL}>Plan</a> grid, every bucket shows <em>Assigned</em>, <em>Activity</em>,
                and <em>Available</em>, funded from observed cash balances until <em>Ready to Assign</em> reaches zero.
                Buckets support <em>Weekly</em>, <em>Monthly</em>, <em>Yearly</em>, and <em>Custom</em> targets, and{' '}
                <em>Auto-Assign</em> offers six strategies — <em>Underfunded</em>, <em>Assigned last month</em>,{' '}
                <em>Spent last month</em>, <em>Average assigned</em>, <em>Reset assigned</em>, and{' '}
                <em>Reset available</em> — always showing a full preview before you confirm.
              </p>
              <p>
                To try zero-based assignment in Tracky before creating an account, open the{' '}
                <a href={PLAN_DEMO_URL}>interactive zero-based Plan demo</a> (sample euro data, no sign-up).
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="02" title="Looking ahead">
              <p>
                <strong>Firefly III’s</strong> &ldquo;What Firefly III isn’t&rdquo; page is explicit: it will not
                support prediction, forecasting, or financial planning. It does include <em>subscriptions</em> — records
                of expected recurring bills with minimum and maximum expected amounts and an expected date, used to
                estimate what you should expect to spend (subscriptions do not automatically update budgets) — alongside
                recurring transactions.
              </p>
              <p>
                <strong>Tracky</strong> pairs its Plan with a dated <a href={CASH_FLOW_URL}>Cash Flow calendar</a> and a{' '}
                <em>Safe to spend</em> figure on the dashboard. Paydays, planned bills, active subscriptions,
                instalments, and credit card statements sit in date order against your observed cash so you can spot a
                projected shortfall early. Treat it as a planning estimate built from your recorded items, never a
                guarantee.
              </p>
              <p>
                You can inspect the dashboard, Safe to spend breakdown, and upcoming items in the{' '}
                <a href={DEMO_URL}>read-only dashboard demo</a> (sample euro data, no sign-up).
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="03" title="Currencies and accounting">
              <p>
                <strong>Firefly III wins on multi-currency.</strong> It describes itself as a double-entry bookkeeping
                system with transactions in multiple currencies and built-in tracking for liabilities such as loans and
                mortgages. Each asset account has one main currency, transactions can carry a foreign amount, and
                optional exchange rates (disabled by default — Firefly III will not download exchange rates from the web
                unless you allow it) can display amounts in your primary currency.
              </p>
              <p>
                <strong>Tracky</strong> keeps one currency per Plan with no silent conversion, and groups dashboard
                totals and reports by currency. It tracks accounts, credit cards, loans, and instalments, but it is not
                double-entry accounting software. If your accounts regularly cross currencies and you want combined
                multi-currency views, Firefly III is the stronger choice.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 5, 6, 7, 8, 9. IMPORTS, RUNNING IT, LICENCES, ECOSYSTEM, DATA */}
        <Section id="operations-and-ownership" tone="parchment">
          <SectionHead
            kicker="Operations & ownership"
            title="Imports, rules, self-hosting, licences, and your data"
            subtitle="Practical trade-offs once you run the software week after week."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="04" title="Getting transactions in and rules">
              <p>
                <strong>Firefly III</strong> uses the <em>Firefly III Data Importer</em>, a separate tool with its own
                installation. It imports CSV and CAMT.05x files and can download transactions from third-party data
                providers (including Enable Banking and SimpleFIN). Firefly III also advertises an advanced rule engine
                on its homepage as a central feature for rule-based transaction handling.
              </p>
              <p>
                <strong>Tracky</strong> includes browser-side CSV import directly in the app: your file is parsed
                locally in the browser with guided column mapping and a <em>Valid / Duplicate / Error</em> preview
                before valid rows are saved. Tracky’s categorization rules are simpler category rules in Settings: they
                match merchant or description using <em>contains</em>, <em>equals</em>, or <em>starts with</em>, and can
                add up to 10 tags or hide matching rows from Reports. PSD2 bank sync (Enable Banking) is off on the
                hosted app and only works on a configured self-hosted instance with your own credentials.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="05" title="Running it and signing in">
              <p>
                <strong>Firefly III</strong> is self-hosted only: its FAQ states there is no cloud version and that it
                is geared towards tech-savvy users who install it themselves. A Docker image is available, and the
                default Docker Compose file includes a MariaDB (<code>mariadb:lts</code>) database container and a cron
                container (a working cron job is required for auto-budgets, recurring transactions, subscription
                warnings, and exchange-rate info). It runs completely self-hosted and isolated — contacting external
                servers only when you explicitly enable features that do — with its own local email/password login and
                2FA. To test it before installing, Firefly III offers an{' '}
                <a href={FIREFLY_DEMO_DOC_URL} target="_blank" rel="noopener noreferrer">
                  official public demo website ↗
                </a>{' '}
                with a demo login.
              </p>
              <p>
                <strong>Tracky</strong> offers a hosted app at trytracky.app at <strong>€0 today</strong> (see{' '}
                <a href={PRICING_URL}>Pricing</a>) so you can start without running a server, or you can self-host with
                Docker Compose and a self-hosted Convex backend backed by a SQLite volume (see the{' '}
                <a href={DOCKER_GUIDE_URL}>Docker self-hosting guide</a>). One honest boundary: even when self-hosted,
                Tracky relies on WorkOS AuthKit — an external identity service — for sign-in. Product telemetry is
                disabled in the self-hosted build.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="06" title="Licences">
              <p>
                <strong>Firefly III</strong> is released under the <strong>GNU AGPLv3</strong>, a copyleft licence: if
                you modify it and distribute it — or run a modified version on a web server — you must make the modified
                source code available to users under AGPLv3.
              </p>
              <p>
                <strong>Tracky</strong> is released under the <strong>MIT licence</strong> (see{' '}
                <a href={OPEN_SOURCE_URL}>Open source</a>), a permissive licence that allows use, modification, and
                redistribution with the copyright and licence notice intact. This is a factual summary of the two
                licences, not legal advice.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="07" title="Users, sharing, mobile, and ecosystem">
              <p>
                <strong>Firefly III</strong> supports multiple users on one installation, with each user strictly
                separated in their own administration. Sharing a single administration with another person is not
                supported yet (the docs note that a better way is work in progress). There is no desktop app — it is all
                web based — and no official mobile app, though its documentation lists community mobile apps built on
                its API, including Waterfly III and Photuris III for Android and Abacus and FireFlow for iPhone. It
                exposes an expansive JSON REST API and webhooks, and has a broad community ecosystem including a Home
                Assistant integration and MCP servers.
              </p>
              <p>
                <strong>Tracky</strong> is currently a <a href={FOR_COUPLES_URL}>single-user workspace</a> with no
                separate multi-user logins, and it is a web app only (accessed via the browser on phones). You can
                download a version 3 JSON export of your records from Settings.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="08" title="Data and export">
              <p>
                <strong>Firefly III</strong> lets you export transactions to CSV from <code>/export</code>, and its
                command-line interface can export accounts, budgets, categories, tags, recurring transactions, rules,
                subscriptions, and piggy banks. Its documentation warns not to use export as a backup — back up the
                database instead.
              </p>
              <p>
                <strong>Tracky</strong> offers a version 3 JSON data export from Settings (covering accounts,
                transactions, categories, rules, plans, targets, subscriptions, planned items, money boxes, credit
                facilities, and settings), and Reports can export aggregated CSV totals per currency (not individual
                transactions). On a Docker self-host, back up the <code>convex-data</code> SQLite volume alongside your{' '}
                <code>.env</code> secrets.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 10 & 11. WHERE EACH IS STRONGER / FITS */}
        <Section id="tradeoffs">
          <SectionHead
            kicker="Honest trade-offs"
            title="Where Firefly III is stronger, and where Tracky may fit"
            subtitle="Clear strengths on each side so you can weigh what matters to you."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="09" title="Where Firefly III is stronger">
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Multi-currency with optional exchange-rate conversion:</strong> foreign-currency transactions
                  and optional exchange rates to view amounts in your primary currency.
                </li>
                <li>
                  <strong>Separate Data Importer:</strong> imports CSV and CAMT.05x files and downloads from third-party
                  data providers such as Enable Banking and SimpleFIN.
                </li>
                <li>
                  <strong>Rule engine:</strong> rule-based transaction handling built in as a central feature.
                </li>
                <li>
                  <strong>JSON REST API, webhooks, and third-party ecosystem:</strong> community mobile apps (Waterfly
                  III, Photuris III, Abacus, FireFlow), Home Assistant integration, and MCP servers.
                </li>
                <li>
                  <strong>Multiple separate users on one install:</strong> each user has their own isolated
                  administration on the same server.
                </li>
                <li>
                  <strong>Local login with 2FA:</strong> self-contained authentication with no external identity
                  service required.
                </li>
                <li>
                  <strong>Its own documentation and support channels:</strong> extensive docs and community channels
                  such as GitHub Discussions.
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="10" title="Where Tracky may fit">
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Zero-based assignment:</strong> <em>Ready to Assign</em>, bucket targets, and previewed{' '}
                  <em>Auto-Assign</em> across six strategies.
                </li>
                <li>
                  <strong>Dated Cash Flow calendar and Safe to spend:</strong> paydays, bills, subscriptions,
                  instalments, and card statements laid out in date order against observed cash.
                </li>
                <li>
                  <strong>Hosted app at €0 today:</strong> start immediately without provisioning or maintaining a
                  server.
                </li>
                <li>
                  <strong>MIT licence:</strong> permissive open-source licence for reading, modifying, or self-hosting
                  the codebase.
                </li>
                <li>
                  <strong>Bilingual EN/IT product and docs:</strong> interface and user documentation maintained in both
                  English and Italian.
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
            subtitle="Pick the model and operational setup you will actually stick with."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="11" title="Choose Firefly III if…">
              <ul className="mka-b1-plain-list">
                <li>
                  You want the double-entry model Firefly III describes, multi-currency accounts, and optional exchange-rate conversion.
                </li>
                <li>
                  You prefer spending-limit budgets and piggy banks over assigning every euro down to zero.
                </li>
                <li>
                  You want a completely isolated self-host with local login, 2FA, and multiple separate user
                  administrations.
                </li>
                <li>
                  You rely on a JSON REST API, webhooks, CAMT.05x imports, Home Assistant, or third-party mobile apps.
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="12" title="Choose Tracky if…">
              <ul className="mka-b1-plain-list">
                <li>
                  You want zero-based assignment with <em>Ready to Assign</em>, targets, and previewed{' '}
                  <em>Auto-Assign</em>.
                </li>
                <li>
                  You want a dated Cash Flow calendar and <em>Safe to spend</em> estimate alongside your budget.
                </li>
                <li>
                  You want to start on a hosted app at €0 today without running your own server (with MIT Docker
                  self-hosting as an option).
                </li>
                <li>
                  You want an MIT-licensed codebase and a product and documentation maintained in both English and
                  Italian.
                </li>
              </ul>
            </B1ArticleEntry>

            <div className="mka-b1-prose">
              <p>
                <strong>If you already use Firefly III and it works for you, keep it.</strong> A finance tool you keep
                up to date every week beats migrating for the sake of trying something new.
              </p>
              <p>
                If you are still deciding, both projects let you explore before committing: Firefly III runs an{' '}
                <a href={FIREFLY_DEMO_DOC_URL} target="_blank" rel="noopener noreferrer">
                  official public demo website ↗
                </a>, and Tracky offers a <a href={DEMO_URL}>no-signup dashboard demo</a> and an{' '}
                <a href={PLAN_DEMO_URL}>interactive zero-based Plan demo</a> with sample euro data. If you ever move transactions from
                Firefly III to Tracky, export CSV from Firefly III and import it with Tracky’s CSV column mapper —
                there is no dedicated Firefly III importer in Tracky.
              </p>
            </div>
          </div>
        </Section>

        {/* 13. FAQ */}
        <Section id="faq">
          <SectionHead
            kicker="FAQ"
            title="Common questions before choosing"
            subtitle="Short, factual answers on zero-based budgeting, hosting, licences, migration, and currencies."
          />
          <B1ArticleFaqList items={trackyVsFireflyIiiArticleEnFaq} />
        </Section>

        {/* 14. SOURCES */}
        <Section id="sources" tone="parchment">
          <SectionHead kicker="Documentation" title="Sources" subtitle="Verified on 10 December 2026" />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="F" title="Firefly III official website, documentation, and releases">
              <ul className="mka-b1-plain-list">
                <li>
                  <a href="https://www.firefly-iii.org/" target="_blank" rel="noopener noreferrer">
                    Firefly III website ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/firefly-iii/about/introduction/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Firefly III introduction (self-hosted, Docker, 2FA, liabilities) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/more-information/what-its-not/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    What Firefly III isn’t (zero-based budgeting, forecasting, sharing) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/financial-concepts/budgets/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Firefly III budgets concept ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/how-to/firefly-iii/finances/budgets/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    How to manage budgets in Firefly III ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/financial-concepts/piggy-banks/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Firefly III piggy banks ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/financial-concepts/subscriptions/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Firefly III subscriptions ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/how-to/firefly-iii/features/currencies/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Firefly III currencies ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/financial-concepts/exchange-rates/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Firefly III exchange rates ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/data-importer/introduction/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Firefly III Data Importer introduction ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/tutorials/data-importer/data-providers/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Firefly III Data Importer data providers (Enable Banking, SimpleFIN) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/tutorials/firefly-iii/exporting-data/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Exporting data from Firefly III ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/how-to/firefly-iii/advanced/cron/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Firefly III cron jobs and Docker Compose ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/references/faq/firefly-iii/general/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Firefly III general FAQ (multi-user, no cloud version, zero-sum) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/references/firefly-iii/third-parties/apps/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Firefly III third-party apps (mobile apps, Home Assistant, MCP servers) ↗
                  </a>
                </li>
                <li>
                  <a href={FIREFLY_DEMO_DOC_URL} target="_blank" rel="noopener noreferrer">
                    Firefly III official demo website ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/more-information/license/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Firefly III licence (GNU AGPLv3) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/firefly-iii/firefly-iii/releases"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Firefly III GitHub releases (latest stable v6.7.15, 1 Dec 2026) ↗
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
                  <a href={ZERO_BASED_GUIDE_URL}>Zero-based budgeting guide</a>
                </li>
                <li>
                  <a href={FOR_COUPLES_URL}>For couples and families (single-user workspace)</a>
                </li>
                <li>
                  <a href={DOCKER_GUIDE_URL}>Self-host Tracky with Docker: a step-by-step guide</a>
                </li>
                <li>
                  <a href={VS_YNAB_ARTICLE_URL}>Tracky vs YNAB: which should you choose?</a>
                </li>
                <li>
                  <a href={VS_ACTUAL_ARTICLE_URL}>Tracky vs Actual Budget: which should you choose?</a>
                </li>
                <li>
                  <a href={PLAN_DEMO_URL}>Interactive zero-based Plan demo (sample euro data, no sign-up)</a>
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>
      </article>

      {/* OUTSIDE <article>: RELATED + FINAL CTA */}
      <RelatedLinksSection
        kicker="Read next"
        title="Try the Plan demo, compare other budgeters, or read the self-hosting guide."
        items={[
          {
            kicker: 'Demo',
            title: 'Try the interactive zero-based Plan demo',
            description: 'Edit zero-based buckets and Ready to Assign with sample euro data in your browser — no sign-up.',
            href: '/demo/plan',
            ctaLabel: 'Open the Plan demo →',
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
            title: 'Tracky vs YNAB: which should you choose?',
            description: 'Zero-based assignment, true expenses, cash flow, bank sync, pricing, and ownership compared.',
            href: '/blog/tracky-vs-ynab',
            ctaLabel: 'Read the article →',
          },
          {
            kicker: 'Article',
            title: 'Tracky vs Actual Budget: which should you choose?',
            description: 'Two MIT-licensed zero-based budgeters compared on workflow, desktop apps, and self-hosting.',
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
            kicker: 'Guide',
            title: 'Zero-based budgeting guide',
            description: 'How assigning existing cash down to zero works in practice, step by step.',
            href: '/guides/zero-based-budgeting',
            ctaLabel: 'Read the guide →',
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
            kicker: 'Guide',
            title: 'Self-host Tracky with Docker',
            description: 'Docker Compose setup, WorkOS configuration, backups, and telemetry flags.',
            href: '/blog/self-hosting-tracky-docker',
            ctaLabel: 'Read Docker guide →',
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
        headline="Try the interactive zero-based Plan demo or start free."
        meta="No-signup demo with sample euro data · €0 hosted app · MIT-licensed Docker self-host"
        primaryCta={<AuthCta auth={auth} locale="en" ctaLocation="marketing" variant="marigold" />}
        secondaryCta={
          <a className="mka-btn-outline-light" href="/demo/plan">
            Try the Plan demo →
          </a>
        }
      />
    </AtelierSite>
  );
}
