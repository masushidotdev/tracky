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

const PUBLISH_DATE = '2026-12-18';
const ARTICLE_PATH = '/blog/connect-ai-assistant-mcp';
const ARTICLE_TITLE = 'Connect your AI assistant to Tracky with MCP (v0.6.0)';

const REPO_URL = 'https://github.com/masushidotdev/tracky';
const RELEASE_V060_URL = 'https://github.com/masushidotdev/tracky/releases/tag/v0.6.0';
const USER_DOC_EN_URL =
  'https://github.com/masushidotdev/tracky/blob/main/src/content/user-docs/en/connect-ai-assistant.mdx';
const SELFHOST_DOC_URL = 'https://github.com/masushidotdev/tracky/blob/main/docs/self-hosting.md#ai-assistants-mcp-server';
const ADR_0028_URL = 'https://github.com/masushidotdev/tracky/blob/main/docs/decisions/0028-mcp-server.md';
const MCP_SPEC_URL = 'https://modelcontextprotocol.io/';
const LLMS_TXT_URL = `${SITE_ORIGIN}/llms.txt`;
const SKILL_MD_URL = `${SITE_ORIGIN}/assistant/tracky/SKILL.md`;
const DOCKER_GUIDE_URL = `${SITE_ORIGIN}/blog/self-hosting-tracky-docker`;
const ZERO_BASED_PLAN_URL = `${SITE_ORIGIN}/features/zero-based-plan`;
const CASH_FLOW_URL = `${SITE_ORIGIN}/features/cash-flow`;
const OPEN_SOURCE_URL = `${SITE_ORIGIN}/open-source`;

export const connectAiAssistantMcpEnFaq: Array<FaqItem> = [
  {
    q: 'Is the Tracky MCP server available on the free plan?',
    a: 'Yes. MCP is open to every plan with no plan gate on the endpoint. Eleven of the 12 tools work on Free, including the short-term get_cash_forecast tool. Only get_long_term_projection is Pro-only and returns status upgrade_required on Free.',
  },
  {
    q: 'Can an assistant edit or delete my budget right after connecting?',
    a: 'No. Every newly connected assistant starts Read-only. It can only create write proposals or run direct writes after you change its access level in Settings -> Connected assistants, and Tracky exposes no delete, undo, data export, or bank-linking tools over MCP.',
  },
  {
    q: 'What is the difference between Write proposals and Direct writes?',
    a: 'Under Write proposals, each write tool validates arguments, stores a pending proposal with a 15-minute expiry, and returns an approval link to /app/mcp/approve/<proposalId> that you review and approve while signed in. Under Direct writes, opt-in per assistant, the four write tools execute immediately with transactional grant and kill-switch checks, idempotency, and audit logging. Explicit tracky:* scopes on the OAuth token can still narrow what Settings allows.',
  },
  {
    q: 'Does Tracky receive my bank CSV file when an assistant imports transactions?',
    a: 'No. Your assistant reads the CSV and maps the columns itself; Tracky never receives the file and only receives 1 to 100 normalized rows through propose_csv_import for a manual account. Where the original file is processed depends on your assistant. Tracky deduplicates against both previous CSV imports and existing manual transactions, and eligible batches can be undone in Settings -> Import history.',
  },
  {
    q: 'Is MCP turned on by default when self-hosting Tracky with Docker?',
    a: 'No. MCP_ENABLED and MCP_WRITES_ENABLED both default to false. Until you set MCP_ENABLED=true along with the required local MCP runtime variables (WORKOS_AUTHKIT_DOMAIN and MCP_RESOURCE_URL) and recreate convex-deploy and app, /mcp and the OAuth metadata routes return 404. Separately, you also need your WorkOS Resource Indicator and CIMD (plus DCR if a client requires it) configured in the WorkOS dashboard for OAuth sign-in to succeed.',
  },
];

export const Route = createFileRoute('/blog/connect-ai-assistant-mcp')({
  loader: loadMarketingAuth,
  head: () => {
    const description =
      'Tracky v0.6.0 adds an MCP server: OAuth 2.1 via WorkOS, 12 tools, a 3-level permission model, deduplicated CSV imports, and Docker self-hosting.';
    const url = `${SITE_ORIGIN}${ARTICLE_PATH}`;
    const image = ogImageFor('blog-connect-ai-assistant-mcp');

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
        faqJsonLd(connectAiAssistantMcpEnFaq.map((entry) => ({ question: entry.q, answer: entry.a }))),
        breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' },
          { name: ARTICLE_TITLE, path: ARTICLE_PATH },
        ]),
      ],
    });
  },
  component: ConnectAiAssistantMcpEn,
});

function ConnectAiAssistantMcpEn() {
  const auth = Route.useLoaderData();
  return <ConnectAiAssistantMcpEnView auth={auth} />;
}

export function ConnectAiAssistantMcpEnView({ auth }: { auth: MarketingAuth }) {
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
                <Chip tone="marigold">Release</Chip>
                <Chip tone="cobalt">MCP</Chip>
                <Chip tone="sage">v0.6.0</Chip>
                <time className="mka-stamp" dateTime={PUBLISH_DATE}>
                  18 Dec 2026
                </time>
              </ChipRow>

              <h1 className="mka-hero-headline">
                Connect your AI assistant to Tracky <span className="mka-accent-ink">with MCP.</span>
              </h1>

              <p className="mka-hero-dek">
                Tracky <strong>v0.6.0</strong> ships a remote Model Context Protocol server over Streamable HTTP:
                OAuth 2.1 through WorkOS, 12 tools, read-only connections by default, a three-level permission model,
                undoable CSV imports, and opt-in Docker self-hosting.
              </p>

              <aside aria-label="Release and documentation links" className="mka-hero-actions">
                <a
                  className="mka-btn-primary mka-btn-primary--lg"
                  href={RELEASE_V060_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View v0.6.0 on GitHub ↗
                </a>
                <a className="mka-btn-secondary" href={USER_DOC_EN_URL} target="_blank" rel="noopener noreferrer">
                  Read the user guide ↗
                </a>
              </aside>
            </div>
          </div>
        </header>

        {/* 2. INTRO */}
        <Section tone="parchment">
          <div className="mka-b1-prose">
            <p>
              Tracky already includes its own AI Analyst. MCP is for people who want to use the assistant they already
              work with every day — like Claude, ChatGPT, or another{' '}
              <a href={MCP_SPEC_URL} target="_blank" rel="noopener noreferrer">
                Model Context Protocol
              </a>{' '}
              client — to ask &ldquo;how much is left in Groceries?&rdquo; or turn a bank CSV into Tracky entries
              without manual exports or pasting credentials.
            </p>
            <p>
              In{' '}
              <a href={RELEASE_V060_URL} target="_blank" rel="noopener noreferrer">
                Tracky v0.6.0
              </a>
              , we added a remote MCP server to the MIT codebase. It is open to every plan (free and Pro), runs in the
              same Docker self-hosting stack, and stays off by default behind two runtime flags:{' '}
              <code>MCP_ENABLED</code> and <code>MCP_WRITES_ENABLED</code>. Below is how the auth boundary, the 12
              tools, the three permission levels, and the CSV safety rails actually work in code.
            </p>
          </div>
        </Section>

        {/* 3. HOW IT WORKS */}
        <Section id="how-it-works">
          <SectionHead
            kicker="Architecture & auth"
            title="How the MCP server works"
            subtitle="Streamable HTTP JSON-RPC 2.0, OAuth 2.1 through WorkOS, and why Tracky keeps authorization local."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="01" title="Endpoint, transport, and token isolation">
              <p>
                On the hosted app the endpoint is <code>https://www.trytracky.app/mcp</code> (on a self-hosted install,{' '}
                <code>https://&lt;your-domain&gt;/mcp</code>). Requests travel through a thin Cloudflare Worker
                passthrough (<code>src/lib/mcp-proxy.ts</code>) that bypasses <code>authkitMiddleware()</code> on{' '}
                <code>/mcp</code> and the two RFC 9728 metadata paths (
                <code>/.well-known/oauth-protected-resource</code> and{' '}
                <code>/.well-known/oauth-protected-resource/mcp</code>), rejects query-string tokens and non-canonical
                apex-host calls, and forwards to a Convex HTTP action (<code>convex/mcp/http.ts</code>).
              </p>
              <p>
                Two deliberate engineering choices shape the surface area:
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Zero MCP SDK and zero <code>jose</code>:</strong> the JSON-RPC 2.0 Streamable HTTP handler (
                  <code>convex/mcp/protocol.ts</code>) and the Web Crypto RS256 verifier (
                  <code>convex/mcp/verify.ts</code>) are hand-written in standard Web APIs to stay small and pass
                  Tracky&apos;s strict Convex runtime check.
                </li>
                <li>
                  <strong>MCP tokens never enter Convex&apos;s app auth layer:</strong> <code>convex/auth.config.ts</code>{' '}
                  does not accept AuthKit MCP issuers. Only <code>convex/mcp/verify.ts</code> verifies them — checking
                  the JWKS signature, <code>iss</code>, strict single-string <code>aud</code> equal to the canonical
                  MCP URL, <code>exp</code>, <code>sub</code>, <code>sid</code>, and <code>client_id</code>, while
                  rejecting <code>sub_profile: &quot;ai_agent&quot;</code> — and dispatches only to an explicit allowlist
                  of internal functions.
                </li>
              </ul>
              <p>
                Account deletion, full data export, PSD2 bank connections, Telegram linking, analytics consent, and
                settings writes are excluded from MCP entirely.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="02" title="OAuth 2.1 through WorkOS and why connections start Read-only">
              <p>
                Sign-in uses OAuth 2.1 with PKCE against WorkOS AuthKit. Tracky advertises its canonical resource URL
                and WorkOS AuthKit issuer via RFC 9728 Protected Resource Metadata with{' '}
                <code>bearer_methods_supported: [&quot;header&quot;]</code>. Client registration itself lives on WorkOS
                Connect, not inside Tracky: self-host operators enable{' '}
                <strong>Client ID Metadata Document (CIMD)</strong> in the WorkOS dashboard, and enable{' '}
                <strong>Dynamic Client Registration (DCR)</strong> only when a client still requires it (for example,
                MCP Inspector v2.20.0 did).
              </p>
              <p>
                By default, WorkOS Connect only issues standard OIDC scopes (<code>openid</code>, <code>profile</code>,{' '}
                <code>email</code>, <code>offline_access</code>) to dynamically registered clients, and custom MCP
                scopes in WorkOS are configured environment-wide rather than per user or per client. Because we cannot
                rely on WorkOS alone to express per-assistant write permissions, Tracky owns authorization locally in{' '}
                <code>mcpGrants</code> (keyed by <code>userId</code> + <code>clientId</code> + <code>grantId</code>).
                The first time a connection calls <code>/mcp</code>, Tracky creates its grant with{' '}
                <code>[&quot;tracky:read&quot;]</code> only. An assistant can never grant itself write access.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 4. THE 12 TOOLS */}
        <Section id="tools" tone="parchment">
          <SectionHead
            kicker="Tool surface"
            title="12 tools: 8 read, 4 write"
            subtitle="Structured JSON payloads, integer minor-unit money strings, and bounded pagination."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="03" title="Read tools (tracky:read)">
              <ul className="mka-b1-plain-list">
                <li>
                  <code>list_accounts</code> — visible accounts and their latest booked balances, mapped to an
                  allowlisted DTO (up to 100 accounts).
                </li>
                <li>
                  <code>get_budget</code> — your <a href={ZERO_BASED_PLAN_URL}>zero-based Plan</a> for the current
                  local month or a <code>YYYY-MM</code> period: <em>assigned</em>, <em>activity</em>, and{' '}
                  <em>available</em> per plan bucket.
                </li>
                <li>
                  <code>search_transactions</code> — filter by date range, account, category, direction/amount, status,
                  or text with offset pagination (default 25, max 50 per page, max offset 4,950; no opaque cursors).
                  Private <code>note</code> and <code>remittanceInformation</code> fields are omitted.
                </li>
                <li>
                  <code>get_cash_forecast</code> — short-term <a href={CASH_FLOW_URL}>Cash Flow</a> forecast for the
                  current planning cycle or unpaid upcoming commitments up to 24 months ahead. Available on every plan.
                </li>
                <li>
                  <code>get_long_term_projection</code> — multi-year net-worth and retirement projection (
                  <strong>Pro plan only</strong>; returns <code>status: &quot;upgrade_required&quot;</code> on Free, or{' '}
                  <code>&quot;needs_onboarding&quot;</code> if not set up).
                </li>
                <li>
                  <code>get_profile</code> — strictly three fields: <code>plan</code>, <code>timeZone</code>, and{' '}
                  <code>locale</code>. Never returns your name, email, or account IDs.
                </li>
                <li>
                  <code>list_categories</code> — your expense and income classification categories.
                </li>
                <li>
                  <code>get_proposal</code> — check whether a write proposal created by the same connection is{' '}
                  <code>pending</code>, <code>executed</code>, <code>rejected</code>, or <code>expired</code> (listed
                  only when <code>MCP_WRITES_ENABLED=true</code>).
                </li>
              </ul>
              <p>
                When the server operator disables writes (<code>MCP_WRITES_ENABLED=false</code>),{' '}
                <code>tools/list</code> exposes only the 7 core read tools — hiding <code>get_proposal</code> and the 4
                write tools.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="04" title="Write tools (tracky:write) and money format">
              <ul className="mka-b1-plain-list">
                <li>
                  <code>create_manual_account</code> — creates a manual account (<code>CASH</code>, <code>CARD</code>,{' '}
                  <code>CACC</code>, <code>SVGS</code>, <code>INVS</code>, or <code>ASST</code>) with an optional alias
                  and signed opening balance (defaults to <code>&quot;0&quot;</code>). Never connects a bank.
                </li>
                <li>
                  <code>add_manual_transaction</code> — records an expense (<code>DBIT</code>) or income (
                  <code>CRDT</code>) on a manual account (booking date from 366 days back to 31 days ahead in the
                  user&apos;s local time zone; future dates are stored as scheduled <code>SCHD</code>).
                </li>
                <li>
                  <code>assign_to_category</code> — sets an absolute assigned amount for one plan bucket (
                  <code>bucketId</code>) in one month (<code>YYYY-MM</code>, from 1 month back to 12 months ahead, never
                  before the plan start; <code>&quot;0&quot;</code> clears the month).
                </li>
                <li>
                  <code>propose_csv_import</code> — imports 1 to 100 normalized transaction rows into a manual account.
                </li>
              </ul>
              <p>
                Tracky stores money as 64-bit integer minor units rather than floating-point numbers. On the MCP wire,
                monetary values are integer minor-unit decimal strings; money responses include an ISO currency code —
                for example <code>{`{ "amountMinor": "1250", "currency": "EUR" }`}</code> for 12.50 EUR — while some
                inputs (such as <code>search_transactions</code> amount filters or an omitted currency in{' '}
                <code>assign_to_category</code>) inherit or infer the currency from the target account or plan.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 5. PERMISSIONS & SAFETY */}
        <Section id="permissions">
          <SectionHead
            kicker="Permissions"
            title="Three access levels, token narrowing, and audit trails"
            subtitle="You choose what each connected assistant is allowed to do in Settings -> Connected assistants."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="05" title="Read-only, Write proposals, and opt-in Direct writes">
              <p>
                Open <strong>Settings → Connected assistants</strong> to manage each connection independently (up to 50
                connections listed, including revoked ones):
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Read-only (default):</strong> the assistant can query your data but cannot create proposals or
                  apply changes. Switching an assistant back to Read-only also blocks approval of any pending proposals
                  it already created.
                </li>
                <li>
                  <strong>Write proposals:</strong> calling any write tool validates inputs, pins target IDs (
                  <code>accountId</code>, <code>planId</code>, <code>bucketId</code>, currency), writes a proposal row
                  in <code>mcpProposals</code> with a 15-minute expiry, and returns <code>status: &quot;pending&quot;</code>,{' '}
                  <code>requiresUserApproval: true</code>, and an approval link at{' '}
                  <code>/app/mcp/approve/$proposalId</code>. Opening the link while signed in renders the exact values
                  stored by Tracky (never URL parameters), and GET never applies anything. Clicking{' '}
                  <strong>Approve &amp; apply</strong> executes a single authenticated transaction that re-checks
                  ownership, grant status, expiry, kill switch, and account-deletion state.
                </li>
                <li>
                  <strong>Direct writes (opt-in per assistant):</strong> the four write tools execute immediately and
                  return <code>status: &quot;executed&quot;</code> with <code>requiresUserApproval: false</code>. Tracky
                  shows a reminder under that connection while Direct writes is active. Inside the Convex mutation,
                  Tracky transactionally re-checks <code>MCP_WRITES_ENABLED</code>, grant revocation, and the{' '}
                  <code>tracky:write</code> + <code>tracky:direct_write</code> scopes before writing.
                </li>
              </ul>
              <p>
                Every write call — whether proposed or direct — requires an <code>idempotencyKey</code> (16–64
                characters matching <code>[A-Za-z0-9._:-]</code>), enforced as unique per user alongside a SHA-256 hash
                of canonical arguments. Retries from the same connection with the same key and arguments return the
                original result instead of duplicating entries, while reusing a key from another connection or with
                different arguments is rejected with <code>idempotency_conflict</code>. Tool activity is recorded in{' '}
                <code>mcpAuditLog</code> with the grant ID, tool name, outcome, and token <code>jti</code> when present
                (audit inserts are skipped during account deletion and repeated rate-limit denials are coalesced within
                10 seconds); raw tokens are never logged. Clicking <strong>Revoke</strong> immediately sets{' '}
                <code>revokedAtMs</code> on that grant in Tracky, blocking reads, writes, and pending proposal approvals
                right away (note: revocation is enforced locally in Tracky and does not call WorkOS to delete the
                upstream Connect authorization).
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="06" title="Token-scope narrowing and rate limits">
              <p>
                If an OAuth access token carries explicit <code>tracky:*</code> scopes, Tracky intersects them with the
                local grant in Settings (while ignoring standard OIDC scopes like <code>openid</code>,{' '}
                <code>profile</code>, <code>email</code>, and <code>offline_access</code>). Token scopes can only narrow
                permissions, never widen them: an assistant set to <strong>Direct writes</strong> whose token only
                carries <code>tracky:write</code> still produces a pending approval proposal, and a token carrying only{' '}
                <code>tracky:read</code> cannot write at all. Assistants must check the returned <code>status</code> and{' '}
                <code>requiresUserApproval</code> rather than assuming the outcome.
              </p>
              <p>
                There are no business or plan caps on writes — only availability and abuse limits backed by{' '}
                <code>@convex-dev/rate-limiter</code>: 120 requests/min per grant (240 per user), 60 read calls/min per
                grant (120 per user), and 15 write/proposal calls/min per grant (30 per user), plus a 64 KB cap on both
                streaming request bodies and serialized JSON-RPC response envelopes (lists trim cleanly with{' '}
                <code>truncated: true</code>).
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 6. CSV IMPORT & PROMPT-INJECTION SAFETY */}
        <Section id="csv-and-safety" tone="parchment">
          <SectionHead
            kicker="CSV & threat model"
            title="Deduplicated CSV imports, Undo import, and untrusted text"
            subtitle="How Tracky handles bank exports through an assistant and what prompt-injection boundaries can and cannot do."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="07" title="CSV import without uploading the file, shared dedupe, and Undo">
              <p>
                With <code>propose_csv_import</code>, Tracky never receives your raw CSV file. Your assistant reads the
                CSV and maps the columns itself, sending only 1 to 100 normalized rows over MCP (booking date from{' '}
                <code>1970-01-01</code> up to your local today — no future dates — direction, positive minor-unit
                amount, currency, description up to 200 characters, optional counterparty) targeting a{' '}
                <strong>manual account only</strong>. Where the original CSV file is processed depends on the assistant
                you use.
              </p>
              <p>
                Deduplication shares <code>convex/lib/csvDedupe.ts</code> with the browser CSV wizard: descriptions are
                NFKC-normalized, trimmed, lowercased, and whitespace-collapsed, then hashed with SHA-256 alongside date,
                direction, amount, and currency — and rows are also matched against existing manual transactions on the
                same account and date. If every row you sent already exists, Tracky returns code{' '}
                <code>all_rows_duplicates</code> and imports nothing.
              </p>
              <p>
                Duplicates are rechecked at execution time, so a proposal can finish <code>executed</code> with zero new
                rows (a no-op) if those transactions were added before approval. Any CSV import that adds at least one
                transaction — whether approved via proposal or applied under Direct writes — creates a batch in{' '}
                <code>csvImports</code>, appears under <strong>Settings → Import history</strong> (tagged{' '}
                <strong>Web</strong> or <strong>Assistant (MCP)</strong>), and can be undone there. Clicking{' '}
                <strong>Undo import</strong> removes exactly the transactions that batch added and reverses its balance
                delta. Tracky refuses undo if the import is still running, if an imported transaction was edited,
                reclassified, deleted, matched as a transfer, or linked to a subscription, a planned expense or a
                manual/edited planned-expense occurrence payment (untouched automatic occurrence payments are reversed
                atomically), a money box, an instalment, or a card statement, if the manual account balance was reset
                afterward, or if linked records cannot be verified atomically. Assistants have no delete or undo tool —
                only you can undo, in Tracky.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="08" title="Prompt injection and honest privacy boundaries">
              <p>
                Bank transfer references, merchant descriptions, counterparty names, and CSV rows are attacker-controlled
                text. For text returned by read tools, Tracky strips control, Unicode bidirectional, and zero-width
                characters (<code>convex/mcp/sanitize.ts</code>), generally caps those fields at 140 characters
                (proposal previews and summaries can be longer), omits free-form <code>note</code> and{' '}
                <code>remittanceInformation</code>, and marks tool descriptions to treat returned text as untrusted
                data. On the write side, CSV descriptions and counterparties containing prohibited characters are
                rejected rather than silently stripped.
              </p>
              <p>
                Text hygiene alone never stops a determined prompt injection. The real boundary is capability design:
                read-only by default, no delete or undo tools, no export or outbound-network tools, and out-of-band web
                approval under Write proposals. Still, be clear about what Tracky cannot control: while{' '}
                <code>get_profile</code> hides your name and email, account names and transaction descriptions can still
                contain personal details, and Read-only prevents changes inside Tracky, not an assistant forwarding what
                it reads to another tool or website. Connect only assistants you trust with your financial data.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 7. SELF-HOSTING & DISCOVERY */}
        <Section id="self-hosting-and-discovery">
          <SectionHead
            kicker="Self-hosting & discovery"
            title="Running MCP on Docker and machine-readable assistant guides"
            subtitle="Off by default in Docker Compose, runtime-configurable without rebuilding, plus /llms.txt and SKILL.md."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="09" title="Enabling MCP on a self-hosted Docker install">
              <p>
                On a <a href={DOCKER_GUIDE_URL}>Docker self-hosted</a> instance, <code>MCP_ENABLED</code> and{' '}
                <code>MCP_WRITES_ENABLED</code> both default to <code>false</code>, so <code>/mcp</code> and both
                metadata routes return <code>404</code> out of the box. To turn MCP on, configure your WorkOS Resource
                Indicator and CIMD (plus DCR if a client needs it) in your WorkOS dashboard, add the runtime variables
                to <code>.env</code>, and recreate <code>convex-deploy</code> and <code>app</code>:
              </p>
              <B1CodeBlock>{`# Add to .env (all MCP variables are runtime — no image rebuild needed)
MCP_ENABLED=true
MCP_WRITES_ENABLED=false
WORKOS_AUTHKIT_DOMAIN=your-env.authkit.app
MCP_RESOURCE_URL=https://tracky.example.com/mcp
MCP_ALLOWED_ORIGINS=

docker compose up -d --force-recreate convex-deploy app`}</B1CodeBlock>
              <p>
                If you expose <code>/mcp</code> publicly, add request rate limits in your reverse proxy (
                <code>docker/edge.mjs</code> does not rate-limit pre-auth traffic). You can stop writes at any time by
                setting <code>MCP_WRITES_ENABLED=false</code> or shut off the endpoint completely with{' '}
                <code>MCP_ENABLED=false</code> and recreating the same two services. Full operator steps are in{' '}
                <a href={SELFHOST_DOC_URL} target="_blank" rel="noopener noreferrer">
                  docs/self-hosting.md ↗
                </a>
                .
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="10" title="Discovery for assistants: /llms.txt, SKILL.md, and source links">
              <p>
                Tracky publishes two plain-text entry points so assistants and tool builders can learn the exact tool
                contracts and safety rules without scraping HTML:
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <a href={LLMS_TXT_URL}>{LLMS_TXT_URL}</a> — setup overview, access-level rules, money format, and
                  links to product documentation.
                </li>
                <li>
                  <a href={SKILL_MD_URL}>{SKILL_MD_URL}</a> — structured <code>SKILL.md</code> assistant guide covering
                  all 12 tools, pagination, idempotency keys, CSV reporting, and error codes.
                </li>
                <li>
                  <a href={USER_DOC_EN_URL} target="_blank" rel="noopener noreferrer">
                    Connect an AI assistant (user guide on GitHub) ↗
                  </a>{' '}
                  — end-user walkthrough for connecting, choosing access levels, approving proposals, and undoing CSV
                  imports.
                </li>
                <li>
                  <a href={ADR_0028_URL} target="_blank" rel="noopener noreferrer">
                    ADR 0028: MCP server architecture &amp; threat model ↗
                  </a>{' '}
                  — the full design record in{' '}
                  <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
                    masushidotdev/tracky ↗
                  </a>
                  .
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 8. FAQ */}
        <Section id="faq" tone="parchment">
          <SectionHead
            kicker="MCP FAQ"
            title="Questions about plans, permissions, CSV imports, and self-hosting."
            subtitle="Direct answers verified against v0.6.0."
          />
          <B1ArticleFaqList items={connectAiAssistantMcpEnFaq} />
        </Section>
      </article>

      {/* OUTSIDE <article>: RELATED + FINAL CTA */}
      <RelatedLinksSection
        kicker="Read next"
        title="Self-hosting, architecture, and how Tracky budgets."
        items={[
          {
            kicker: 'Guide',
            title: 'Self-host Tracky with Docker: a step-by-step guide',
            description: 'Docker Compose setup, WorkOS configuration, backups, and zero-telemetry build flags.',
            href: '/blog/self-hosting-tracky-docker',
            ctaLabel: 'Read Docker guide →',
          },
          {
            kicker: 'Feature',
            title: 'Zero-based Plan & targets',
            description: 'How Ready to Assign, plan buckets, targets, and previewed Auto-Assign work.',
            href: '/features/zero-based-plan',
            ctaLabel: 'Explore the Plan →',
          },
          {
            kicker: 'Open source',
            title: 'Architecture, MIT license & contributing',
            description: 'Inspect the repository layout, security policy, and local development workflow.',
            href: OPEN_SOURCE_URL.replace(SITE_ORIGIN, ''),
            ctaLabel: 'Read Open Source →',
          },
        ]}
      />

      <FinalCta
        headline="Your budget, your assistant, your guardrails."
        meta="OAuth 2.1 via WorkOS · Read-only by default · Undoable CSV imports · MIT license"
        primaryCta={<AuthCta auth={auth} locale="en" ctaLocation="marketing" variant="marigold" />}
        secondaryCta={
          <a className="mka-btn-outline-light" href={RELEASE_V060_URL} target="_blank" rel="noopener noreferrer">
            View v0.6.0 on GitHub ↗
          </a>
        }
      />
    </AtelierSite>
  );
}
