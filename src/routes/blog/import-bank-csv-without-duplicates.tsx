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
  B1CodeBlock,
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

const PUBLISH_DATE = '2026-12-24';
const ARTICLE_PATH = '/blog/import-bank-csv-without-duplicates';
const ARTICLE_TITLE = 'Import bank CSVs into Tracky without duplicates or broken decimals';

const REPO_URL = 'https://github.com/masushidotdev/tracky';
const USER_DOC_EN_URL =
  'https://github.com/masushidotdev/tracky/blob/main/src/content/user-docs/en/csv-import.mdx';
const CSV_DEDUPE_SRC_URL = 'https://github.com/masushidotdev/tracky/blob/main/convex/lib/csvDedupe.ts';
const CSV_PARSE_SRC_URL = 'https://github.com/masushidotdev/tracky/blob/main/src/lib/csv/parse.ts';
const CSV_IMPORT_SRC_URL = 'https://github.com/masushidotdev/tracky/blob/main/convex/banking/csvImport.ts';

const ZERO_BASED_GUIDE_URL = `${SITE_ORIGIN}/guides/zero-based-budgeting`;
const BANK_CONNECTIONS_URL = `${SITE_ORIGIN}/features/bank-connections`;
const MCP_BLOG_URL = `${SITE_ORIGIN}/blog/connect-ai-assistant-mcp`;
const DOCKER_GUIDE_URL = `${SITE_ORIGIN}/blog/self-hosting-tracky-docker`;
const DEMO_URL = `${SITE_ORIGIN}/demo`;

export const importBankCsvEnFaq: Array<FaqItem> = [
  {
    q: 'Does Tracky upload my original bank CSV file?',
    a: 'No. The browser CSV wizard reads the file with File.text() and parses it locally using PapaParse once you continue to column mapping, so your raw CSV file never leaves your device. Before you confirm the import, Preview sends SHA-256 dedupe hashes and the destination account ID to detect already-imported CSV rows. After you confirm, the normalized rows are sent to Convex, where eligible uncategorized rows may also undergo external AI triage through OpenRouter when configured.',
  },
  {
    q: 'Can I import a CSV into a connected bank account or mix currencies in one file?',
    a: 'No. CSV import only accepts active manual accounts (such as checking CACC, credit card CARD, cash CASH, or savings SVGS) and rejects connected bank accounts server-side. Every imported row inherits the destination account currency, so mixed-currency bank exports must be split per currency before importing.',
  },
  {
    q: 'What happens if I re-import an overlapping date range or a row I typed manually?',
    a: 'Preview flags repeated rows in the same file and previously imported CSV rows as Duplicate by checking stored CSV SHA-256 keys (computed from booking date, direction, minor-unit amount, currency, and NFKC-normalized description). During import, the server recomputes that canonical key and also compares against existing transactions on the same account and booking date — so a matching manually entered transaction can appear Valid in Preview and then be skipped server-side during import without changing the balance.',
  },
  {
    q: 'Why might Undo import refuse to roll back a CSV batch?',
    a: 'Undo import fails closed to protect your ledger. Tracky refuses to undo if the import is still in importing state, if the destination manual account is no longer active or a transaction’s account or provider changed, if reversing the delta would violate 64-bit balance bounds, if you manually reset the account balance afterward, if any imported row was deleted, edited, noted, or reclassified by you, or if a row is linked to a confirmed transfer (even unlinking a confirmed transfer updates the row’s updatedAtMs and can block Undo), subscription, manual or edited planned-expense payment, money box contribution, installment, or credit card usage cycle. Legacy imports without a batch ID cannot be undone. Background system triage alone does not block Undo.',
  },
  {
    q: 'Can I import a bank CSV through an AI assistant instead of the browser wizard?',
    a: 'Yes. Through Tracky’s MCP server, an assistant with write access can call propose_csv_import with 1 to 100 normalized rows targeting a manual account. Tracky still never receives the raw file, applies the exact same SHA-256 and manual-transaction deduplication, and logs the batch under Settings → Import history (/app/settings/import) where only you can click Undo import.',
  },
];

export const Route = createFileRoute('/blog/import-bank-csv-without-duplicates')({
  loader: loadMarketingAuth,
  head: () => {
    const description =
      'Import bank CSV exports into a zero-based budget without duplicates, broken European decimals, or messy rollbacks — local browser parsing with fail-closed Undo.';
    const url = `${SITE_ORIGIN}${ARTICLE_PATH}`;
    const image = ogImageFor('blog-import-bank-csv-without-duplicates');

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
          dateModified: PUBLISH_DATE,
          inLanguage: 'en',
        }),
        faqJsonLd(importBankCsvEnFaq.map((entry) => ({ question: entry.q, answer: entry.a }))),
        breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' },
          { name: ARTICLE_TITLE, path: ARTICLE_PATH },
        ]),
      ],
    });
  },
  component: ImportBankCsvEn,
});

function ImportBankCsvEn() {
  const auth = Route.useLoaderData();
  return <ImportBankCsvEnView auth={auth} />;
}

export function ImportBankCsvEnView({ auth }: { auth: MarketingAuth }) {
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
                <Chip tone="cobalt">Guide</Chip>
                <Chip tone="sage">CSV Import</Chip>
                <Chip tone="marigold">MIT License</Chip>
                <time className="mka-stamp" dateTime={PUBLISH_DATE}>
                  24 Dec 2026
                </time>
              </ChipRow>

              <h1 className="mka-hero-headline">
                Import bank CSVs into a zero-based budget <span className="mka-accent-ink">without duplicates.</span>
              </h1>

              <p className="mka-hero-dek">
                How Tracky parses bank exports locally in your browser before server-side ingestion, handles European
                decimal commas and ambiguous dates without floats, deduplicates overlapping exports against both CSV and
                manual rows, and supports fail-closed atomic Undo for eligible batches.
              </p>

              <aside aria-label="Demo and documentation links" className="mka-hero-actions">
                <a className="mka-btn-primary mka-btn-primary--lg" href={DEMO_URL}>
                  Try the read-only demo →
                </a>
                <a className="mka-btn-secondary" href={USER_DOC_EN_URL} target="_blank" rel="noopener noreferrer">
                  Read the CSV user guide ↗
                </a>
              </aside>
            </div>
          </div>
        </header>

        {/* 2. INTRO */}
        <Section tone="parchment">
          <div className="mka-b1-prose">
            <p>
              In a <a href={ZERO_BASED_GUIDE_URL}>zero-based budget</a>, every euro on your Plan is tied directly to
              real account balances and real spending activity. That makes broken CSV imports painful in a way plain
              expense trackers hide: an overlapping date range doubles your Groceries activity, a European{' '}
              <code>1.234,56</code> decimal comma parsed as a float turns into nonsense, an ISO timestamp shifts into
              the previous month across time zones, and one wrong column mapping leaves hundreds of rows to delete by
              hand.
            </p>
            <p>
              CSV import is essential whenever PSD2 <a href={BANK_CONNECTIONS_URL}>bank connections</a> are not enabled.
              On the hosted app, Enable Banking sync is currently off — enabling it requires running a deployment (for
              example via the documented <a href={DOCKER_GUIDE_URL}>self-hosted Docker</a> setup) configured with your
              own Enable Banking credentials — and even when bank sync is enabled, credit cards, cash wallets, or older
              bank history often come from exported spreadsheets. Below is how Tracky&apos;s CSV importer is built
              across client and server in the MIT codebase, what edge cases it handles automatically, and where the
              guardrails sit.
            </p>
          </div>
        </Section>

        {/* 3. PRIVACY & TARGET ACCOUNTS */}
        <Section id="local-parsing">
          <SectionHead
            kicker="Local parsing & scope"
            title="Your raw CSV file stays local — and what does reach the server"
            subtitle="Client-side PapaParse parsing, pre-confirmation dedupe hash lookups, active manual accounts only, and strict single-currency rules."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="01" title="Browser parsing, delimiters, and exact data flow">
              <p>
                When you pick a file in the four-step wizard (<code>/app/import</code>) and continue to column mapping,
                Tracky reads it locally with <code>file.text()</code> and parses it inside the browser via{' '}
                <a href={CSV_PARSE_SRC_URL} target="_blank" rel="noopener noreferrer">
                  <code>src/lib/csv/parse.ts</code> ↗
                </a>{' '}
                using PapaParse (<code>header: true</code>, <code>skipEmptyLines: &apos;greedy&apos;</code>, and
                trimmed headers). Common bank delimiters — comma, semicolon, tab, or pipe — are detected automatically
                without an extra delimiter prompt.
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Raw file stays local, importer runs on client and server:</strong> the original CSV file is
                  never uploaded to Convex or stored in object storage. However, before you confirm the import, the
                  Preview step sends the computed SHA-256 dedupe hashes and destination <code>accountId</code> to{' '}
                  <code>findExistingDedupeKeys</code> so previously imported CSV rows can be badged. Once you confirm,
                  the normalized rows are sent to Convex for server-side validation, deduplication, balance updates, and
                  reconciliation — and when OpenRouter is configured, eligible uncategorized rows can subsequently
                  undergo external AI triage (see below).
                </li>
                <li>
                  <strong>No arbitrary client file-size cap:</strong> the upload step only checks that the file has at
                  least one header column and one data row. Telemetry sends only a row-count bucket, never filenames or
                  transaction text.
                </li>
                <li>
                  <strong>Active manual accounts only:</strong> CSV import targets active accounts where{' '}
                  <code>provider === &apos;manual&apos;</code> (for example checking <code>CACC</code>, credit card{' '}
                  <code>CARD</code>, cash <code>CASH</code>, or savings <code>SVGS</code>). If you do not have one yet,
                  you can create it directly inside the mapping step. Connected bank accounts are filtered out in the UI
                  and rejected server-side.
                </li>
                <li>
                  <strong>One currency per import:</strong> the CSV cannot override currency. Every row inherits the
                  destination manual account&apos;s ISO currency code, and the server rejects any mismatch. If a
                  multi-currency bank exports EUR and USD in the same sheet, split it by currency and import each slice
                  into its matching manual account.
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 4. DATES & EUROPEAN DECIMALS */}
        <Section id="dates-and-numbers" tone="parchment">
          <SectionHead
            kicker="Parsing rules"
            title="Dates, European decimals, and exact minor-unit math"
            subtitle="No floating-point money, no timezone-shifted booking days, and deterministic handling of EU, Swiss, and US formats."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="02" title="How parseAmount and parseDate avoid silent corruption">
              <p>
                Tracky stores every monetary amount as a 64-bit integer in minor units (<code>BigInt</code>) plus an ISO
                currency code — never as a JavaScript <code>number</code>. In <code>parseAmount()</code>, Tracky strips
                spaces, non-breaking spaces (<code>\u00a0</code>), Swiss apostrophe separators (<code>&apos;</code>),
                and currency symbols, treats accounting parentheses like <code>(45,50)</code> as negative, and resolves
                decimal separators using the destination currency&apos;s exact fraction digits from{' '}
                <code>Intl.NumberFormat</code> (0 for <code>JPY</code>, 2 for <code>EUR</code>/<code>USD</code>, 3 for{' '}
                <code>KWD</code>, and so on).
              </p>
              <p>
                When both a comma and a dot appear, whichever comes last is the decimal separator (so{' '}
                <code>1.234,56</code> and <code>1,234.56</code> both yield <code>123456n</code>). When only one
                separator appears, it is treated as a decimal point only if it appears once with between 1 and{' '}
                <code>fractionDigits</code> digits after it — meaning <code>1.234</code> in EUR (3 trailing digits) is
                correctly recognized as one thousand two hundred thirty-four, not 1.234 euros. Zero amounts are always
                rejected.
              </p>
              <p>
                For dates, <code>parseDate()</code> validates real calendar days with <code>Date.UTC</code> (rejecting
                impossible dates like <code>31/02/2026</code>). In <code>Detect automatically</code> mode, ambiguous
                slash dates like <code>03/04/2026</code> default to day-first (<code>DD/MM/YYYY</code>) and flip to
                month-first only when the second number exceeds 12; pick <code>MM/DD/YYYY</code> explicitly for US bank
                exports. Full ISO timestamps such as <code>2026-12-04T00:15:00+01:00</code> keep the literal calendar
                date <code>2026-12-04</code> without shifting backward across UTC offsets. And if a CSV includes
                future-dated movements (strictly after today in your local time zone), Tracky stores them as scheduled (
                <code>SCHD</code>) rather than booked (<code>BOOK</code>) so they never alter your current booked
                balance early.
              </p>
            </B1ArticleEntry>

            <div className="mka-table-wrap">
              <table className="mka-table">
                <caption className="mka-sr-only">Supported CSV date and amount formats in Tracky</caption>
                <thead>
                  <tr>
                    <th scope="col">CSV input</th>
                    <th scope="col">Setting</th>
                    <th scope="col">Parsed result (EUR account)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">
                      <code>1.234,56</code> / <code>-42,50 €</code>
                    </th>
                    <td>One signed amount</td>
                    <td>
                      <code>CRDT 123456</code> / <code>DBIT 4250</code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">
                      <code>1,234.56</code> / <code>1&apos;234.50</code>
                    </th>
                    <td>One signed amount</td>
                    <td>
                      <code>CRDT 123456</code> / <code>CRDT 123450</code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">
                      <code>(45,50)</code>
                    </th>
                    <td>One signed amount</td>
                    <td>
                      <code>DBIT 4550</code> (parentheses = negative)
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Debit + Credit columns</th>
                    <td>Separate debit and credit</td>
                    <td>Exactly one column per row; both filled or both empty → Error</td>
                  </tr>
                  <tr>
                    <th scope="row">
                      <code>2026-12-04T00:15:00+01:00</code>
                    </th>
                    <td>
                      <code>auto</code> or <code>YYYY-MM-DD</code>
                    </td>
                    <td>
                      <code>2026-12-04</code> (no timezone day shift)
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">
                      <code>03/04/2026</code>
                    </th>
                    <td>
                      <code>auto</code> vs <code>MM/DD/YYYY</code>
                    </td>
                    <td>
                      <code>2026-04-03</code> in <code>auto</code> (day-first); <code>2026-03-04</code> in{' '}
                      <code>MM/DD/YYYY</code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">
                      <code>04.12.2026</code>
                    </th>
                    <td>
                      <code>auto</code> or <code>DD.MM.YYYY</code>
                    </td>
                    <td>
                      <code>2026-12-04</code>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </Section>

        {/* 5. DEDUPLICATION */}
        <Section id="deduplication">
          <SectionHead
            kicker="Deduplication"
            title="How Tracky stops duplicate transactions across overlapping exports"
            subtitle="Deterministic SHA-256 keys, server-side recomputation, and content matching against manually typed rows."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="03" title="Exact SHA-256 key formula and three defense layers">
              <p>
                Most bank CSVs do not include a stable per-transaction ID. Instead of guessing from row numbers, Tracky
                computes a deterministic fingerprint in{' '}
                <a href={CSV_DEDUPE_SRC_URL} target="_blank" rel="noopener noreferrer">
                  <code>convex/lib/csvDedupe.ts</code> ↗
                </a>
                :
              </p>
              <B1CodeBlock>{`// convex/lib/csvDedupe.ts
normalized = description.normalize('NFKC').trim().toLowerCase().replace(/\\s+/g, ' ')
input      = [bookingDate, direction, amountMinor.toString(), currency.toUpperCase(), normalized].join('|')
dedupeKey  = 'csv|' + sha256Hex(utf8(input))`}</B1CodeBlock>
              <p>
                That key runs through three separate checks before a row can touch your ledger:
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>1. Browser Preview check:</strong> Tracky detects repeated keys inside the same file (
                  <em>Repeated in this file</em>) and queries <code>findExistingDedupeKeys</code> in chunks of{' '}
                  <strong>500 keys</strong> (enforced server-side) against the target account (
                  <em>Already imported to this account</em>). Both are flagged <strong>Duplicate</strong> and excluded
                  from the import button.
                </li>
                <li>
                  <strong>2. Server-side canonical recomputation:</strong> in{' '}
                  <a href={CSV_IMPORT_SRC_URL} target="_blank" rel="noopener noreferrer">
                    <code>convex/banking/csvImport.ts</code> ↗
                  </a>
                  , the mutation never trusts a client-supplied key blindly. It recomputes the canonical SHA-256 key
                  from the validated row content and checks both intra-batch duplicates and the{' '}
                  <code>by_accountId_and_dedupeKey</code> index.
                </li>
                <li>
                  <strong>3. Manual-transaction content matching (server-side):</strong> what if you logged a coffee by
                  hand yesterday (which receives a random <code>manual|&lt;uuid&gt;</code> key) and then import your
                  monthly bank CSV? Preview checks stored CSV keys only, so that row can appear <strong>Valid</strong>{' '}
                  in Preview. During import, the server scans existing rows on the same account and booking date with{' '}
                  <code>matchesExistingTransactionContent()</code> — comparing direction, minor-unit amount, uppercase
                  currency, and NFKC-normalized description — and skips matching manual entries automatically without
                  changing the balance.
                </li>
              </ul>
              <p>
                <strong>Honest trade-off:</strong> the importer does not use a bank transaction ID (even when a bank CSV
                includes one). If you legitimately paid the exact same amount twice on the exact same day at the exact
                same merchant and your bank exported two identical descriptions (for instance two €3.50 coffees with the
                same label), the second row will be marked <strong>Duplicate</strong>. In that case, add the second
                genuine transaction manually <strong>after</strong> importing, or give it a distinct description before
                importing.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 6. STEP-BY-STEP WORKFLOW & BUDGET INTEGRATION */}
        <Section id="workflow" tone="parchment">
          <SectionHead
            kicker="End-to-end workflow"
            title="Four steps from bank export to an updated zero-based Plan"
            subtitle="Column auto-guessing, 200-row preview, 100-row atomic batches, category rules, and transfer detection."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="04" title="Upload, map columns, preview, and batched import">
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Step 1 — Upload:</strong> open <strong>Import</strong> (<code>/app/import</code>), select
                  your bank&apos;s CSV file, and click <strong>Continue</strong> to proceed to mapping — Tracky then
                  reads and parses the file locally in browser memory.
                </li>
                <li>
                  <strong>Step 2 — Map columns:</strong> pick the destination manual account, date column and format,
                  description column, optional counterparty column, and amount layout (<strong>One signed amount</strong>{' '}
                  or <strong>Separate debit and credit</strong>). Tracky auto-guesses common English and Italian bank
                  headers (such as <code>date</code>/<code>data</code>, <code>description</code>/<code>descrizione</code>
                  /<code>causale</code>, <code>counterparty</code>/<code>merchant</code>/<code>controparte</code>,{' '}
                  <code>amount</code>/<code>importo</code>, <code>debit</code>/<code>addebito</code>, and{' '}
                  <code>credit</code>/<code>accredito</code>).
                </li>
                <li>
                  <strong>Step 3 — Preview:</strong> every row gets a <strong>Valid</strong>, <strong>Duplicate</strong>
                  , or <strong>Error</strong> badge with counts at the top. Invalid rows explain the exact failure
                  underneath (for example missing description, zero amount, invalid date, or both debit and credit
                  filled) and are excluded. For large files, the table renders the first <strong>200 rows</strong> while
                  still importing every valid row.
                </li>
                <li>
                  <strong>Step 4 — Import in 100-row batches:</strong> clicking <strong>Import N transactions</strong>{' '}
                  sends eligible rows in chunks of <strong>100</strong> (the server&apos;s per-batch limit). Multi-batch
                  imports share a single <code>importBatchId</code> by passing <code>keepOpen: true</code> until the
                  final chunk. If a later chunk fails while the wizard still has a batch ID and connectivity, Tracky
                  makes a best-effort call to <code>finalizeCsvImportBatch</code> (silently catching errors) to close
                  the partial batch as <code>active</code>. If the browser closes or stays offline before finalization
                  completes, the batch can remain in <code>importing</code> state, which blocks Undo — though re-running
                  the same file later still skips everything already stored via deduplication.
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="05" title="What happens after import: balances, rules, smart triage, and transfers">
              <p>
                Importing rows into a manual account is not just dumping a table. For every batch, Tracky runs the same
                downstream pipeline that keeps a zero-based budget consistent:
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>At most one aggregate balance snapshot per mutation:</strong> Tracky sums the signed{' '}
                  <code>BigInt</code> effect of all booked (<code>BOOK</code>) rows in the batch, verifies 64-bit
                  integer bounds, writes at most one synthetic <code>accountBalances</code> snapshot (skipping snapshot
                  creation when the net booked delta is zero, such as scheduled-only imports or offsetting booked rows),
                  and invalidates affected Plan snapshots so <em>Ready to Assign</em>, bucket <em>Activity</em>, and{' '}
                  <em>Safe to spend</em> update right away.
                </li>
                <li>
                  <strong>Deterministic categorization before AI triage:</strong> if you picked an explicit category
                  during mapping, it takes priority over <code>categoryRules</code> (starting with{' '}
                  <code>classificationSource: &apos;user&apos;</code>), though on web imports automated transfer
                  confirmation can subsequently reclassify a matched row as <code>transfer</code>. Otherwise, leaving{' '}
                  <strong>Apply rules automatically</strong> active runs up to 200 priority-ordered{' '}
                  <code>categoryRules</code> on eligible <code>DBIT</code> rows (matching description or counterparty by{' '}
                  <em>contains</em>, <em>equals</em>, or <em>starts with</em> — and optionally applying up to 10 tags or
                  hiding rows from Reports).
                </li>
                <li>
                  <strong>Uncategorized residue &amp; background smart triage:</strong> rows with no explicit category
                  and no matching rule <strong>start</strong> as <code>uncategorized</code> instead of blindly guessing
                  expense or income. There is no per-import opt-in switch: when OpenRouter is configured on the server,
                  background smart triage queues up to 100 uncategorized rows per batch within your plan&apos;s daily
                  decision budget (50/day on Free, 500/day on Pro), sending minimized transaction fields to
                  OpenRouter&apos;s Decisions endpoint. Triage can automatically classify a row, record a confidence
                  suggestion while keeping it uncategorized, or leave it in the review queue — failing closed to{' '}
                  <code>uncategorized</code> if the budget runs out or the external call fails. Your manual edits always
                  win.
                </li>
                <li>
                  <strong>Planned expenses &amp; transfer candidates:</strong> on web imports, Tracky reconciles
                  matching rows against upcoming planned expenses and scans up to 200 transactions on other accounts
                  within ±7 days (excluding scheduled <code>SCHD</code> rows) for an opposite-direction, same-currency
                  match within an amount tolerance. High-confidence matches can be confirmed automatically, while
                  ambiguous matches are saved as transfer candidates that require review — a candidate alone does not
                  reclassify either transaction or remove it from budget spending until the transfer is confirmed.
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 7. UNDO IMPORT & GUARDRAILS */}
        <Section id="undo-guardrails">
          <SectionHead
            kicker="Safety net"
            title="Atomic Undo import — and the exact guardrails that refuse it"
            subtitle="Every CSV batch is tracked in Settings → Import history so eligible imports can be rolled back atomically before downstream edits or links accumulate."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="06" title="Rolling back an eligible batch in one click">
              <p>
                Every CSV import that inserts at least one transaction — whether a single 20-row file or a multi-batch
                500-row upload — records a batch entry in <code>csvImports</code>. Open{' '}
                <strong>Settings → Import history</strong> (<code>/app/settings/import</code>) and expand the{' '}
                <strong>Import history</strong> section to inspect past batches, filter with{' '}
                <strong>Active only</strong>, or load older pages. Each entry shows its source badge (
                <strong>Web</strong> or <strong>Assistant (MCP)</strong>), destination account, imported count,
                server-skipped duplicates (duplicates already excluded at Preview are not sent to the server and do not
                appear in this counter), and optional <code>sourceName</code> when supplied via MCP (the web wizard
                never sends your local filename).
              </p>
              <p>
                Clicking <strong>Undo import</strong> executes one atomic Convex mutation (<code>undoCsvImport</code>):
                it deletes every transaction belonging to that <code>importBatchId</code>, cleans up stale unconfirmed
                transfer candidates and untouched automatic planned-expense occurrence payments created during import,
                reverses the exact aggregate balance delta for booked rows (within 64-bit integer bounds), invalidates
                affected Plan snapshots, and marks the batch <code>undone</code>. After success, the UI removes the Undo
                button and shows when the batch was undone; a repeated API request is an idempotent no-op (
                <code>already_undone</code>).
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="07" title="When Tracky intentionally refuses Undo (fail-closed checklist)">
              <p>
                Reversing a batch blindly after you have built on top of those rows would silently corrupt reconciled
                balances or linked records. <code>undoCsvImport</code> checks every invariant first and refuses with an
                explicit error if any of these hold:
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Import still running or unfinalized:</strong> a multi-batch upload still in{' '}
                  <code>importing</code> state cannot be undone until it finishes or finalizes.
                </li>
                <li>
                  <strong>Inactive account, changed provider/account, or balance overflow:</strong> the destination
                  manual account must still be active, every row in the batch must still belong to that account with{' '}
                  <code>provider === &apos;manual&apos;</code>, and reversing the aggregate booked delta must stay
                  within valid 64-bit integer balance bounds.
                </li>
                <li>
                  <strong>Manual balance reset afterward:</strong> if you explicitly set a new authoritative manual
                  account balance after the import (<code>manualBalanceResetAtMs &gt; batch.createdAtMs</code>),
                  reversing the old delta would corrupt your reset balance.
                </li>
                <li>
                  <strong>Edited, noted, reclassified, or deleted rows:</strong> if you changed a category, edited an
                  amount/date, added a note, or deleted any row from the batch, Undo refuses. Tracky records a durable{' '}
                  <code>userModifiedAtMs</code> marker so delayed background triage never erases proof of your edit —
                  and conversely, background system triage alone (<code>lastSystemTriageAtMs</code>) does{' '}
                  <strong>not</strong> break Undo.
                </li>
                <li>
                  <strong>Downstream links:</strong> any row linked to a <strong>confirmed</strong> transfer match
                  (note that even unlinking a confirmed transfer updates the row&apos;s <code>updatedAtMs</code>, which
                  can independently block Undo), a subscription, a manual or edited planned-expense occurrence payment,
                  a money box contribution, a planned expense, an installment plan or payment, or a credit card usage
                  cycle blocks Undo.
                </li>
                <li>
                  <strong>Atomic verification cap or legacy import:</strong> if any of the 7 linked-record tables
                  exceeds 2,000 rows for your user (beyond what can be scanned safely in one Convex transaction), Tracky
                  refuses rather than partially deleting rows. Legacy imports created before batch IDs were introduced
                  have no actionable <code>importBatchId</code> and cannot be undone through batch Undo.
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 8. AI ASSISTANT CSV IMPORT VIA MCP */}
        <Section id="mcp-csv" tone="parchment">
          <SectionHead
            kicker="Optional MCP path"
            title="Importing bank CSVs through an AI assistant with the same engine"
            subtitle="Prefer handing a messy bank export to Claude or ChatGPT? It goes through the exact same dedupe and Undo rails."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="08" title="How propose_csv_import reuses Tracky’s CSV guardrails">
              <p>
                If you connect an assistant to Tracky&apos;s{' '}
                <a href={MCP_BLOG_URL}>remote MCP server</a>, its <code>propose_csv_import</code> tool handles the
                spreadsheet mapping on the assistant side and sends <strong>1 to 100</strong> normalized rows targeting
                a manual account. Just like the browser wizard, Tracky never receives the raw CSV file, and the backend
                calls the exact same <code>convex/lib/csvDedupe.ts</code> and{' '}
                <code>importManualTransactionsBatchCore</code> pipeline.
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Strict validation:</strong> booking dates must be between <code>1970-01-01</code> and today in
                  your account&apos;s configured time zone (falling back to <code>UTC</code>; no future dates over MCP),
                  descriptions are capped at 200 characters and rejected rather than silently truncated (preserving
                  dedupe integrity), optional counterparty names are capped at 120 characters, control and Unicode bidi
                  characters are rejected, and every call requires a 16–64 character <code>idempotencyKey</code>{' '}
                  matching <code>[A-Za-z0-9._:-]</code>.
                </li>
                <li>
                  <strong>No hidden side effects:</strong> MCP imports run with <code>strictApprovedWrite: true</code>,
                  so approving a proposal never silently mutates linked-bank transactions or creates automatic transfer
                  or planned-expense links outside what you reviewed. If every row already exists, Tracky returns{' '}
                  <code>all_rows_duplicates</code>.
                </li>
                <li>
                  <strong>Human-controlled Undo:</strong> whether you confirm via a 15-minute{' '}
                  <code>/app/mcp/approve/$proposalId</code> preview link (under <em>Write proposals</em>) or opt into{' '}
                  <em>Direct writes</em>, the batch appears in <strong>Settings → Import history</strong> (
                  <code>/app/settings/import</code>) tagged <strong>Assistant (MCP)</strong> with the same{' '}
                  <strong>Undo import</strong> button. Assistants have no delete or undo tool.
                </li>
              </ul>
              <p>
                You can inspect all three modules directly in the MIT repository on{' '}
                <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
                  GitHub ↗
                </a>
                : <code>src/lib/csv/parse.ts</code>, <code>convex/lib/csvDedupe.ts</code>, and{' '}
                <code>convex/banking/csvImport.ts</code>.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 9. FAQ */}
        <Section id="faq">
          <SectionHead
            kicker="CSV Import FAQ"
            title="Questions about privacy, currencies, duplicates, Undo, and MCP."
            subtitle="Direct answers verified against Tracky’s codebase."
          />
          <B1ArticleFaqList items={importBankCsvEnFaq} />
        </Section>
      </article>

      {/* OUTSIDE <article>: RELATED + FINAL CTA */}
      <RelatedLinksSection
        kicker="Read next"
        title="Zero-based budgeting, bank sync trade-offs, and MCP."
        items={[
          {
            kicker: 'Guide',
            title: 'Zero-based budgeting in 5 steps',
            description: 'How Ready to Assign, monthly buckets, and targets turn imported movements into a clear plan.',
            href: '/guides/zero-based-budgeting',
            ctaLabel: 'Read the budgeting guide →',
          },
          {
            kicker: 'Release',
            title: 'Connect your AI assistant to Tracky with MCP (v0.6.0)',
            description: 'OAuth 2.1 via WorkOS, 12 tools, 3 access levels, and undoable CSV imports via an assistant.',
            href: '/blog/connect-ai-assistant-mcp',
            ctaLabel: 'Read the MCP guide →',
          },
          {
            kicker: 'Feature',
            title: 'Bank connections vs. browser CSV import',
            description: 'Where self-hosted Enable Banking PSD2 sync fits alongside manual accounts and CSV exports.',
            href: '/features/bank-connections',
            ctaLabel: 'Compare sync options →',
          },
        ]}
      />

      <FinalCta
        headline="Clean CSV imports, shared deduplication, fail-closed Undo."
        meta="Local browser parsing · Exact minor-unit math · Shared SHA-256 dedupe · MIT license"
        primaryCta={<AuthCta auth={auth} locale="en" ctaLocation="marketing" variant="marigold" />}
        secondaryCta={
          <a className="mka-btn-outline-light" href="/demo">
            Try the read-only demo →
          </a>
        }
      />
    </AtelierSite>
  );
}
