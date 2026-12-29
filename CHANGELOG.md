# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

- **Tracky vs Goodbudget blog article (EN/IT)**: Added bilingual comparison blog articles at `/blog/tracky-vs-goodbudget` and `/it/blog/tracky-vs-goodbudget`.

## [0.6.0] - 2026-12-18

### Added

- **MCP server for personal assistants (decision 0028), off by default**: optional Model Context Protocol server behind `MCP_ENABLED` and `MCP_WRITES_ENABLED` (both `false` by default), exposing 12 tools (8 read, 4 write) over Streamable HTTP JSON-RPC 2.0 with WorkOS OAuth 2.1 RS256 verification.
  - **Phase 1 read-only MCP server**: Web Crypto RS256 JWT verifier (`convex/mcp/verify.ts`), JSON-RPC 2.0 Streamable HTTP handler (`convex/mcp/protocol.ts`, `convex/mcp/http.ts`), RFC 9728 well-known protected-resource metadata routes, Cloudflare Worker passthrough (`src/lib/mcp-proxy.ts`), `mcpGrants` (read-only by default) and `mcpAuditLog` tables wired into GDPR export and account erasure, abuse rate limits, and 7 core read tools (`list_accounts`, `get_budget`, `search_transactions`, `get_cash_forecast`, `get_long_term_projection` on Pro, `get_profile`, `list_categories`). ([#134](https://github.com/masushidotdev/tracky/pull/134))
  - **Phase 2 confirmed write proposals & Connected assistants**: added `add_manual_transaction`, `assign_to_category`, and `get_proposal` with 15-minute TTL and idempotency keys (`mcpProposals`), the `/app/mcp/approve/$proposalId` in-app approval page, the **Connected assistants** / **Assistenti connessi** card in `/app/settings`, `MCP_WRITES_ENABLED` gating across Convex and Docker self-hosting, and consent-gated MCP PostHog events. ([#136](https://github.com/masushidotdev/tracky/pull/136))
  - **Phase 3 CSV import proposal, shared dedupe & Undo import**: added `propose_csv_import` (up to 100 rows into manual accounts), shared NFKC + SHA-256 deduplication (`convex/lib/csvDedupe.ts`), `csvImports` batch tracking wired into GDPR export and erasure, paginated CSV preview on `/app/mcp/approve/$proposalId`, and atomic **Undo import** in **Settings -> Import history** (`CSV imports`). ([#137](https://github.com/masushidotdev/tracky/pull/137))
  - **`create_manual_account` & opt-in Direct writes**: added the fourth write tool `create_manual_account` (`CASH`, `CARD`, `CACC`, `SVGS`, `INVS`, `ASST`, optional alias and signed opening balance), expanded **Settings -> Connected assistants** to three per-assistant access levels (**Read-only**, **Write proposals**, **Direct writes**), and allowed all four write tools to execute immediately under opt-in **Direct writes** with transactional grant/kill-switch checks, audit logging, and undoable CSV batches. ([#140](https://github.com/masushidotdev/tracky/pull/140))
  - **Public `/llms.txt` and assistant guide**: published `public/llms.txt` and `public/assistant/tracky/SKILL.md`, and bumped MCP `serverInfo.version` to `0.6.0`.

### Fixed

- **Phase 1 MCP hardening and review fixes**: rejected WorkOS deleted profiles (`userProfiles.status === 'deleted'`) and re-checked the deletion fence inside `recordAuditLog`, bounded request/response envelopes to 64 KB with streaming reads and strict JSON-RPC/header validation, enforced child `userId` ownership checks and rate-limiter resets during erasure, excluded private `note` text from `search_transactions`, fixed `get_cash_forecast` horizon queries beyond 3 months and already-paid occurrence filtering, and wired self-hosting MCP variables through Docker Compose and the Worker proxy. ([#135](https://github.com/masushidotdev/tracky/pull/135))
- **WorkOS OIDC token scopes on MCP grants**: ignored non-Tracky OIDC scopes (`openid`, `profile`, `email`, `offline_access`) when intersecting token scope claims with local `mcpGrants` scopes, while continuing to enforce explicit `tracky:*` token scopes as an upper bound. ([#139](https://github.com/masushidotdev/tracky/pull/139))
- **Manual ↔ CSV deduplication & duplicate-only batch reporting**: matched CSV import rows against existing manual transactions by account, date, direction, amount, currency, and normalized description, and returned `all_rows_duplicates` instead of `invalid_arguments` when every row in `propose_csv_import` already exists. ([#140](https://github.com/masushidotdev/tracky/pull/140))

### Documentation

- Added MCP server sections to `docs/self-hosting.md` and `docs/self-hosting.it.md`, EN/IT user guides (`src/content/user-docs/{en,it}/connect-ai-assistant.mdx`), ADR `docs/decisions/0028-mcp-server.md`, and MCP edge/schema/wire-format test coverage. ([#134](https://github.com/masushidotdev/tracky/pull/134), [#138](https://github.com/masushidotdev/tracky/pull/138))
- Published the EN/IT Connect an AI assistant user guides (un-drafted and updated for all 12 tools including `create_manual_account`, the 3-level permission model with **Direct writes**, token-scope narrowing, exact disabled-writes banner copy, privacy guidance, and full CSV undo refusal conditions) and updated the MCP sections in `docs/self-hosting.md` and `docs/self-hosting.it.md`.

### Notes

- **Self-hosting**: `docker-compose.yml`, `docker/entrypoint.sh`, and `docker/convex-deploy.sh` now support optional MCP runtime variables (`MCP_ENABLED`, `MCP_WRITES_ENABLED`, `WORKOS_AUTHKIT_DOMAIN`, `MCP_RESOURCE_URL`, `MCP_ALLOWED_ORIGINS`, `CONVEX_SITE_ORIGIN`); MCP remains off by default (`MCP_ENABLED=false`, `MCP_WRITES_ENABLED=false`) with no required changes for existing installs.

**Full changelog**: https://github.com/masushidotdev/tracky/compare/v0.5.0...v0.6.0

## [0.5.0] - 2026-12-18

### Added

- **Per-user IANA time zone support (decision 0027)**: Tracky now resolves "today", "this month", and "this year" in each user's IANA time zone instead of UTC across the server and browser.
  - Added `userSettings.timeZone` (optional, defaults to `UTC`), `setTimeZone`/`seedTimeZone` mutations, and centralized `localDate`/`localPeriod` helpers in `convex/lib/localDate.ts` and `convex/lib/userTimeZone.ts`. ([#119](https://github.com/masushidotdev/tracky/pull/119))
  - Added a **Time zone** / **Fuso orario** selector card in `/app/settings` (EN/IT) that automatically seeds the browser's zone on first visit and remounts the app subtree on change without rewriting historical dates. ([#122](https://github.com/masushidotdev/tracky/pull/122), [#123](https://github.com/masushidotdev/tracky/pull/123))
  - Documented the Time zone setting and known SSR/open-tab midnight limit in the EN and IT Settings user guides and `docs/decisions/0027-user-local-dates.md`. ([#116](https://github.com/masushidotdev/tracky/pull/116), [#132](https://github.com/masushidotdev/tracky/pull/132))

### Fixed

- **UTC midnight rollover bug across Plan, manual transactions, banking, planning, subscriptions, forecast, and Analyst**:
  - Migrated Plan period/date helpers, snapshots, category spending, notifications, and manual transaction `BOOK`/`SCHD` classification to the user's time zone, and changed `promoteDueScheduledTransactions` to run hourly per owner's local day. ([#120](https://github.com/masushidotdev/tracky/pull/120), [#121](https://github.com/masushidotdev/tracky/pull/121))
  - Migrated browser date defaults (`todayIso`, `currentPeriod`, report presets, forecast year, inline entry) to the user's stored time zone, with `src/lib/no-utc-clock.test.ts` guarding against regressions. ([#122](https://github.com/masushidotdev/tracky/pull/122))
  - Fixed `DatePickerInput` and subscription start date picker off-by-one shifts east and west of Greenwich (`pickerDateToIsoDate` and `parsePickerDate`). ([#118](https://github.com/masushidotdev/tracky/pull/118), [#130](https://github.com/masushidotdev/tracky/pull/130))
  - Migrated credit facilities (including per-user `autoCloseDueUsageCycles`), loans, pay-down projections, manual accounts, balance history, PSD2 sync windows, and CSV import triage budgets to the user's time zone. ([#130](https://github.com/masushidotdev/tracky/pull/130))
  - Migrated planning, money boxes, subscriptions, forecast scenarios/seeds/projections, Analyst tools, and proactive Analyst job dispatchers to the user's time zone, with `convex/no-utc-clock.test.ts` forbidding raw UTC wall-clock date reads on the server. ([#132](https://github.com/masushidotdev/tracky/pull/132))

### Changed

- **Staging Worker configuration**: Scoped `env.staging` in `wrangler.jsonc` with explicit empty `routes` so staging deploys stay isolated from production domains. ([#131](https://github.com/masushidotdev/tracky/pull/131))

### Dependencies

- Bumped `convex` from `1.51.0` to `1.51.2`. ([#125](https://github.com/masushidotdev/tracky/pull/125))
- Bumped `@content-collections/core` from `0.15.3` to `0.15.5`. ([#126](https://github.com/masushidotdev/tracky/pull/126))
- Bumped `recharts` from `3.10.1` to `3.11.3`. ([#127](https://github.com/masushidotdev/tracky/pull/127))
- Bumped `ai` from `7.1.4` to `7.1.5`. ([#128](https://github.com/masushidotdev/tracky/pull/128))
- Resolved `convex-helpers` / `minimatch` and `semver` ReDoS (GHSA-rfgr-cjwv-66j6) advisories via `npm audit fix`. ([#117](https://github.com/masushidotdev/tracky/pull/117), [#129](https://github.com/masushidotdev/tracky/pull/129))

### Notes

- **Self-hosting**: No changes to `Dockerfile`, `docker-compose.yml`, `docker/`, `.env.selfhost.example`, or required environment variables since `v0.4.0`.

**Full changelog**: https://github.com/masushidotdev/tracky/compare/v0.4.0...v0.5.0

## [0.4.0] - 2026-12-11

### Added

- **Public zero-based plan demo (EN/IT)**: Added a read-only demo of the zero-based Plan at `/demo/plan` (EN) and `/it/demo/piano` (IT), backed by a deterministic fake euro household (income 2.400 €, 4 groups, 10 buckets, Ready to assign = 0) with a fake-data banner, sitemap entries and links to and from `/demo`. A test pins the zero-based invariants. ([#107](https://github.com/masushidotdev/tracky/pull/107))
- **Tracky vs Firefly III blog article (EN/IT)**: Added bilingual comparison blog articles at `/blog/tracky-vs-firefly-iii` and `/it/blog/tracky-vs-firefly-iii`, with the maintainer disclosure up front and where Firefly III is the better choice. ([#113](https://github.com/masushidotdev/tracky/pull/113))
- **CSV booking dates with ISO timestamps**: CSV import now accepts ISO timestamps (for example `2026-12-04T00:15+01:00`) in the booking date column when the date format is automatic or `YYYY-MM-DD`. The time and optional offset are validated, then the written calendar date is used. The EN and IT CSV guides include an offset example. Community contribution by @izbari. ([#102](https://github.com/masushidotdev/tracky/pull/102))
- **Caddy reverse-proxy example for self-hosting**: The English self-hosting guide now has a minimal Caddyfile for the app, the Convex API and Convex HTTP actions. Community contribution by @Imhamza86. ([#104](https://github.com/masushidotdev/tracky/pull/104))

### Fixed

- **Category spending counted two months**: `getSpendingByCategory` computed the end of the month twice, so category spending for `2026-07` also included all of August. Category spending and the Analyst spending read now share one `periodEndDate` / `currentPeriod`, and an architecture test fails if another copy is declared under `convex/`. Found and fixed by samwise, the repo's review agent. ([#106](https://github.com/masushidotdev/tracky/pull/106))

### Tests

- Added unit tests for `src/lib/format.ts`. Community contribution by @h55n. ([#103](https://github.com/masushidotdev/tracky/pull/103))
- Added unit tests for `parseBankConnectionSearch` and `isNavItemActive`. Community contribution by @NginxL. ([#105](https://github.com/masushidotdev/tracky/pull/105))

### Dependencies

- Bumped `ai` from `7.0.150` to `7.1.4` together with `@ai-sdk/otel` from `1.0.150` to `1.0.195`, so the tree keeps a single copy of the provider types (supersedes Dependabot #108). ([#114](https://github.com/masushidotdev/tracky/pull/114))
- Bumped `lucide-react` from `1.61.0` to `1.88.0`. ([#112](https://github.com/masushidotdev/tracky/pull/112))
- Bumped `tailwindcss` from `4.3.3` to `4.3.5`. ([#111](https://github.com/masushidotdev/tracky/pull/111))
- Bumped `vitest` from `5.0.5` to `5.1.2`. ([#110](https://github.com/masushidotdev/tracky/pull/110))
- Bumped `convex-test` from `0.0.64` to `0.0.76`. ([#109](https://github.com/masushidotdev/tracky/pull/109))

### Notes

- **Self-hosting**: No changes to `Dockerfile`, `docker-compose.yml`, `docker/`, `.env.selfhost.example`, or required environment variables since `v0.3.0`.

**Full changelog**: https://github.com/masushidotdev/tracky/compare/v0.3.0...v0.4.0

## [0.3.0] - 2026-12-04

### Added

- **Public no-signup dashboard demo (EN/IT)**: Added a read-only interactive dashboard demo at `/demo` (EN) and `/it/demo` (IT) backed by deterministic in-memory fake euro data, a prominent fake-data banner, localized dashboard components, sitemap entries, a "Demo" link in the header navigation, "Try the demo →" / "Prova la demo →" links in the landing hero, and "Try the demo" / "Prova la demo" links in the footer. ([#91](https://github.com/masushidotdev/tracky/pull/91))
- **Consent-gated demo analytics**: Added `demo_viewed` and `demo_cta_clicked` events (allowlisted enums, no PII) on `/demo` and `/it/demo` so visits and CTA clicks fire only after analytics consent is granted; self-hosted installs remain silent. ([#93](https://github.com/masushidotdev/tracky/pull/93))
- **Tracky vs Actual Budget comparison pages (EN/IT)**: Added bilingual comparison pages at `/vs-actual-budget` and `/it/vs-actual-budget` with hreflang, FAQ JSON-LD, footer links, and sitemap entries. ([#80](https://github.com/masushidotdev/tracky/pull/80))
- **Tracky vs Actual Budget blog article & illustrations (EN/IT)**: Added bilingual decision-guide blog articles at `/blog/tracky-vs-actual-budget` and `/it/blog/tracky-vs-actual-budget` ([#82](https://github.com/masushidotdev/tracky/pull/82)), along with paper-craft hero cover and Cash Flow calendar figures (WebP + JPEG) and a photographic 1200×630 JPEG OG/Twitter image ([#90](https://github.com/masushidotdev/tracky/pull/90)).
- **Tracky vs YNAB blog article & illustrations (EN/IT)**: Added bilingual comparison blog articles at `/blog/tracky-vs-ynab` and `/it/blog/tracky-vs-ynab` ([#94](https://github.com/masushidotdev/tracky/pull/94)), along with paper-craft hero cover and zero-based assignment figures (WebP + JPEG) and a photographic 1200×630 JPEG OG/Twitter image ([#95](https://github.com/masushidotdev/tracky/pull/95)).

### Changed

- **Signup CTAs & "demo" terminology cleanup**: Renamed hosted-product signup CTAs, navigation, and marketing copy across public EN/IT pages so "demo" refers exclusively to the no-signup `/demo` and `/it/demo` routes ("Start free →" / "Inizia gratis →", "Open the app →" / "Apri l'app →", "Cloud vs self-host" / "Cloud o self-host", and "hosted app" / "app ospitata"). ([#92](https://github.com/masushidotdev/tracky/pull/92))
- **Actual Budget 26.12 comparison refresh**: Updated the EN/IT Tracky vs Actual Budget comparison pages and blog articles for Actual Budget 26.12.0 (general availability of Enable Banking and Akahu, per-budget API keys, 5-year budgeting, and experimental forecast comparison and Monte Carlo one-off withdrawals). ([#94](https://github.com/masushidotdev/tracky/pull/94))

### Fixed

- **Deferred onboarding analytics & `signup_completed` retry**: Buffered `first_*` onboarding events (`first_csv_import_completed`, `first_plan_created`, `first_transaction_created`, `first_bank_account_connected`) in `localStorage` until analytics consent is granted (discarded on rejected consent or logout; never written on self-hosted or unconfigured installs), and retried `claimSignupMilestone` after transient failures so `signup_completed` is not silently dropped. ([#81](https://github.com/masushidotdev/tracky/pull/81))

### Security

- **`cross-spawn` override**: Pinned `cross-spawn@7.1.2` via npm `overrides`. ([#81](https://github.com/masushidotdev/tracky/pull/81))
- **`ws` override (GHSA-37g9-w4hg-h9qr)**: Pinned `ws@8.23.1` via npm `overrides` to address GHSA-37g9-w4hg-h9qr (memory exhaustion DoS via unbounded automatic pong responses) without downgrading Convex. ([#90](https://github.com/masushidotdev/tracky/pull/90))
- **`dompurify` update (GHSA-qm7q-q8h9-jg8q, GHSA-hrxw-jjj6-2g2j)**: Updated the transitive dependency `dompurify` (via `posthog-js`) from `3.4.17` to `3.5.1` in `package-lock.json` to fix GHSA-qm7q-q8h9-jg8q and GHSA-hrxw-jjj6-2g2j (`SAFE_FOR_TEMPLATES` bypass), flagged by `npm audit`. ([#96](https://github.com/masushidotdev/tracky/pull/96))

### Dependencies

- Bumped `convex` from `1.48.0` to `1.51.0`. ([#89](https://github.com/masushidotdev/tracky/pull/89))
- Bumped `@convex-dev/workos-authkit` from `0.2.10` to `0.3.0`. ([#86](https://github.com/masushidotdev/tracky/pull/86))
- Bumped `@posthog/rollup-plugin` from `1.6.2` to `1.6.4`. ([#85](https://github.com/masushidotdev/tracky/pull/85))
- Bumped `@types/react` from `19.3.0` to `19.3.3`. ([#87](https://github.com/masushidotdev/tracky/pull/87))
- Bumped `docker/setup-buildx-action` from `3` to `4`. ([#83](https://github.com/masushidotdev/tracky/pull/83))
- Bumped `docker/build-push-action` from `6` to `7`. ([#84](https://github.com/masushidotdev/tracky/pull/84))

### Notes

- **Self-hosting**: No changes to `Dockerfile`, `docker-compose.yml`, `docker/`, `.env.selfhost.example`, or required environment variables since `v0.2.0`.

## [0.2.0] - 2026-11-27

### Added

- **One-command Docker Compose self-hosting**: Added `Dockerfile`, `docker-compose.yml`, `.env.selfhost.example`, a `selfhost` Wrangler environment, and EN/IT self-hosting guides (`docs/self-hosting.md`, `docs/self-hosting.it.md`) running a digest-pinned self-hosted Convex backend (SQLite volume), one-shot key/deploy containers, a non-root app runtime behind a Node edge proxy blocking `/cdn-cgi/*`, telemetry disabled by default, and a CI Docker build job. ([#73](https://github.com/masushidotdev/tracky/pull/73))
- **Simplified WorkOS onboarding**: Added `scripts/dev-auth-env.mjs` (`predev`) to auto-generate a missing `WORKOS_COOKIE_PASSWORD` in `.env.local` (and warn on `.dev.vars` precedence) plus dependency-free `npm run selfhost:setup` (`scripts/selfhost-setup.mjs`) to configure WorkOS AuthKit URLs/optional webhook and atomically write a `0600` `.env` file for Docker self-hosting, with updated setup docs. ([#74](https://github.com/masushidotdev/tracky/pull/74))
- **One-time `signup_completed` onboarding milestone**: Added idempotent `signupAtMs` tracking on `userSettings.onboardingMilestones` (`userSettings.claimSignupMilestone`) and consent-gated, self-host-silent emission in `OnboardingMilestoneFlusher` (`{ surface: 'app_bootstrap' }`) to complete the `signup -> first import -> first budget` funnel without emitting false signups for pre-existing accounts with data. ([#75](https://github.com/masushidotdev/tracky/pull/75))
- **README status badges**: Added CI, MIT license, latest release, and GitHub stars badges to `README.md`. ([#75](https://github.com/masushidotdev/tracky/pull/75))
- **Self-hosting guide article (EN/IT)**: Added bilingual blog posts (`/blog/self-hosting-tracky-docker` and `/it/blog/self-hosting-tracky-docker`) on running Tracky with Docker Compose (setup script, WorkOS requirement, first sign-up backfill, reverse proxy, upgrade, backup, no telemetry), with a dedicated OG image and sitemap entries. ([#76](https://github.com/masushidotdev/tracky/pull/76))
- **Blog indexes, Blog navigation & Italian consent banner**: Added `/blog` and `/it/blog` index pages in Atelier style, a Blog item in the Atelier header (desktop and mobile) and footer with EN↔IT switching and sitemap entries, and localized Italian copy for the analytics consent banner on `/it` routes (consent logic, PostHog, and event names untouched). ([#78](https://github.com/masushidotdev/tracky/pull/78))

### Changed

- **Atelier redesign of all public marketing pages (EN/IT)**: Rebuilt all 34 public pages (17 EN and 17 IT) under the scoped `.mka` Atelier design system with self-hosted Bricolage Grotesque and Plus Jakarta Sans variable fonts, shared shell and primitives, verified product copy, and removal of the legacy Vivi shell; `/app`, auth, and Convex were left untouched. ([#77](https://github.com/masushidotdev/tracky/pull/77))

### Fixed

- **Medium import OG card & README Node version**: Added a dedicated `og-blog-v0-1-0.png` OG image, semantic `<article>` markup, three in-article `<figure>` screenshots, and absolute internal links on the EN/IT v0.1.0 release posts so Medium imports stop repeating the `/open-source` preview card, and updated `README.md` to specify Node.js `>=22.23.4 <23`. ([#72](https://github.com/masushidotdev/tracky/pull/72))

### Dependencies

- Bumped `@shikijs/rehype` from `4.5.0` to `4.6.0`. ([#67](https://github.com/masushidotdev/tracky/pull/67))
- Bumped `@tanstack/react-query` from `5.104.5` to `5.108.2`. ([#68](https://github.com/masushidotdev/tracky/pull/68))
- Bumped `@langfuse/otel` from `6.0.2` to `6.1.1`. ([#69](https://github.com/masushidotdev/tracky/pull/69))
- Bumped `vite` from `8.3.5` to `8.3.8`. ([#71](https://github.com/masushidotdev/tracky/pull/71))

## [0.1.0] - 2026-11-24

First public tagged release of Tracky, covering the initial public release (`654561d`, 2026-09-15) through PR #64.

### Added

#### Plan, Budgeting & Goals

- **Zero-based Plan**: Replaced category budgets with a zero-based Plan workflow (automatically converting existing category budgets into Plan assignments), featuring Ready to Assign, Assigned, Activity, Available, focused views (underfunded, overspent, snoozed targets, money available, hidden), an Edit Plan mode (drag-and-drop and keyboard reordering, rename/add/hide/delete, multi-row bulk actions), a multi-plan switcher in the header (Pro required for more than one plan), and post-creation account-perimeter editing.
- **Plan targets & Auto-Assign**: Added weekly, monthly, yearly, and custom bucket targets with set-aside, refill, balance-by, and monthly snooze behavior, Cost to Be Me vs. expected income, and preview-before-confirmation Auto-Assign strategies for targets, history, and resets.
- **Credit cards, instalments & money boxes in the Plan**: Modeled credit cards with YNAB-style payment buckets in a dedicated Card payments group (showing the next scheduled charge date and moving covered card spending into the payment bucket rather than subtracting card debt from Ready to Assign), added per-plan instalment buckets, enabled pairing a loan directly with an existing Plan category without creating a duplicate row, and added money-box pre-funding links.
- **Goals (`/app/goals`)**: Added savings-target cards with on-track/ahead/behind/completed status, contribution/withdrawal activity, growth/spending settings, per-currency debt payoff projections with expandable charts, and an interactive avalanche/snowball/planned-order payoff calculator.
- **Off-balance goal conversion**: Enabled one-step conversion of off-balance savings goals into real accounts (turning bank-backed contributions into transfers and manual entries into the opening balance, while blocking conversion of in-account reminder goals to avoid double counting).

#### Accounts, Loans, Credit & Assets

- **Mortgages and loans**: Updated Add Account to ask for account type first (cash, credit, mortgage, car loan, or personal loan) with balance, optional original principal, interest rate, instalment, escrow/fees, optional contractual payoff date (supporting variable-rate fixed-capital schedules), and settlement account. Added dedicated loan pages with payoff chart, remaining balance, repayment progress, paired Plan category, and payment history; sidebar Loans group; Cash Flow routing to the debited account; single-counted net worth; and bidirectional conversion between instalment contracts and loans.
- **Manual accounts & asset tracking**: Added plain Cash accounts, first-class manual credit card (`CARD`) accounts (purchase-date expenses, auto-matched transfers, derived credit-line usage, statement settlement via "Confirm charge" and "Mark as internal (liability payment)"), and manual asset accounts (`SVGS`, `INVS`, `ASST`) with balance snapshots and dedicated net-worth bucketing (`cash + assets − debts`).

#### Ledger, Cash Flow, Reports & Forecast

- **Full-ledger sorting, unified filtering & bulk actions**: Replaced toolbar filter boxes with a single smart filter field (account, category, payee, date, amount thresholds) and full-dataset column sorting across the most recent 5,000 transactions (disclosing when that limit is exceeded), with URL-persisted state and a bottom bulk-action bar (category, tags, report visibility, classification, transfer/money-box unlinking, manual deletion, Escape to clear).
- **Scheduled transactions band & inline entry**: Added a collapsible Scheduled transactions band above booked ledger rows (including next-occurrence previews for recurring planned items and a reconciliation panel matching arriving bank transactions) and inline movement creation at the top of the ledger with "Save and add another".
- **Transfer & money-box actions**: Added "Create matching transfer" for manual counterpart legs, "Unlink transfer" (re-deriving classification and reopening settled card statement cycles), and "Unlink money box" (rolling back the saved amount so linked transfers can be deleted).
- **Transaction metadata & icons**: Added colored tags (up to 10 per transaction), 500-character private notes, hide-from-reports visibility (individually, in bulk up to 100 rows, or via categorization rules), tag filters in Reports, and searchable access to all 1,962 Lucide icons for categories (lazy-loaded beyond default suggestions).
- **Browser-side CSV import**: Added an Import page for manual accounts that parses bank CSV exports in the browser with guided column mapping, four date formats, decimal comma/point support, duplicate/error preview badges, automatic category-rule assignment, and idempotent re-imports via per-row dedupe keys.
- **Safe-to-spend & Cash Flow**: Added a per-currency Safe-to-spend dashboard KPI card (daily pace, commitment breakdown sheet, and Analyst `getSafeToSpend` tool), bank-statement-style Cash Flow tables with planned income/expenses/transfers (including transfers from card credit lines), recurring income suggestions, non-destructive suppression of booked planned items, redesigned money-box cards/dialogs, and deduplicated bill due-date reminders with configurable lead days and optional email/Telegram delivery.
- **Reports (`/app/reports`)**: Added cash-flow, spending, and income views with per-currency summaries, Sankey/breakdown/trend charts, account/category/tag/date/amount filters, transaction drill-down, saved reports, aggregated CSV export, and an Analyst read tool.
- **Pro Forecast (`/app/forecast`)**: Added multi-income onboarding, expense baseline overrides, reactive net-worth projections, nine life-event editors with chart markers and validation diagnostics, multiple customizable scenarios with two-scenario comparison and signed deltas, per-account assumptions, today's- vs. future-euros toggle, and reset-to-onboarding.

#### AI Analyst & Calibrated Advisory Layer

- **Analyst 2.0 & Telegram channel**: Built Convex-native persisted threads with resumable streaming, real financial read tools, structured charts/tables/sources, an allowlisted model picker, explicit in-chat approval for write actions, long-term FIRE wealth projections (`longTermProjection`, Pro tier), a durable two-way Telegram Bot channel with one-time linking, user-scoped vector memories, ask-before-you-buy guidance, money-box optimization, bulk recategorization, and bounded proactive automation (daily health scores, spending anomalies, monthly subscription reviews, inbox notifications, and optional plain-text email reports via Resend).
- **Calibrated `jev` decision layer**: Added a bounded advisory layer across transfer arbitration, CSV import triage, subscription monitoring (price increases and potentially forgotten recurring charges), proactive notifications/reports, memory deduplication, and write-guard advice, with confidence thresholds, daily spend caps, and deterministic fallbacks (#33).

#### Settings, Account Erasure, Analytics & Public Site

- **Settings & Free/Pro tiers (`/app/settings`)**: Added profile overview, Free/Pro plan scaffolding (20/day free vs. 100/day Pro Analyst messages; core features unlimited on Free), notification preferences, Telegram linking, Analyst memory management, and daily full JSON data exports (7-day download links).
- **Immediate irreversible account erasure**: Added immediate account deletion from Settings (#47), replacing the earlier cancellable deletion-request flow (#17), with a required exit-reason survey (#51), optional data export first, email confirmation, server-side progress that continues after closing the browser, bounded deletion of financial and Analyst data, best-effort bank-consent revocation, WorkOS sign-in deletion last, a temporary hashed tombstone record, and automatic session cleanup with redirect home (#51).
- **Opt-in PostHog product analytics & error tracking**: Added client-only, EU-hosted PostHog product analytics gated behind an explicit **Accept** consent banner and controllable anytime from Settings → **Usage analytics** (#35), enabled it in production Worker variables (#45), added consent-gated PostHog error tracking with build-time source-map upload and cleanup (#53), and added idempotent first-time onboarding milestone events (`first_csv_import_completed`, `first_plan_created`, `first_transaction_created`, `first_bank_account_connected`) with silent backfill for existing accounts and no-op behavior when analytics is unconfigured (#63).
- **Public marketing site, SEO & branding**: Added bilingual public marketing and SEO pages in English and Italian (`/it/`) covering features, pricing, FAQs, guides, audiences, comparisons, and open-source hosting, with localized metadata, canonical/hreflang tags, JSON-LD, sitemap generation, and page-specific Open Graph assets (#34, #39), plus a unified navigation logo/symbol, multi-format favicons, and a web app manifest (#54).
- **Cloudflare Worker & multi-environment deployment**: Configured Cloudflare Worker deployment with staging (`workers.dev`, gated) and production (`trytracky.app`) environments, separate Convex and WorkOS profiles, Worker observability, and automatic production deploys on push to `main` (#25, #27, #28, #29, #30, #32).

### Changed

- **Authenticated UI redesign ("Ledger ink")**: Redesigned `/app` with warm-paper light and graphite dark surfaces, semantic financial colors, tabular numerals (`Amount`), unified `AppPage` layout, `⌘K` command palette, responsive detail sheets/drawers, loading skeletons, and pending spinners; focused Dashboard as a summary overview.
- **Sidebar organization**: Grouped primary views (Dashboard, Plan, Reports, All Accounts, Cash Flow), moved Forecast/Goals/Subscriptions into a collapsible Tools group, moved Settings/Get Help/Search/Analyst to the footer, added collapsible Cash/Credit/Loans account groups with per-currency totals and single-account ledgers, and renamed Transactions → All Accounts, Future planning → Cash Flow, and Docs → Get Help.
- **Ledger & scheduled transaction semantics**: Split transaction amounts into separate Outflow and Inflow columns with dedicated Payee and Memo columns, transfer counterpart labels, and persisted per-view column widths. Future-dated entries are now saved as scheduled without moving balances or entering reports/cadence until booked, and linked accounts accept scheduled entries that reconcile onto arriving bank rows.
- **Plan month summary transparency**: Replaced residual income calculation with direct summing of income-classified inflows, surfacing an explicit "Unexplained movement" line alongside card cash advances, card credit spending, and cash vs. card overspending.
- **AI Analyst opt-in gating**: Gated the AI Analyst behind `VITE_ANALYST_ENABLED=true` (off by default); when disabled, sidebar and command-palette entries remain hidden and `/app/analyst` shows a localized disabled screen (#22).
- **Category/classification sync & cashflow continuity**: Assigning a category now keeps transaction classification in sync with the category's kind (and vice versa), and Planning future cycles start from the prior cycle's projected ending balance rather than the latest bank snapshot.
- **Backend & Analyst reliability**: Reduced Analyst recovery crons (proactive jobs and Telegram updates) from every minute to every five minutes to lower database I/O; discarded empty optional IDs and sanitized errors in Analyst read tools; waited for all decisions in multi-write approval continuations; tightened proactive anomaly persistence contracts; repaired authenticated profile fields from WorkOS AuthKit during webhook lag; consolidated planned expenses and transfers into `plannedTransactions`; and decomposed large UI panels into shared primitives and presentational modules.

### Fixed

#### Accounts, Loans, Credit & Bank Sync

- **Loan creation validation & scrolling**: Kept the account creation dialog footer visible while scrolling and highlighted missing required loan fields with a remaining count and a "Go to field" jump/focus action (#50).
- **Loan & instalment schedules**: Started loan projections from the next upcoming instalment rather than a past due date, honored custom first payment dates when computing instalment end dates, routed card-linked instalment outflows in Cash Flow to the settlement account, allowed choosing which instalment a linked payment settles (with >15-day mismatch warnings), accepted explicitly linked SDD recurring loan debits, and fixed linking single or multi-plan card instalment debits from the ledger.
- **Overdrafts & balances**: Stopped arranged overdraft limits from inflating balances across the app by using the accounting position everywhere and showing overdraft availability separately; aligned Cash Flow negative-balance warnings to the accounting position; fixed same-millisecond manual balance snapshot ordering; and unified multi-balance selection across Forecast, Analyst, and proactive jobs.
- **Account hygiene & bank sync**: Excluded manual accounts from duplicate-account repair on the Accounts page; fixed nicknamed bankless accounts displaying `undefined` in Cash Flow and pickers; widened bank sync to re-check the past seven days with automatic retry on sync errors; made Enable Banking OAuth callbacks idempotent and serialized via atomic claim (#15); and disabled "Connect a bank" with an inline note when Enable Banking is unconfigured without leaking environment variable names (#24).

#### Plan, Ledger, Forecast, Reports & Subscriptions

- **Plan math & perimeter integrity**: Stopped negative bucket overspending from inflating Ready to Assign; excluded non-plan account spending from plan buckets; resolved card debt and statement-transfer summary discrepancies; preserved assignment history when removing a card from a plan; surfaced hidden, unassigned, and paused accounts cleanly; added card statement registration from payment buckets; fixed historical snapshot rebuilds and cache invalidation; kept external financing instalments as category spending while keeping card-backed instalments internal; computed plan liquidity from latest preferred balances walking backwards up to 12 months; and fixed pre-Plan budget activity/alert accounting.
- **Plan UI & ledger workflows**: Fixed saved target cadence/behavior dropdowns rendering blank on first open and prevented plan refreshes from interrupting edits; allowed internal movements to be marked as spending again; allowed incoming unmatched transfers to associate with a money box as a withdrawal; included future-dated one-off transactions in Cash Flow and Safe to spend; and fixed side panels scrolling forms underneath their own action buttons.
- **Forecast, Reports, Subscriptions & `jev`**: Supported overdrawn current accounts in Forecast projections; validated scenario icons (max 8 characters) and colors (`#rrggbb` or chart palette tokens) on save (#16); normalized and validated subscription names (max 80 characters) and real `YYYY-MM-DD` dates (#20); stopped writing `jev` classification telemetry strings into user transaction memo fields (#37); and fixed Reports queries exceeding Convex's single-pagination-call limit using bounded indexed iteration (#55).

#### Auth, Erasure, Assets & Build

- **Auth bootstrap & query gating**: Waited for WorkOS AuthKit profile sync before mounting protected app queries, with automatic retry and localized fallback (#49, #52), waited for sign-in settlement on Goals, Plan, sidebar, and transactions views, and isolated sidebar query errors.
- **Default category seeding**: Seeded default categories when creating new profiles and automatically repaired existing category-less accounts at sign-in (#23).
- **Account deletion isolation**: Navigated to an isolated deletion-progress route outside the app shell before invoking erasure so reactive app queries do not crash with `deletion_in_progress` (#48).
- **Fonts, devtools, charts & OG build**: Self-hosted Geist Variable (`/fonts/*.woff2`) to prevent production 404s (#46); gated TanStack Devtools behind a dev-only `React.lazy` import (#31); fixed production chart crashes (`TypeError: n is not a function`) via Vite/Rolldown upgrade; fixed the Analyst model picker opening upward in the composer; and made Open Graph image generation hermetic in CI when `OG_BASE_URL` is absent unless `--force` is passed (#38).

### Security

- **Convex Node runtime containment**: Removed all application Convex Node actions after production inspection observed an unpatched managed Node executor (#56). Banking RS256 JWT signing now uses Web Crypto (preserving existing PEM key compatibility and 192-bit OAuth state), Analyst Langfuse telemetry exports OTLP JSON over bounded native HTTPS `fetch`, a pre-build/dev/deploy gate rejects Node directives and verifies standard-runtime bundle compatibility, and internal read-only probes validate deployed crypto and telemetry capabilities without customer data.
- **Node baseline, headers & telemetry privacy**: Required patched Node `>=22.23.4 <23` for local and CI tooling, removed the vulnerable shadcn CLI dependency while retaining its licensed CSS, added CI security auditing (`npm run security:audit`), protected dynamic responses against caching/framing and stack disclosure, suppressed OAuth referrers, constrained banking credential destinations and redirects, and excluded financial prompt/tool/response bodies from optional Analyst telemetry while preserving per-generation attribution with AI SDK 7 (#55).
- **Webhook verification & HTTP headers**: Enforced Resend webhook signature verification before delegation (#13) and added `X-Content-Type-Options: nosniff` across all Convex HTTP routes plus `CSP frame-ancestors 'none'`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer` on the Enable Banking callback page (#19).
- **CodeQL, markdown safety & secret scanning**: Resolved CodeQL alerts by removing modulo bias from Telegram link-code generation (`byte & 31`) and scoping CI workflow permissions to `contents: read` (#21); added regression tests confirming Streamdown neutralizes untrusted markdown links (`javascript:`, `data:`, `vbscript:`) and raw HTML in Analyst messages while moving CI to Node 22 (#14); and hardened CI and pre-commit secret scanning plus GitHub noreply commit hygiene (#18).
- **Authorization, CSV safety & audit remediation**: Rejected foreign `categoryId` values in `createSubscription` and `convertTransactionToSubscription`; neutralized CSV formula injection in report exports by prefixing leading `=`, `+`, `-`, `@`, tab, and carriage-return characters with an apostrophe; and resolved `undici`, `hono`, and `minimatch` npm audit advisories in CI without weakening audit checks (#62).

### Documentation

- Corrected `.env.local.example` references to `.env.example` across `README.md`, `CONTRIBUTING.md`, and English/Italian open-source pages, and recorded local `verify-tracky` verification lessons (#64), building on the project-local `verify-tracky` verification skill (#62).
- Added practical Plan walkthroughs and feature documentation in both English and Italian (`src/content/user-docs/en` and `it`), along with architecture, deployment, and decision records under `docs/`.
- Replaced real observed account figures in repository execution plans and decision records with synthetic example fixtures.

### Dependencies

- Added weekly Dependabot updates and updated dependency families across Node 22-compatible releases, including `streamdown` `2.5.0` → `2.6.0` (#11), `vite` `8.1.5` → `8.3.0` (#9), broad Node 22 updates (#26), security and major framework upgrades including AI SDK 7, Convex components, TanStack, and React (#55), `@cloudflare/vite-plugin`, `wrangler`, `hono`, and ESLint/minimatch security updates (#62), and `svix` `2.8.0` → `2.10.0` (#57).

[Unreleased]: https://github.com/masushidotdev/tracky/compare/v0.6.0...HEAD
[0.6.0]: https://github.com/masushidotdev/tracky/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/masushidotdev/tracky/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/masushidotdev/tracky/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/masushidotdev/tracky/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/masushidotdev/tracky/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/masushidotdev/tracky/releases/tag/v0.1.0
