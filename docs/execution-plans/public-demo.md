# Public Read-Only Demo (`/demo`, `/it/demo`, `/demo/plan`, `/it/demo/piano`)

Status: implemented and verified locally

## Scope and assumptions

- Public visitors can explore Tracky's dashboard UI at `/demo` (EN) and `/it/demo` (IT), and the zero-based monthly Plan UI at `/demo/plan` (EN) and `/it/demo/piano` (IT), without signing up or touching Convex, WorkOS auth, or `/app`.
- All demo figures are deterministic, pure in-memory euro (`EUR`) values stored as integer `bigint` minor units (`Money`) calculated relative to a passed-in `today: Date`, so the demos never look stale.
- Fictional accounts (`Demo Checking`, `Demo Savings`) and non-personal payees/categories are used throughout. Dashboard cash-flow projections include a salary jump on the 27th followed by bills and spending while staying strictly positive. The Plan demo models a €2,400/month sample euro household with `Ready to assign` / `Da assegnare` at `€0.00` (every euro assigned across 4 groups and 11 buckets, mixing settled fixed bills, partly spent everyday categories, a nearly spent bucket, and an untouched emergency reserve).
- No files under `src/routes/_authenticated/**`, `src/components/banking/**`, `src/components/app/**`, or `convex/**` are modified.
- Terminology boundary: "Demo" refers exclusively to the no-signup public demo routes (`/demo`, `/it/demo`, `/demo/plan`, `/it/demo/piano`); signup CTAs and copy for the hosted product at `trytracky.app` use "Start free" / "Inizia gratis", "Cloud vs self-host" / "Cloud o self-host", and "hosted app" / "app ospitata".
- Plan demo routes use flat TanStack Router files (`src/routes/demo_.plan.tsx` and `src/routes/it/demo_.piano.tsx`) with trailing underscores so they mount directly under the root route instead of nesting under `demo.tsx` / `it/demo.tsx`.

## Implementation

1. `src/lib/demo/demo-data.ts` and `src/lib/demo/demo-data.test.ts`: pure deterministic builders for KPI overview, Safe to spend breakdown, cash-flow projection series, 90-day balance history, localized spending categories, Plan progress buckets, upcoming payments, and recent transactions.
2. `src/lib/demo/demo-plan-data.ts` and `src/lib/demo/demo-plan-data.test.ts`: pure deterministic builder for the zero-based monthly Plan (`currency: 'EUR'`, UTC `YYYY-MM` period, €2,400.00 income, €0.00 Ready to assign, 4 localized groups / 11 buckets with `available = assigned - spent`, and reconciled totals).
3. `src/lib/i18n.tsx`: exported `FixedLocaleProvider` so embedded demo components render in the route's exact locale during SSR and hydration without mutating the user's `localStorage` preference for `/app`.
4. `src/components/demo/demo-dashboard.tsx`: composes the real presentational components (`KpiRow`, `SpendingByCategoryChart`, `CashflowProjectionChart`, `PlanProgressChart`, `BalanceHistoryChart`) inside `FixedLocaleProvider`, `BalancePrivacyProvider`, and `TooltipProvider`. `RecentTransactionsCard` and `UpcomingPaymentsCard` are replaced with read-only demo counterparts built from shared UI primitives so zero Convex hooks or `/app` router links run in the demo.
5. `src/components/demo/demo-plan.tsx`: presentational read-only zero-based Plan grid built from shared UI primitives (`Card`, `Badge`, `Progress`, `Table*`, `Amount` with `sensitive={false}`) wrapped in `FixedLocaleProvider` and `BalancePrivacyProvider`. Shows the top Ready to assign (`€0.00`) summary card with monthly totals and an accessible, responsive bucket table with per-group subtotals, per-bucket progress bars, and month totals.
6. `src/components/demo/demo-page.tsx` (`DemoPageShell`, `DemoPageView`), `src/components/demo/demo-plan-page.tsx` (`DemoPlanPageView`), `src/routes/demo.tsx`, `src/routes/it/demo.tsx`, `src/routes/demo_.plan.tsx`, `src/routes/it/demo_.piano.tsx`, and `.mka-demo-*` rules in `src/styles/marketing/atelier.css`: indexable Atelier marketing pages with the top fake-data banner, primary signup CTA (`AuthCta`), home link, Docker self-host link, and bidirectional links between the dashboard demo and plan demo. Existing `demo_viewed` and `demo_cta_clicked` analytics remain unchanged with no new telemetry added.
7. Landing hero secondary CTAs (`Try the demo →` / `Prova la demo →`), Atelier header/footer navigation links (with `Demo` active on both `/demo` and `/demo/*`), `marketingPages` registry (23 pages / 46 URLs), `public/sitemap.xml`, and route/SEO/edge-path tests.

## Open follow-ups

- Dedicated OG images for `/demo` and `/demo/plan` (currently both fall back to `og-default.png`).
- Optional interactive client-only "move money between buckets" sandbox if demand warrants it; the current plan demo is intentionally read-only to stay lightweight and predictable.

## Current Verification Evidence

- `node scripts/generate-sitemap.mjs` regenerated `public/sitemap.xml` with 46 URLs (`MARKETING_LASTMOD = '2026-12-07'`), including `/demo/plan` and `/it/demo/piano`.
- `npx vite build` regenerated `src/routeTree.gen.ts` with flat `/demo_/plan` (`path: '/demo/plan'`) and `/it/demo_/piano` (`path: '/it/demo/piano'`) routes parented to `rootRouteImport`, and built client and Cloudflare Worker SSR bundles cleanly. (Note: `npm run build` stops at `prebuild` in Node v24 containers because `scripts/check-node-version.mjs` enforces Node `>=22.23.4 <23`.)
- `npm run lint` (`tsc && tsc -p convex && eslint . --ext ts,tsx --report-unused-disable-directives --max-warnings 0`) verified with 0 errors and 0 warnings.
- `npx vitest run` verified fully green, including `src/lib/demo/demo-plan-data.test.ts`, `src/lib/marketing/demo-plan-pages.test.tsx`, `src/lib/marketing/demo-pages.test.tsx`, `src/components/demo/demo-analytics.test.tsx`, `src/lib/marketing/seo.test.ts`, and `convex/knowledge-base.test.ts`.
- Verified via `git status` that zero files under `src/routes/_authenticated/**`, `src/components/banking/**`, `src/components/app/**`, or `convex/**` were modified.
