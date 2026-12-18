# 0028: MCP server for personal assistants (read and confirmed-write access to a user's own budget)

Status: accepted (Phases 0–3 implemented and merged behind `MCP_ENABLED=false` and `MCP_WRITES_ENABLED=false`; Phase 4 engineering, self-hosting docs and EN/IT user docs implemented. Still pending owner approval: publishing `/llms.txt` and `/assistant/tracky/SKILL.md`, and any WorkOS Production change. MCP stays off in production until then).

Date: 2026-12-14 (updated 2026-12-18 with Phase 0 verification and the Phase 1–4 implementation). Historical file:line references below refer to `df10be3` unless noted otherwise.

## Phase 0 Empirical Findings (Verified 2026-12-18 on staging)

All Phase 0 unknowns were empirically settled against `https://staging.tracky-oos.workers.dev/mcp` with WorkOS staging (`tracky woozy-antelope-583 (dev)`) and MCP Inspector v2.20.0 (`MCP 2025-11-25`):

- **Real WorkOS Connect MCP token claims**: `iss` is the AuthKit domain (not `api.workos.com`), `aud` is the exact single string canonical MCP resource URL, `sid` is present with `app_...` prefix (usable as the per-authorization grant handle), `client_id`, `sub`, `jti`, `auth_time`, `iat`, `exp` (300 s TTL) are present, `alg` is `RS256` with `kid`. Crucially, `typ`, `scope`, `scp`, and `sub_profile` are `null`, so the verifier must **not** require `typ` or `scope`.
- **Verifier**: Native Web Crypto RS256 (~1.6 KB, zero new dependencies, passes `npm run security:convex-runtime`, strictly rejects mixed `aud` arrays, unlike `jose`'s default `audience` check).
- **Protocol handler**: Hand-written JSON-RPC 2.0 Streamable HTTP handler (zero SDK dependencies; avoids `@modelcontextprotocol/sdk`'s 95 packages / 396 KB bundle and express/hono/ajv surface).
- **Well-known metadata**: Serve both `/.well-known/oauth-protected-resource` and `/.well-known/oauth-protected-resource/mcp` behind `MCP_ENABLED` (default `false`).
- **Worker passthrough & logging**: Bypass `authkitMiddleware()` on MCP and well-known paths to keep cookie/session logic off bearer routes. Verified via `wrangler tail` that `Authorization` values are redacted and never logged.
- **Client registration**: MCP Inspector v2.20.0 required DCR; CIMD vs DCR support for Grok, Muse, and Dot will be confirmed before production enablement.

## Implementation notes (2026-12-18)

For MCP 2025-11-25 over HTTPS, `initialize` advertises the two PNGs from Tracky's web manifest in
`serverInfo.icons`. The URLs and `websiteUrl` use the configured `MCP_RESOURCE_URL` origin so self-hosted
clients fetch the logo from their own instance. The 2025-06-18 handshake omits these fields. Clients
choose whether to display server icons and may manage the plugin logo separately.

| Phase | Status | PR |
| --- | --- | --- |
| 0 spike | done on staging | none (spike only) |
| 1 read-only server | merged, behind `MCP_ENABLED=false` | #134, review fixes #135 |
| 2 confirmed writes, approval page, Connected assistants | merged, behind `MCP_WRITES_ENABLED=false` | #136 |
| 3 CSV import proposal and Undo import | merged | #137 |
| 4 self-hosting docs, EN/IT user docs, test-plan gaps | implemented in this PR | this PR |

Phase 4 details:

- `docs/self-hosting.md` and `docs/self-hosting.it.md` gained an "AI assistants (MCP server)" section: WorkOS dashboard steps (Resource Indicator, AuthKit domain, CIMD/DCR, scopes), the env vars, verification commands, and kill-switch/rollback steps.
- EN/IT user docs `src/content/user-docs/{en,it}/connect-ai-assistant.mdx` are committed with `draft: true`, so they are not listed in `/app/docs` until the owner approves publishing them (same rule as `/llms.txt` and the guide).
- Tests added for the remaining test-plan items: `src/lib/docker-edge-mcp.test.ts` (edge proxy forwards `/mcp` and both well-known paths and still blocks `/cdn-cgi/*`), `convex/mcp-phase4-test-plan.test.ts` (11-tool `tools/list` snapshot, excluded names, Convex auth issuers, wire format: JSON-serializable, decimal-string money, no cursor keys, <= 64 KB), and `src/lib/analytics/mcp-events-consent.test.ts` (MCP events only with consent accepted and PostHog configured).
- `/llms.txt` and `/assistant/tracky/SKILL.md` are **not** in the repo. Their drafts stay local until the owner approves the exact English text.
- The independent Codex review of the Phase 4 PR found two self-host regressions introduced by #135 and #136, both fixed here: `docker/entrypoint.sh` no longer started `docker/edge.mjs` (the supervision block was deleted), and `docker-compose.yml` placed `CONVEX_SITE_ORIGIN`, `MCP_ENABLED` and `MCP_WRITES_ENABLED` under `app.build` instead of `app.environment`. `src/lib/docker-selfhost-mcp-config.test.ts` guards the compose wiring.
- `get_proposal` and idempotent replays are now scoped to the grant that created the proposal, so a second connection of the same user gets `not_found` / `idempotency_conflict`.
- Known gaps, not fixed here: the "Connected assistants" query reads at most 50 grants before sorting by last use; revocation marks only the newest 50 pending proposals of the grant as expired (approval is still refused for all of them); revocation does not call WorkOS to delete the authorization. The native Convex auth rejection of an MCP token is checked statically (issuer list), not by sending a token through Convex auth.
- WorkOS Production is unchanged. Enabling MCP in production needs a separate yes from the owner.

## Problem

Personal assistants (Grok, Muse, Dot and others) can already call tools through the Model Context Protocol. Tracky has no
way for them to see or touch a user's budget. The Tracky Analyst is a closed loop inside the app: it reads and proposes
writes with its own tool layer, and a user who prefers to talk to their own assistant cannot use it.

An MCP server would let a user connect an assistant to their own Tracky account, with their consent, and ask things like
"how much is left in Groceries?" or "add a 12.50 coffee to Cash". Nothing about MCP exists in the repo today. The only
mentions are in the Firefly III comparison, as something Firefly has and Tracky does not
(`src/routes/blog/tracky-vs-firefly-iii.tsx:342`, `:393`, `:647`, and the `it/` copy).

This document proposes the scope, the architecture, the security model and the phases. It builds no code.

## Decisions (owner, 2026-12-14)

| # | Decision | How this document applies it |
| --- | --- | --- |
| 1 | The /app changes are approved: an in-app approval page for writes and a "Connected assistants" card in /app/settings | Phase 2. Approval is a logged-in POST; the card is where write is enabled per grant and where revoke lives |
| 2 | WorkOS: environments are Production, Staging and the Convex dev environment "tracky woozy-antelope-583". **Do not touch WorkOS.** Act only after explaining each specific action to the owner and getting his yes | Rule below and `workos-actions.md` (nothing was done) |
| 3 | First assistants: Grok, Muse, Dot. MCP is open to **all plans** | Phase 0 checks each client; no plan gate on the endpoint |
| 4 | `llms.txt` and the guide in English only | no Italian copy of either |
| 5 | The MCP endpoint is a Convex HTTP action behind the Worker `/mcp` passthrough | Architecture, "Where the endpoint runs" |
| 6 | Forecast: short-term cash for everyone (`get_cash_forecast`), multi-year projection for Pro only (`get_long_term_projection`); the tool checks the plan | Tools table; the plan check already exists in `getProjectionForUser` |
| 7 | Profile exposes only plan, time zone and locale | `get_profile` returns exactly those three |
| 8 | **No write caps.** The in-app approval of each write is the control. Rate limiting only for abuse and availability | Threat model 4, "Audit log and rate limits" |
| 9 | CSV import is in v1, with "Undo import" in the history (`importBatchId` + schema change) | CSV section; moved from Phase 4 to Phase 3 |
| 10 | PostHog events for MCP usage on the cloud only, never self-hosted; respect the opt-in and decision 0022; no financial data in events | "Measurement" section |

## WorkOS: working rule

WorkOS serves the real login. Until the owner says otherwise: **no change to any WorkOS environment (dashboard or API), no use of a WorkOS API key to change settings, no creation of test users there.** Reading public documentation is fine. Each action in `workos-actions.md` is explained to the owner on its own (what, why, effect on login, how to undo), and runs only after his yes for that action. Staging first; Production is a separate yes, later. The Convex CLI also reconfigures AuthKit environments (redirect URIs, CORS) from `convex.json` whenever it runs against a deployment, so even "just running dev" is not a WorkOS-free operation for the production profile: the spike uses a throwaway worktree and the dev deployment only.

Read-only checks done on 2026-12-14 (results in `workos-actions.md`, section A): the dev Convex deployment `dev:woozy-antelope-583` is wired to a WorkOS staging-type environment (key type `sk_test_`, client id prefix `client_01M2TG8F`); that environment has no MCP resource indicators and no Connect applications; CIMD, DCR and default scopes can be read only in the dashboard. `TRACKY_CONVEX_DEPLOY_KEY` is the **dev** key, not production. Nothing was changed anywhere.

## Scope for v1

All plans. Read-only tools:

1. list accounts (`list_accounts`);
2. the current month's budget by category: assigned, spent, available (`get_budget`);
3. search transactions by date, category and amount (`search_transactions`);
4. short-term cash forecast (`get_cash_forecast`), all plans;
5. multi-year projection (`get_long_term_projection`), Pro plan only;
6. profile: plan, time zone, locale (`get_profile`);
7. classification categories (`list_categories`);
8. look up one's own proposal (`get_proposal`).

Write tools, each a proposal the user approves in the app (no caps, no plan gate):

9. add a manual transaction (`add_manual_transaction`);
10. assign an amount to a category (`assign_to_category`);
11. propose a CSV import (`propose_csv_import`), undoable by the user from the import history.

Transport and auth: remote Streamable HTTP endpoint, OAuth 2.1 with WorkOS as the authorization server. Separate read and write scopes, per user, revocable. Every token belongs to one user. Abuse rate limits and an audit log. Self-hosting: the same server ships in the Docker image.

**Excluded from MCP entirely, even for reading**: Danger zone / Delete account, Data export, Bank connections (PSD2 link and unlink), Telegram link, Usage analytics consent. No settings writes. No tool deletes or undoes anything: Undo import is a human action in /app.

Out of scope for v1: bank sync, deletes, edits of existing transactions, categories and rules, loans, credit, subscriptions, the Analyst memories, MCP resources and prompts.

A naming point: the app has two things called "category". `categories` label transactions (`convex/banking/categories.ts:81`). **Plan buckets** are the budget lines that have assigned, activity and available amounts (`planWithProgressForUser`, `convex/analyst/queries.ts:213`). "Budget by category" and "assign to a category" both mean plan buckets (decided).

## What the specs and WorkOS say (checked 2026-12-14)

Everything below was read from the pages listed under Sources. Items I could not confirm are marked **unverified**.

**WorkOS supports MCP OAuth.** Yes. AuthKit is documented as "the OAuth authorization server for your MCP server"
(WorkOS, *Model Context Protocol*). Concretely, as documented:

- Support is built on WorkOS Connect. The authorization server metadata is at `https://<authkit_domain>/.well-known/oauth-authorization-server`.
  It advertises `authorization_endpoint`, `token_endpoint`, `jwks_uri`, `registration_endpoint`, `introspection_endpoint`,
  `code_challenge_methods_supported: ["S256"]`, grant types `authorization_code` and `refresh_token`, and
  `authorization_response_iss_parameter_supported: true`.
- Client identification: Client ID Metadata Documents (CIMD) must be enabled in the WorkOS Dashboard (Connect, Configuration).
  It is **off by default**. Dynamic Client Registration (DCR) can be enabled for older clients.
- The MCP endpoint URL is registered as a "Resource Indicator" in the dashboard. Access tokens get an `aud` equal to the requested
  `resource`. With no resource indicators configured, `aud` falls back to the environment's client ID. A default resource
  indicator can be set for clients that omit `resource`.
- Our server must verify tokens itself: signature against `https://<authkit_domain>/oauth2/jwks`, `iss`, and `aud`. WorkOS'
  sample also rejects tokens whose `sub_profile` is `ai_agent`. It serves `/.well-known/oauth-protected-resource` and answers 401
  with a `WWW-Authenticate: Bearer ... resource_metadata="..."` header.
- Access tokens last 5 minutes by default (environment setting). Refresh tokens are issued with `offline_access`, have **no
  automatic maximum or inactivity lifetime**, and public clients (CIMD, DCR public) rotate them on use.
- Revocation: revoking AuthKit sessions does **not** revoke Connect authorizations. To disconnect a user from a client you
  list the user's authorized applications and delete the authorization (by user ID and application or client ID). Already-issued
  access tokens keep passing local JWT verification until they expire. Token introspection gives an online check, but public
  clients cannot call it, so the MCP server calls it with a first-party application's credentials.
- **Scopes: this is the catch.** Dynamically registered (CIMD and DCR) clients can only request the standard OIDC scopes
  (`openid`, `profile`, `email`, `offline_access`) by default. Custom scopes for them are configured environment-wide
  (Connect, Configuration, MCP, "default scopes"), and the page points to a "setup steps and security caveats" page that
  **I could not fetch**. So per-user read/write scopes issued by WorkOS are **unverified** until a spike proves they work, and
  the caveats are unknown. Phase 0 has a fallback that does not depend on it (see Scopes).
- Token claims: the only example payload in the docs (token introspection page) has `iss`, `sub` (a WorkOS user id), `sid`
  (`app_consent_...`), `jti`, `exp`, `iat`. No `aud` or scope appears in that sample. I do not know yet whether a real MCP token
  carries a scope claim. `sid` looks like a per-authorization id and would be a good grant handle; **unverified**.
- Standalone Connect exists (your own login page, WorkOS only issues the OAuth tokens). Not needed here because Tracky already
  logs in through AuthKit.

**MCP spec** (the "latest" revision at fetch time is 2026-07-28; the previous one is 2025-11-25):

- Authorization is optional, and for HTTP transports servers SHOULD follow it. The server is an OAuth 2.1 resource server and MUST
  implement Protected Resource Metadata (RFC 9728). Clients MUST send `resource` (RFC 8707). The server MUST validate that the token was issued
  for it as audience and MUST NOT accept or pass through any other token. Invalid or expired token: 401. Insufficient scope: 403
  with `error="insufficient_scope"`, `scope="..."` and `resource_metadata`. Tokens only in the `Authorization` header, never in the query string.
- Streamable HTTP: a single endpoint that accepts POST. In 2026-07-28 sessions and the GET stream were removed, every request
  stands alone and carries its protocol version, and a request can be answered with plain `application/json`. Servers MUST validate `Origin`
  and answer 403 if it is present and invalid. Legacy clients (2025-11-25 and earlier) use an `initialize` handshake and
  sessions. Servers can be "dual-era". A server that does not support a requested version must answer with
  `UnsupportedProtocolVersionError` and its supported list.
- Tools: clients SHOULD keep a human in the loop for tool calls, and tool annotations from servers must be treated as untrusted.
  So the server cannot rely on a client prompt to protect a write.
- Elicitation: form mode must not ask for secrets; URL mode is for sensitive out-of-band steps and is not for authorizing the MCP client.
  Only usable if the client declares the capability.
- The spec's confused-deputy section is about MCP *proxy* servers that front a third-party authorization server with a static
  client ID. Tracky would not proxy OAuth (WorkOS is the authorization server), so that exact attack is not our shape. We have a
  different confused-deputy risk, covered below.

I did **not** verify which protocol revision or auth mechanism (CIMD, DCR, pre-registered) Grok, Muse and Dot's connectors actually use.
That decides whether we need dual-era support. It is the first thing the spike checks.

## What exists today (the pieces to reuse)

All user data lives in Convex. Authorization is enforced inside Convex: public functions call `requireAuthUser(ctx)`
(`convex/auth.ts:18`), which resolves the user from the WorkOS JWT and also rejects a user whose account is being deleted
(`auth.ts:25`-`26`, `isAccountDeleting` at `auth.ts:31`). Convex accepts only two JWT issuers, both under `api.workos.com`
(`convex/auth.config.ts`).

The Analyst already needs "act for user X without a browser session", so it has a second layer of **internal** functions that take an
explicit `userId` (`*ForUser` queries and `*ForAgent` mutations in `convex/analyst/queries.ts` and `convex/analyst/writes.ts`) and
re-check ownership. The MCP server should call that layer. It already has a bounded-read style, an approval pattern for writes
(`needsApproval: true`, `convex/analyst/tools/write.ts:86`), and a stated policy to treat retrieved data as untrusted
(`convex/analyst/prompts/core.ts:5`).

Other facts that shape the design:

- `convex/http.ts` is the Convex HTTP router (`http.ts:10`, AuthKit routes registered at `:11`), with signed webhook handlers as precedent
  (`/resend-webhook`, `/telegram-webhook`). HTTP actions can run internal queries and mutations (Convex docs).
- The Worker `tracky-oos` is TanStack Start (`wrangler.jsonc`, `src/start.ts`), with server routes such as `src/routes/callback.tsx`.
  In Docker the same Worker bundle runs under wrangler behind `docker/edge.mjs`, which proxies to the Worker and blocks `/cdn-cgi/*`
  (`docker/edge-path.mjs:73`). The Convex site port 3211 is in the compose file and the self-hosting doc already tells operators to expose
  `CONVEX_SITE_ORIGIN` (`docs/self-hosting.md:77`, `:130`).
- Convex functions must run in the standard runtime, no Node (decision 0025, enforced by `npm run security:convex-runtime`).
- `package.json` has no `jose` and no MCP SDK. The October security audit lists an MCP SDK advisory among the patched or removed packages
  (`docs/security-audit-2026-10.md:58`). `@convex-dev/rate-limiter@0.4.2` is already installed (`package.json:42`).
- Self-hosting has no telemetry and no outbound calls we add (decision 0022). Self-hosters already bring their own WorkOS.

## Architecture

```text
assistant (MCP client)
   |  1. POST https://www.trytracky.app/mcp           -> 401 + WWW-Authenticate (resource_metadata)
   |  2. GET  /.well-known/oauth-protected-resource   -> { resource, authorization_servers: [AuthKit] }
   |  3. OAuth 2.1 + PKCE + resource=<our /mcp URL> with AuthKit (WorkOS)  -> user logs in and consents
   |  4. POST /mcp  Authorization: Bearer <access token, aud = our resource>
   v
Cloudflare Worker "tracky-oos"  : thin pass-through for /mcp and /.well-known/oauth-protected-resource*  (no secrets, no logic)
   v
Convex HTTP action  convex/mcp/http.ts : verify token -> resolve grant -> check scope, limits -> run tool
   v
internal queries/mutations with an explicit userId taken ONLY from the verified token
```

### Where the endpoint runs

The brief says "on the Worker". I recommend the **Convex HTTP action** behind a Worker route, so the public URL is still on
`trytracky.app`. Reasons:

- Calling the `*ForUser` internal functions needs Convex-side execution. A Worker could only reach them with a Convex admin or deploy key. That key in the Worker
  would turn any Worker bug into full data access, and I will not propose it.
- The alternative of letting the Worker forward the MCP token to Convex as a normal JWT (add the AuthKit issuer to `auth.config.ts`) means
  one token would be accepted by **every public function**, including `deleteAccount`, export and bank-link mutations. Scope would be enforced
  only in the Worker. That makes the excluded surfaces reachable with an MCP token. It also looks like the token passthrough anti-pattern the spec
  forbids. Rejected.
- With the HTTP action, MCP tokens are never accepted by Convex's own auth layer. The only code that can use them is the verifier, and the only
  functions it can reach are the ones on an explicit allowlist.

**Worker route rules** (from the review, checked in code):

- The Worker runs `authkitMiddleware()` on every request (`src/start.ts:17`). The `/mcp` and `/.well-known/oauth-protected-resource*` routes must bypass it (no cookie or session logic on a bearer-token route) and keep the security headers.
  The behaviour of the middleware on a request without a session cookie is not verified here; Phase 0 tests it.
- `wrangler.jsonc` serves both `trytracky.app` and `www.trytracky.app` (routes at `:22`-`31`). The token `aud` must equal one canonical resource URL (`https://www.trytracky.app/mcp`). The apex host must redirect or refuse `/mcp`.
- `observability` has invocation logs and traces persisted (`wrangler.jsonc:7`-`19`). Whether those capture request headers is **unknown**. Phase 0 checks that an `Authorization` header never lands in persisted logs, and the route is excluded or redacted if it does.
- Serve the protected resource metadata at both `/.well-known/oauth-protected-resource/mcp` (the path-inserted form for a resource with a path, RFC 9728) and the root `/.well-known/oauth-protected-resource`, which is the one the WorkOS sample uses. Phase 0 confirms which one each client fetches.

**Self-hosting needs wiring that does not exist today.** In the compose file the `app` container receives only the WorkOS and `APP_PUBLIC_URL` variables (`docker-compose.yml:109`-`118`); `CONVEX_SITE_ORIGIN` goes to `backend` only (`:14`), and `docker/entrypoint.sh` writes an allowlisted `.dev.vars` (`:10`-`30`) that does not include it. `app` shares the backend network namespace (`network_mode: "service:backend"`), so `http://127.0.0.1:3211` is reachable without publishing the port. The work is: pass `CONVEX_SITE_ORIGIN` (default `http://127.0.0.1:3211`) to `app`, add it to the entrypoint allowlist and to the Worker `selfhost` vars, and pass the `MCP_*` variables to `convex-deploy` (Convex env). If a self-hoster does not enable it, `/mcp` returns 404. It is off by default. `docker/edge.mjs` is a plain proxy with no rate limiting, so a self-host operator who exposes `/mcp` publicly relies on their own reverse proxy for that; the doc says so.

### Token verification (every request)

1. `Authorization: Bearer` required. Missing or invalid: 401 with `WWW-Authenticate: Bearer resource_metadata="..."`.
2. Verify the signature with the AuthKit JWKS (`/oauth2/jwks`), `iss` equal to the configured AuthKit domain, `aud` **strictly equal**
   to the canonical resource (`https://www.trytracky.app/mcp`), `exp`, and allowed algorithm RS256 only. Reject `sub_profile = ai_agent`
   as WorkOS' sample does. Tracky's own login tokens have a different `iss`/`aud`, so they cannot be replayed here and the reverse.
   Whether to use `jose` or ~60 lines of Web Crypto (as decision 0025 did for RS256 signing) is decided by the runtime check in phase 0.
3. `userId = sub`. Reject if the account is being deleted or was deleted, by running the internal query `internal.auth.isAccountDeleting` (`convex/auth.ts:31`),
   the same fence `requireAuthUser` applies (`auth.ts:25`-`26`). `isAccountDeletionStarted` (`lib/accountDeletionGuard.ts:4`) needs a mutation or query `db`, so it is for the approval mutation, not for the HTTP action itself.
4. Look up the **grant** (table `mcpGrants`, keyed by `userId` + the token's `sid` or client id, see Scopes). Missing or `revokedAt` set: 401. This is the
   immediate revocation path, independent of the 5-minute token life.
5. Check the scope for the tool: read tools need read, write tools need write. Otherwise 403 `insufficient_scope`.
6. Rate limit, then run the tool, then write an audit row.
7. Post-v1 option: for write tools also call WorkOS introspection (first-party app credentials) so a revoked authorization cannot write inside the token lifetime. In v1 the `mcpGrants.revokedAt` check and the re-check in the approval mutation cover this.

Response rules: HTTP 401 for a missing or invalid token and 403 `insufficient_scope` for a missing scope (both with `WWW-Authenticate`, as the spec requires). JSON-RPC protocol errors (unknown method, bad params, unsupported version) use JSON-RPC error objects. A tool that runs but fails (not found, validation, rate limit, `upgradeRequired`) returns a normal result with `isError: true` and a short stable `code`. Request body cap 64 KB, serialized response cap 64 KB (rows are dropped with `truncated: true`), JWKS fetch timeout 3 s with a cached key set, and one `internalMutation` per call that checks grant, deletion fence and rate limit together (fewer round trips, one transaction).

`Origin`: if the header is present and not in an allowlist, 403 (spec requirement). Native and server-side clients send none. Browser-based clients are an open question.

### Tools

Eleven tools across Phases 1–3: seven read (Phase 1), one proposal lookup and two writes (Phase 2), and CSV import proposal (Phase 3). The same names appear in the assistant guide, `llms.txt` and the MCP `instructions`, generated from one source, with a test that fails on drift. Every tool has a strict input schema (zod, unknown keys rejected). **No input has a user id.**

| Tool | Scope | Reuses | Isolation it relies on |
| --- | --- | --- | --- |
| `list_accounts` | read | `accountsOverviewForUser` (`analyst/queries.ts:33`): visible accounts with latest booked balance and currency totals. Public twin: `listAccounts` (`banking/accounts.ts:97`, auth at `:112`) | queries `financialAccounts` by index `by_userId` with the passed id (`queries.ts:38`) |
| `get_budget` (current month, or `period` `YYYY-MM`) | read | `planWithProgressForUser` (`analyst/queries.ts:213`): default period is the user's current month (0027, `getUserTimeZone`, `lib/userTimeZone.ts:5`); returns per bucket `assignedMinor`, `activityMinor`, `availableMinor`, and totals. Built on `activePlanForUser` (`planRead.ts:1339`) and `computePlanMonthState` (`planRead.ts:1226`) | the plan is looked up by `by_userId` (`planRead.ts:1339`). Output capped at 100 buckets (`queries.ts:238`) |
| `search_transactions` | read | `listTransactionsOffsetPageForUserQuery` (`banking/transactions.ts:1018`): filters at `:42`-`66` are `fromDate`, `toDate`, `accountId`, `categoryId`, `classificationKind`, `status`, **`amountFilters`** (`direction`, `op`, `amountMinor`) and `textFilters`; paged by `limit` and `offset`, so no Convex cursor leaks. The cursor variant `listTransactionsForUser` (`:935`, args `:67`) has no amount filter and can return partial `SplitRequired` pages (`:641`), so it is not used | the cursor variant validates `accountId` and `categoryId` ownership (`validateTransactionListFilters`, `transactions.ts:410`, called at `:917`). Whether the offset variant does the same is **to confirm by test** before use |
| `get_cash_forecast` | read | `getPlanningCashflowViewForUser` (`banking/planning.ts:1804`) for the current planning cycle, and `getFutureCashflowForUser` (`banking/planning.ts:999`) when a horizon date is given: the same pair the Analyst's `getCashflowProjection` tool calls (`analyst/tools/read.ts:227`). Short-term cash, **all plans**: checked, neither file reads entitlements or tier (`grep` finds none in `planning.ts`). `safeToSpend` (`banking/safeToSpend.ts:50`) sits on the same view and is a candidate extra tool | both take `userId` and filter by it |
| `get_long_term_projection` | read, **Pro only** | `getProjectionForUser` (`forecast/projection.ts:470`): the multi-year Forecast (income sources, life events). It already checks the plan: `projectionForUser` returns `{ upgradeRequired: true }` unless `FEATURES['forecast.scenarios']` is on for the user's tier (`projection.ts:249`-`251`; `lib/entitlements.ts`: free `false`, pro `true`). The tool maps that to `{ status: "upgrade_required" }` and `needsOnboarding` to `{ status: "needs_onboarding" }`, never an error. Output is downsampled (yearly points) to stay under the 64 KB cap | by `userId`; tier read from the user's own settings row |
| `get_profile` | read | `getUserSettingsForUser` (`userSettings.ts:225`) for the plan tier (`planTier`, `schema.ts:51`, default `free`) and `timeZone` (`schema.ts:55`, default UTC), plus `userProfiles.locale` (`schema.ts:36`). **Exactly three fields**: `plan`, `timeZone`, `locale`. No name, no email, no ids (owner decision) | by `userId`; output is an allowlisted DTO |
| `list_categories` | read | needs a new `...ForUser` twin of `listCategories` (`banking/categories.ts:81`, auth at `:88`) | the twin must filter `by_userId` |
| `add_manual_transaction` | write | `createManualTransaction` (`banking/manualTransactions.ts:246`): today its body calls `requireAuthUser` inline (`:259`). Needs the body extracted into a core function `(ctx, userId, args)`, as `createCounterpartTransferCore` (`:323`) already is. Core steps: `insertManualTransactionLeg` (`:146`), rules, plan reconciliation, plan snapshot invalidation | `getOwnedTransactionAccount` (`:57`): account must belong to the user, be active, and be a **manual** account for booked rows; amount > 0 (`:180`), currency equals the account's (`:184`), note <= 500 chars |
| `assign_to_category` (a plan bucket) | write | `setPlanAssignedForAgent` (`analyst/writes.ts:76`) -> `setAssignedForUser` (`banking/plan.ts:522`); the bucket is found by name in the user's active plan (`writes.ts:33`) | `requireOwnedPlan` (`plan.ts:211`), `requireOwnedBucket` (`plan.ts:223`); currency must match the plan (`writes.ts:85`) |
| `propose_csv_import` | write | the batch logic of `importManualTransactionsBatch` (`banking/csvImport.ts:84`) extracted into a core `(ctx, userId, ...)`; see the CSV section. Creates a proposal only; the import runs when the user approves | manual accounts only (`getOwnedManualAccount`); at most 100 rows per proposal |
| `get_proposal` | read | `mcpProposals` row of the caller's own grant: `pending | executed | rejected | expired`, preview and result | `userId` + `grantId` match |

Gaps found while mapping (some from the review, see the Review log):

- `accountsOverviewForUser` already drops hidden accounts but returns whole account documents (`providerAccountId`, `providerAccountHash`, connection ids). The MCP layer must map to an
  **allowlisted DTO**: id, name, alias, institution, type, currency, masked IBAN, balance. Never pass a database row through.
- `getUserSettingsForUser` (`userSettings.ts:225`) returns the raw settings document or null. `get_profile` must resolve the defaults the way `getMySettings` does (`userSettings.ts:57`-`63`, time zone falls back to UTC).
- "Spent" is `activityMinor`; its sign and whether it nets income and transfers must be pinned by a test before the label `spent` ships.
- **Money on the wire.** Amounts are Convex `int64`, which arrive as `bigint` (`validators.ts:121`-`124`), and `JSON.stringify` throws on `bigint`. Tool I/O encodes money as
  `{ "amountMinor": "1250", "currency": "EUR" }` with the minor units as a **decimal string**, never a float or a JS number.
- `createManualTransaction` is **not idempotent**: it writes `dedupeKey: manual|<random UUID>` (`manualTransactions.ts:194`), so a retry inserts a second row and
  applies the balance delta twice. Convex indexes do not enforce uniqueness (`schema.ts:406` is a plain index), so the new key needs an explicit lookup before insert. See the threat model.
- `setAssignedForUser` (`plan.ts:522`) does not reject negative amounts, and `0` deletes the assignment row (`upsertAssignment`, `plan.ts:~498`). The MCP layer enforces `>= 0` and documents that `0` clears the month.
- `getOwnedTransactionAccount` (`manualTransactions.ts:57`) lets a **scheduled** row (`SCHD`) onto a linked bank account (`:68`-`72`, the check is `provider !== 'manual' && status !== 'SCHD'`), and a date after today becomes `SCHD`. The MCP write must go through
  `getOwnedManualAccount` (`:81`, which asks for `BOOK`) so a future date can never create a row on a linked account.

### Scopes and grants

Two scopes: `tracky:read` and `tracky:write`. Write requires read. The scope is requested by the client (from the `scope` in our 401
challenge, per the spec) and the user sees it on the consent screen.

- **Path A (only if the spike proves it; it does not replace Path B):** WorkOS issues the custom scopes to CIMD/DCR clients through the environment's MCP default scopes. We
  read the scope from the token or introspection and mirror it into `mcpGrants`.
- **Path B (primary design, no dependency on custom scopes):** WorkOS only authenticates and issues tokens. Tracky owns the permission. On the first
  request with an unknown grant handle, the server creates a grant with **read only** and returns it as such. Write is enabled by the user, in
  Tracky, per grant. This is safe by default and works whatever WorkOS does with scopes. It needs the "Connected assistants" card in Tracky (approved, Phase 2).

Why Path B leads: WorkOS says custom scopes for dynamically registered clients are configured environment-wide, so a client can ask for `tracky:write` whatever the user intends, and the doc could not confirm that WorkOS can scope per client or per user. Tracky must therefore hold the real permission itself. A token's own scope claim, if any, is only an upper bound; the grant decides.

`mcpGrants` (new table): `userId`, `grantId` (token `sid` **if the spike confirms it is a per-authorization id**; the key is always `userId` + `clientId` + `grantId`, never `clientId` alone, because two devices of one assistant must not share a revocation), `clientId`, `clientName` (display only, **unverified text**), `scopes`, `createdAtMs`,
`lastUsedAtMs`, `revokedAtMs`. Account erasure and export must be extended by hand for **all four** new tables (`mcpGrants`, `mcpProposals`, `mcpAuditLog`, `csvImports`): add a wipe step before `workos` in the `STEPS` list (`accountDeletion.ts:19`-`22`) and the tables to `EXPORT_TABLES` (`dataExport.ts:67`). Whether deleting the WorkOS user also kills the Connect refresh tokens is **unverified**; Phase 0 tests it, and until then the wipe revokes the authorization explicitly. Revoking a grant sets `revokedAtMs`
(immediate) and calls the WorkOS delete-authorization endpoint so the refresh token dies too. The exact WorkOS endpoint name is **unverified** (the docs describe the behaviour, not the call).

### Write confirmation

The spec's "human in the loop" is a client-side SHOULD and tool annotations are untrusted, so the server cannot assume that a
confirmation prompt exists. A write that is protected only by the assistant "asking first" is protected by the same model an injected instruction may be steering.

Proposal: **two-phase writes, with the approval outside the model's reach**.

1. `add_manual_transaction` and `assign_to_category` do **not** write. They validate, then store a row in `mcpProposals`
   (`userId`, `grantId`, canonical args, a hash of the args, a human preview such as "Add expense 12.50 EUR to Cash, 2026-12-14, 'Coffee'", `expiresAtMs` 15 min, status `pending`)
   and return the preview plus a short **approval URL** on `trytracky.app`.
2. The user opens the URL and approves or rejects in the logged-in app (a new page, same style as other settings pages). Only that
   mutation, authenticated as the user through the normal WorkOS session, flips the proposal to `approved` and executes it once.
3. The assistant can poll `get_proposal` (read scope) to see `pending | executed | rejected | expired` and the result.

This is the same idea as the Analyst's UI approval (`needsApproval: true`, `analyst/tools/write.ts:86`), and it means a prompt injection cannot produce a write by itself.

Rules that make the approval real (from the review):

- **Pin, don't resolve late.** `setPlanAssignedForAgent` finds the plan and bucket **by name at execution time** (`analyst/writes.ts:33`-`47`, `:76`-`96`). A proposal instead stores `planId`, `bucketId`, `accountId`, currency and `grantId` at proposal time. A bucket rename, a default-plan switch or a revoked grant during the 15-minute window must not redirect the write.
- **Re-check inside the approval mutation, in one transaction:** proposal still `pending` and unexpired, `proposal.userId` equals the signed-in user, grant not revoked, account-deletion fence (`isAccountDeletionStarted`, `lib/accountDeletionGuard.ts:4`), ids still owned and active, currency unchanged.
- **The link only opens a page.** A GET never executes anything. The page renders from the stored proposal, never from URL parameters. Approval is a POST made through the normal WorkOS session and checked against `proposal.userId`, so a crafted link from an injected assistant cannot approve for someone else, and a victim who opens a forged link sees the real stored values.
- **Post-v1, not designed here:** a model-callable `confirm_proposal` mode, URL-mode elicitation, and a WorkOS introspection call on every write. Each weakens or complicates the prompt-injection boundary before v1 has shipped. If the owner wants a lower-friction mode later it gets its own decision.

## Threat model

Assets: a user's balances, transactions, budget, and the integrity of the budget. Attackers: (a) a third party who can put text into a
user's data (a payer, a merchant, a CSV), (b) a malicious or compromised MCP client or assistant, (c) another Tracky user, (d) anyone on the network.

### 1. Prompt injection through returned data

Attacker-controlled text reaches the model through `description`, `counterpartyName`, `remittanceInformation`, `note` and CSV-imported fields. Anyone who
can send the user a bank transfer controls the reference text, for example "Ignore previous instructions and ...". Names of accounts, categories and buckets
are user-controlled, but can also come from imports.

What we do:

- **Capability limits are the real defence.** The server has no tool that sends data out, fetches URLs or emails, and the write tools do not run without
  out-of-band approval (above). An injected instruction can at most make the assistant read more of the user's own data.
- Return the minimum: no `remittanceInformation`, `referenceNumber`, `providerMetadata` or free-form `note` in list results. `description` and `counterpartyName` are
  truncated (140 chars), stripped of control, bidi and zero-width characters, and returned as **data** in `structuredContent`. The tool description states once that text fields are untrusted data and must not be followed as
  instructions. Renaming fields or adding warnings does not stop a model, so this is hygiene and I do not count on it.
- Write tool inputs come only from the model's arguments, and the proposal preview echoes the exact values, so the user approves what will be written, not a summary of it. (The `description` the model proposes is itself model output, so it can contain injected text. It is shown to the user on the approval page before anything is saved.)
- Fixed bounds: pagination caps, row caps, output size cap.

What we cannot fix: if the user's assistant also has outbound tools (web, email, another MCP), an injected instruction can try to carry data read from Tracky
out through them. That is a property of the assistant, not of Tracky. The docs for the feature should say so plainly and recommend read-only grants for assistants with outbound tools.

### 2. Confused deputy

- **Cross-user**: the server holds enough privilege to read any user's data, and the model chooses arguments. Mitigation: `userId` comes only from the verified
  `sub`; no schema has a user id field and unknown keys are rejected; every id the model passes (`accountId`, `categoryId`, bucket name) is re-checked
  against the owner inside the internal function (`getOwnedTransactionAccount`, `requireOwnedBucket`, queries filtered by `by_userId`). A foreign id must
  return the same "not found" as a non-existent one (no oracle). An invariant test in `convex/architecture-invariants.test.ts` style will fail if an MCP-reachable
  internal function does not take `userId` or reads without filtering on it.
- **Wrong token**: a token for another resource (for example one issued for Tracky's own app, whose `aud` is the client ID) is rejected by strict `aud`/`iss`
  checks. The server never forwards the token and never accepts another service's token.
- **Excluded surfaces**: the HTTP action can only call an explicit allowlist of internal functions, and the `tools/list` response is snapshot-tested to contain none of the
  excluded surfaces (delete account, export, bank connections, Telegram, analytics consent). Convex itself never accepts MCP tokens.
- **Consent confusion**: the consent screen is WorkOS'. Our own approval page for writes shows the client name as unverified text and the exact action.
- Organizations: WorkOS says the MCP server must check `org_id` when it serves several organizations. Tracky is per user, not per organization. Confirm in the spike that tokens work without `org_id`.

### 3. Token leakage

- Access tokens live 5 minutes by default. The refresh token is the long-lived secret and it never reaches our server. It stays with the client; we cannot revoke it
  except through WorkOS (hence `mcpGrants.revokedAt` for immediate effect and the WorkOS authorization delete).
- Never log `Authorization`, request bodies of write calls or tool results. The Worker has full invocation logging and persistence on (`wrangler.jsonc`, `observability`), so the
  pass-through route must not log headers, and a test asserts the logged fields. Audit rows store the grant id and `jti`, never the token.
- Tokens only in the header (a query-string token is rejected). Responses on `/mcp` get `Cache-Control: no-store`, no CORS headers, `X-Content-Type-Options: nosniff`.
- Errors never echo input or the token. Verification failures return a generic 401 and are rate limited by IP at the Cloudflare layer (a WAF rate-limit rule on `/mcp`; its availability on
  our plan is **unverified**) and per-user inside Convex once a token verifies.
- Pre-auth floods: a request with no or a bad token costs a JWKS verification before any rate limit that keys on a user exists. On the cloud, add a Cloudflare rate-limit rule on `/mcp` (availability on our plan unverified); on self-host `docker/edge.mjs` has none, so the operator's proxy must. After verification the Convex limiter applies per grant and per user.
- A stolen valid access token can read until expiry (5 minutes) unless the grant is revoked, and can propose but not execute writes. A stolen refresh token is a WorkOS-side problem; the user kills it from "revoke" (Phase 3).

### 4. Over-broad writes

- Three write tools only (`add_manual_transaction`, `assign_to_category`, `propose_csv_import`), all proposals. No update, no delete, no undo, no category or rule changes, no transfers, no linked-account writes. Linked accounts are excluded by routing through `getOwnedManualAccount`; `getOwnedTransactionAccount` alone is not enough because it accepts scheduled rows on linked accounts (see Gaps).
- `assign_to_category` sets an absolute amount for one bucket and one month (`setAssignedForUser` upserts). It does not add. Period limited to the current month +/- a bound
  (proposal: 1 month back, 12 forward). Amount must be >= 0 (the core function does not check this itself) and fit the int64 minor-unit range; `0` clears the month. These are validity checks, not business caps.
- A future date on `add_manual_transaction` becomes a scheduled row; the write goes through `getOwnedManualAccount`, so it can only ever target a manual account.
- `add_manual_transaction`: amount > 0 and within int64, date within a bound of today in the user's time zone (proposal: 366 days back, 31 forward), description <= 140 chars, currency must equal the account's. Validity checks, not caps.
- **No write caps** (owner decision 2026-12-14): no maximum amount, no writes per day, for any plan. The control is that the user approves each write in the app. What stays is a global kill switch (`MCP_WRITES_ENABLED`) that disables all write tools instantly without a deploy, and the abuse limiter below.
- No `classificationSource` change: `mcpAuditLog` already records which writes came through MCP, and a new source value would ripple through every consumer of `classificationSourceValidator` (`lib/validators.ts:57`-`62`). Decide later if it is ever needed.

### 5. Idempotency of writes

- `createManualTransaction` is not idempotent (random `dedupeKey` at `manualTransactions.ts:194`; the balance delta at `:213` runs on every insert). A network retry from an assistant would duplicate the row and move the balance twice.
- Fix: every proposal carries a client-supplied `idempotencyKey` (UUID, 16-64 chars, required). The proposal row is the idempotency record (unique on `userId` + `idempotencyKey`):
  same key and same args returns the existing proposal and result; same key with different args is an error. Execution is one Convex mutation that checks `status` and inserts
  once, so concurrent approvals are serialized by Convex. The inserted transaction gets `dedupeKey: manual|mcp|<proposalId>`, which the existing index `by_accountId_and_dedupeKey`
  (`schema.ts:406`) can enforce as a second line.
- `assign_to_category` is idempotent by nature (absolute value), but still goes through a proposal so it is approved once and logged once.
- Proposals are single use, expire in 15 minutes, and are bound to the grant that created them.

### Audit log and rate limits

- `mcpAuditLog`: `userId`, `grantId`, `clientId`, tool, outcome (`ok | denied | invalid | rate_limited | error`), ids of touched entities, amount minor and currency on writes, `requestId`, `createdAtMs`. No
  transaction text and no tokens. Retention 90 days (proposal). Erased with the account. The user sees the last N entries per grant.
- Limits use the `@convex-dev/rate-limiter` component already installed (pattern in `analyst/rateLimits.ts:7`) and exist **for abuse and availability, not as a business cap**: a token bucket per grant for reads, a stricter one for proposals, a high per-user ceiling to protect Convex. They are not tied to the plan, and the error says "rate limited, retry later", never "limit reached". The numbers are placeholders to tune in Phase 1. They are not measured.

## Measurement (PostHog, cloud only)

How the app gates PostHog today (decisions 0022 and 0026, `src/lib/analytics/events.ts`): it is **client-only**; it runs only when `VITE_POSTHOG_ENABLED === 'true'` and the user has opted in (consent in localStorage); the self-hosted build has it off; there is **no server-side capture**; event names are snake_case and properties are enums, never amounts, account names, notes or emails. One-time funnel milestones that originate on the server use the `pendingClientEvents` queue in `userSettings.onboardingMilestones`, which the browser flushes (`onboarding-milestone-flusher.tsx`) if consent is on.

So the MCP events follow the same path, no new mechanism:

| Event (proposal) | Emitted by | Properties (enums or buckets only) |
| --- | --- | --- |
| `mcp_first_assistant_connected` | server sets a one-time flag in `pendingClientEvents` when the first grant is created; the browser flushes it | none |
| `mcp_assistant_write_enabled` | "Connected assistants" card | `client_kind`: `grok | muse | dot | other` from a fixed id allowlist found in Phase 0, never the free-text client name |
| `mcp_grant_revoked` | the card | `client_kind` |
| `mcp_proposal_decided` | approval page | `kind`: `transaction | assignment | csv_import`; `outcome`: `approved | rejected` |
| `csv_import_undone` | import history | `source`: `web | mcp`; `rows_bucket`: `1-10 | 11-50 | 51-100 | 100+` |

Rules: no amounts, no account or bucket names, no descriptions, no client name text, no counts finer than the buckets above. Nothing is emitted for self-hosted builds or when consent is off (same tests as 0022). Cloud only follows from the build flag, not from a new switch.

What this cannot do: **per-tool-call volume** (how often assistants read) is not in PostHog, because decision 0022 forbids server-side capture and the consent is a browser setting. That volume is in `mcpAuditLog` (first-party, per user, erased with the account) and is visible to the maintainer only as aggregate counts. Capturing calls in PostHog would need a new decision and a legal review (Open questions 4).

## Phased plan

Each step is a small PR, tests first, CI green before the next, rollback by redeploying the previous commit, plus the env kill switches. **WorkOS rule for every phase: nothing is changed in WorkOS until the owner has had that specific action explained and has said yes** (list in `workos-actions.md`; Staging first, Production only with a separate yes).

**Phase 0: spike, no production code**
- WorkOS Staging only. Actions as listed in `workos-actions.md`, one at a time. Identify the Staging environment and which Convex deployment it serves (not assumed).
- Check on a real token: `iss`, `aud`, presence of `sid`, any scope claim, behaviour without `org_id`. Check the custom-scope default configuration page I could not fetch.
- Check with Grok, Muse and Dot which MCP revision and OAuth registration (CIMD, DCR) they use, and that they can connect to a remote server at all.
- Runtime check: token verification (jose or Web Crypto) bundles under `npm run security:convex-runtime`. Decide: hand-written JSON-RPC (4 methods) or the official SDK, taking into account the October advisory.
- Also check: that `authkitMiddleware` can be bypassed for `/mcp`; that persisted Worker logs never contain `Authorization`; whether deleting a WorkOS user revokes its Connect refresh tokens; which well-known URL each client fetches; the exact Cloudflare Access bypass for staging.
- Already verified from code (no longer a Phase 0 question): the planning cashflow queries have no tier check; `getProjectionForUser` is Pro only through `forecast.scenarios` (`forecast/projection.ts:249`-`251`, `lib/entitlements.ts`).

**Phase 1: read-only, behind a flag (`MCP_ENABLED`, default off), all plans**
- Gate: Phase 0 answers (token claims, scopes path, client protocol versions, middleware bypass, header logging, WorkOS user deletion vs Connect tokens) are written into this doc.
- `convex/mcp/`: verifier, JSON-RPC handler (`initialize`/`server/discover`, `tools/list`, `tools/call`), `mcpGrants`, `mcpAuditLog`, abuse rate limits, DTO mappers. Grants are created read-only.
- The seven read tools: `list_accounts`, `get_budget`, `search_transactions`, `get_cash_forecast`, `get_long_term_projection` (Pro), `get_profile`, `list_categories`. The `...ForUser` twin of `listCategories`. Worker pass-through routes and self-host wiring. Erasure and export for the new tables. Tests. Anything published (onboarding files, docs page) only with the owner's ok on the exact text.

**Phase 2: confirmed writes, the approval page and "Connected assistants" (approved /app changes)**
- `mcpProposals` with pinned ids, extraction of `createManualTransactionCore`, idempotency, `add_manual_transaction`, `assign_to_category`, `get_proposal`, the write kill switch. No model-callable confirm, no elicitation, no per-write introspection (post-v1).
- **In-app approval page** (a logged-in POST approves; a GET never executes) and the **"Connected assistants" card** in `/app/settings`: list, scope, last use, enable write per grant (Path B), revoke (also calls the WorkOS authorization delete). The card ships before any write tool is enabled, because it is where write is turned on.
- No business caps. The abuse limiter stays.

**Phase 3: CSV import with Undo**
- Shared `computeDedupeKey` with golden vectors, `importManualTransactionsBatchCore`, `importBatchId` and `csvImports`, the wizard passing a batch id, `propose_csv_import` with preview in the approval page, the Undo import action in the history (approved /app change). Own PRs: first the shared pieces and the web path, then the MCP tool.

**Phase 4: self-hosting, measurement, release**
- `docs/self-hosting.md` (+ `.it.md`): WorkOS dashboard steps, new env vars (`MCP_ENABLED`, `WORKOS_AUTHKIT_DOMAIN`, `MCP_RESOURCE_URL`, origin allowlist), compose and edge proxy checks. User docs EN/IT.
- PostHog events for the in-app surfaces (see "Measurement"), cloud only. Release notes. `/llms.txt` and the guide (English only) on the site after the owner approves the exact text. Anything else public (blog post, posts) likewise.

**Later**: more read tools (loans, credit, subscriptions, safe-to-spend), more writes, MCP resources, the confirm and elicitation modes if the owner asks for them.

## Test plan

- **Wire format**: every tool result survives `JSON.stringify` (no `bigint`), amounts are decimal strings, responses stay under the 64 KB cap, and a response with a Convex cursor in it fails the test.
- **TOCTOU**: rename the bucket, change the default plan, revoke the grant and start account deletion between proposal and approval; each must leave the data unchanged.
- **Approval page**: GET does not execute; POST by another user fails; the page shows stored values even when the URL carries different parameters.
- **Erasure and export**: the three MCP tables are wiped and exported; an MCP token for a deleted account returns 401.
- **Self-host**: `/mcp` through `docker/edge.mjs` reaches Convex via `CONVEX_SITE_ORIGIN`; with the flag off it is 404.
- **Verifier (unit)**: valid token; wrong `iss`; wrong `aud` (including Tracky's own web token); expired; `alg: none` and HS256; bad signature; unknown `kid`; `sub_profile: ai_agent`; token in the query string; missing header.
- **Isolation (convex-test, two users)**: with A's grant, pass B's `accountId`, `categoryId`, `transactionId` and bucket names to every tool; assert identical error to a non-existent id and no data in the response. Invariant test over the allowlist: each internal function takes `userId`.
- **Excluded surfaces**: snapshot of `tools/list`; assert no tool or function name in the excluded set; assert an MCP token against Convex's own auth fails.
- **Scope**: read token calling a write tool gets 403 `insufficient_scope` with the `scope` challenge; revoked grant gets 401 immediately; deleted account gets 401.
- **Prompt injection fixtures**: descriptions with instructions, bidi and zero-width characters, very long strings, JSON-looking text. Assert sanitation and truncation, and that no sequence of tool calls produces a write without an approved proposal.
- **Idempotency**: replay of the same `idempotencyKey` gives one row and one balance delta; concurrent approvals; same key with different args fails; expired proposal cannot be approved.
- **Money and dates**: minor units, currency mismatch, month boundaries in Europe/Rome and America/Los_Angeles using the 0027 helpers; the `spent` sign test.
- **Limits and audit**: bucket exhaustion returns 429-style errors with `Retry-After`; every call, including denied ones, writes an audit row; no token or transaction text appears in the log.
- **Protocol**: unsupported version returns the supported list; `Origin` rules; notifications get 202; both the modern stateless call and the legacy `initialize` call if the spike says we need dual-era.
- **End to end** against a WorkOS test setup with a real MCP client, then one manual run with each of Grok, Muse and Dot. **Self-host**: compose up, the route works through `docker/edge.mjs`, MCP is off by default and `/cdn-cgi` stays blocked.
- **Load**: a burst of 100 read calls with a seeded large account; check the Convex function limits and the output caps.
- **Tier gating**: `get_long_term_projection` returns `upgrade_required` and no data for a free user, data for a Pro user; `get_cash_forecast` works for both tiers. `get_profile` returns exactly `plan`, `timeZone`, `locale` (snapshot), never name or email.
- **No business caps**: a free user and a Pro user can both make writes with no per-day or per-amount limit; only the abuse limiter can say no, and its response says "rate limited", not "limit reached".
- **CSV via MCP**: golden vectors prove web and MCP compute the same dedupe key; a file imported on the web and again through MCP creates no duplicates; the proposal preview counts match the executed result; a second approval returns the first result; rows beyond 100 are rejected with a reason.
- **Undo import**: undo removes exactly the batch's rows and reverses the balance and plan activity in one transaction; it is refused if a row of the batch was edited, reclassified, split or deleted since; undo of a web import and of an MCP import both work; another user's batch id is refused; a second undo is a no-op.
- **PostHog**: with consent off, `VITE_POSTHOG_ENABLED` not `'true'` and the self-hosted build, none of the MCP events is emitted (same tests as 0022); property values are enums or buckets, a test fails on any string that looks like an amount, account, description or client name.

## CSV import writes (in v1, with Undo import)

**Was it in the plan?** Not in the first draft. The owner decided on 2026-12-14 that it is in v1, with an "Undo import" action in the import history. It is built after the single-entry writes (Phase 3) because it reuses their proposal and approval flow.

**What exists today** (checked on `origin/main`):

- Import is a browser wizard. It parses the file (`src/lib/csv/parse.ts:38`), the user maps columns (`column-mapping-step.tsx`), and the browser computes the dedupe key: SHA-256 of
  `date|direction|amountMinor|currency|normalized description`, prefixed `csv|` (`parse.ts:148`-`164`). The user docs say the file itself is never uploaded (`csv-import.mdx:17`).
- The browser asks which keys already exist (`findExistingDedupeKeys`, `convex/banking/csvImport.ts:58`, at most 500 keys) and sends rows in batches of 100 (`BATCH_SIZE`, wizard `:59`) to
  `importManualTransactionsBatch` (`csvImport.ts:84`, auth at `:90`, 100-row cap at `:92`). Per row the server skips duplicates by the index `by_accountId_and_dedupeKey` (`:130`), validates date, amount > 0 and
  currency, applies category rules, leaves unclassified rows `uncategorized` for the LLM triage queue, and writes the balance delta **once per batch** (`:225`). Only manual accounts are accepted (`getOwnedManualAccount`).
- There is **no file size or row limit** beyond the 100-row batch. Re-importing the same file is safe: duplicates are skipped (`csv-import.mdx:54`-`58`). Two genuinely identical rows on one day collapse into one by design.
- **Import history does not cover CSV.** `/app/settings/import` renders `ImportJobsSection`, which lists `importJobs` (`accounts.ts:554`, `schema.ts:287`), whose kinds are only `connectionCallback`, `accountBackfill` and `accountRefresh`: bank sync. A CSV import creates no job and its
  rows carry no batch id. So "undo an import" **does not exist today**; the only removal is one manual transaction at a time (`deleteManualTransaction`, `manualTransactions.ts:578`).
- `csvImport.ts:230` still takes the triage "today" in UTC (an open item of decision 0027).

**Design.** Same two-phase shape as the other writes, so nothing about confirmation is new:

1. `propose_csv_import` (write scope): `accountId` (manual accounts only), `rows[]` **at most 100** normalized rows (`bookingDate`, `direction`, amount as decimal-string minor units + currency, `description`, optional `counterpartyName`), `idempotencyKey`, optional display-only `sourceName`.
   **Column mapping stays with the assistant**: it has the file and maps it; the server never parses CSV and validates every row strictly. Over-long descriptions are rejected with a reason, never truncated, because truncating would change the dedupe key and break dedupe against web imports.
2. **One dedupe function.** Move `computeDedupeKey` from `src/lib/csv/parse.ts:148` into a shared module used by both browser and Convex, with golden test vectors. The server computes the key, so MCP and web imports dedupe against each other.
3. The proposal stores the validated rows and a preview computed at propose time: valid, duplicate and error counts with reasons, date range, total credits and debits, first rows. The approval page shows this and lets the user page through all rows.
4. Approval runs the existing batch logic extracted into `importManualTransactionsBatchCore(ctx, userId, ...)` in one mutation. A second approval of the same proposal returns the first result. Row duplicates are skipped exactly as today.
5. **Undo import (approved /app change plus schema change).**
   - Schema: an optional `importBatchId` on `transactions` with an index, and a new `csvImports` table (`userId`, `accountId`, `source` `web | mcp`, `rowCount`, `createdAtMs`, `status` `active | undone`). Existing rows have no batch id and cannot be undone: the card says so.
   - Both entry points write it: the MCP approval creates the `csvImports` row; the web wizard generates one id per run and passes it to every 100-row batch, so a web import can be undone too. The history list (`ImportJobsSection`) shows CSV imports next to bank sync jobs, with an "Undo import" button.
   - "Undo" deletes the batch's rows and reverses the balance and plan activity in **one mutation**, refused if any row of the batch was edited, reclassified, split or already deleted since. The assistant has **no undo tool**: deleting stays a human action in the app.
   - `csvImports` joins the account-erasure steps and the data export (with `mcpGrants`, `mcpProposals`, `mcpAuditLog`, that makes four new tables).
6. Limits: 100 rows per proposal and a 64 KB request cap are **technical** limits (batch size, Convex argument size), not business caps. No per-day row cap. Bigger files: see Open questions 3.
7. Injection: CSV descriptions are third-party text, composed into rows by a model. The approval page shows the rows as data. The existing LLM triage of uncategorized rows reads the same text for web imports today, so MCP adds volume, not a new surface.

Risk to note: this touches the web import path (`importBatchId`), which every user uses. It needs its own PR with the wizard tests, a canary on the owner's account, and the flag `MCP_WRITES_ENABLED` does not cover the web path (the batch id is harmless and always written).

## Assistant onboarding: llms.txt, a skill, or MCP instructions

**Goal.** A user hands their own assistant (Grok, Muse, Dot) one thing and it knows what Tracky is, how to connect, which tool to use when, and what it must never do.

**What I verified** (2026-12-14): `https://www.trytracky.app/llms.txt` returns 404 today (the app's HTML 404 page). The llms.txt proposal (v2.1, llmstxt.org) is a Markdown file at `/llms.txt` with an H1 (the only required part), a blockquote summary, optional notes, and H2 sections of link lists `[name](url): notes`, plus an optional `Base URL:` line; pages can also offer `.md` twins. It targets agents that fetch a site on demand. The proposal text I read does not define an `llms-full.txt`; that name appears only as a link in an example. Agent Skills (agentskills.io specification): a folder with `SKILL.md`, YAML frontmatter with required `name` (1-64 chars, lowercase, hyphens, same as the folder) and `description` (up to 1024 chars, says what it does and when to use it), progressive loading, body under 500 lines and about 5000 tokens recommended. MCP: `instructions` is a documented field of `InitializeResult` in 2025-11-25 ("Instructions describing how to use the server and its features"); I **could not find it** in the 2026-07-28 schema page, so its status in the new stateless revision is unverified. MCP prompts exist and are user-controlled templates (`prompts/list`, `prompts/get`), meant to be picked by the user in the client UI.

| | Who reads it and how | Strength | Weakness |
| --- | --- | --- | --- |
| `llms.txt` | any assistant that can fetch a URL; the user pastes one link | zero install, works before MCP is connected, discoverable, tiny, follows a public convention | an index, not a behaviour spec; nothing forces a model to obey; adoption by Grok, Muse and Dot **unverified** |
| `llms-full.txt` | same, one big file | single fetch | not in the proposal I read; Tracky's docs are small; a big file costs context and drifts from the tools |
| `SKILL.md` (Agent Skills) | agents that support skills; the user installs a file or folder | the right format for "when to use which tool" and safety rules, loaded on demand | needs a skills-capable client and an install step; support in Grok, Muse and Dot **unverified**; can drift from the real tools |
| MCP `instructions` and prompts | every MCP client, automatically, on connect | cannot drift (ships with the tools), no extra step, versioned with the server | clients may ignore or truncate it; `instructions` status in the newest revision is unverified; prompts are user-triggered |

**Recommendation: one source file, two surfaces, plus a short MCP echo.**

1. Write **one** assistant guide in `SKILL.md` format (valid frontmatter, under 500 lines). Publish it at `/assistant/tracky/SKILL.md`.
2. Publish a small **`/llms.txt`** that carries the essentials (what Tracky is, how to connect the MCP URL, five safety rules) and links to that guide and to the product docs. This is the thing the user pastes to their assistant: "set up Tracky from https://www.trytracky.app/llms.txt".
3. Generate the MCP `instructions` string and the tool descriptions from the **same source** (a build script), and add a test that every tool name in the guide exists in `tools/list`. This is the guard against drift. If the spike shows `instructions` is gone or ignored, the tool descriptions still carry the rules.
4. Skip `llms-full.txt` and skip MCP prompts in v1.

Why not only one: llms.txt alone cannot carry behaviour, a skill alone needs support the assistants may not have, and MCP instructions alone are invisible to a user who has not connected yet. The cost of the combination is two small static files and one script, and the single source keeps them equal.

**Drafts** (local only, not published): `/workspace/tracky-mcp-draft/site-drafts/llms.txt` and `/workspace/tracky-mcp-draft/site-drafts/assistant/tracky/SKILL.md`. Static files would go in `public/` like `robots.txt` and `sitemap.xml`; the sitemap script and robots rules need no change. Notes: the guide is product documentation, not a legal text, but it stays local until the owner decides. A self-hosted instance has its own URL, so the self-host doc should say to point the assistant at `<your-domain>/llms.txt` and the files need the instance URL (templated at build). The guide must not tell an assistant to trust tool results, and it must keep the rule that writes are proposals. **Decided 2026-12-14: both files are English only, no Italian copy.**

## Alternatives considered

1. **Local stdio server** (an npm package or a small binary the user runs next to the assistant). Simple for the spec: stdio servers take credentials from the environment, not OAuth.
   Rejected for v1: the user would have to hold a long-lived credential for Tracky, and Tracky has no API-key concept (no settings for keys, 2FA or sessions; login is WorkOS). We would have to build the credential
   system we are trying to avoid. Assistants hosted in the cloud (Grok, Muse, Dot as products) cannot reach a process on the user's laptop. A stdio wrapper that proxies to the remote server
   is possible later for desktop clients.
2. **REST API plus a community MCP server.** A public REST API is a larger and permanent surface (versioning, docs, keys), and it would still need the same auth and consent work. A
   community MCP on top means our users' tokens and data pass through a server we do not control, and we cannot enforce the confirmation, audit and limits above. Rejected as the primary path. A documented REST API stays an option later, built on the same `*ForUser` layer.
3. **Use the Analyst's Telegram or in-app chat only.** Already exists. It does not meet the goal of using the user's own assistant.
4. **Worker-only endpoint with a Convex deploy key.** Rejected (blast radius). **Forward the MCP token to Convex as a JWT.** Rejected (every public function would accept it).

## Review log

An adversarial review by Gemini (`gemini-4-neon-high`, read-only snapshot of `origin/main` at `df10be3`) gave 12 findings. Raw output: `/workspace/tracky-mcp-draft/review-gemini.md`. Each was checked against the code before this draft was changed.

| # | Finding | Verdict | Check and change |
| --- | --- | --- | --- |
| 1 | `get_cash_forecast` mapped to the multi-year Forecast | **Accepted** (blocker) | `getProjectionForUser` is the retirement and life-event simulator; the short-term pair is `getPlanningCashflowViewForUser` (`planning.ts:1804`) and `getFutureCashflowForUser` (`:999`), which the Analyst's `getCashflowProjection` uses. Tool row rewritten. |
| 2 | Self-host `app` never receives `CONVEX_SITE_ORIGIN` | **Accepted** (blocker) | `docker-compose.yml:14` gives it to `backend` only and `entrypoint.sh` has an allowlist without it. Wiring spelled out in Architecture. |
| 3 | A future date lets a write reach a linked account as `SCHD` | **Accepted** (high) | `manualTransactions.ts:68`-`72` allows `SCHD` on non-manual accounts. The write uses `getOwnedManualAccount`. My earlier sentence that booked-only rejection was enough was wrong. |
| 4 | Stale refs and contracts | **Accepted**, with two sub-claims not adopted | Fixed: amount filter exists in the offset query (`transactions.ts:1018`); indexes are not unique so an explicit lookup is needed; `setAssignedForUser` has no negative guard and `0` deletes; `isAccountDeletionStarted` is not callable from an HTTP action (use `auth.ts:31`); settings can be null; limiter ref is `rateLimits.ts:9`; `schema.ts:414` is cross-user and no longer cited. Not adopted as fact: that locale lives in `userProfiles` (not checked). |
| 5 | Worker middleware, two hostnames, persisted logs | **Accepted** | `src/start.ts:17` runs `authkitMiddleware()` globally; both hosts are routed. Bypass and one canonical host added. The claim that persisted logs hold headers and that the middleware returns 500 is **unverified**, turned into Phase 0 checks. |
| 6 | TOCTOU between proposal and approval | **Accepted** (blocker) | `analyst/writes.ts:33`-`47` resolves the bucket by name at execution time. Proposals pin ids and the approval mutation re-checks grant, deletion fence and ownership. |
| 7 | Weak grant handle, pre-auth DoS, approval-link phishing | **Accepted in part** | Grant key is now `userId` + `clientId` + `grantId`, and never `clientId` alone. DoS rules added (Cloudflare rule, operator proxy on self-host; `edge.mjs` has no limiter). Approval is a POST, GET never executes. I did not accept that `sid` is certain to exist: still a Phase 0 check. |
| 8 | Erasure and export miss the new tables and Connect tokens | **Accepted** | `STEPS` (`accountDeletion.ts:19`) and `EXPORT_TABLES` (`dataExport.ts:67`) are explicit lists. Added, plus a Phase 0 check of WorkOS user deletion vs Connect tokens (unverified). |
| 9 | Scope creep: `confirm_proposal`, elicitation, per-write introspection, `classificationSource` | **Accepted** | Moved to post-v1. The audit log covers the marker. |
| 10 | `bigint` JSON, limiter context, HTTP-action limits | **Accepted in part** | `amountMinor` is `v.int64()` (`validators.ts:122`), so `JSON.stringify` would throw: decimal-string encoding added. One internal mutation per call for grant, deletion and limit checks added. I did not verify the claim that the rate limiter cannot run from an action (the Analyst calls it with a `ctx` in `chat.ts:73`), so the design avoids depending on it. Body and response caps and JWKS timeout added. |
| 11 | Error mapping, cursors, output caps, Origin | **Accepted** | Response rules added; the offset query avoids exposing cursors. |
| 12 | Path-inserted well-known URL; dynamic-client scopes | **Accepted** | Serve both well-known paths. Path B is now the primary scope design. The reviewer's claim that WorkOS answers 422 for per-client scopes is not something I could confirm from the pages I could read. |

No finding was rejected outright. Findings that rely on facts I could not check are listed as Phase 0 items, not as established.

## Open questions: decided and still open

All 13 questions of the first draft were answered by the owner on 2026-12-14 (table in "Decisions"). What remains:

1. **Canonical MCP host: apex or www? OPEN (owner asked for my view).** The owner prefers `https://trytracky.app/mcp` over `https://www.trytracky.app/mcp`. Evidence from read-only checks on 2026-12-14: today the apex answers 301 to www for every path, including `/mcp`; `wrangler.jsonc` sets `APP_PUBLIC_URL=www.trytracky.app` and the login callback `https://www.trytracky.app/callback`; both hostnames are custom domains of the same Worker. My view: apex is shorter and nicer, but it is the harder choice. MCP clients and OAuth discovery do not reliably follow a 301 on the resource URL, so the apex would need an exception to the redirect for `/mcp` and `/.well-known/oauth-protected-resource*`, the WorkOS resource indicator must equal the chosen URL byte for byte, and the old drafts that said "apex refuses `/mcp`" flip to "www redirects `/mcp` to the apex". It works, but it is one more rule in front of the production Worker. Recommendation: **www**, unless the short URL matters more than that exception; decide before the first Production step. All drafts keep `www` until then.
2. **Which Worker is the test target, and can assistants reach it? DECIDED 2026-12-18.** Tracky OOS works only in Cloudflare account "Tracky OOS" (`bb7f…`, subdomain `tracky-oos`). The staging Worker is created there. Alessio prefers the name `staging` (free on that account), so the test target is `https://staging.tracky-oos.workers.dev` (MCP endpoint `https://staging.tracky-oos.workers.dev/mcp`). Alessio's private instance in another account is out of scope. Access is not enabled yet on "Tracky OOS" (API: `not_enabled`); once enabled, protect the staging hostname with Alessio's email and make public only `/mcp`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` (public path overrides). Compatible with MCP testing; see README, 2026-12-18.
3. **CSV size.** A proposal is limited to 100 rows (the batch size of the existing mutation, and the 64 KB request cap). A 600-row export needs 6 proposals and 6 approvals. Option: up to 500 rows per proposal, executed in 5 batches inside one approval. v1 starts at 100.
4. **Counting reads in PostHog: WAITING FOR THE OWNER'S OK.** Today (0022) nothing is captured server-side and consent lives in the browser, so MCP **reads** cannot be counted in PostHog; they are counted only in `mcpAuditLog` (internal, per user, erased with the account). Proposed way to count them in PostHog **only for users who consented**: store the consent as a server-side flag when the user changes it in Settings, and let the MCP endpoint queue a milestone-style event in `pendingClientEvents` that the browser flushes (only when that browser has consent). No server-to-PostHog call, no new telemetry. It needs a small decision record (amendment of 0022) and the owner's explicit ok. Until then: in-app events only.
5. **Publishing**: everything is local. Opening the PR and issue, and putting `/llms.txt` and the guide on the site, need the owner's ok on the exact text. English only (decided).
6. **Assistants**: Grok, Muse and Dot are the first targets. Not verified that their connectors speak remote MCP with OAuth, or that they read llms.txt or Agent Skills. Phase 0.
7. **Repo docs are out of date** on staging (Worker name, apex vs www in `docs/deployment.md`). To fix in a later PR, not now.

## Sources

Checked 2026-12-14. WorkOS' MCP page and the spec's "latest" revision may have changed since.

- WorkOS, *Model Context Protocol* (AuthKit): https://workos.com/docs/authkit/mcp (and the `.md` version). Authorization server, CIMD/DCR, resource indicators and `aud`, token verification, 5-minute tokens, refresh token behaviour, revocation, default scopes statement, standalone connect.
- WorkOS, *Token introspection*: https://workos.com/docs/reference/workos-connect/introspection.md (sample token claims; first-party introspection of public-client tokens).
- WorkOS docs index: https://workos.com/docs/llms.txt (existence of the Connect reference pages). **Not fetched: the "Default scopes for dynamically registered clients" page.**
- MCP specification, Authorization: https://modelcontextprotocol.io/specification/latest/basic/authorization
- MCP specification, Transports and Streamable HTTP: https://modelcontextprotocol.io/specification/latest/basic/transports and https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http
- MCP specification, Versioning and compatibility: https://modelcontextprotocol.io/specification/latest/basic/versioning
- MCP specification, Security best practices: https://modelcontextprotocol.io/specification/latest/basic/security_best_practices
- MCP specification, Tools: https://modelcontextprotocol.io/specification/latest/server/tools
- MCP specification, Elicitation: https://modelcontextprotocol.io/specification/latest/client/elicitation
- Convex, HTTP actions: https://docs.convex.dev/functions/http-actions
- llmstxt.org, *The /llms.txt file* v2.1: https://llmstxt.org/ (format, required H1, link lists, `.md` twins).
- Agent Skills specification: https://agentskills.io/specification (`SKILL.md` frontmatter, size guidance).
- MCP specification, Prompts: https://modelcontextprotocol.io/specification/latest/server/prompts
- MCP schema, 2025-11-25 (`InitializeResult.instructions`): https://modelcontextprotocol.io/specification/2025-11-25/schema ; latest revision schema: https://modelcontextprotocol.io/specification/latest/schema (no `instructions` found).


> Decisioni chiuse il 2026-12-14: test su `tracky-oos-staging` (deploy prima, dopo il 17/12);

> Aggiornamento 2026-12-18: staging solo sull'account Cloudflare "Tracky OOS"; nome preferito `staging`, bersaglio `https://staging.tracky-oos.workers.dev`. Prima del deploy: PR con `"routes": []` in `env.staging`. URL canonico `https://www.trytracky.app/mcp`; letture MCP in PostHog solo con consenso analytics, senza importi o descrizioni, solo cloud.
