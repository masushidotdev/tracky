# Self-hosting di Tracky con Docker

> Preferisci l'inglese? Leggi la [guida in inglese](self-hosting.md).

Avvia Tracky sul tuo server o PC con Docker Compose: l'app TanStack Start collegata a un backend [Convex](https://convex.dev/) self-hosted, senza alcuna telemetria di prodotto.

## Avvio rapido

Prerequisiti: Docker 24+ con Docker Compose v2, Node.js 22 (per lo script di configurazione — nessuna dipendenza npm, quindi `npm ci` non è necessario) e un account gratuito [WorkOS](https://workos.com/) (AuthKit).

```bash
git clone https://github.com/masushidotdev/tracky.git
cd tracky
node scripts/selfhost-setup.mjs     # oppure `npm run selfhost:setup`
docker compose up -d
```

Apri [http://localhost:3000](http://localhost:3000).

Lo script chiede il Client ID (`client_...`) e l'API key (`sk_...`, con input nascosto) di WorkOS, configura automaticamente Redirect URI, App Homepage URL e CORS origin tramite le API di WorkOS, genera i segreti casuali mancanti (`INSTANCE_SECRET`, `WORKOS_COOKIE_PASSWORD` e un `WORKOS_WEBHOOK_SECRET` segnaposto per installazioni locali/LAN) e scrive `.env` in modo atomico con permessi `0600`. Eseguirlo di nuovo è idempotente e preserva i segreti esistenti e le variabili personalizzate.

Opzioni utili:

- `--dry-run` — mostra le chiamate alle API WorkOS e le modifiche previste a `.env` senza eseguire richieste di rete né scrivere file.
- `--yes` — modalità non interattiva (legge `WORKOS_CLIENT_ID` e `WORKOS_API_KEY` dalle variabili d'ambiente o da un `.env` esistente).
- `--public-url`, `--convex-url`, `--convex-site-url` — imposta i domini HTTPS pubblici quando Tracky gira dietro un reverse proxy.
- `--webhook` / `--no-webhook` — gestisce la registrazione automatica del webhook WorkOS per la sincronizzazione utenti (proposta solo se `--convex-site-url` è un URL pubblico `https://`); `--rotate-webhook` elimina e ricrea esplicitamente un webhook già esistente se `.env` non contiene più il signing secret.

<details>
<summary>Configurazione manuale (senza eseguire lo script)</summary>

```bash
cp .env.selfhost.example .env
openssl rand -hex 32          # -> INSTANCE_SECRET
openssl rand -base64 32       # -> WORKOS_COOKIE_PASSWORD (almeno 32 caratteri)
echo "whsec_$(openssl rand -hex 16)" # -> segnaposto WORKOS_WEBHOOK_SECRET per uso locale/LAN (richiede backfill; vedi sotto)
```

Compila `.env` con `WORKOS_CLIENT_ID`, `WORKOS_API_KEY` e i segreti generati, aggiungi `http://localhost:3000/callback` nella sezione **Redirects** su [dashboard.workos.com](https://dashboard.workos.com/), quindi avvia con `docker compose up -d`.

</details>

Per avviare anche la dashboard Convex opzionale su [http://localhost:6791](http://localhost:6791):

```bash
docker compose --profile dashboard up -d
```

## Cosa gira in container e cosa resta esterno

### Nei container (`docker-compose.yml`)

| Servizio | Immagine / Target | Ruolo |
| --- | --- | --- |
| `backend` | `ghcr.io/convex/convex-backend` (pinnata per digest) | API Convex self-hosted (`3210`), HTTP actions (`3211`) e database SQLite + storage locale nel volume `convex-data`. Espone anche la porta `3000` per `app`. |
| `convex-key` | `ghcr.io/convex/convex-backend` (one-shot) | Deriva la admin key da `INSTANCE_NAME` e `INSTANCE_SECRET` nel volume privato `convex-admin` (`0600`, uid `1000`). |
| `convex-deploy` | `Dockerfile` (`target: deployer`, one-shot) | Sincronizza le variabili d'ambiente Convex consentite e pubblica schema, componenti e funzioni (`convex deploy --yes --skip-workos-check --typecheck=disable`). |
| `convex-backfill` | `Dockerfile` (`target: deployer`, profilo `tools`, one-shot) | Utility amministrativa che esegue `auth:backfillUsers` per importare gli utenti WorkOS quando i webhook in ingresso non sono disponibili. |
| `app` | `Dockerfile` (`target: runtime`) | Worker Cloudflare TanStack Start eseguito localmente su `workerd` tramite il runtime locale di Wrangler dietro un edge proxy Node integrato sulla porta `3000` (`network_mode: "service:backend"`). Gira come utente non-root `node` (uid `1000`). |
| `dashboard` | `ghcr.io/convex/convex-dashboard` (pinnata per digest, profilo `dashboard`) | Dashboard web Convex opzionale (`6791`). |

### Servizi esterni

- **WorkOS AuthKit (obbligatorio):** Tracky verifica i JWT RS256 di WorkOS tramite `https://api.workos.com/sso/jwks/<WORKOS_CLIENT_ID>` (`convex/auth.config.ts`) e usa `@workos/authkit-tanstack-react-start` per login e cookie di sessione. WorkOS rimane un servizio SaaS esterno (con piano developer gratuito):
  1. Crea un progetto/ambiente su [dashboard.workos.com](https://dashboard.workos.com/) e recupera `WORKOS_CLIENT_ID` e `WORKOS_API_KEY`.
  2. Esegui `node scripts/selfhost-setup.mjs` (che configura automaticamente Redirect URI, App Homepage URL, CORS origin e, sulle installazioni HTTPS pubbliche, il webhook di sincronizzazione utenti), oppure configura manualmente Redirects e `.env` come indicato in [Avvio rapido](#avvio-rapido) e [Provisioning utenti](#provisioning-utenti) qui sotto.
- **Integrazioni opzionali** (tutte disattivate finché le rispettive variabili non sono valorizzate in `.env` e sincronizzate su Convex):
  - **Enable Banking:** app ID, chiave privata PEM e URL di callback HTTPS del tuo account Enable Banking (`ENABLE_BANKING_*`).
  - **Analyst AI:** imposta `VITE_ANALYST_ENABLED=true` (richiede il rebuild di `app`) più `AI_GATEWAY_API_KEY` / `OPENROUTER_API_KEY` (e opzionalmente `LANGFUSE_*`).
  - **Report email (Resend):** `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `RESEND_WEBHOOK_SECRET`.
  - **Bot Telegram:** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_WEBHOOK_URL`.

### Provisioning utenti

Tracky crea il profilo utente e apre l'app solo quando il record esiste nella tabella AuthKit di Convex — un JWT WorkOS valido da solo lascia il login in attesa di retry. Questa tabella viene popolata in uno di due modi:

- **Installazioni esposte su Internet (consigliato):** esponi `CONVEX_SITE_ORIGIN` (porta `3211`) in HTTPS, crea un webhook WorkOS verso `https://<tuo-convex-site>/workos/webhook` con gli eventi `user.created`, `user.updated` e `user.deleted`, e incolla il signing secret in `WORKOS_WEBHOOK_SECRET` nel file `.env`.
- **Installazioni locali / LAN (dove WorkOS non può raggiungere il tuo host):** imposta un valore segnaposto `whsec_...` in `WORKOS_WEBHOOK_SECRET` così `convex-deploy` va a buon fine, e dopo la registrazione di ogni nuovo utente esegui una volta il comando di backfill:
  ```bash
  docker compose --profile tools run --rm convex-backfill
  ```
  Il comando esegue `auth:backfillUsers`, che legge gli utenti dalle API di WorkOS tramite `WORKOS_API_KEY` e li importa in Convex. Senza il webhook, in questa modalità gli eventi `user.updated` e `user.deleted` non vengono sincronizzati automaticamente.

## Note di configurazione

- **Variabili build-time vs. runtime:** `VITE_CONVEX_URL`, `VITE_ANALYST_ENABLED` e `APP_PUBLIC_URL` vengono incorporati nel bundle durante `docker compose build`. I segreti runtime (`WORKOS_*`) non sono mai inclusi nell'immagine: `docker/entrypoint.sh` scrive un file `.dev.vars` (`0600`) da allowlist a ogni avvio del container.
- **Perché `app` e `convex-deploy` condividono il namespace di rete di `backend`:** `src/router.tsx` usa `VITE_CONVEX_URL` sia nel browser sia durante il rendering SSR. Con `network_mode: "service:backend"` (e porta `3000` pubblicata su `backend`), `http://127.0.0.1:3210` funziona in modo identico in entrambi i contesti e `convex-deploy` raggiunge Convex su loopback senza dipendere dal routing bridge inter-container.
- **Auto-provisioning WorkOS in `convex.json`:** la sezione `authKit` di `convex.json` è pensata per Convex Cloud. Il deploy self-hosted usa `--skip-workos-check` e gestisce esplicitamente le credenziali WorkOS tramite `.env` e `docker/convex-deploy.sh`.

## Esecuzione dietro reverse proxy con TLS

Per esporre Tracky su un dominio pubblico (es. `https://tracky.example.com`, `https://convex.example.com` e `https://convex-site.example.com`):

1. Configura il reverse proxy (Caddy, Nginx, Traefik) per terminare TLS e inoltrare:
   - `tracky.example.com` -> `127.0.0.1:3000`
   - `convex.example.com` -> `127.0.0.1:3210` (con supporto WebSocket / header `Upgrade`)
   - `convex-site.example.com` -> `127.0.0.1:3211` (necessario per i webhook in ingresso: WorkOS, Enable Banking, Resend, Telegram)

   Per Caddy, usa questa configurazione minima:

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

   Caddy ottiene e rinnova automaticamente i certificati TLS per questi domini pubblici. Il gestore `reverse_proxy` supporta automaticamente gli upgrade WebSocket: non servono header `Connection` o `Upgrade` manuali. Mantieni privata la porta della dashboard Convex opzionale (`6791`) e non aggiungerla a questa configurazione proxy pubblica.

2. Esegui lo script di configurazione indicando i tuoi URL pubblici (preserva i segreti esistenti, imposta `DO_NOT_REQUIRE_SSL=false`, configura redirect/CORS/homepage su WorkOS e registra il webhook su `https://convex-site.example.com/workos/webhook`):
   ```bash
   node scripts/selfhost-setup.mjs \
     --public-url https://tracky.example.com \
     --convex-url https://convex.example.com \
     --convex-site-url https://convex-site.example.com
   ```
   Oppure aggiorna manualmente `.env` e la dashboard WorkOS:
   ```env
   APP_PUBLIC_URL=tracky.example.com
   WORKOS_REDIRECT_URI=https://tracky.example.com/callback
   VITE_CONVEX_URL=https://convex.example.com
   CONVEX_CLOUD_ORIGIN=https://convex.example.com
   CONVEX_SITE_ORIGIN=https://convex-site.example.com
   NEXT_PUBLIC_DEPLOYMENT_URL=https://convex.example.com
   DO_NOT_REQUIRE_SSL=false
   ```
   aggiungendo `https://tracky.example.com/callback` tra i Redirect URI di WorkOS e registrando `https://convex-site.example.com/workos/webhook` per `WORKOS_WEBHOOK_SECRET`.
3. Ricostruisci e riavvia per incorporare il nuovo `VITE_CONVEX_URL` nel bundle client:
   ```bash
   docker compose up -d --build
   ```

## Assistenti AI (server MCP)

Tracky include un server [Model Context Protocol](https://modelcontextprotocol.io/) opzionale con cui gli utenti possono collegare il proprio assistente AI al budget. È **disattivato per impostazione predefinita**: se `MCP_ENABLED` non è impostato o ha un valore diverso da `true`, `/mcp`, `/.well-known/oauth-protected-resource` e `/.well-known/oauth-protected-resource/mcp` rispondono `404`, come se le rotte non esistessero.

Percorso di una richiesta: l'assistente chiama `https://<tuo-dominio>/mcp` -> l'edge proxy integrato (`docker/edge.mjs`, porta `3000`) la inoltra al Worker -> la rotta del Worker la passa alle HTTP actions del tuo Convex su `CONVEX_SITE_ORIGIN` (predefinito `http://127.0.0.1:3211`) -> `convex/mcp/http.ts` verifica il token WorkOS ed esegue il tool. `/cdn-cgi/*` resta bloccato dall'edge proxy. Nota: la porta delle HTTP actions di Convex (`3211`) registra le stesse rotte `/mcp` e dei metadati: se pubblichi `3211` o `convex-site.example.com`, quelle rotte sono raggiungibili anche lì, senza i controlli del Worker su host apex e token in query string (la verifica del token e i rate limit dentro Convex restano attivi). Applica lì gli stessi limiti di richieste, oppure rendi `3211` raggiungibile solo dai tuoi provider di webhook.

Il server ha 12 tool. Con le scritture disattivate, `tools/list` mostra i sette tool di lettura (`list_accounts`, `get_budget`, `search_transactions`, `get_cash_forecast`, `get_long_term_projection` (solo Pro), `get_profile`, `list_categories`); con le scritture attive mostra anche `get_proposal` (lettura) e i quattro tool di scrittura (`create_manual_account`, `add_manual_transaction`, `assign_to_category`, `propose_csv_import`). Ogni nuova connessione parte in **Sola lettura**. In **Impostazioni -> Assistenti connessi**, l'utente sceglie uno dei tre livelli di accesso per singolo assistente — **Sola lettura**, **Proposte di scrittura** o **Scritture dirette** — oppure revoca l'accesso. Con **Proposte di scrittura** (la modalità di scrittura predefinita), i quattro tool di scrittura creano una proposta che scade dopo 15 minuti e deve essere approvata su `/app/mcp/approve/<proposalId>` dopo aver effettuato l'accesso; eseguono subito la modifica solo se l'utente ha attivato **Scritture dirette** per quell'assistente (e gli scope del token non restringono il livello).

### 1. Dashboard WorkOS (il tuo ambiente WorkOS)

Gli assistenti accedono tramite il tuo ambiente WorkOS AuthKit con OAuth 2.1. In [dashboard.workos.com](https://dashboard.workos.com/), nell'ambiente a cui appartiene il `WORKOS_CLIENT_ID` di questa istanza:

1. **Resource Indicator:** aggiungi l'URL MCP pubblico esatto, per esempio `https://tracky.example.com/mcp`. Deve coincidere con `MCP_RESOURCE_URL` carattere per carattere (schema, host, `/mcp`, senza slash finale). I token vengono accettati solo se la loro audience è questo URL.
2. **Dominio AuthKit:** copia il dominio AuthKit dell'ambiente (per esempio `tuo-ambiente.authkit.app`). È l'emittente dei token e va in `WORKOS_AUTHKIT_DOMAIN`.
3. **Registrazione dei client:** abilita **Client ID Metadata Document (CIMD)**. Abilita **Dynamic Client Registration (DCR)** solo se un assistente che vuoi supportare lo richiede (MCP Inspector v2.20.0 lo richiedeva).
4. **Scope:** non serve nulla. Tracky decide i permessi da solo: le nuove connessioni partono in **Sola lettura**, mentre **Proposte di scrittura** o **Scritture dirette** vengono abilitate per singolo assistente dall'utente in Tracky. Lascia invariati gli scope MCP predefiniti.

Le modifiche a WorkOS riguardano tutti gli utenti che accedono a quell'ambiente: controllale prima di attivare MCP per utenti reali.

### 2. Variabili d'ambiente (`.env`)

| Variabile | Dove viene letta | Predefinito | Significato |
| --- | --- | --- | --- |
| `MCP_ENABLED` | `app` e backend Convex | `false` | Interruttore principale. Solo il valore esatto `true` abilita `/mcp` e le rotte dei metadati. |
| `MCP_WRITES_ENABLED` | `app` e backend Convex | `false` | Scritture MCP (sia **Proposte di scrittura** sia **Scritture dirette**). Ha effetto solo se anche `MCP_ENABLED=true`. Se è spento vengono elencati solo i sette tool di lettura di base, i tool di scrittura restituiscono `writes_disabled` e le proposte in sospeso non possono essere approvate. |
| `WORKOS_AUTHKIT_DOMAIN` | backend Convex | vuoto | Dominio AuthKit del tuo ambiente WorkOS, con o senza `https://`. Obbligatorio quando MCP è attivo. |
| `MCP_RESOURCE_URL` | backend Convex | vuoto | URL MCP canonico, per esempio `https://tracky.example.com/mcp`. Deve coincidere con il Resource Indicator di WorkOS. Obbligatorio quando MCP è attivo. |
| `MCP_ALLOWED_ORIGINS` | backend Convex | vuoto | Elenco facoltativo, separato da virgole, di `Origin` browser autorizzati a chiamare `/mcp`. Controllo di sicurezza sull'origine delle richieste verso `/mcp` e le rotte dei metadati: le richieste con un header `Origin` fuori elenco ricevono `403`; i client che non inviano `Origin` non sono interessati. Non aggiunge il supporto CORS: il preflight del browser (`OPTIONS`) non riceve header CORS, quindi i client browser cross-origin non sono supportati. |
| `CONVEX_SITE_ORIGIN` | `app` | `http://127.0.0.1:3211` | Dove il Worker inoltra le richieste MCP. Il valore predefinito funziona perché `app` condivide il namespace di rete di `backend`. |

`docker-compose.yml` passa le variabili MCP con `${MCP_ENABLED:-false}` e `${MCP_WRITES_ENABLED:-false}`, e `convex-deploy` sincronizza le variabili del backend a ogni avvio. Aggiungile a `.env` (non sono ancora in `.env.selfhost.example`):

```env
MCP_ENABLED=true
MCP_WRITES_ENABLED=false
WORKOS_AUTHKIT_DOMAIN=tuo-ambiente.authkit.app
MCP_RESOURCE_URL=https://tracky.example.com/mcp
MCP_ALLOWED_ORIGINS=
```

Poi ricrea i servizi, così `convex-deploy` risincronizza il backend e `app` riscrive le variabili di runtime:

```bash
docker compose up -d --force-recreate convex-deploy app
```

Non serve ricompilare l'immagine: tutte le variabili MCP sono di runtime.

### 3. Verifica

Sostituisci l'host con il tuo URL pubblico se usi un reverse proxy.

```bash
# MCP spento: tutte e tre le rotte rispondono 404
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/mcp
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/.well-known/oauth-protected-resource
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/.well-known/oauth-protected-resource/mcp

# MCP acceso: i metadati rispondono 200 e indicano la tua risorsa e il dominio AuthKit
curl -s http://localhost:3000/.well-known/oauth-protected-resource/mcp
# {"resource":"https://tracky.example.com/mcp","authorization_servers":["https://tuo-ambiente.authkit.app"],"bearer_methods_supported":["header"]}

# MCP acceso, senza token: 401 con una challenge WWW-Authenticate che punta ai metadati
curl -s -i -X POST http://localhost:3000/mcp -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | head -n 12

# L'edge proxy blocca ancora gli strumenti locali di Wrangler
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/cdn-cgi/  # 404

# Variabili viste dal deployment del backend
docker compose logs convex-deploy | grep 'Syncing Convex env vars'
```

Se i metadati rispondono `404` con `MCP_ENABLED=true`, manca `MCP_RESOURCE_URL` o `WORKOS_AUTHKIT_DOMAIN` sul backend, oppure `MCP_ENABLED` non è arrivato al container `app`: controlla `.env`, poi ricrea `convex-deploy` e `app`. Se `/mcp` risponde `503 MCP upstream not configured`, manca `CONVEX_SITE_ORIGIN` in `app`.

Per le installazioni esposte su Internet, servi `/mcp` e `/.well-known/oauth-protected-resource*` in HTTPS tramite lo stesso reverse proxy dell'app (porta `3000`). L'edge proxy non ha un rate limiter: se l'istanza è pubblica, aggiungi limiti di richieste per `/mcp` nel reverse proxy.

### 4. Kill switch e rollback

- **Fermare solo le scritture:** imposta `MCP_WRITES_ENABLED=false` in `.env`, poi `docker compose up -d --force-recreate convex-deploy app`. I tool di lettura continuano a funzionare; non possono essere eseguite né proposte né scritture dirette e le proposte in sospeso non possono essere approvate finché le scritture sono spente.
- **Spegnere MCP del tutto:** imposta `MCP_ENABLED=false` (lascia il valore esplicito, non limitarti a cancellare la riga se era già stata sincronizzata), poi ricrea gli stessi servizi. Tutte le rotte MCP tornano a `404` e i token esistenti smettono di funzionare.
- **Revocare una connessione** in **Impostazioni -> Assistenti connessi**. Tracky blocca subito l'accesso e l'approvazione delle proposte. Convex usa `WORKOS_API_KEY` per elencare le applicazioni autorizzate dall'utente e revocare il consenso corrispondente su WorkOS. La revoca vale per tutti i dispositivi che condividono quel consenso. Mantieni `MCP_RESOURCE_URL` configurato durante la revoca anche se MCP è disattivato. Se compare **Completa revoca**, verifica la configurazione e i permessi della chiave per entrambe le operazioni su WorkOS, poi riprova prima di ricollegarti.
- **Tornare a una versione precedente del codice:** usa prima i kill switch qui sopra. Le release più vecchie possono rifiutarsi di partire con dati scritti da una più recente: per esempio, `v0.5.0` rifiuta i documenti che contengono i campi MCP `mcpFirstAssistantConnected` o `importBatchId`. Per tornare a una release di questo tipo, ripristina il backup di `convex-data` fatto prima dell'aggiornamento (vedi [Backup e ripristino](#backup-e-ripristino)); i dati scritti dopo quel backup vanno persi.
- **Svuotare i valori facoltativi:** `convex-deploy` salta i valori vuoti, quindi svuotare `MCP_RESOURCE_URL`, `WORKOS_AUTHKIT_DOMAIN` o `MCP_ALLOWED_ORIGINS` in `.env` lascia il valore già sincronizzato sul backend. Per rimuoverne uno, eliminalo dal backend, per esempio `docker compose run --rm --entrypoint ./node_modules/.bin/convex convex-deploy env remove MCP_ALLOWED_ORIGINS` (richiede il volume con la admin key; in alternativa usa la dashboard Convex). `MCP_ENABLED` e `MCP_WRITES_ENABLED` valgono `false` per impostazione predefinita in compose, quindi impostarli a `false` viene sempre sincronizzato.

## Aggiornamento

1. Esegui prima un backup del volume `convex-data` (vedi sotto).
2. Scarica gli aggiornamenti e ricostruisci:
   ```bash
   git pull
   docker compose up -d --build
   ```
   `convex-deploy` viene eseguito automaticamente prima del riavvio di `app`, aggiornando schema/funzioni Convex e variabili d'ambiente consentite.

## Backup e ripristino

Per impostazione predefinita, Convex salva il database SQLite e i file nel volume Docker `convex-data` (`/convex/data`).

**Backup (ferma brevemente `backend` per uno snapshot SQLite coerente):**

```bash
docker compose stop app backend
docker run --rm \
  -v "$(docker compose config --format json | jq -r '.name')_convex-data:/data:ro" \
  -v "$PWD:/backup" \
  debian:bookworm-slim \
  tar czf "/backup/tracky-convex-$(date +%Y%m%d-%H%M%S).tar.gz" -C /data .
docker compose start backend app
```

**Ripristino:**

```bash
docker compose stop app backend
docker run --rm \
  -v "$(docker compose config --format json | jq -r '.name')_convex-data:/data" \
  -v "$PWD:/backup:ro" \
  debian:bookworm-slim \
  sh -c 'rm -rf /data/* && tar xzf /backup/tracky-convex-YYYYMMDD-HHMMSS.tar.gz -C /data'
docker compose up -d
```

Conserva una copia protetta del file `.env` (in particolare `INSTANCE_SECRET`, `INSTANCE_NAME` e `WORKOS_COOKIE_PASSWORD`) insieme ai backup.

## Note di sicurezza

Il container `app` esegue il Cloudflare Worker su `workerd` tramite il runtime locale di Wrangler in ascolto solo su loopback (`127.0.0.1:8787`), protetto da un edge proxy Node integrato sulla porta `3000` che blocca gli endpoint locali di sviluppo `/cdn-cgi/*`. Le porte `3210` e `3211` espongono le API client e le HTTP actions di Convex; le operazioni amministrative richiedono la admin key derivata da `INSTANCE_SECRET`, quindi conserva `INSTANCE_SECRET` (e la admin key generata) in modo rigorosamente riservato. In caso di esposizione su Internet, pubblica tutti gli endpoint dietro un reverse proxy con terminazione TLS e non esporre mai pubblicamente la porta della dashboard Convex (`6791`).

## Limiti e assenza di telemetria

- **Runtime:** Tracky compila come Cloudflare Worker (non esiste un target server Node). L'immagine self-host `app` esegue il Worker localmente su `workerd` tramite il runtime locale pinnato `wrangler dev --local` dietro un edge proxy leggero integrato (`docker/edge.mjs`). È adatta al self-hosting personale o familiare su nodo singolo, non allo scaling orizzontale multi-replica.
- **Storage:** SQLite + storage locale nel volume `convex-data` (nodo singolo). Il backend Convex supporta comunque Postgres (`POSTGRES_URL`), MySQL (`MYSQL_URL`) e bucket S3 tramite le variabili opzionali documentate in `.env.selfhost.example`.
- **Nessuna telemetria:**
  - PostHog è disattivato in modo forzato a build time (`CLOUDFLARE_ENV=selfhost`, `VITE_POSTHOG_ENABLED=false`, nessun host/chiave di raccolta in `dist/client` o `dist/server/wrangler.json`).
  - Il beacon del backend Convex è disabilitato (`DISABLE_BEACON=true`).
  - Telemetria, segnalazioni errori, controlli aggiornamenti del banner, Local Explorer di Wrangler e il fetch iniziale di `workers.cloudflare.com/cf.json` da parte di Miniflare sono disattivati (`WRANGLER_SEND_METRICS=false`, `WRANGLER_SEND_ERROR_REPORTS=false`, `WRANGLER_HIDE_BANNER=true`, `X_LOCAL_EXPLORER=false`, `CLOUDFLARE_CF_FETCH_ENABLED=false`, `DO_NOT_TRACK=1`).
- **Dashboard Convex:** se avvii `--profile dashboard`, ottieni la admin key per accedere con:
  ```bash
  docker compose exec backend ./generate_admin_key.sh
  ```
