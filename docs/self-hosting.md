# Self-hosting Tracky with Docker

> Prefer Italian? Read the [Italian guide](self-hosting.it.md).

Run Tracky on your own machine or VPS with Docker Compose: the TanStack Start app backed by a self-hosted [Convex](https://convex.dev/) backend, with zero product telemetry.

## Quick start

Prerequisites: Docker 24+ with Docker Compose v2, Node.js 22 (for the setup script — zero npm dependencies, so `npm ci` is not required), and a free [WorkOS](https://workos.com/) account (AuthKit).

```bash
git clone https://github.com/masushidotdev/tracky.git
cd tracky
node scripts/selfhost-setup.mjs     # or `npm run selfhost:setup`
docker compose up -d
```

Open [http://localhost:3000](http://localhost:3000).

The setup script prompts for your WorkOS Client ID (`client_...`) and API key (`sk_...`, hidden input), configures the redirect URI, app homepage URL, and CORS origin via the WorkOS API, generates missing random secrets (`INSTANCE_SECRET`, `WORKOS_COOKIE_PASSWORD`, and a placeholder `WORKOS_WEBHOOK_SECRET` for localhost/LAN), and writes `.env` atomically with mode `0600`. Re-running it is idempotent and preserves existing secrets and custom variables.

Useful flags:

- `--dry-run` — preview the planned WorkOS API calls and `.env` changes without making network requests or writing files.
- `--yes` — non-interactive mode (reads `WORKOS_CLIENT_ID` / `WORKOS_API_KEY` from the environment or existing `.env`).
- `--public-url`, `--convex-url`, `--convex-site-url` — set public HTTPS domains when running behind a reverse proxy.
- `--webhook` / `--no-webhook` — control automatic WorkOS user-sync webhook registration (offered only when `--convex-site-url` is a public `https://` URL); `--rotate-webhook` explicitly deletes and recreates an existing webhook endpoint if `.env` no longer has its signing secret.

<details>
<summary>Manual setup (without running the setup script)</summary>

```bash
cp .env.selfhost.example .env
openssl rand -hex 32          # -> INSTANCE_SECRET
openssl rand -base64 32       # -> WORKOS_COOKIE_PASSWORD (min 32 chars)
echo "whsec_$(openssl rand -hex 16)" # -> local/LAN WORKOS_WEBHOOK_SECRET placeholder (requires backfill; see below)
```

Edit `.env` with your `WORKOS_CLIENT_ID`, `WORKOS_API_KEY`, and the generated secrets, add `http://localhost:3000/callback` under **Redirects** in [dashboard.workos.com](https://dashboard.workos.com/), then run `docker compose up -d`.

</details>

To also launch the optional Convex dashboard on [http://localhost:6791](http://localhost:6791):

```bash
docker compose --profile dashboard up -d
```

## What runs in containers vs. external services

### Containerised (`docker-compose.yml`)

| Service | Image / Target | Role |
| --- | --- | --- |
| `backend` | `ghcr.io/convex/convex-backend` (pinned by digest) | Self-hosted Convex API (`3210`), HTTP actions (`3211`), and SQLite + local blob storage in the `convex-data` volume. Also publishes port `3000` for `app`. |
| `convex-key` | `ghcr.io/convex/convex-backend` (one-shot) | Derives the instance admin key from `INSTANCE_NAME` and `INSTANCE_SECRET` into the private `convex-admin` volume (`0600`, uid `1000`). |
| `convex-deploy` | `Dockerfile` (`target: deployer`, one-shot) | Syncs allowlisted Convex backend environment variables and pushes Tracky's schema, components, and functions (`convex deploy --yes --skip-workos-check --typecheck=disable`). |
| `convex-backfill` | `Dockerfile` (`target: deployer`, profile `tools`, one-shot) | Admin helper that runs `auth:backfillUsers` to sync WorkOS users when incoming webhooks are unavailable. |
| `app` | `Dockerfile` (`target: runtime`) | Built TanStack Start Cloudflare Worker served locally on `workerd` via Wrangler's local runtime behind a built-in Node edge proxy on port `3000` (`network_mode: "service:backend"`). Runs as non-root `node` (uid `1000`). |
| `dashboard` | `ghcr.io/convex/convex-dashboard` (pinned by digest, profile `dashboard`) | Optional Convex web dashboard (`6791`). |

### External services

- **WorkOS AuthKit (required):** Tracky verifies WorkOS RS256 JWTs against `https://api.workos.com/sso/jwks/<WORKOS_CLIENT_ID>` (`convex/auth.config.ts`) and uses `@workos/authkit-tanstack-react-start` for sign-in and session cookies. WorkOS remains an external SaaS (free developer tier available):
  1. Create a WorkOS project/environment in [dashboard.workos.com](https://dashboard.workos.com/) and copy its `WORKOS_CLIENT_ID` and `WORKOS_API_KEY`.
  2. Run `node scripts/selfhost-setup.mjs` (which configures Redirect URI, App Homepage URL, CORS origin, and — on public HTTPS installs — the user-sync webhook automatically), or configure Redirects and `.env` manually as shown in [Quick start](#quick-start) and [User provisioning](#user-provisioning) below.
- **Optional integrations** (all stay disabled until their variables are set in `.env` and synced to Convex):
  - **Enable Banking:** bring your own Enable Banking app ID, PEM private key, and HTTPS callback URL (`ENABLE_BANKING_*`).
  - **AI Analyst:** set `VITE_ANALYST_ENABLED=true` (requires rebuilding `app`) plus `AI_GATEWAY_API_KEY` / `OPENROUTER_API_KEY` (and optional `LANGFUSE_*`).
  - **Email reports (Resend):** `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `RESEND_WEBHOOK_SECRET`.
  - **Telegram bot:** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_WEBHOOK_URL`.

### User provisioning

Tracky only creates a user profile and opens the app once the user record exists in Convex's AuthKit table — a valid WorkOS JWT alone leaves sign-in retrying. That table is populated in one of two ways:

- **Internet-facing installs (recommended):** expose `CONVEX_SITE_ORIGIN` (port `3211`) over HTTPS, create a WorkOS webhook pointing to `https://<your-convex-site>/workos/webhook` subscribed to `user.created`, `user.updated`, and `user.deleted`, and paste its signing secret into `WORKOS_WEBHOOK_SECRET` in `.env`.
- **Local / LAN installs (where WorkOS cannot reach your host):** set any placeholder `whsec_...` value in `WORKOS_WEBHOOK_SECRET` so `convex-deploy` succeeds, and after each new user signs up run the backfill command once:
  ```bash
  docker compose --profile tools run --rm convex-backfill
  ```
  This invokes `auth:backfillUsers`, which lists users from the WorkOS API using `WORKOS_API_KEY` and imports them into Convex. Without the webhook, `user.updated` and `user.deleted` events will not sync automatically in this mode.

## Configuration notes

- **Build-time vs. runtime variables:** `VITE_CONVEX_URL`, `VITE_ANALYST_ENABLED`, and `APP_PUBLIC_URL` are baked into the client/Worker bundle at `docker compose build` time. Runtime secrets (`WORKOS_*`) are never baked into the image; `docker/entrypoint.sh` writes an allowlisted `.dev.vars` file (`0600`) at container start.
- **Why `app` and `convex-deploy` share `backend`'s network namespace:** `src/router.tsx` reads `VITE_CONVEX_URL` both in the browser and during SSR. Running `app` with `network_mode: "service:backend"` (and publishing port `3000` on `backend`) means `http://127.0.0.1:3210` works identically in both contexts, and `convex-deploy` reaches Convex over loopback without relying on inter-container bridge rules.
- **WorkOS auto-provisioning in `convex.json`:** `convex.json` contains an `authKit` section used by hosted Convex Cloud deploys. Self-hosted deploys pass `--skip-workos-check` and manage WorkOS credentials explicitly via `.env` and `docker/convex-deploy.sh`.

## Running behind a reverse proxy with TLS

For a public domain (for example `https://tracky.example.com`, `https://convex.example.com`, and `https://convex-site.example.com`):

1. Configure your reverse proxy (Caddy, Nginx, Traefik) to terminate TLS and forward:
   - `tracky.example.com` -> `127.0.0.1:3000`
   - `convex.example.com` -> `127.0.0.1:3210` (must proxy WebSockets / `Upgrade` headers)
   - `convex-site.example.com` -> `127.0.0.1:3211` (required for incoming webhooks: WorkOS, Enable Banking, Resend, Telegram)

   For Caddy, use this minimal configuration:

   ```caddyfile
   tracky.example.com {
       reverse_proxy 127.0.0.1:3000
   }

   convex.example.com {
       reverse_proxy 127.0.0.1:3210
   }

   convex-site.example.com {
       reverse_proxy 127.0.0.1:3211
   }
   ```

   Caddy automatically obtains and renews TLS certificates for these public hostnames. Its `reverse_proxy` handler supports WebSocket upgrades automatically; no manual `Connection` or `Upgrade` headers are needed. Keep the optional Convex dashboard port (`6791`) private and do not add it to this public proxy configuration.

2. Run the setup script with your public URLs (it preserves existing secrets, sets `DO_NOT_REQUIRE_SSL=false`, configures WorkOS redirects/CORS/homepage, and registers the WorkOS webhook at `https://convex-site.example.com/workos/webhook`):
   ```bash
   node scripts/selfhost-setup.mjs \
     --public-url https://tracky.example.com \
     --convex-url https://convex.example.com \
     --convex-site-url https://convex-site.example.com
   ```
   Or update `.env` and the WorkOS dashboard manually:
   ```env
   APP_PUBLIC_URL=tracky.example.com
   WORKOS_REDIRECT_URI=https://tracky.example.com/callback
   VITE_CONVEX_URL=https://convex.example.com
   CONVEX_CLOUD_ORIGIN=https://convex.example.com
   CONVEX_SITE_ORIGIN=https://convex-site.example.com
   NEXT_PUBLIC_DEPLOYMENT_URL=https://convex.example.com
   DO_NOT_REQUIRE_SSL=false
   ```
   and add `https://tracky.example.com/callback` to WorkOS Redirect URIs plus `https://convex-site.example.com/workos/webhook` for `WORKOS_WEBHOOK_SECRET`.
3. Rebuild and restart so the new build-time `VITE_CONVEX_URL` is embedded in the client bundle:
   ```bash
   docker compose up -d --build
   ```

## AI assistants (MCP server)

Tracky ships an optional [Model Context Protocol](https://modelcontextprotocol.io/) server so users can connect their own AI assistant to their budget. It is **off by default**: with `MCP_ENABLED` unset or anything other than `true`, `/mcp`, `/.well-known/oauth-protected-resource` and `/.well-known/oauth-protected-resource/mcp` answer `404`, exactly as if the routes did not exist.

How a request flows: the assistant calls `https://<your-domain>/mcp` -> the built-in edge proxy (`docker/edge.mjs`, port `3000`) forwards it to the Worker -> the Worker route passes it to your Convex HTTP actions at `CONVEX_SITE_ORIGIN` (default `http://127.0.0.1:3211`) -> `convex/mcp/http.ts` verifies the WorkOS token and runs the tool. `/cdn-cgi/*` stays blocked by the edge proxy. Note that the Convex HTTP actions port (`3211`) registers the same `/mcp` and metadata routes: if you publish `3211` or `convex-site.example.com`, those routes are reachable there too, without the Worker's apex-host and query-token checks (token verification and rate limits inside Convex still apply). Apply the same request limits there, or keep `3211` reachable only by your webhook providers.

The server has 12 tools. With writes disabled, `tools/list` shows the seven read tools (`list_accounts`, `get_budget`, `search_transactions`, `get_cash_forecast`, `get_long_term_projection` (Pro only), `get_profile`, `list_categories`); with writes enabled it also shows `get_proposal` (read) and the four write tools (`create_manual_account`, `add_manual_transaction`, `assign_to_category`, `propose_csv_import`). Every new connection starts **Read-only**. In **Settings -> Connected assistants**, the user chooses one of three access levels per assistant — **Read-only**, **Write proposals**, or **Direct writes** — or revokes access. Under **Write proposals** (the default write mode), the four write tools create a proposal that expires after 15 minutes and must be approved on `/app/mcp/approve/<proposalId>` while signed in; they execute directly only if the user opted that assistant into **Direct writes** (and the token scopes do not narrow it).

### 1. WorkOS dashboard (your own WorkOS environment)

Assistants sign in through your WorkOS AuthKit environment with OAuth 2.1. In [dashboard.workos.com](https://dashboard.workos.com/), for the environment whose `WORKOS_CLIENT_ID` this instance uses:

1. **Resource Indicator:** add the exact public MCP URL, for example `https://tracky.example.com/mcp`. It must match `MCP_RESOURCE_URL` character for character (scheme, host, `/mcp`, no trailing slash). Tokens are accepted only when their audience is this URL.
2. **AuthKit domain:** copy the environment's AuthKit domain (for example `your-env.authkit.app`). It is the token issuer and goes into `WORKOS_AUTHKIT_DOMAIN`.
3. **Client registration:** enable **Client ID Metadata Document (CIMD)**. Enable **Dynamic Client Registration (DCR)** only if an assistant you want to support needs it (MCP Inspector v2.20.0 did).
4. **Scopes:** nothing is required. Tracky decides permissions itself: new connections start **Read-only**, and **Write proposals** or **Direct writes** are enabled per assistant by the user in Tracky. Leave the MCP default scopes unchanged.

Changing WorkOS settings affects everyone who signs in to that environment, so review them before enabling MCP for real users.

### 2. Environment variables (`.env`)

| Variable | Where it is read | Default | Meaning |
| --- | --- | --- | --- |
| `MCP_ENABLED` | `app` and Convex backend | `false` | Master switch. Only the exact value `true` enables `/mcp` and the metadata routes. |
| `MCP_WRITES_ENABLED` | `app` and Convex backend | `false` | MCP writes (both **Write proposals** and **Direct writes**). Effective only when `MCP_ENABLED=true` too. When off, only the seven core read tools are listed, write tools return `writes_disabled`, and pending proposals cannot be approved. |
| `WORKOS_AUTHKIT_DOMAIN` | Convex backend | empty | AuthKit domain of your WorkOS environment, with or without `https://`. Required when MCP is enabled. |
| `MCP_RESOURCE_URL` | Convex backend | empty | Canonical MCP URL, for example `https://tracky.example.com/mcp`. Must equal the WorkOS Resource Indicator. Required when MCP is enabled. |
| `MCP_ALLOWED_ORIGINS` | Convex backend | empty | Optional comma-separated list of browser `Origin` values allowed to call `/mcp`. A request-origin security check on `/mcp` and the metadata routes: requests with an `Origin` header outside the list get `403`; clients that send no `Origin` are unaffected. It does not add CORS support: browser preflight (`OPTIONS`) is not answered with CORS headers, so browser-based cross-origin clients are not supported. |
| `CONVEX_SITE_ORIGIN` | `app` | `http://127.0.0.1:3211` | Where the Worker forwards MCP requests. The default works because `app` shares the `backend` network namespace. |

`docker-compose.yml` passes the MCP variables with `${MCP_ENABLED:-false}` and `${MCP_WRITES_ENABLED:-false}`, and `convex-deploy` syncs the backend variables on every start. Add them to `.env` (they are not in `.env.selfhost.example` yet):

```env
MCP_ENABLED=true
MCP_WRITES_ENABLED=false
WORKOS_AUTHKIT_DOMAIN=your-env.authkit.app
MCP_RESOURCE_URL=https://tracky.example.com/mcp
MCP_ALLOWED_ORIGINS=
```

Then recreate the services so `convex-deploy` re-syncs the backend and `app` rewrites its runtime variables:

```bash
docker compose up -d --force-recreate convex-deploy app
```

No image rebuild is needed: all MCP variables are runtime variables.

### 3. Verify

Replace the host with your public URL when running behind a reverse proxy.

```bash
# MCP off: all three routes answer 404
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/mcp
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/.well-known/oauth-protected-resource
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/.well-known/oauth-protected-resource/mcp

# MCP on: metadata answers 200 and names your resource and AuthKit domain
curl -s http://localhost:3000/.well-known/oauth-protected-resource/mcp
# {"resource":"https://tracky.example.com/mcp","authorization_servers":["https://your-env.authkit.app"],"bearer_methods_supported":["header"]}

# MCP on, no token: 401 with a WWW-Authenticate challenge pointing at the metadata
curl -s -i -X POST http://localhost:3000/mcp -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | head -n 12

# The edge proxy still blocks Wrangler local tooling
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/cdn-cgi/  # 404

# Variables seen by the backend deployment (self-hosted admin access stays inside the container)
docker compose logs convex-deploy | grep 'Syncing Convex env vars'
```

If the metadata returns `404` while `MCP_ENABLED=true`, `MCP_RESOURCE_URL` or `WORKOS_AUTHKIT_DOMAIN` is missing on the backend, or `MCP_ENABLED` did not reach the `app` container: check `.env`, then recreate `convex-deploy` and `app`. If `/mcp` returns `503 MCP upstream not configured`, `CONVEX_SITE_ORIGIN` is missing in `app`.

For internet-facing installs, serve `/mcp` and `/.well-known/oauth-protected-resource*` over HTTPS through the same reverse proxy as the app (port `3000`). The edge proxy has no rate limiter, so add request limits for `/mcp` in your reverse proxy if the instance is public.

### 4. Kill switch and rollback

- **Stop writes only:** set `MCP_WRITES_ENABLED=false` in `.env`, then `docker compose up -d --force-recreate convex-deploy app`. Read tools keep working; neither proposals nor direct writes can run, and pending proposals cannot be approved while writes are off.
- **Turn MCP off completely:** set `MCP_ENABLED=false` (keep the value explicit, do not just delete the line if it was synced before), then recreate the same services. All MCP routes return `404` again and existing tokens stop working.
- **Revoke one connection** in **Settings -> Connected assistants**. Tracky blocks the grant and approval of its proposals immediately. Convex uses `WORKOS_API_KEY` to list the user's authorized applications and revoke the matching WorkOS consent. This affects every device sharing that consent. Keep `MCP_RESOURCE_URL` configured during cleanup even if MCP is disabled. If **Finish revocation** appears, verify these settings and the key's access to both WorkOS operations, then retry before reconnecting.
- **Roll back code:** prefer the kill switches above. Older releases can refuse to start on data written by a newer one: for example, `v0.5.0` rejects documents that contain the MCP fields `mcpFirstAssistantConnected` or `importBatchId`. To go back to such a release, restore the `convex-data` backup taken before the upgrade (see [Backups and restore](#backups-and-restore)); data written after that backup is lost.
- **Clearing optional values:** `convex-deploy` skips empty values, so clearing `MCP_RESOURCE_URL`, `WORKOS_AUTHKIT_DOMAIN` or `MCP_ALLOWED_ORIGINS` in `.env` leaves the previously synced backend value in place. To unset one, remove it from the backend, for example `docker compose run --rm --entrypoint ./node_modules/.bin/convex convex-deploy env remove MCP_ALLOWED_ORIGINS` (requires the admin key volume; otherwise use the Convex dashboard). `MCP_ENABLED` and `MCP_WRITES_ENABLED` default to `false` in compose, so setting them to `false` is always synced.

## Upgrading

1. Back up the `convex-data` volume first (see below).
2. Pull the latest code and rebuild:
   ```bash
   git pull
   docker compose up -d --build
   ```
   `convex-deploy` runs automatically before `app` restarts, pushing any updated Convex schema/functions and re-syncing allowlisted env vars.

## Backups and restore

By default, Convex stores its SQLite database and uploaded blobs in the `convex-data` named Docker volume (`/convex/data`).

**Backup (stop `backend` briefly for a consistent SQLite snapshot):**

```bash
docker compose stop app backend
docker run --rm \
  -v "$(docker compose config --format json | jq -r '.name')_convex-data:/data:ro" \
  -v "$PWD:/backup" \
  debian:bookworm-slim \
  tar czf "/backup/tracky-convex-$(date +%Y%m%d-%H%M%S).tar.gz" -C /data .
docker compose start backend app
```

**Restore:**

```bash
docker compose stop app backend
docker run --rm \
  -v "$(docker compose config --format json | jq -r '.name')_convex-data:/data" \
  -v "$PWD:/backup:ro" \
  debian:bookworm-slim \
  sh -c 'rm -rf /data/* && tar xzf /backup/tracky-convex-YYYYMMDD-HHMMSS.tar.gz -C /data'
docker compose up -d
```

Keep a secure copy of `.env` (especially `INSTANCE_SECRET`, `INSTANCE_NAME`, and `WORKOS_COOKIE_PASSWORD`) alongside your backups.

## Security notes

The `app` container runs the built Cloudflare Worker on `workerd` via Wrangler's local runtime bound to loopback (`127.0.0.1:8787`), fronted by a built-in Node edge proxy on port `3000` that blocks `/cdn-cgi/*` local tooling endpoints. Ports `3210` and `3211` expose the Convex client API and HTTP actions; administrative operations require the admin key derived from `INSTANCE_SECRET`, so keep `INSTANCE_SECRET` (and the generated admin key) strictly secret. For internet-facing deployments, put all exposed endpoints behind a TLS-terminating reverse proxy and never publish the optional Convex dashboard port (`6791`) publicly.

## Limitations and telemetry

- **Runtime:** Tracky builds as a Cloudflare Worker (there is no Node HTTP server target). The self-host `app` image executes the built Worker locally on `workerd` via the pinned `wrangler dev --local` runtime behind a lightweight built-in edge proxy (`docker/edge.mjs`). It is well suited for personal/household single-node self-hosting, not multi-replica horizontal scaling.
- **Storage:** SQLite + local storage inside `convex-data` by default (single node). Upstream Convex backend also supports external Postgres (`POSTGRES_URL`), MySQL (`MYSQL_URL`), and S3 storage buckets via the optional variables listed in `.env.selfhost.example`.
- **No telemetry:**
  - PostHog analytics is hard-disabled at build time (`CLOUDFLARE_ENV=selfhost`, `VITE_POSTHOG_ENABLED=false`, no capture key/host embedded in `dist/client` or `dist/server/wrangler.json`).
  - Convex backend beacon is disabled (`DISABLE_BEACON=true`).
  - Wrangler telemetry, error reports, banner update checks, local explorer UI, and Miniflare's startup `workers.cloudflare.com/cf.json` fetch are disabled (`WRANGLER_SEND_METRICS=false`, `WRANGLER_SEND_ERROR_REPORTS=false`, `WRANGLER_HIDE_BANNER=true`, `X_LOCAL_EXPLORER=false`, `CLOUDFLARE_CF_FETCH_ENABLED=false`, `DO_NOT_TRACK=1`).
- **Convex dashboard:** When running `--profile dashboard`, retrieve the admin key to sign in via:
  ```bash
  docker compose exec backend ./generate_admin_key.sh
  ```
