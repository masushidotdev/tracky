# 0027: "Today" and "this month" in the user's time zone (the UTC midnight bug)

Status: accepted

Date: 2026-12-14. Accepted by the owner the same day (see Decisions). This PR changes no behaviour. The reproduction lives in
`convex/utc-midnight.repro.test.ts` (server) and `src/lib/format.utc-midnight.repro.test.ts`
(client), both skipped until the fix lands.

## Problem

Tracky decides what "today" and "the current month" are by reading the wall clock in UTC:
`new Date().toISOString().slice(0, 10)` for the day and `.slice(0, 7)` for the month. It does
this on the Convex server and in the browser. A user in Europe/Rome is UTC+1 in winter and UTC+2
in summer, so for the first one or two hours of every local day the app still lives in
yesterday. On the last day of a month it is still in the previous month.

What the user sees between 00:00 and 01:00 (winter) or 02:00 (summer) in Europe/Rome:

- A transaction added with the default date lands on yesterday. On 1 January it lands in
  December of the previous year.
- A purchase dated with the correct local day is compared with a UTC "today" that has not
  reached it yet, so it is saved as `SCHD` (scheduled). Scheduled rows stay out of every total
  until the 03:07 UTC cron promotes them (decision 0011). Manual balance and Plan activity are
  short by that amount for up to a few hours.
- The Plan opens on the previous month (`currentPeriod()`), the "current month" cut-off for money
  box stock, overdraft steps, snapshot stability and card cycles is the previous month.
- Alerts, bill reminders and the Analyst's "as of" date are one day behind.

The mirror image affects users west of Greenwich (UTC-5 and UTC-8 in the Americas): their evening
is already "tomorrow" on the server, and the 03:07 UTC cron promotes rows dated "tomorrow" in
their calendar. We do not have numbers on how many users are affected; the bug is purely
deterministic and needs no traffic to trigger.

PR #106 (merge `a19f6e0`) fixed a different month bug: the exclusive end of a month was added
twice. It made `convex/banking/planActivity.ts` the single home of `currentPeriod`,
`currentDate` and `periodEndDate`, and added the invariant test "a calendar month has one
exclusive end date". This design builds on that: the helper is already central, but dozens of
other places still read the clock on their own.

### Reproduction

The two files above freeze the clock at instants where a Europe/Rome user is
past local midnight and UTC is not, and compares the helpers with what `Intl.DateTimeFormat`
says the local date is. It is `describe.skip` so CI stays green. Un-skipped on `origin/main`
at `699cf90` it gives 18 failed, 2 passed (the two passing ones are an ordinary day where UTC and
local month agree). Key lines of the output:

```text
new year, winter time (2026-12-31T23:30:00.000Z => 2027-01-01 00:30)
  server: the current period is the local month
    AssertionError: expected '2026-12' to be '2027-01'
  server: the current date is the local day
    AssertionError: expected '2026-12-31' to be '2027-01-01'
  server: a purchase booked today (local) is not treated as a future scheduled row
    AssertionError: expected 'SCHD' to be 'BOOK'
  client: the default date of the forms is the local day
    AssertionError: expected '2026-12-31' to be '2027-01-01'
month end, summer time (2026-06-30T22:30:00.000Z => 2026-07-01 00:30)
  server: the current period is the local month   expected '2026-06' to be '2026-07'
month end, summer time (2026-06-30T23:30:00.000Z => 2026-07-01 01:30)   (still wrong at 01:30)
  server: the current period is the local month   expected '2026-06' to be '2026-07'
ordinary day, winter time (2026-12-14T23:30:00.000Z => 2026-12-15 00:30)
  server: the current date is the local day       expected '2026-12-14' to be '2026-12-15'
```

The core of the test, which the fix PR must un-skip and point at the new time-zone-aware helpers:

```ts
const ZONE = 'Europe/Rome';
const expected = localParts(ZONE, new Date('2026-12-31T23:30:00.000Z')); // 2027-01-01 00:30 local

vi.useFakeTimers({ now: new Date('2026-12-31T23:30:00.000Z') });
expect(currentPeriod()).toBe(expected.period); // '2027-01', gets '2026-12'
expect(currentDate()).toBe(expected.date); // '2027-01-01', gets '2026-12-31'
expect(manualStatusForBookingDate(expected.date)).toBe('BOOK'); // gets 'SCHD'
expect(todayIso()).toBe(expected.date); // src/lib/format.ts, gets '2026-12-31'
```

## Affected code

Counted on `origin/main` at `699cf90`, `convex/` and `src/`, tests excluded. Searched for
`new Date()`, `Date.now()`, `toISOString().slice(0, 7|10)`, `getUTC*`, `Date.UTC`, `getFullYear`,
`getMonth`, `getDate`, `timeZone`, and month-range helpers. About 490 raw matches reduce to the
groups below. Most of them are not bugs:

- Instants (`createdAtMs`, `updatedAtMs`, `expiresAtMs`, retry and lease clocks): time zone does not matter.
- Pure calendar arithmetic on a `YYYY-MM-DD` or `YYYY-MM` string through `Date.UTC`/`getUTC*`
  (`addMonths`, `periodEndDate`, `addDaysIsoDate`, statement cycles, recurrence rules, demo
  fixtures): this is already time-zone-independent and must stay in UTC arithmetic.

The bug is only where a wall-clock instant becomes a calendar day or month. Those points are:

### 1. Server: instant to day or month (37 points)

| Area                                | file:line                                                                                                                                                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared period and day helpers       | `convex/banking/planActivity.ts:10` (`currentPeriod`), `:14` (`currentDate`)                                                                                                                                   |
| Per-module copies of `todayIsoDate` | `convex/banking/manualTransactions.ts:41`, `planning.ts:274`, `credit.ts:197`, `loans.ts:30`, `payDown.ts:31`, `enableBanking.ts:220`, `notifications.ts:35`, `analyst/proactive/jobs.ts:114`                  |
| Inline "today" defaults             | `credit.ts:1228`, `credit.ts:1288`, `creditMath.ts:222`, `planningMath.ts:101`, `planningSuggestionFunctions.ts:41`, `planningReconciliation.ts:218`, `subscriptionDetection.ts:157`, `subscriptions.ts:75`    |
| Manual write defaults               | `manualTransactions.ts:136`, `manualAccounts.ts:84`, `manualAccounts.ts:134`, `migrations.ts:841` (one-off)                                                                                                    |
| Bank sync (PSD2)                    | `providerMutations.ts:154` (`nowIsoDate`, backfill start), `:957`, `:992` (`today` caps the booked-date cursor), `enableBanking.ts:807` via `:220` (sync window `dateTo`), `syncWindow.ts:7`, `accounts.ts:45` |
| CSV import                          | `csvImport.ts:230` (day key for the daily jev triage budget)                                                                                                                                                   |
| Money box timeline                  | `planningMath.ts:107` (month of `createdAtMs`)                                                                                                                                                                 |
| Analyst                             | `analyst/queries.ts:93`, `analyst/tools/read.ts:189`, `:456`, `analyst/tools/simulate.ts:85`, `analyst/tools/forecast.ts:77`, `analyst/tools/longTermProjection.ts:190`                                        |
| Forecast                            | `forecast/projection.ts:259`, `forecast/seeds.ts:18` (12-month window)                                                                                                                                         |

Five more are year-only (age at the turn of the year, an error of one hour a year): `forecast/scenarios.ts:85`, `:213`, `:345`, `:482`, `:788`.

These producers feed 52 consumers that will need a zone: 19 call sites of `currentPeriod()` and
`currentDate()` (`planRead.ts:151,537,964,1137,1199,1240,1394`, `transactions.ts:1092`,
`planSnapshotInvalidation.ts:30`, `plan.ts:393,709,710,818,821,1495`, `analyst/writes.ts:91`,
`analyst/queries.ts:134,215`, `notifications.ts:132`) and 33 of the local `todayIsoDate()`
(`planning.ts:398,868,1011,1015,1813,2075`, `credit.ts:201,1063,1411,2577,2735,2948,2983`,
`loans.ts:289,302,499,500,563,573,630,631,715,716`, `payDown.ts:147,238`,
`scheduledTransactions.ts:67`, `notifications.ts:130`, `manualTransactions.ts:46`,
`enableBanking.ts:807`, `analyst/proactive/jobs.ts:509,523,537,552`).

### 2. Server: scheduled jobs (`convex/crons.ts`)

All run at fixed UTC times and have no request to take a date from:

- `promoteDueScheduledTransactions`, 03:07 UTC (`scheduledTransactions.ts:67`): global index scan on
  `by_status_and_bookingDate` with `lte(bookingDate, utcToday)`.
- `autoCloseDueUsageCycles`, 03:13 UTC (card statement cycles via `credit.ts`).
- `evaluateNotifications`, every 6 hours (`notifications.ts:130`, `:132`).
- Analyst health score 05:30, anomalies 06:15 daily; monthly report on the 2nd at 06:00; subscription
  review on the 3rd at 06:30 (`analyst/proactive/jobs.ts:114`, `previousPeriod`).
- Bank sync dispatch every few minutes (`enableBanking.syncDueAccounts`).

### 3. Client: UTC "today" (21 points)

`src/lib/format.ts:5` (`todayIso`), `:9` (`currentPeriod`);
`banking/transactions/inline-entry.ts:141` (`todayIsoDate`), `transactions-view.tsx:225`;
`banking/subscriptions/helpers.ts:12`; `banking/credit/helpers.ts:9`, `:13`,
`credit/create-contract-dialog.tsx:41`, `credit/credit-facilities-view.tsx:102`;
`banking/plan/plan-switcher.tsx:70`; `banking/planning/cashflow-section.tsx:47`,
`create-planned-expense-form.tsx:48`, `create-planned-transfer-form.tsx:45`,
`register-contribution-dialog.tsx:58`; `banking/loans/loan-detail-view.tsx:322`;
`banking/accounts/update-balance-dialog.tsx:43`; `banking/goals/withdraw-dialog.tsx:41`;
`banking/installments/backfill-installments-dialog.tsx:43`, `installment-plan-dialog.tsx:44`, `:72`;
`banking/forecast/forecast-utils.ts:217`.
The Plan screen passes its `period` argument from this client clock
(`plan/plan-view.tsx:95`, `:413`, `:472`, `plan-month-navigation.tsx:33`), so for the Plan the client is
the first place the wrong month is chosen. Year-only: `forecast-view.tsx:177`,
`forecast-onboarding.tsx:35`, `life-event-sheet.tsx:224`.

### 4. Client: local time, inconsistent with the rest

Three modules already use the browser's local fields and are right for the user, but disagree
with the UTC helpers next to them: `banking/reports/report-utils.ts:22-71` (report presets),
`banking/planning/helpers.ts:114-116` (`isoDateFromLocalDate`), and
`inline-entry.ts:155-157` (`isoDateFromLocalDate`, with a comment that explains why).

A fifth kind is a related client bug with a different mechanism:
`src/components/create-sub-form.tsx:302` turns the calendar's local-midnight `Date` into a day with
`toISOString().slice(0, 10)`. East of Greenwich that is the day before the one the user clicked
(checked with `TZ=Europe/Rome node`: 15 Dec local midnight becomes `2026-12-14`). It is
independent of the choice below and can be fixed first with the `isoDateFromLocalDate` helper
that already exists. It is not fixed here because this PR is docs and tests only.

### Count

37 server points + 21 client points = **58 places** where an instant becomes a day or month in
UTC; **8** more are year-only; **52** call sites consume the server helpers; **1** date-picker
conversion bug; **3** client modules use local time and must be aligned. Not counted: instants
and pure ISO-string arithmetic, which are correct.

## Constraints

- Money stays integer minor units; `bookingDate` stays a `YYYY-MM-DD` string. Dates from banks
  (`booking_date`) and CSV files are calendar days as written by the bank or the file.
  The bug is the clock side of the comparison, not the stored data.
- Authorization never trusts client-supplied user ids (AGENTS.md). A client-supplied date is a
  scope hint for the caller's own data and must be bounded.
- Self-hosted Tracky has no telemetry and no outbound calls we add (decision 0022). Whatever we
  store stays in the user's own deployment.
- The authenticated `/app` look and layout does not change. Anything that needs a new control
  there is a question for the owner (see Open questions).
- Convex queries are cached and reactive. A query is not re-run
  because time passes, so a tab left open across midnight keeps the old "today" until something
  invalidates it. That is true under either option and argues for the client passing `asOfDate`
  / `period` explicitly to screens (to confirm in the spike).

## Option A: the client sends its local date or offset with every request

Each user-facing function gets an `asOfDate` (`YYYY-MM-DD`) or `utcOffsetMinutes` argument, filled in
by the client; the server stops reading the clock for those paths.

| Dimension                      | Assessment                                                                                                                                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Correctness, interactive paths | Good: the browser knows the user's wall clock and travels with them. A tab can recompute at midnight and re-subscribe.                                                                                                         |
| Correctness, trust             | The value is client-controlled. It must be clamped to UTC today ±1 day, or a user can book "today" two weeks ahead or behind. Harmless for other users' data, but a validation rule on every endpoint.                         |
| Scheduled jobs and crons       | **Not solved.** Crons, retries, the Telegram Analyst and bank sync have no request. They would still use UTC, or need a stored "last seen offset", which is option B in disguise.                                              |
| CSV import                     | Works for the "today" default and the triage day key. Row dates come from the file and need no zone.                                                                                                                           |
| PSD2 sync                      | Not solved: sync runs from the dispatcher. Needs a stored zone or stays on UTC.                                                                                                                                                |
| AI Analyst                     | Interactive turns could pass a date; proactive jobs (health, anomalies, monthly report) cannot. Tools get a new required argument threaded through the agent runtime.                                                          |
| Self-hosting                   | No schema change. Works unchanged.                                                                                                                                                                                             |
| DST                            | An offset is a snapshot: `-60` today is `-120` after the March change, so a stored offset goes stale. A date has no such problem, but cannot be used to predict future days.                                                   |
| Migration of existing data     | None.                                                                                                                                                                                                                          |
| Privacy                        | Nothing is stored. The date reveals the offset to the server on each call, which it already learns from the IP address and request timing.                                                                                     |
| Cost and surface               | The largest: about 52 server consumers and every mutation signature, every client caller, every test fixture, and a clamp helper. New endpoints forget the argument and silently fall back to UTC, which is today's bug again. |

## Option B: a time zone stored per user (IANA string such as `Europe/Rome`)

`userSettings.timeZone: v.optional(v.string())`. One server module (proposed
`convex/lib/localDate.ts`) turns an instant and a zone into `{ date, period }` with
`Intl.DateTimeFormat('en-CA', { timeZone })`, and every producer in "Affected code" calls it. The
client uses the same stored zone, so browser and server agree.

| Dimension                      | Assessment                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Correctness, interactive paths | Good, and the same zone is used by every path, so the client and the server cannot disagree. A user who travels keeps their home calendar until they change the zone.                                                                                                                                                                                                                                                                     |
| Correctness, trust             | The zone is validated on write (`Intl.DateTimeFormat` throws on an unknown name) and cannot move "today" by more than the zone offset range (-12h to +14h). No clamp logic per endpoint.                                                                                                                                                                                                                                                  |
| Scheduled jobs and crons       | **Solved.** Every job can compute the local day per user. `promoteDueScheduledTransactions` scans `lte(bookingDate, utcToday + 1)` (UTC+14 is the maximum) and checks each row against its owner's local today; the loop must page through rows rather than `take(200)`, or a block of not-yet-due rows at the head of the index starves due ones. Daily crons keep their UTC times; only the date they pass down becomes per-user.       |
| CSV import                     | Same as A for row dates; the triage day key uses the user's day.                                                                                                                                                                                                                                                                                                                                                                          |
| PSD2 sync                      | Solved. Sync window `dateTo` and the booked-date cursor use the user's today, so a row booked on the user's current day is fetched in the same pass (today it is picked up by a later sync).                                                                                                                                                                                                                                              |
| AI Analyst                     | Solved with no new tool arguments: tools and proactive jobs read the zone from settings. The "as of" date in answers is the user's.                                                                                                                                                                                                                                                                                                       |
| Self-hosting                   | Needs a default for users with no zone. Proposed: optional Convex env `TRACKY_DEFAULT_TIME_ZONE`, then `UTC`. Single-user installs set it once. No network, no telemetry.                                                                                                                                                                                                                                                                 |
| DST                            | Safe by construction: we only ever format an instant into a local date and never build a local midnight instant, so skipped or repeated hours cannot produce an invalid time. Day arithmetic stays on ISO strings via `Date.UTC`, which has no DST. Repeated hours at the fall-back change run a daily job twice; promotion is already idempotent (status leaves `SCHD`). Unusual zones (UTC+5:30, +12:45, +14) need explicit test cases. |
| Migration of existing data     | No data rewrite. Users without a zone read as `UTC`, which is exactly today's behaviour, until the first client load after the release seeds the zone. See migration plan.                                                                                                                                                                                                                                                                |
| Privacy                        | A zone is coarse location data and counts as personal data. It lives only in `userSettings`, which is already included in the data export (`dataExport.ts:408`) and deleted on account erasure (`accountDeletion.ts:378`). It must not become a PostHog property (decision 0022).                                                                                                                                                         |
| Cost and surface               | Moderate: one helper, one optional field, one mutation, and a mechanical replacement of the 58 producers, which an invariant test then keeps from coming back.                                                                                                                                                                                                                                                                            |

## Recommendation

**Option B is the source of truth, and the client's detected zone (the useful part of A) only
seeds it.** A stored IANA zone is the only option that also fixes the jobs, bank sync and the
Analyst, which have no request to take a date from; the browser's `Intl` zone is sent once to
fill the field and then the server owns the answer.

In practice:

1. One module owns "instant -> user's day and month". Everything else stays ISO-string arithmetic.
2. On the first load after the release, a client with no stored zone sends
   `Intl.DateTimeFormat().resolvedOptions().timeZone` once. No prompt, no layout change.
3. Screens that show "today" pass `asOfDate` / `period` explicitly (computed in the stored
   zone) so a tab open over midnight re-renders. The server falls back to the stored zone for
   crons, sync, Telegram and the Analyst.
4. A repository invariant test forbids `new Date().toISOString().slice(0, 10|7)` outside the helper,
   in the style of "a calendar month has one exclusive end date".

## Migration plan

Each step is its own small PR, each green on CI before the next:

1. **Foundation, no behaviour change.** `convex/lib/localDate.ts` with `localDateIn`,
   `localPeriodIn`, `resolveUserTimeZone`; `timeZone` optional in the schema; unit tests including
   the un-skipped repro; invariant test with an allowlist of the current offenders.
2. **Server producers, riskiest first.** `planActivity` helpers and their 19 callers;
   `manualTransactions` (the `SCHD` bug); `providerMutations` / sync window; notifications;
   Analyst tools; the rest. Each removes entries from the allowlist.
3. **Crons.** Per-user local day in `promoteDueScheduledTransactions` with paging, auto-close
   cycles, proactive jobs.
4. **Client.** `src/lib/format.ts` takes the stored zone; the 21 UTC producers use it; align the three
   local-time modules; silent seeding mutation plus the settings selector (decision 3); fix `create-sub-form.tsx:302` (can ship first,
   independently).
5. **Close.** Allowlist empty, invariant test strict. Update `docs/architecture.md`, the user docs in
   `src/content/user-docs/en` and `it`, and `docs/self-hosting.md` (and `.it.md`) with
   `TRACKY_DEFAULT_TIME_ZONE`.

Existing data:

- `bookingDate`, `referenceDate`, `dueDate`, plan periods: untouched. They are plain calendar strings.
- Rows a Europe/Rome user created in the old midnight window with the default date are on the previous
  day. We cannot tell them apart from intentional entries, so there is no automatic correction. An
  optional read-only report (manual rows whose `bookingDate` equals the UTC day of `createdAtMs`
  but not the local one) can list candidates for the user to fix by hand. Needs the owner's call.
- `planMonthSnapshots` is a rebuildable cache and is invalidated by the existing mechanisms. A zone
  change moves "current month" by at most a day, and snapshots older than
  `SNAPSHOT_STABILITY_MONTHS` are not touched.
- Travel and zone changes: stored rows never change. A zone change west can move "today" back
  by up to a day; rows already `BOOK` stay booked, promotion never demotes.

## Test plan

- **Helper unit tests** for Europe/Rome, America/Los_Angeles, Asia/Kolkata (+5:30),
  Pacific/Kiritimati (+14), Pacific/Auckland: instant just before and after local midnight, month end,
  year end, leap day.
- **DST** in Europe/Rome (2027-03-28 forward, 2026-10-25 back) and America/Los_Angeles (2026-11-01):
  the helper never skips or repeats a day; adding days/months through the ISO helpers never changes
  across a DST change.
- **The repro** (both `*.repro.test.ts` files) un-skipped and switched to the new helpers:
  all 20 cases pass.
- **convex-test** for `manualTransactions` and `importManualTransactionsBatch` with a Rome user and
  fake timers at 23:30Z: status `BOOK`, default date local.
- **Cron test** with users in three zones at the same instant: only the rows due in the owner's local
  day are promoted; not-due rows at the head do not starve due ones (more than the batch limit).
- **PSD2**: sync window `dateTo` is the user's day; a row booked today (local) is fetched in one pass.
- **Invariant tests**: no raw `toISOString().slice(0, 10|7)` clock reads in `convex/` or `src/` outside the
  helper; `period` keeps one exclusive end date.
- **Client tests** for `todayIso` / `currentPeriod` with fake timers and an explicit zone; run the client
  suite once with `TZ=America/Los_Angeles` and once with `TZ=Pacific/Kiritimati`, to catch code that
  depends on the machine's zone (`report-utils`, `create-sub-form`).
- **Manual check** with the browser zone set to Europe/Rome at 00:30: default date, Plan month, new
  manual transaction status, the hourly `SCHD` promotion on staging.
- `npm run lint` (TypeScript and ESLint with `--max-warnings 0`) and `npm test` on every PR.

## Rollback

- Every step is a normal PR and deploys through the usual pipeline; the Cloudflare Worker has
  `wrangler rollback`, Convex functions roll back by redeploying the previous commit.
- Kill switch: `resolveUserTimeZone` returning `'UTC'` restores exactly today's behaviour for all
  code that already uses the helper. It is a one-line revert.
- The schema change is an optional field and is never required, so reverting code does not need a
  data migration. A leftover `timeZone` value is inert and included in export and erasure.
- No dates are rewritten, so there is nothing to undo in user data. Rows written under local-day
  semantics are valid calendar strings under the UTC semantics too.

## Decisions

Taken by the owner on 2026-12-14, in chat, after the first version of this document:

1. **Direction**: option B is approved. The time zone is stored per user and seeded by the browser's zone.
2. **Default zone** for users who have none: `UTC` (today's behaviour).
3. **UI**: a time zone selector is added to the authenticated `/app` settings. This is an explicit exception
   to the rule that the `/app` design does not change, limited to this one control, and it follows the
   existing settings UI style. No other `/app` screen changes.
4. **No rewrite of existing data.** The optional read-only report of probably misdated rows is not part of the
   work; history stays as it is.
5. `create-sub-form.tsx:302` (date picker, the day before east of Greenwich) is fixed first, as its own small
   PR, independent of this design.

Implementation follows the migration plan above in small PRs, test first: the two `*.repro.test.ts` files stop
being skipped and must pass.

## Implementation log

Each row is one merged PR. The env override `TRACKY_DEFAULT_TIME_ZONE` from the options table is not built: the owner chose
`UTC` as the default, and a self-hoster can pick a zone in settings once the selector ships.

1. Foundation: `convex/lib/localDate.ts` (`localDate`, `localPeriod`, `isValidTimeZone`, `resolveTimeZone`),
   `userSettings.timeZone` (optional, reads as `UTC`), `userSettings.setTimeZone`, `userSettings.seedTimeZone` (fills a
   missing zone only), `convex/lib/userTimeZone.ts` (`getUserTimeZone`). No caller uses them yet, so no behaviour changes.
2. Plan period and date: `currentPeriod(timeZone)` and `currentDate(timeZone)` in `planActivity.ts` take the user's zone (no default, so the
   compiler finds every caller). Their 19 callers read the zone with `getUserTimeZone`: Plan reads and snapshots (the zone is loaded
   once per `loadPlanRows`), plan create/restart/overdraft target, spending by category, Analyst reads and writes, notifications.
   The Plan screen still sends its `period` from the browser clock, which changes in the client step. Server cases of
   `utc-midnight.repro.test.ts` for the period and date now pass; the manual-transaction cases stay skipped until their step.
3. Manual transactions and promotion: `manualStatusForBookingDate` takes the user's today (the UTC default and `todayIsoDate` are gone);
   create and edit read the zone; the synthetic balance `referenceDate` is the user's day. `promoteDueScheduledTransactions` now runs
   **hourly** (it was daily at 03:07 UTC, which books rows early or late for most zones). Dates every user has reached
   (up to UTC-12's today) are promoted without a zone lookup; the one to three dates in between are walked by creation time, page by page,
   and each row is checked against its owner's today, so not-yet-due rows at the head cannot starve due ones. Both
   `*.repro.test.ts` server cases now run; the client half stays skipped until the client step.
4. Client: `todayIso()` and `currentPeriod()` in `src/lib/format.ts` take the user's zone (default: the one the app stored, see
   `src/lib/user-time-zone.ts`; browser zone, then UTC, until it is known). The 15 components and helpers that read
   `new Date().toISOString().slice(0, 10|7)`, the forecast's current year, the transactions inline entry and the report date presets
   now go through them. `UserTimeZoneBoundary` (mounted in `/app`) stores the zone from `getMySettings` (new field
   `hasStoredTimeZone`, so the UTC default is not mistaken for a choice), seeds the browser zone with `seedTimeZone` the first time
   when none is stored, and keys its subtree by the zone so a change remounts the screens. The client repro test is un-skipped, and
   `src/lib/no-utc-clock.test.ts` fails if a UTC clock read comes back into `src`. No analytics property carries the zone (decision 0022).
   Still open: the server producers of the remaining modules (credit, loans, bank sync windows, CSV import,
   planning, subscriptions, Analyst jobs).
5. Selector: a "Time zone" card in `/app/settings` (`src/components/settings/time-zone-card.tsx`), same card and field style as the other
   settings cards, a native select of the zones the browser knows (plus UTC and the current value). It saves with `setTimeZone` as soon as
   the choice changes; while no zone is stored it shows the browser's, not the UTC default. EN and IT strings. Changing it remounts the app
   subtree (step 4), so every screen recomputes today. Existing data is not rewritten.
6. `DatePickerInput` & core banking server producers (PR #130): `parsePickerDate` in `src/lib/picker-date.ts` parses `YYYY-MM-DD`
   at local midnight so `DatePickerInput` no longer shifts a day backward west of Greenwich. Migrated `credit.ts` (including per-user
   `autoCloseDueUsageCycles`), `creditMath.ts`, `loans.ts`, `payDown.ts`, `manualAccounts.ts`, `accounts.ts`, `enableBanking.ts`,
   `providerQueries.ts`, `providerMutations.ts`, and `csvImport.ts` to `localDate`/`localPeriod` with `getUserTimeZone`.
7. Remaining server producers, server invariant test, and docs: migrated `planning.ts`, `planningMath.ts`, `planningReconciliation.ts`,
   `planningSuggestionFunctions.ts`, `subscriptionDetection.ts`, `subscriptions.ts`, `forecast/projection.ts`, `forecast/scenarios.ts`,
   `forecast/seeds.ts`, `analyst/queries.ts`, `analyst/tools/*`, and `analyst/proactive/jobs.ts` (per-user `asOfDate`/`period`).
   Added `convex/no-utc-clock.test.ts` forbidding raw UTC wall-clock date reads in `convex/` (allowlisting only `convex/lib/localDate.ts`
   and the historical one-off `convex/migrations.ts`). Documented the Time zone setting and known SSR/open-tab midnight limit in the EN
   and IT Settings user docs.
