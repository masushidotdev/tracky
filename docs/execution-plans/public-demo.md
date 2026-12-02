# Public Read-Only Demo (`/demo` and `/it/demo`)

Status: implemented and verified locally

## Scope and assumptions

- Public visitors can explore Tracky's dashboard UI at `/demo` (EN) and `/it/demo` (IT) without signing up or touching Convex, WorkOS auth, or `/app`.
- All demo figures are deterministic, pure in-memory euro (`EUR`) values stored as integer `bigint` minor units (`Money`) calculated relative to a passed-in `today: Date`, so the demo never looks stale.
- Fictional accounts (`Demo Checking`, `Demo Savings`) and non-personal payees are used throughout. Cash-flow projections include a salary jump on the 27th followed by bills and spending while staying strictly positive.
- No files under `src/routes/_authenticated/**`, `src/components/banking/**`, `src/components/app/**`, or `convex/**` are modified.
- Terminology boundary: "Demo" refers exclusively to `/demo` and `/it/demo`; signup CTAs and copy for the hosted product at `trytracky.app` use "Start free" / "Inizia gratis", "Cloud vs self-host" / "Cloud o self-host", and "hosted app" / "app ospitata".

## Implementation

1. `src/lib/demo/demo-data.ts` and `src/lib/demo/demo-data.test.ts`: pure deterministic builders for KPI overview, Safe to spend breakdown, cash-flow projection series, 90-day balance history, localized spending categories, Plan progress buckets, upcoming payments, and recent transactions.
2. `src/lib/i18n.tsx`: exported `FixedLocaleProvider` so embedded dashboard components inside `/demo` and `/it/demo` render in the route's exact locale during SSR and hydration without mutating the user's `localStorage` preference for `/app`.
3. `src/components/demo/demo-dashboard.tsx`: composes the real presentational components (`KpiRow`, `SpendingByCategoryChart`, `CashflowProjectionChart`, `PlanProgressChart`, `BalanceHistoryChart`) inside `FixedLocaleProvider`, `BalancePrivacyProvider`, and `TooltipProvider`. `RecentTransactionsCard` (Convex `usePaginatedQuery` + `/app/transactions` link) and `UpcomingPaymentsCard` (`/app/planning` link) are replaced with read-only demo counterparts built from shared UI primitives so zero Convex hooks or `/app` router links run in the demo.
4. `src/components/demo/demo-page.tsx`, `src/routes/demo.tsx`, `src/routes/it/demo.tsx`, and `.mka-demo-*` rules in `src/styles/marketing/atelier.css`: indexable Atelier marketing pages with a prominent top fake-data banner, primary signup CTA (`AuthCta`), and home link.
5. Landing hero secondary CTAs (`Try the demo →` / `Prova la demo →`), Atelier header/footer navigation links, `marketingPages` registry, `public/sitemap.xml`, and route/SEO/edge-path tests.

## Current Verification Evidence

- `npm run build` passed with Node v22.23.5 (`sitemap.xml: 42 urls`, Convex runtime policy check passed, client and Cloudflare Worker SSR bundles built cleanly, and `src/routeTree.gen.ts` updated with `/demo` and `/it/demo`).
- `npm run lint` (`tsc && tsc -p convex && eslint . --max-warnings 0`) passed with 0 errors and 0 warnings after fixing an unnecessary nullish coalescing in `src/lib/demo/demo-data.test.ts`.
- `npm test` passed: 156 test files and 1,229 tests green, including `src/lib/demo/demo-data.test.ts`, `src/lib/marketing/demo-pages.test.tsx`, `src/lib/marketing/seo.test.ts`, `src/lib/docker-edge-path.test.ts`, and `convex/knowledge-base.test.ts`.
- Verified via `git status` that zero files under `src/routes/_authenticated/**`, `src/components/banking/**`, `src/components/app/**`, or `convex/**` were modified.
