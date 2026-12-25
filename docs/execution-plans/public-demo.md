# Public Demo (`/demo`, `/it/demo`, `/demo/plan`, `/it/demo/piano`)

Status: implemented and verified locally (dashboard preview + interactive zero-based Plan sandbox)

## Scope and assumptions

- Public visitors can explore Tracky's dashboard UI at `/demo` (EN) and `/it/demo` (IT), and try an interactive client-side zero-based monthly Plan sandbox at `/demo/plan` (EN) and `/it/demo/piano` (IT), without signing up or touching Convex, WorkOS auth, or `/app`.
- All demo figures are deterministic, pure in-memory euro (`EUR`) values stored as integer `bigint` minor units (`Money`) calculated relative to a passed-in `today: Date`, so the demos never look stale. All arithmetic in both fixtures and interactive Plan edits stays strictly in `bigint` minor units with zero floating-point math.
- Fictional accounts (`Demo Checking`, `Demo Savings`) and non-personal payees/categories are used throughout. Dashboard cash-flow projections include a salary jump on the 27th followed by bills and spending while staying strictly positive. The Plan sandbox starts from a €2,400/month sample euro household with `Ready to assign` / `Da assegnare` at `€0.00` (every euro assigned across 4 groups and 11 buckets, mixing settled fixed bills, partly spent everyday categories, a nearly spent bucket, and an untouched emergency reserve), and lets visitors freely edit assignments in the browser with zero network calls and nothing persisted.
- No files under `src/routes/_authenticated/**`, `src/components/banking/**`, `src/components/app/**`, or `convex/**` are modified.
- Terminology boundary: "Demo" refers exclusively to the no-signup public demo routes (`/demo`, `/it/demo`, `/demo/plan`, `/it/demo/piano`); signup CTAs and copy for the hosted product at `trytracky.app` use "Start free" / "Inizia gratis", "Cloud vs self-host" / "Cloud o self-host", and "hosted app" / "app ospitata".
- Plan demo routes use flat TanStack Router files (`src/routes/demo_.plan.tsx` and `src/routes/it/demo_.piano.tsx`) with trailing underscores so they mount directly under the root route instead of nesting under `demo.tsx` / `it/demo.tsx`.

## Implementation

1. `src/lib/demo/demo-data.ts` and `src/lib/demo/demo-data.test.ts`: pure deterministic builders for KPI overview, Safe to spend breakdown, cash-flow projection series, 90-day balance history, localized spending categories, Plan progress buckets, upcoming payments, and recent transactions.
2. `src/lib/demo/demo-plan-data.ts` and `src/lib/demo/demo-plan-data.test.ts`: pure deterministic builder (`buildDemoPlanData`) for the default zero-based monthly Plan (`currency: 'EUR'`, UTC `YYYY-MM` period, €2,400.00 income, €0.00 Ready to assign, 4 localized groups / 11 buckets with `available = assigned - spent`, and reconciled totals).
3. `src/lib/demo/demo-plan-state.ts` and `src/lib/demo/demo-plan-state.test.ts`: pure client-side sandbox state & parsing layer:
   - `parseDemoEuroInput(raw)` accepts EN (`"125.50"`, `"1,250.50"`) and IT (`"125,50"`, `"1.250,50"`) formats with optional `€` symbol/spaces and up to 2 decimal places, rejecting negatives, >2 decimals, malformed separators, non-numeric strings, and values above `99_999_999n` (€999,999.99).
   - `formatDemoEuroInput(amountMinor, locale)` formats exact `bigint` minor units for inline editing (`"420.00"` EN, `"420,00"` IT).
   - `demoPlanReducer` manages immutable Plan state with bounded undo history (max 50 steps) and actions `setBucketAssigned`, `nudgeBucketAssigned`, `assignRemainingToBucket`, `addSampleIncome`, `clearAllAssignments`, `undo`, and `reset`, recomputing `readyToAssign = income - totalAssigned`, per-bucket `available = assigned - spent`, group subtotals, and month totals purely in `bigint`.
4. `src/lib/i18n.tsx`: exported `FixedLocaleProvider` so embedded demo components render in the route's exact locale during SSR and hydration without mutating the user's `localStorage` preference for `/app`.
5. `src/components/demo/demo-dashboard.tsx`: composes the real presentational components (`KpiRow`, `SpendingByCategoryChart`, `CashflowProjectionChart`, `PlanProgressChart`, `BalanceHistoryChart`) inside `FixedLocaleProvider`, `BalancePrivacyProvider`, and `TooltipProvider`. `RecentTransactionsCard` and `UpcomingPaymentsCard` are replaced with read-only demo counterparts built from shared UI primitives so zero Convex hooks or `/app` router links run in the demo.
6. `src/components/demo/demo-plan.tsx` and `src/components/demo/demo-plan.test.tsx`: interactive zero-based Plan sandbox built from shared UI primitives (`Card`, `Badge`, `Button`, `Input`, `Progress`, `Table*`, `Amount` with `sensitive={false}`) wrapped in `FixedLocaleProvider` and `BalancePrivacyProvider`:
   - Displays `"Interactive sandbox · Sample data"` / `"Sandbox interattiva · Dati di esempio"` and clarifies edits stay in the browser with no sign-up.
   - Three-state `Ready to assign` / `Da assegnare` summary card: balanced zero-based (`=== 0n`, emerald), unassigned funds (`> 0n`, primary/blue with remaining amount), and over-assigned warning (`< 0n`, destructive/red).
   - Compact toolbar above the bucket table: `+€250 bonus` / `+250 € bonus`, `Clear all` / `Azzera tutto`, `Undo` / `Annulla` (disabled when history is empty), and `Reset sample` / `Ripristina esempio` (disabled when unmodified).
   - Per-bucket `Assigned` controls: `-€25` / `+€25` (`-25 €` / `+25 €` in IT) nudge buttons (minus disabled at `0n`), accessible inline euro input (commits on Enter/blur, reverts invalid values on blur, cancels on Escape), and one-click `+Rest` / `+Resto` button whenever `readyToAssign > 0n`.
   - `Available` cell cleanly handles overspent buckets (`available < 0n`) with a destructive badge, `"Overspent"` / `"Sforato"` status, and a 100%-clamped destructive progress bar, plus `"Unassigned"` / `"Non assegnato"` when both assigned and spent are `0n`.
7. `src/components/demo/demo-page.tsx` (`DemoPageShell`, `DemoPageView`), `src/components/demo/demo-plan-page.tsx` (`DemoPlanPageView`), `src/routes/demo.tsx`, `src/routes/it/demo.tsx`, `src/routes/demo_.plan.tsx`, `src/routes/it/demo_.piano.tsx`, and `.mka-demo-*` rules in `src/styles/marketing/atelier.css`: indexable Atelier marketing pages with the top fake-data banner, primary signup CTA (`AuthCta`), home link, Docker self-host link, and bidirectional links between the dashboard demo and plan sandbox. Existing `demo_viewed` and `demo_cta_clicked` analytics remain unchanged with no new telemetry added.
8. Landing hero secondary CTAs (`Try the demo →` / `Prova la demo →`), Atelier header/footer navigation links (with `Demo` active on both `/demo` and `/demo/*`), `marketingPages` registry (23 pages / 46 URLs), `public/sitemap.xml`, and route/SEO/edge-path tests.

## Open follow-ups

- Dedicated OG images for `/demo` and `/demo/plan` (currently both fall back to `og-default.png`).

## Current Verification Evidence

- `npm test` (`vitest run`): 193 test files passed (1,617 tests passed), including `src/lib/demo/demo-plan-state.test.ts`, `src/lib/demo/demo-plan-data.test.ts`, `src/components/demo/demo-plan.test.tsx`, `src/lib/marketing/demo-plan-pages.test.tsx`, `src/lib/marketing/demo-pages.test.tsx`, `src/components/demo/demo-analytics.test.tsx`, and `convex/knowledge-base.test.ts`.
- `NODE_OPTIONS="--max-old-space-size=4096" npm run lint` (`tsc && tsc -p convex && eslint . --ext ts,tsx --report-unused-disable-directives --max-warnings 0`): passed with 0 errors and 0 warnings.
- `NODE_OPTIONS="--max-old-space-size=4096" npm run build`: passed cleanly (`check-node-version`, `security:convex-runtime`, `generate-sitemap`, `og-images`, client + Cloudflare Worker SSR bundles built in 6.83s).
- Verified via `git status --short` that changes are strictly scoped to public demo files (`src/lib/demo/*`, `src/components/demo/*`, `src/routes/demo_.plan.tsx`, `src/routes/it/demo_.piano.tsx`, `src/lib/marketing/demo-plan-pages.test.tsx`, and `docs/execution-plans/public-demo.md`) with zero touches under `src/routes/_authenticated/**`, `src/components/banking/**`, `src/components/app/**`, or `convex/**`.
