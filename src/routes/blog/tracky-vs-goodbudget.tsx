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

const PUBLISH_DATE = '2026-12-29';
const MODIFIED_DATE = '2026-12-29';
const ARTICLE_PATH = '/blog/tracky-vs-goodbudget';
const ARTICLE_TITLE = 'Tracky vs Goodbudget: which should you choose?';

const DEMO_URL = `${SITE_ORIGIN}/demo`;
const PLAN_DEMO_URL = `${SITE_ORIGIN}/demo/plan`;
const CASH_FLOW_DEMO_URL = `${SITE_ORIGIN}/demo/cash-flow`;
const PRICING_URL = `${SITE_ORIGIN}/pricing`;
const OPEN_SOURCE_URL = `${SITE_ORIGIN}/open-source`;
const CASH_FLOW_URL = `${SITE_ORIGIN}/features/cash-flow`;
const ZERO_BASED_PLAN_URL = `${SITE_ORIGIN}/features/zero-based-plan`;
const BANK_CONNECTIONS_URL = `${SITE_ORIGIN}/features/bank-connections`;
const ZERO_BASED_GUIDE_URL = `${SITE_ORIGIN}/guides/zero-based-budgeting`;
const FOR_COUPLES_URL = `${SITE_ORIGIN}/for-couples-and-families`;
const DOCKER_GUIDE_URL = `${SITE_ORIGIN}/blog/self-hosting-tracky-docker`;
const VS_YNAB_ARTICLE_URL = `${SITE_ORIGIN}/blog/tracky-vs-ynab`;
const VS_ACTUAL_ARTICLE_URL = `${SITE_ORIGIN}/blog/tracky-vs-actual-budget`;
const VS_FIREFLY_ARTICLE_URL = `${SITE_ORIGIN}/blog/tracky-vs-firefly-iii`;
const CSV_ARTICLE_URL = `${SITE_ORIGIN}/blog/import-bank-csv-without-duplicates`;
const MCP_ARTICLE_URL = `${SITE_ORIGIN}/blog/connect-ai-assistant-mcp`;

const GOODBUDGET_HOME_URL = 'https://goodbudget.com/';
const GOODBUDGET_SIGNUP_URL = 'https://goodbudget.com/signup/';
const GOODBUDGET_WHAT_YOU_GET_URL = 'https://goodbudget.com/what-you-get/';
const GOODBUDGET_IMPORT_URL = 'https://goodbudget.com/help/using-accounts/import/';
const GOODBUDGET_BANK_SYNC_URL = 'https://goodbudget.com/help/automatic-bank-sync/';
const GOODBUDGET_WHICH_BANKS_URL =
  'https://goodbudget.com/help/automatic-bank-sync/which-banks-can-i-link-to-my-accounts/';
const GOODBUDGET_SHARE_URL = 'https://goodbudget.com/help/mobile-apps/share-budget-w-partner/';
const GOODBUDGET_MOBILE_URL = 'https://goodbudget.com/help/mobile-apps/';
const GOODBUDGET_GOALS_URL = 'https://goodbudget.com/help/budgeting-with-goodbudget/goals-and-annuals/';
const GOODBUDGET_SCHEDULED_URL = 'https://goodbudget.com/help/customize-your-goodbudget/scheduled-not-posting/';
const GOODBUDGET_DEBT_URL = 'https://goodbudget.com/help/tackling-debt/starting-with-debt/';
const GOODBUDGET_CURRENCY_URL =
  'https://goodbudget.com/help/budgeting-with-goodbudget/how-can-i-select-a-currency/';

export const trackyVsGoodbudgetArticleEnFaq: Array<FaqItem> = [
  {
    q: 'Is Goodbudget free?',
    a: 'Goodbudget has a Free plan at $0 with limits: 10 regular envelopes, 10 more envelopes, 1 account, 2 mobile devices, 1 year of history, Debt tracking, and community support. Goodbudget Premium costs $10/month or $80/year; it makes regular and more envelopes and accounts unlimited, allows up to 5 mobile devices and 7 years of history, and adds automatic bank sync for US banks and email support. Tracky costs €0 today on both the hosted app and MIT self-host, with no checkout.',
  },
  {
    q: 'Does Goodbudget have mobile apps?',
    a: 'Yes. Goodbudget offers native iPhone and Android apps that sync your household budget across mobile devices and the web. Tracky is a web app only, accessed through the browser on phones.',
  },
  {
    q: 'Does Goodbudget sync with European banks?',
    a: 'No. Goodbudget’s automatic bank sync uses Plaid on the Premium plan and supports banks in the United States only. Manual QFX, OFX, and CSV import is available regardless of where you live. Tracky supports European PSD2 bank sync via Enable Banking only on a configured self-hosted instance with your own credentials, while manual accounts and CSV import work everywhere.',
  },
  {
    q: 'Can I self-host Goodbudget?',
    a: 'Goodbudget is a hosted service; its site and help centre describe the web app and mobile apps, not a self-hosted version. Tracky is licensed under the MIT licence and can be self-hosted with Docker Compose, though sign-in still relies on external WorkOS AuthKit.',
  },
  {
    q: 'Can I move from Goodbudget to Tracky?',
    a: 'There is no dedicated Goodbudget importer in Tracky. Export your transaction history from Goodbudget as CSV, then in Tracky pick the destination manual account, map the columns, and check the Valid / Duplicate / Error preview before saving. See Tracky’s CSV import guide for the full walkthrough.',
    aNode: (
      <>
        There is no dedicated Goodbudget importer in Tracky. Export your transaction history from Goodbudget as CSV,
        then in Tracky pick the destination manual account, map the columns, and check the{' '}
        <em>Valid / Duplicate / Error</em> preview before saving. See{' '}
        <a href={CSV_ARTICLE_URL}>Tracky’s CSV import guide</a> for the full walkthrough.
      </>
    ),
  },
];

export const Route = createFileRoute('/blog/tracky-vs-goodbudget')({
  loader: loadMarketingAuth,
  head: () => {
    const description =
      'Maintainer guide comparing Tracky and Goodbudget on envelope budgeting, price, bank sync, mobile apps, sharing, cash flow, and self-hosting.';
    const url = `${SITE_ORIGIN}${ARTICLE_PATH}`;
    const image = ogImageFor('blog-tracky-vs-goodbudget');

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
        faqJsonLd(trackyVsGoodbudgetArticleEnFaq.map((entry) => ({ question: entry.q, answer: entry.a }))),
        breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' },
          { name: ARTICLE_TITLE, path: ARTICLE_PATH },
        ]),
      ],
    });
  },
  component: TrackyVsGoodbudgetEn,
});

function TrackyVsGoodbudgetEn() {
  const auth = Route.useLoaderData();
  return <TrackyVsGoodbudgetEnView auth={auth} />;
}

export function TrackyVsGoodbudgetEnView({ auth }: { auth: MarketingAuth }) {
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
                <Chip tone="cobalt">Envelope budgeting</Chip>
                <time className="mka-stamp" dateTime={PUBLISH_DATE}>
                  29 Dec 2026
                </time>
              </ChipRow>

              <h1 className="mka-hero-headline">
                Tracky vs Goodbudget: <span className="mka-accent-ink">which should you choose?</span>
              </h1>

              <p className="mka-hero-dek">
                Both apps are built around the envelope idea: Goodbudget calls them envelopes, while Tracky’s zero-based
                Plan uses buckets. They differ sharply on phone apps, household sharing, bank sync, cash-flow
                forecasting, and self-hosting.
              </p>

              <aside aria-label="Quick links" className="mka-hero-actions">
                <a className="mka-btn-primary mka-btn-primary--lg" href={PLAN_DEMO_URL}>
                  Try the Plan demo →
                </a>
                <a className="mka-btn-secondary" href={CASH_FLOW_DEMO_URL}>
                  Try the Cash Flow demo →
                </a>
              </aside>
            </div>
          </div>
        </header>

        {/* 1. INTRO & SHORT VERDICT */}
        <Section id="start-here" tone="parchment">
          <SectionHead
            kicker="Start here"
            title="Disclosure, short verdict, and sources"
            subtitle="Two envelope-style tools built for different priorities."
          />

          <div className="mka-b1-prose">
            <p>
              I maintain Tracky. Both Goodbudget and Tracky start from the same core habit: set aside money into
              envelopes — or buckets, in Tracky’s zero-based Plan — before you spend it. I wrote this guide to give a
              plain comparison, not to pretend Tracky beats Goodbudget on every front.
            </p>
            <p>
              <strong>Short verdict:</strong> Goodbudget is the better pick if you want native iPhone and Android apps,
              sharing a household budget with a partner on their own phone, or a straightforward hosted envelope app
              with a free tier. Tracky fits if you want a zero-based Plan you can inspect and self-host under the MIT
              licence, a dated cash-flow forecast, European PSD2 bank sync on your own instance, or a way to try the
              interface through no-signup demos first.
            </p>
            <p>
              Every fact about Goodbudget in this post comes from Goodbudget’s official website and help centre,
              verified on <strong>29 December 2026</strong>.
            </p>
          </div>
        </Section>

        {/* 2, 3, 4, 5. METHOD, PRICE, IMPORTS & BANK SYNC, LOOKING AHEAD */}
        <Section id="method-price-and-workflow">
          <SectionHead
            kicker="Core workflow"
            title="Budgeting method, pricing, bank sync, and looking ahead"
            subtitle="Similar budgeting roots, different answers on billing, bank feeds, and dated commitments."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="01" title="Budgeting method">
              <p>
                <strong>Goodbudget</strong> is built directly on the envelope budgeting system. You create envelopes for
                your spending categories and set aside money up front. Alongside regular envelopes, Goodbudget includes{' '}
                <em>Annual Envelopes</em> (yearly, with an amount and due date) and <em>Goal Envelopes</em> (one-time,
                with an amount and due date) to save toward big or irregular expenses.
              </p>
              <p>
                <strong>Tracky</strong> uses a <a href={ZERO_BASED_GUIDE_URL}>zero-based budgeting</a> workflow on the{' '}
                <a href={ZERO_BASED_PLAN_URL}>Plan</a> grid. Every bucket shows <em>Assigned</em>, <em>Activity</em>,
                and <em>Available</em>. You fund buckets from observed cash until <em>Ready to Assign</em> reaches zero,
                and any positive <em>Available</em> balance carries forward into the next month. Buckets support{' '}
                <em>Weekly</em>, <em>Monthly</em>, <em>Yearly</em>, and <em>Custom</em> targets, and{' '}
                <em>Auto-Assign</em> offers six strategies — <em>Underfunded</em>, <em>Assigned last month</em>,{' '}
                <em>Spent last month</em>, <em>Average assigned</em>, <em>Reset assigned</em>, and{' '}
                <em>Reset available</em> — with a full preview before you confirm.
              </p>
              <p>
                These two methods are close cousins. Neither method is inherently superior — it comes down to whether
                you prefer Goodbudget’s classic envelope structure or Tracky’s zero-based Plan grid and targets.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="02" title="Price">
              <p>
                <strong>Goodbudget</strong> offers a Free plan at <strong>$0</strong> that includes 10 regular
                envelopes, 10 more envelopes (for savings and goals), 1 account, 2 mobile devices, 1 year of history,
                Debt tracking, and community support. For a small, straightforward setup, Goodbudget’s free tier is
                genuinely useful.
              </p>
              <p>
                <strong>Goodbudget Premium</strong> costs <strong>$10/month</strong> or <strong>$80/year</strong>. It is
                the paid path when you want automatic bank sync (for United States banks), unlimited regular and more
                envelopes, unlimited accounts, up to 5 mobile devices, 7 years of history, Debt tracking, and email
                support.
              </p>
              <p>
                <strong>Tracky</strong> costs <strong>€0 today</strong> on both the hosted app at trytracky.app and the
                MIT-licensed self-host, with no credit card and no checkout (see <a href={PRICING_URL}>Pricing</a>). A
                Pro tier is reserved in the codebase (scoped for a higher daily AI Analyst allowance, multiple Plans,
                and long-term Forecast scenarios), but it is not for sale today.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="03" title="Getting transactions in and bank sync">
              <p>
                <strong>Goodbudget</strong> supports manual file import in <strong>QFX</strong> (Quicken),{' '}
                <strong>OFX</strong> (MS Money), and <strong>CSV</strong> (noted for advanced users) into Checking,
                Savings, Cash, and Credit Card accounts. During import, you can create new transactions or match rows to
                existing ones, with match review colour-coded in green (exact match), yellow (best-guess), and grey
                (unmatched). On the Premium plan, automatic bank sync connects through <strong>Plaid</strong> for{' '}
                <strong>United States banks only</strong> (checking, savings, and credit cards — not investments,
                crypto, or debts/loans), with new transactions usually appearing 1–3 days after purchase.
              </p>
              <p>
                <strong>Tracky</strong> includes{' '}
                <a href={CSV_ARTICLE_URL}>browser-side CSV import</a> directly in the app: your file is parsed locally
                in the browser with guided column mapping and a <em>Valid / Duplicate / Error</em> preview before valid
                rows are saved, plus duplicate detection and undoable batches. European PSD2 bank sync via{' '}
                <a href={BANK_CONNECTIONS_URL}>Enable Banking</a> is disabled on the hosted app and works only on a
                configured self-hosted instance where you bring your own Enable Banking app ID, PEM private key, and
                HTTPS callback URL.
              </p>
              <p>
                To be fair on both sides: for US users who want hosted automatic sync without running a server,
                Goodbudget Premium offers it out of the box. For European banks, Goodbudget’s automatic sync is not
                available, while Tracky offers PSD2 sync only when you self-host.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="04" title="Looking ahead">
              <p>
                <strong>Goodbudget</strong> lets you set up scheduled transactions (which post between midnight and 3 AM
                your local time) and save toward future irregular expenses with Annual and Goal envelopes that carry a
                target amount and due date.
              </p>
              <p>
                <strong>Tracky</strong> pairs its Plan with a dated <a href={CASH_FLOW_URL}>Cash Flow calendar</a> and a{' '}
                <em>Safe to spend</em> figure on the dashboard. Paydays, planned bills, active subscriptions,
                instalments, and credit card statements sit in date order against observed cash so you can spot a tight
                week early. Treat it as a planning estimate built from your recorded items, never a guarantee. You can
                explore it without signing up in the <a href={CASH_FLOW_DEMO_URL}>Cash Flow demo</a>.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 6, 7, 8. DEBT, PHONES & SHARING & CURRENCIES, HOSTING & DATA */}
        <Section id="debt-devices-and-ownership" tone="parchment">
          <SectionHead
            kicker="Daily use & ownership"
            title="Debt, phones, household sharing, currencies, and hosting"
            subtitle="Where mobile apps, partner access, and self-hosting separate the two tools."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="05" title="Debt">
              <p>
                <strong>Goodbudget</strong> provides <em>Debt Accounts</em> on the web to track payoff progress — Debt
                Accounts are free with no limit on how many you can track — along with credit card payment guidance in
                its help centre.
              </p>
              <p>
                <strong>Tracky</strong> tracks credit facilities, credit card statements (with dedicated card payment
                buckets in Plan), instalment plans, loans, and mortgages with outstanding balance, interest rate, and
                contractual or estimated payoff date. Both tools give you a structured way to keep debt visible
                alongside everyday spending.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="06" title="Phones, sharing, and currencies">
              <p>
                <strong>Goodbudget wins clearly on mobile and household sharing.</strong> It offers native iPhone and
                Android apps that sync across phones and the web. You can share a household budget with a partner who
                logs in using the same household username or email address and password. The Free plan lets you share
                across up to two mobile devices; Premium allows up to five (logging in on the Goodbudget webpage does
                not count toward the device limit).
              </p>
              <p>
                <strong>Tracky</strong> is a web app only (used through the browser on phones) and is currently a{' '}
                <a href={FOR_COUPLES_URL}>single-user workspace</a> with no separate multi-user logins yet.
              </p>
              <p>
                <strong>Currencies:</strong> Goodbudget is currency-neutral (no currency symbols), designed to track a
                single currency at a time, and does not perform live exchange-rate conversions. Tracky keeps one
                currency per Plan; totals in different currencies stay separate in the dashboard and reports and are
                never silently converted. Neither tool is built for automatic live cross-currency consolidation.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="07" title="Hosting, source code, and data">
              <p>
                <strong>Goodbudget</strong> is a hosted service operated by Dayspring Technologies, Inc.; its site and
                help centre describe the web app and mobile apps, not a self-hosted version. You can export your
                transaction history as CSV using the <em>Export CSV</em> option above the Transactions list.
              </p>
              <p>
                <strong>Tracky</strong> is <a href={OPEN_SOURCE_URL}>MIT open source</a> and can be self-hosted with{' '}
                <a href={DOCKER_GUIDE_URL}>Docker Compose</a> and a self-hosted Convex backend backed by a SQLite
                volume. One honest boundary: even when self-hosted, sign-in relies on external WorkOS AuthKit. Product
                telemetry is disabled in the self-hosted build. You can download a version 3 JSON export of your records
                from Settings and aggregated CSV totals per currency from Reports.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 9 & 10. WHERE EACH IS STRONGER / FITS */}
        <Section id="tradeoffs">
          <SectionHead
            kicker="Honest trade-offs"
            title="Where Goodbudget is stronger, and where Tracky may fit"
            subtitle="Clear strengths on each side so you can weigh what matters most."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="08" title="Where Goodbudget is stronger">
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Native iPhone and Android apps:</strong> dedicated mobile apps synced across phones and the
                  web.
                </li>
                <li>
                  <strong>Sharing a household budget across partners’ phones:</strong> sync one household budget across
                  up to two mobile devices on Free and up to five on Premium.
                </li>
                <li>
                  <strong>A free tier for small setups and hosted support:</strong> a hosted service with a help centre,
                  community forums, and email support on Premium.
                </li>
                <li>
                  <strong>Hosted automatic bank sync for US banks on Premium:</strong> connects checking, savings, and
                  credit cards via Plaid without self-hosting.
                </li>
                <li>
                  <strong>QFX and OFX import in addition to CSV:</strong> manual bank file imports with exact and
                  best-guess transaction matching.
                </li>
                <li>
                  <strong>Debt Accounts for payoff tracking:</strong> free to add with no limit on how many debts you
                  track.
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="09" title="Where Tracky may fit">
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>MIT open source and self-hosting:</strong> inspect the code or run it on your own host with
                  Docker Compose.
                </li>
                <li>
                  <strong>Zero-based Plan:</strong> <em>Ready to Assign</em>, bucket targets, and previewed{' '}
                  <em>Auto-Assign</em> across six strategies.
                </li>
                <li>
                  <strong>Dated Cash Flow forecast and Safe to spend:</strong> paydays, bills, subscriptions,
                  instalments, and card statements laid out by date against observed cash.
                </li>
                <li>
                  <strong>PSD2 bank sync via Enable Banking on your own instance:</strong> bring your own Enable Banking
                  credentials when self-hosting.
                </li>
                <li>
                  <strong>Browser-side CSV import preview with duplicate detection:</strong> local column mapping,
                  validation preview, and undoable batches.
                </li>
                <li>
                  <strong>MCP server (v0.6.0):</strong> <a href={MCP_ARTICLE_URL}>connect an AI assistant</a> over
                  OAuth 2.1 with per-assistant permission levels.
                </li>
                <li>
                  <strong>Bilingual EN/IT:</strong> product interface and user documentation maintained in both English
                  and Italian.
                </li>
                <li>
                  <strong>No-signup demos:</strong> try the <a href={DEMO_URL}>dashboard</a>,{' '}
                  <a href={PLAN_DEMO_URL}>Plan</a>, and <a href={CASH_FLOW_DEMO_URL}>Cash Flow</a> demos with sample
                  euro data before creating an account.
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 11. WHO SHOULD CHOOSE WHICH */}
        <Section id="which-should-you-choose" tone="parchment">
          <SectionHead
            kicker="Decision guide"
            title="Who should choose which?"
            subtitle="Match the tool to the devices, bank region, and ownership model you actually need."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="10" title="Choose Goodbudget if…">
              <ul className="mka-b1-plain-list">
                <li>
                  You want native iPhone and Android apps to log spending and check envelopes on the go.
                </li>
                <li>
                  You share a household budget with a partner on separate phones and want both devices synced.
                </li>
                <li>
                  You use a supported US bank and want hosted automatic bank sync on Premium without running a server, or
                  you import QFX/OFX files.
                </li>
                <li>
                  Your setup fits within Goodbudget’s Free tier limits (10 regular envelopes, 10 more envelopes, 1
                  account) or you are happy paying $10/month or $80/year for Premium.
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="11" title="Choose Tracky if…">
              <ul className="mka-b1-plain-list">
                <li>
                  You want an MIT-licensed zero-based Plan with <em>Ready to Assign</em>, targets, and previewed{' '}
                  <em>Auto-Assign</em>.
                </li>
                <li>
                  You want a dated Cash Flow calendar and <em>Safe to spend</em> estimate alongside your budget.
                </li>
                <li>
                  You want to self-host with Docker Compose (including European PSD2 bank sync via Enable Banking with
                  your own keys) or use a hosted web app that costs €0 today.
                </li>
                <li>
                  You want bilingual EN/IT support or an MCP server to connect an AI assistant.
                </li>
              </ul>
            </B1ArticleEntry>

            <div className="mka-b1-prose">
              <p>
                <strong>If you already use Goodbudget and it works for you, keep it.</strong> A budget you check every
                week beats switching tools for the sake of a feature list.
              </p>
              <p>
                If you want to inspect Tracky before creating an account, open the{' '}
                <a href={DEMO_URL}>dashboard demo</a>, the <a href={PLAN_DEMO_URL}>Plan demo</a>, or the{' '}
                <a href={CASH_FLOW_DEMO_URL}>Cash Flow demo</a> (sample euro data, no sign-up). If you ever move
                transactions from Goodbudget to Tracky, there is no dedicated Goodbudget importer: export your
                transaction history from Goodbudget as CSV, then in Tracky pick the destination manual account, map the
                columns, and check the <em>Valid / Duplicate / Error</em> preview before saving (see the{' '}
                <a href={CSV_ARTICLE_URL}>CSV import guide</a> for details).
              </p>
            </div>
          </div>
        </Section>

        {/* 12. FAQ */}
        <Section id="faq">
          <SectionHead
            kicker="FAQ"
            title="Common questions before choosing"
            subtitle="Short, factual answers on pricing, mobile apps, European banks, self-hosting, and moving data."
          />
          <B1ArticleFaqList items={trackyVsGoodbudgetArticleEnFaq} />
        </Section>

        {/* 13. SOURCES */}
        <Section id="sources" tone="parchment">
          <SectionHead kicker="Documentation" title="Sources" subtitle="Verified on 29 December 2026" />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="G" title="Goodbudget official website and help centre">
              <ul className="mka-b1-plain-list">
                <li>
                  <a href={GOODBUDGET_HOME_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget home ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_SIGNUP_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget pricing and sign-up page (Free and Premium plans) ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_WHAT_YOU_GET_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget — What You Get ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_IMPORT_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget manual import (QFX, OFX, CSV, match colours) ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_BANK_SYNC_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget automatic bank sync ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_WHICH_BANKS_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget — Which banks can I link to my accounts? (Plaid, US only) ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_SHARE_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget — Share budget with a partner ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_MOBILE_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget mobile apps and device limits ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_GOALS_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget — Goals and Annual Envelopes ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_SCHEDULED_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget scheduled transactions posting window ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_DEBT_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget — Starting with Debt Accounts ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_CURRENCY_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget — How can I select a currency? ↗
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
                  <a href={BANK_CONNECTIONS_URL}>Bank connections (self-hosted Enable Banking)</a>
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
                  <a href={VS_FIREFLY_ARTICLE_URL}>Tracky vs Firefly III: which should you choose?</a>
                </li>
                <li>
                  <a href={CSV_ARTICLE_URL}>Import bank CSVs into Tracky without duplicates or broken decimals</a>
                </li>
                <li>
                  <a href={MCP_ARTICLE_URL}>Connect your AI assistant to Tracky with MCP (v0.6.0)</a>
                </li>
                <li>
                  <a href={DEMO_URL}>Dashboard demo (sample euro data, no sign-up)</a>
                </li>
                <li>
                  <a href={PLAN_DEMO_URL}>Interactive zero-based Plan demo (sample euro data, no sign-up)</a>
                </li>
                <li>
                  <a href={CASH_FLOW_DEMO_URL}>Cash Flow demo (sample euro data, no sign-up)</a>
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>
      </article>

      {/* OUTSIDE <article>: RELATED + FINAL CTA */}
      <RelatedLinksSection
        kicker="Read next"
        title="Try the demos, compare other budgeters, or read the self-hosting guide."
        items={[
          {
            kicker: 'Demo',
            title: 'Try the interactive zero-based Plan demo',
            description:
              'Edit zero-based buckets and Ready to Assign with sample euro data in your browser — no sign-up.',
            href: '/demo/plan',
            ctaLabel: 'Open the Plan demo →',
          },
          {
            kicker: 'Demo',
            title: 'Try the Cash Flow demo',
            description: 'Inspect dated paydays, bills, subscriptions, and Safe to spend with sample euro data.',
            href: '/demo/cash-flow',
            ctaLabel: 'Open Cash Flow demo →',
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
            kicker: 'Article',
            title: 'Tracky vs Firefly III: which should you choose?',
            description:
              'Comparing zero-based budgeting and Cash Flow with Firefly III’s double-entry model, multi-currency, and self-hosting.',
            href: '/blog/tracky-vs-firefly-iii',
            ctaLabel: 'Read the article →',
          },
          {
            kicker: 'Guide',
            title: 'Import bank CSVs without duplicates',
            description: 'Browser-local CSV parsing, European decimals, SHA-256 deduplication, and fail-closed Undo.',
            href: '/blog/import-bank-csv-without-duplicates',
            ctaLabel: 'Read CSV guide →',
          },
          {
            kicker: 'Release',
            title: 'Connect your AI assistant with MCP (v0.6.0)',
            description: 'OAuth 2.1 via WorkOS, 12 tools, and three per-assistant permission levels.',
            href: '/blog/connect-ai-assistant-mcp',
            ctaLabel: 'Read MCP article →',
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
        meta="No-signup demos with sample euro data · €0 hosted app · MIT-licensed Docker self-host"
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
