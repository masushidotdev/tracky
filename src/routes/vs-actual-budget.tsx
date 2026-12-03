import { createFileRoute } from '@tanstack/react-router';

import type { ComparisonRow, FaqItem, MarketingAuth } from '@/components/marketing/atelier';
import {
  AtelierSite,
  AuthCta,
  Breadcrumb,
  Chip,
  ChipRow,
  ComparisonTable,
  FaqSection,
  FinalCta,
  Section,
  SectionHead,
} from '@/components/marketing/atelier';
import { RelatedLinksSection } from '@/components/marketing/atelier/b1-components';
import { loadMarketingAuth } from '@/lib/marketing/auth';
import { SITE_ORIGIN } from '@/lib/marketing/pages';
import { breadcrumbJsonLd, buildMarketingHead, faqJsonLd, ogImageFor, softwareAppJsonLd } from '@/lib/marketing/seo';

export const vsActualBudgetEnFaq: Array<FaqItem> = [
  {
    q: 'Can I use either tool without a server?',
    a: 'Actual Budget’s desktop app handles core budgeting, schedules, reports, and file imports offline without a server. Tracky is a web app and requires a server stack and WorkOS AuthKit sign-in, including with Docker Compose.',
  },
  {
    q: 'Which transaction files can I import?',
    a: 'Actual Budget supports CSV, QIF, OFX, QFX, and CAMT.053. Tracky documents CSV import with browser-side column mapping, a Valid, Duplicate, or Error preview, and duplicate skipping.',
  },
  {
    q: 'Do both tools support Enable Banking?',
    a: 'Yes. Actual Budget requires actual-server and your own provider credentials. Tracky’s Enable Banking integration requires a self-hosted instance, your own app ID and PEM key, and an HTTPS callback.',
  },
  {
    q: 'Does Actual Budget encrypt bank-sync credentials end to end?',
    a: 'Actual Budget offers optional end-to-end encryption for budget data. Bank-sync credentials are stored on the server outside that protection.',
  },
  {
    q: 'What is included in Tracky’s hosted app?',
    a: 'The €0 hosted app includes Plan, CSV import, Cash Flow, and Reports. Bank sync and AI Analyst are available only on self-hosted instances with the required configuration.',
  },
];

const comparisonRows: Array<ComparisonRow> = [
  {
    capability: 'Budgeting method',
    demo: { text: 'Envelope categories, monthly rollover, and To budget down to zero', tone: 'yes' },
    selfHost: { text: 'Zero-based Plan funded from observed, dated balances', tone: 'yes' },
  },
  {
    capability: 'Local and offline use',
    demo: { text: 'Desktop budgeting, schedules, file imports, and reports without a server', tone: 'yes' },
    selfHost: { text: 'Web app with a server stack and WorkOS AuthKit sign-in', tone: 'opt' },
  },
  {
    capability: 'Transaction file formats',
    demo: { text: 'CSV, QIF, OFX, QFX, and CAMT.053', tone: 'yes' },
    selfHost: { text: 'CSV with browser-side mapping and a Valid, Duplicate, or Error preview', tone: 'opt' },
  },
  {
    capability: 'Bank sync',
    demo: {
      text: 'Enable Banking, GoCardless BankAccountData, SimpleFIN Bridge, Akahu, and Pluggy.ai via actual-server',
      tone: 'yes',
    },
    selfHost: { text: 'Enable Banking only, on a configured self-hosted instance', tone: 'opt' },
  },
  {
    capability: 'Cash flow and reports',
    demo: { text: 'Cash flow and net worth reports, schedules, and a custom report engine', tone: 'yes' },
    selfHost: {
      text: 'Dated Cash Flow calendar with Safe to spend and first negative date, plus per-currency CSV reports and JSON backup',
      tone: 'yes',
    },
  },
  {
    capability: 'Self-hosting',
    demo: { text: 'Official Docker images for the optional sync server', tone: 'yes' },
    selfHost: { text: 'Docker Compose with WorkOS AuthKit sign-in and product telemetry disabled', tone: 'yes' },
  },
];

const path = '/vs-actual-budget';
const title = 'Tracky vs. Actual Budget';
const breadcrumbs = [
  { name: 'Home', path: '/' },
  { name: title, path },
];

export const Route = createFileRoute('/vs-actual-budget')({
  loader: loadMarketingAuth,
  head: () =>
    buildMarketingHead({
      title,
      description:
        'Compare Tracky and Actual Budget on offline budgeting, file imports, bank sync, self-hosting, and Tracky’s dated Cash Flow calendar.',
      locale: 'en',
      path,
      ogImage: ogImageFor('vs-actual-budget'),
      jsonLd: [
        softwareAppJsonLd({ url: SITE_ORIGIN + path, inLanguage: ['en', 'it'] }),
        faqJsonLd(vsActualBudgetEnFaq.map(({ q, a }) => ({ question: q, answer: a }))),
        breadcrumbJsonLd(breadcrumbs),
      ],
    }),
  component: VsActualBudgetEn,
});

function VsActualBudgetEn() {
  const auth = Route.useLoaderData();
  return <VsActualBudgetEnView auth={auth} />;
}

export function VsActualBudgetEnView({ auth }: { auth: MarketingAuth }) {
  return (
    <AtelierSite locale="en" auth={auth} currentPath={path}>
      <section className="mka-hero mka-hero--page">
        <div className="mka-container">
          <div className="mka-hero-single">
            <Breadcrumb ariaLabel="Breadcrumb" items={[{ label: 'Home', href: '/' }, { label: title }]} />
            <ChipRow>
              <Chip tone="sage">Zero-based budgeting</Chip>
              <Chip tone="cobalt">Open source · MIT</Chip>
            </ChipRow>
            <h1 className="mka-hero-headline">{title}</h1>
            <p className="mka-hero-dek">
              Tracky and Actual Budget are both MIT-licensed, open-source tools for zero-based envelope budgeting. This
              comparison looks at how each works day to day, from running a budget offline to seeing when bills are due.
            </p>
            <div className="mka-hero-actions">
              <AuthCta auth={auth} locale="en" ctaLocation="marketing" variant="primary-lg" />
              <a className="mka-btn-secondary" href="/open-source">
                Explore open-source Tracky →
              </a>
            </div>
          </div>
        </div>
      </section>

      <Section id="comparison" tone="parchment">
        <SectionHead kicker="At a glance" title="Budgeting, imports, and hosting side by side" />
        <ComparisonTable
          caption="Budgeting, imports, bank sync, and reporting in Actual Budget and Tracky"
          headers={['Workflow', 'Actual Budget', 'Tracky']}
          rows={comparisonRows}
        />
      </Section>

      <Section id="actual-budget">
        <SectionHead kicker="Local-first budgeting" title="Where Actual Budget is stronger" />
        <div className="mka-editorial-grid">
          <article className="mka-editorial-card">
            <h3>Local-first desktop budgeting</h3>
            <p>
              Actual Budget’s established envelope workflow lets you budget, import files, run reports, and manage
              schedules offline in the desktop app. From release 26.12.0, you can also budget up to 5 years ahead. A
              server adds features such as device sync and bank sync. Optional
              end-to-end encryption protects budget data. Bank-sync credentials are stored on the server and fall
              outside that protection.
            </p>
          </article>
          <article className="mka-editorial-card">
            <h3>More ways to import and extend</h3>
            <p>
              Actual Budget reads QIF, OFX, QFX, and CAMT.053 as well as CSV. It also has official YNAB4 and nYNAB
              importers, a public API (with per-budget API keys you can create and revoke from Security settings since
              26.12.0), undo and redo, and a custom report engine. Release 26.12.0 also adds experimental options to
              compare up to four balance forecast lines and include one-off withdrawals in the Monte Carlo report.
              Tracky’s documented transaction import uses CSV.
            </p>
          </article>
          <article className="mka-editorial-card">
            <h3>Bank sync in more regions</h3>
            <p>
              Actual Budget documents Enable Banking in Europe, SimpleFIN Bridge in North America, Akahu in New Zealand,
              and Pluggy.ai in Brazil. As of release 26.12.0, Enable Banking and Akahu are available to everyone with no
              experimental feature to turn on. It also lists GoCardless BankAccountData for Europe, which has closed to
              new accounts. Bank sync requires actual-server and your own provider credentials. Tracky documents Enable
              Banking only.
            </p>
          </article>
        </div>
      </Section>

      <Section id="tracky" tone="parchment">
        <SectionHead kicker="Web budgeting" title="Where Tracky may fit" />
        <div className="mka-editorial-grid">
          <article className="mka-editorial-card">
            <h3>A Plan funded from observed cash</h3>
            <p>
              Assign observed, dated balances to buckets until Ready to Assign reaches zero. Each bucket shows Assigned,
              Activity, and Available. Each Plan uses one currency, with balances kept separate and no silent
              conversion. Card limits stay outside the cash you can assign.
            </p>
          </article>
          <article className="mka-editorial-card">
            <h3>A dated view of upcoming commitments</h3>
            <p>
              The English and Italian web app includes a Cash Flow calendar that places paydays, bills, confirmed
              subscriptions, instalments, and card statements against observed cash. Safe to spend and the first
              negative date are estimates based on recorded items. Try Cash Flow alongside Plan, browser-side CSV
              import, and Reports in the €0 hosted app.
            </p>
          </article>
          <article className="mka-editorial-card">
            <h3>Optional services on your own instance</h3>
            <p>
              Docker Compose runs Tracky’s server stack. Sign-in uses WorkOS AuthKit and self-hosted builds disable
              product telemetry. Read-only Enable Banking and the optional AI Analyst are self-host only. Enable Banking
              requires your own app ID, PEM key, and HTTPS callback. Analyst requires environment setup, your own AI
              gateway key, and approval before writes.
            </p>
          </article>
        </div>
      </Section>

      <Section id="fit">
        <SectionHead kicker="Choosing a setup" title="Which tool suits your workflow?" />
        <div className="mka-editorial-grid">
          <article className="mka-editorial-card">
            <h3>Actual Budget may suit you</h3>
            <p>
              Consider it if you want a mature envelope workflow on the desktop, offline use, optional end-to-end
              encryption, or wider import and bank-sync coverage. For sync, you can run the server yourself or use a
              host such as PikaPods.
            </p>
          </article>
          <article className="mka-editorial-card">
            <h3>Tracky may suit you</h3>
            <p>
              Consider it if you want a bilingual web app and a dated view of what you can spend and when cash might run
              short. You can start in the hosted app or use Docker for optional Enable Banking and AI
              Analyst.
            </p>
          </article>
        </div>
      </Section>

      <FaqSection
        id="faq"
        kicker="FAQ"
        title="Questions about Actual Budget and Tracky"
        subtitle="What works offline, what you can import, and what each setup requires."
        items={vsActualBudgetEnFaq}
      />

      <Section id="sources" tone="parchment">
        <SectionHead kicker="Documentation" title="Sources" subtitle="Verified on 3 December 2026" />
        <div className="mka-editorial-grid">
          <article className="mka-editorial-card">
            <h3>Actual Budget</h3>
            <ul>
              <li>
                <a className="mka-text-link" href="https://github.com/actualbudget/actual">
                  Source code and MIT license
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/">
                  Product overview and end-to-end encryption
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/install/">
                  Desktop apps, servers, Docker, and hosted options
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/budgeting/">
                  Envelope budgeting
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/transactions/importing/">
                  Transaction file formats
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/advanced/bank-sync/">
                  Bank providers and encryption scope
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/reports/">
                  Reports and custom dashboards
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/api/">
                  Public API and YNAB importers
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/getting-started/tips-tricks/#undoredo">
                  Undo and redo
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/releases/">
                  Release notes (26.12.0)
                </a>
              </li>
            </ul>
          </article>
          <article className="mka-editorial-card">
            <h3>Tracky</h3>
            <ul>
              <li>
                <a className="mka-text-link" href="/open-source">
                  Explore open-source Tracky
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="/blog/self-hosting-tracky-docker">
                  Read the Docker setup guide
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="/features/bank-connections">
                  Bank connections
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="/features/cash-flow">
                  Cash Flow
                </a>
              </li>
            </ul>
          </article>
        </div>
      </Section>

      <RelatedLinksSection
        kicker="Tracky guides"
        title="Explore Tracky’s workflows"
        items={[
          {
            kicker: 'Article',
            title: 'Tracky vs Actual Budget: which should you choose?',
            description: 'A day-to-day workflow walkthrough and decision guide from the Tracky maintainer.',
            href: '/blog/tracky-vs-actual-budget',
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
            kicker: 'Comparison',
            title: 'Tracky vs. spreadsheets',
            description: 'Compare browser-side CSV import and Plan with a spreadsheet workflow.',
            href: '/vs-spreadsheets',
            ctaLabel: 'Read more →',
          },
          {
            kicker: 'Feature',
            title: 'Bank connections',
            description: 'Check the self-hosted Enable Banking requirements.',
            href: '/features/bank-connections',
            ctaLabel: 'Read more →',
          },
          {
            kicker: 'Feature',
            title: 'Cash Flow',
            description: 'See how dated commitments affect Safe to spend and the first negative date.',
            href: '/features/cash-flow',
            ctaLabel: 'Read more →',
          },
          {
            kicker: 'Project',
            title: 'Open-source Tracky',
            description: 'Read about the public codebase and how the hosted app and self-hosted setups differ.',
            href: '/open-source',
            ctaLabel: 'Read more →',
          },
        ]}
      />

      <FinalCta
        headline="Try Plan and Cash Flow in Tracky"
        meta="€0 hosted app · Plan, CSV import, Cash Flow, and Reports"
        primaryCta={<AuthCta auth={auth} locale="en" ctaLocation="marketing" variant="marigold" />}
        secondaryCta={
          <a className="mka-btn-outline-light" href="/blog/self-hosting-tracky-docker">
            Read the Docker setup guide →
          </a>
        }
      />
    </AtelierSite>
  );
}
