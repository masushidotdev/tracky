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
const ARTICLE_PATH = '/it/blog/connect-ai-assistant-mcp';
const ARTICLE_TITLE = 'Collega il tuo assistente AI a Tracky con MCP (v0.6.0)';

const REPO_URL = 'https://github.com/masushidotdev/tracky';
const RELEASE_V060_URL = 'https://github.com/masushidotdev/tracky/releases/tag/v0.6.0';
const USER_DOC_IT_URL =
  'https://github.com/masushidotdev/tracky/blob/main/src/content/user-docs/it/connect-ai-assistant.mdx';
const SELFHOST_DOC_IT_URL =
  'https://github.com/masushidotdev/tracky/blob/main/docs/self-hosting.it.md#assistenti-ai-server-mcp';
const ADR_0028_URL = 'https://github.com/masushidotdev/tracky/blob/main/docs/decisions/0028-mcp-server.md';
const MCP_SPEC_URL = 'https://modelcontextprotocol.io/';
const LLMS_TXT_URL = `${SITE_ORIGIN}/llms.txt`;
const SKILL_MD_URL = `${SITE_ORIGIN}/assistant/tracky/SKILL.md`;
const DOCKER_GUIDE_URL = `${SITE_ORIGIN}/it/blog/self-hosting-tracky-docker`;
const ZERO_BASED_PLAN_URL = `${SITE_ORIGIN}/it/funzioni/piano-zero-based`;
const CASH_FLOW_URL = `${SITE_ORIGIN}/it/funzioni/flusso-di-cassa`;
const OPEN_SOURCE_URL = `${SITE_ORIGIN}/it/open-source`;

export const connectAiAssistantMcpItFaq: Array<FaqItem> = [
  {
    q: 'Il server MCP di Tracky è disponibile anche sul piano gratuito?',
    a: 'Sì. MCP è disponibile su tutti i piani senza restrizioni sull’endpoint. Undici dei 12 tool funzionano sul piano Free, inclusa la previsione di cassa a breve termine get_cash_forecast. Solo get_long_term_projection è riservato al piano Pro e restituisce lo stato upgrade_required sul piano Free.',
  },
  {
    q: 'Un assistente può modificare o eliminare il mio budget appena si collega?',
    a: 'No. Ogni nuova connessione parte in Sola lettura. Un assistente può preparare proposte o applicare scritture dirette solo dopo che cambi il suo livello di accesso in Impostazioni -> Assistenti connessi, e Tracky non espone alcun tool MCP per eliminare dati, annullare operazioni, esportare il database o collegare banche.',
  },
  {
    q: 'Che differenza c’è tra Proposte di scrittura e Scritture dirette?',
    a: 'Con Proposte di scrittura ogni tool di scrittura valida gli argomenti, salva una proposta in sospeso con scadenza di 15 minuti e restituisce un link di approvazione verso /app/mcp/approve/<proposalId> da rivedere e approvare da autenticato. Con Scritture dirette, attivabili per singolo assistente, i quattro tool di scrittura eseguono subito la modifica con controlli transazionali su grant e kill switch, idempotenza e audit log. Gli scope tracky:* sul token OAuth possono comunque limitare il livello di accesso scelto in Impostazioni.',
  },
  {
    q: 'Tracky riceve il mio file CSV bancario quando un assistente importa movimenti?',
    a: 'No. L’assistente legge il CSV e mappa le colonne in autonomia; Tracky non riceve mai il file e riceve via MCP solo da 1 a 100 righe normalizzate tramite propose_csv_import su un conto manuale. Dove venga elaborato il file originale dipende dall’assistente che usi. Tracky deduplica rispetto sia agli import CSV precedenti sia ai movimenti manuali già presenti, e puoi annullare i batch idonei in Impostazioni -> Cronologia import.',
  },
  {
    q: 'MCP è attivo per impostazione predefinita in self-hosting con Docker?',
    a: 'No. Sia MCP_ENABLED sia MCP_WRITES_ENABLED valgono false per impostazione predefinita. Finché non imposti MCP_ENABLED=true insieme alle variabili locali di runtime richieste (WORKOS_AUTHKIT_DOMAIN e MCP_RESOURCE_URL) e non ricrei convex-deploy e app, /mcp e le rotte dei metadati OAuth rispondono 404. Separatamente, per completare l’accesso OAuth occorre anche configurare Resource Indicator e CIMD (più DCR se richiesto dal client) nella dashboard WorkOS.',
  },
];

export const Route = createFileRoute('/it/blog/connect-ai-assistant-mcp')({
  loader: loadMarketingAuth,
  head: () => {
    const description =
      'Tracky v0.6.0 introduce un server MCP: OAuth 2.1 con WorkOS, 12 tool, modello di permessi a 3 livelli, import CSV con deduplica e self-host Docker.';
    const url = `${SITE_ORIGIN}${ARTICLE_PATH}`;
    const image = ogImageFor('blog-connect-ai-assistant-mcp');

    return buildMarketingHead({
      title: ARTICLE_TITLE,
      description,
      locale: 'it',
      path: ARTICLE_PATH,
      ogImage: image,
      jsonLd: [
        softwareAppJsonLd({ url, inLanguage: ['it', 'en'] }),
        blogPostingJsonLd({
          headline: ARTICLE_TITLE,
          description,
          url,
          image,
          datePublished: PUBLISH_DATE,
          dateModified: PUBLISH_DATE,
          inLanguage: 'it',
        }),
        faqJsonLd(connectAiAssistantMcpItFaq.map((entry) => ({ question: entry.q, answer: entry.a }))),
        breadcrumbJsonLd([
          { name: 'Home', path: '/it/' },
          { name: 'Blog', path: '/it/blog' },
          { name: ARTICLE_TITLE, path: ARTICLE_PATH },
        ]),
      ],
    });
  },
  component: ConnectAiAssistantMcpIt,
});

function ConnectAiAssistantMcpIt() {
  const auth = Route.useLoaderData();
  return <ConnectAiAssistantMcpItView auth={auth} />;
}

export function ConnectAiAssistantMcpItView({ auth }: { auth: MarketingAuth }) {
  return (
    <AtelierSite locale="it" auth={auth} currentPath={ARTICLE_PATH}>
      <article>
        {/* 1. ARTICLE HERO */}
        <header className="mka-hero mka-hero--page">
          <div className="mka-container">
            <div className="mka-hero-single">
              <Breadcrumb
                ariaLabel="Percorso di navigazione"
                items={[
                  { label: 'Home', href: `${SITE_ORIGIN}/it/` },
                  { label: 'Blog', href: `${SITE_ORIGIN}/it/blog` },
                  { label: ARTICLE_TITLE },
                ]}
              />

              <ChipRow>
                <Chip tone="marigold">Rilascio</Chip>
                <Chip tone="cobalt">MCP</Chip>
                <Chip tone="sage">v0.6.0</Chip>
                <time className="mka-stamp" dateTime={PUBLISH_DATE}>
                  18 dic 2026
                </time>
              </ChipRow>

              <h1 className="mka-hero-headline">
                Collega il tuo assistente AI a Tracky <span className="mka-accent-ink">con MCP.</span>
              </h1>

              <p className="mka-hero-dek">
                Tracky <strong>v0.6.0</strong> introduce un server Model Context Protocol remoto su Streamable HTTP:
                OAuth 2.1 tramite WorkOS, 12 tool, connessioni in sola lettura per impostazione predefinita, modello di
                permessi a tre livelli, import CSV annullabili e self-hosting Docker opzionale.
              </p>

              <aside aria-label="Collegamenti rilascio e documentazione" className="mka-hero-actions">
                <a
                  className="mka-btn-primary mka-btn-primary--lg"
                  href={RELEASE_V060_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Vedi v0.6.0 su GitHub ↗
                </a>
                <a className="mka-btn-secondary" href={USER_DOC_IT_URL} target="_blank" rel="noopener noreferrer">
                  Leggi la guida utente ↗
                </a>
              </aside>
            </div>
          </div>
        </header>

        {/* 2. INTRO */}
        <Section tone="parchment">
          <div className="mka-b1-prose">
            <p>
              Tracky include già il proprio Analyst AI. MCP nasce per chi preferisce usare l&apos;assistente con cui
              lavora già ogni giorno — come Claude, ChatGPT o un altro client{' '}
              <a href={MCP_SPEC_URL} target="_blank" rel="noopener noreferrer">
                Model Context Protocol
              </a>{' '}
              — per chiedere &ldquo;quanto resta nel bucket Spesa?&rdquo; o importare un estratto CSV senza esportare
              file a mano né incollare credenziali.
            </p>
            <p>
              Con{' '}
              <a href={RELEASE_V060_URL} target="_blank" rel="noopener noreferrer">
                Tracky v0.6.0
              </a>{' '}
              abbiamo aggiunto un server MCP remoto nel codice MIT. È disponibile su tutti i piani (Free e Pro), gira
              nello stesso stack Docker di self-hosting e resta spento per impostazione predefinita dietro due variabili
              di runtime: <code>MCP_ENABLED</code> e <code>MCP_WRITES_ENABLED</code>. Qui sotto trovi come funzionano
              davvero nel codice l&apos;autenticazione, i 12 tool, i tre livelli di accesso e le protezioni sugli import
              CSV.
            </p>
          </div>
        </Section>

        {/* 3. HOW IT WORKS */}
        <Section id="how-it-works">
          <SectionHead
            kicker="Architettura e autenticazione"
            title="Come funziona il server MCP"
            subtitle="Streamable HTTP JSON-RPC 2.0, OAuth 2.1 con WorkOS e perché i permessi restano in Tracky."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="01" title="Endpoint, trasporto e isolamento dei token">
              <p>
                Sull&apos;app cloud l&apos;endpoint è <code>https://www.trytracky.app/mcp</code> (in self-hosting,{' '}
                <code>https://&lt;tuo-dominio&gt;/mcp</code>). Le richieste passano da un proxy leggero sul Cloudflare
                Worker (<code>src/lib/mcp-proxy.ts</code>) che salta <code>authkitMiddleware()</code> su{' '}
                <code>/mcp</code> e sui due percorsi di metadati RFC 9728 (
                <code>/.well-known/oauth-protected-resource</code> e{' '}
                <code>/.well-known/oauth-protected-resource/mcp</code>), rifiuta i token in query string e l&apos;host
                apex non canonico, e inoltra la chiamata a una HTTP action di Convex (<code>convex/mcp/http.ts</code>).
              </p>
              <p>Due scelte tecniche delimitano la superficie esposta:</p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Nessun SDK MCP né <code>jose</code>:</strong> il gestore JSON-RPC 2.0 Streamable HTTP (
                  <code>convex/mcp/protocol.ts</code>) e il verificatore RS256 su Web Crypto (
                  <code>convex/mcp/verify.ts</code>) sono scritti a mano con API standard, così da restare compatti e
                  superare il controllo del runtime Convex.
                </li>
                <li>
                  <strong>I token MCP restano separati dall&apos;autenticazione applicativa di Convex:</strong>{' '}
                  <code>convex/auth.config.ts</code> non accetta gli issuer MCP di AuthKit. Solo{' '}
                  <code>convex/mcp/verify.ts</code> li valida — verificando firma JWKS, <code>iss</code>,{' '}
                  <code>aud</code> stringa singola esattamente uguale all&apos;URL MCP canonico, <code>exp</code>,{' '}
                  <code>sub</code>, <code>sid</code> e <code>client_id</code>, e scartando{' '}
                  <code>sub_profile: &quot;ai_agent&quot;</code> — per poi instradare le richieste solo verso un elenco
                  esplicito di funzioni interne.
                </li>
              </ul>
              <p>
                Cancellazione account, esportazione completa dei dati, collegamenti bancari PSD2, collegamento Telegram,
                consenso analytics e modifiche alle impostazioni restano del tutto esclusi da MCP.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="02" title="OAuth 2.1 con WorkOS e perché ogni connessione parte in Sola lettura">
              <p>
                L&apos;accesso usa OAuth 2.1 con PKCE tramite WorkOS AuthKit. Tracky pubblica l&apos;URL canonico della
                risorsa e l&apos;issuer AuthKit nei metadati RFC 9728 con{' '}
                <code>bearer_methods_supported: [&quot;header&quot;]</code>. La registrazione dei client avviene su
                WorkOS Connect, non dentro Tracky: chi fa self-hosting abilita{' '}
                <strong>Client ID Metadata Document (CIMD)</strong> nella dashboard WorkOS e attiva{' '}
                <strong>Dynamic Client Registration (DCR)</strong> solo se un client lo richiede ancora (come nel caso
                di MCP Inspector v2.20.0).
              </p>
              <p>
                Per impostazione predefinita, WorkOS Connect emette solo gli scope OIDC standard (<code>openid</code>,{' '}
                <code>profile</code>, <code>email</code>, <code>offline_access</code>) ai client registrati
                dinamicamente, e gli scope MCP personalizzati si configurano a livello di ambiente, non per singolo
                utente o assistente. Per questo i permessi effettivi sono gestiti direttamente da Tracky nella tabella{' '}
                <code>mcpGrants</code> (indicizzata per <code>userId</code> + <code>clientId</code> +{' '}
                <code>grantId</code>). Al primo contatto di una nuova connessione, Tracky crea il grant con solo{' '}
                <code>[&quot;tracky:read&quot;]</code>: un assistente non può mai concedersi permessi di scrittura da
                solo.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 4. THE 12 TOOLS */}
        <Section id="tools" tone="parchment">
          <SectionHead
            kicker="Strumenti disponibili"
            title="12 tool: 8 in lettura, 4 in scrittura"
            subtitle="Risposte JSON strutturate, importi in unità minime intere come stringhe decimali e paginazione limitata."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="03" title="Tool di lettura (tracky:read)">
              <ul className="mka-b1-plain-list">
                <li>
                  <code>list_accounts</code> — i conti visibili e l&apos;ultimo saldo contabilizzato, mappati in una
                  struttura con soli campi consentiti (fino a 100 conti).
                </li>
                <li>
                  <code>get_budget</code> — il tuo <a href={ZERO_BASED_PLAN_URL}>Piano zero-based</a> del mese locale
                  corrente o di un periodo <code>YYYY-MM</code>: <em>assegnato</em>, <em>attività</em> e{' '}
                  <em>disponibile</em> per ogni bucket del piano.
                </li>
                <li>
                  <code>search_transactions</code> — ricerca per intervallo di date, conto, categoria, direzione e
                  importo, stato o testo con paginazione a offset (predefinito 25, massimo 50 per pagina, offset massimo
                  4.950; nessun cursore opaco). I campi privati <code>note</code> e <code>remittanceInformation</code>{' '}
                  sono esclusi.
                </li>
                <li>
                  <code>get_cash_forecast</code> — previsione di <a href={CASH_FLOW_URL}>Flusso di cassa</a> a breve
                  termine per il ciclo corrente o per gli impegni non ancora pagati fino a 24 mesi avanti. Disponibile
                  su tutti i piani.
                </li>
                <li>
                  <code>get_long_term_projection</code> — proiezione pluriennale di patrimonio e pensione (
                  <strong>solo piano Pro</strong>; sul piano Free restituisce{' '}
                  <code>status: &quot;upgrade_required&quot;</code>, oppure <code>&quot;needs_onboarding&quot;</code> se
                  non configurata).
                </li>
                <li>
                  <code>get_profile</code> — restituisce solo tre campi: <code>plan</code>, <code>timeZone</code> e{' '}
                  <code>locale</code>. Mai nome, email o identificativi dell&apos;account.
                </li>
                <li>
                  <code>list_categories</code> — le tue categorie di classificazione per spese ed entrate.
                </li>
                <li>
                  <code>get_proposal</code> — controlla se una proposta di scrittura creata dalla stessa connessione è{' '}
                  <code>pending</code>, <code>executed</code>, <code>rejected</code> o <code>expired</code> (visibile
                  solo quando <code>MCP_WRITES_ENABLED=true</code>).
                </li>
              </ul>
              <p>
                Quando chi gestisce il server tiene disattivate le scritture (<code>MCP_WRITES_ENABLED=false</code>),{' '}
                <code>tools/list</code> elenca solo i 7 tool di lettura di base, nascondendo <code>get_proposal</code> e
                i 4 tool di scrittura.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="04" title="Tool di scrittura (tracky:write) e formato degli importi">
              <ul className="mka-b1-plain-list">
                <li>
                  <code>create_manual_account</code> — crea un conto manuale (<code>CASH</code>, <code>CARD</code>,{' '}
                  <code>CACC</code>, <code>SVGS</code>, <code>INVS</code> o <code>ASST</code>) con alias facoltativo e
                  saldo iniziale con segno (predefinito <code>&quot;0&quot;</code>). Non collega mai una banca.
                </li>
                <li>
                  <code>add_manual_transaction</code> — registra una spesa (<code>DBIT</code>) o un&apos;entrata (
                  <code>CRDT</code>) su un conto manuale (data contabile da 366 giorni indietro a 31 giorni avanti nel
                  fuso orario dell&apos;utente; le date future vengono salvate come programmate <code>SCHD</code>).
                </li>
                <li>
                  <code>assign_to_category</code> — imposta l&apos;importo assoluto assegnato a un bucket del piano (
                  <code>bucketId</code>) per un mese (<code>YYYY-MM</code>, dal mese precedente fino a 12 mesi avanti,
                  mai prima dell&apos;inizio del piano; <code>&quot;0&quot;</code> azzera il mese).
                </li>
                <li>
                  <code>propose_csv_import</code> — importa da 1 a 100 movimenti normalizzati in un conto manuale.
                </li>
              </ul>
              <p>
                Tracky salva gli importi come interi a 64 bit in unità minime, mai in virgola mobile. Sul protocollo MCP
                i valori monetari sono stringhe decimali in unità minime; gli importi nelle risposte includono un codice
                valuta ISO — ad esempio <code>{`{ "amountMinor": "1250", "currency": "EUR" }`}</code> per 12,50 EUR —
                mentre alcuni input (come i filtri di importo in <code>search_transactions</code> o la valuta
                facoltativa in <code>assign_to_category</code>) ricavano la valuta dal conto o dal piano di
                destinazione.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 5. PERMISSIONS & SAFETY */}
        <Section id="permissions">
          <SectionHead
            kicker="Permessi"
            title="Tre livelli di accesso, limiti del token e audit log"
            subtitle="Decidi tu cosa può fare ogni assistente in Impostazioni -> Assistenti connessi."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="05" title="Sola lettura, Proposte di scrittura e Scritture dirette">
              <p>
                Apri <strong>Impostazioni → Assistenti connessi</strong> per gestire separatamente ogni connessione
                (fino a 50 elencate, incluse quelle revocate):
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Sola lettura (predefinito):</strong> l&apos;assistente consulta i dati ma non può creare
                  proposte né applicare modifiche. Riportare una connessione su Sola lettura impedisce anche di
                  approvare le sue proposte rimaste in sospeso.
                </li>
                <li>
                  <strong>Proposte di scrittura:</strong> ogni chiamata a un tool di scrittura valida gli argomenti,
                  fissa gli ID di destinazione (<code>accountId</code>, <code>planId</code>, <code>bucketId</code>,
                  valuta), salva una riga in <code>mcpProposals</code> con scadenza di 15 minuti e restituisce{' '}
                  <code>status: &quot;pending&quot;</code>, <code>requiresUserApproval: true</code> e il link{' '}
                  <code>/app/mcp/approve/$proposalId</code>. Aprendo il link da autenticato vedi i valori esatti salvati
                  da Tracky (mai i parametri dell&apos;URL) e una GET non modifica mai nulla. Scegliendo{' '}
                  <strong>Approva e applica</strong> parte una singola transazione autenticata che verifica di nuovo
                  titolarità, stato del grant, scadenza, interruttore delle scritture e stato di eliminazione
                  dell&apos;account.
                </li>
                <li>
                  <strong>Scritture dirette (attivabili per singolo assistente):</strong> i quattro tool di scrittura
                  eseguono subito la modifica e restituiscono <code>status: &quot;executed&quot;</code> con{' '}
                  <code>requiresUserApproval: false</code>. Finché la modalità è attiva, Tracky mostra un avviso sotto
                  quella connessione. Dentro la mutazione Convex, Tracky ricontrolla in modo transazionale{' '}
                  <code>MCP_WRITES_ENABLED</code>, l&apos;eventuale revoca del grant e la presenza di{' '}
                  <code>tracky:write</code> + <code>tracky:direct_write</code> prima di scrivere.
                </li>
              </ul>
              <p>
                Ogni scrittura — proposta o diretta — richiede una <code>idempotencyKey</code> (16–64 caratteri tra{' '}
                <code>[A-Za-z0-9._:-]</code>), univoca per utente e abbinata all&apos;hash SHA-256 degli argomenti
                canonici. Un nuovo tentativo dalla stessa connessione con la stessa chiave e gli stessi argomenti
                restituisce il risultato originale senza duplicare movimenti, mentre il riutilizzo da un&apos;altra
                connessione o con argomenti diversi viene rifiutato con <code>idempotency_conflict</code>. L&apos;attività
                dei tool viene registrata in <code>mcpAuditLog</code> con ID del grant, nome del tool, esito e{' '}
                <code>jti</code> del token quando presente (gli inserimenti vengono saltati durante l&apos;eliminazione
                dell&apos;account e i rifiuti ripetuti per rate limit vengono accorpati entro 10 secondi); i token in
                chiaro non vengono mai registrati. <strong>Revoca</strong> imposta subito <code>revokedAtMs</code> sul
                grant in Tracky, bloccando all&apos;istante letture, scritture e approvazioni in sospeso (nota tecnica:
                la revoca è applicata subito lato Tracky e non chiama WorkOS per eliminare l&apos;autorizzazione Connect
                a monte).
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="06" title="Come il token può limitare i permessi e protezioni anti-abuso">
              <p>
                Se un token OAuth porta scope <code>tracky:*</code> espliciti, Tracky li interseca con il grant locale
                impostato in Impostazioni (ignorando gli scope OIDC standard come <code>openid</code>,{' '}
                <code>profile</code>, <code>email</code> e <code>offline_access</code>). Gli scope del token possono
                solo limitare i permessi, mai ampliarli: un assistente impostato su <strong>Scritture dirette</strong>{' '}
                con un token limitato a <code>tracky:write</code> produce comunque una proposta in attesa di
                approvazione (<code>status: &quot;pending&quot;</code>, <code>requiresUserApproval: true</code>), e un
                token con solo <code>tracky:read</code> non può scrivere affatto. L&apos;assistente deve quindi leggere{' '}
                <code>status</code> e <code>requiresUserApproval</code> dalla risposta invece di dare per scontato
                l&apos;esito.
              </p>
              <p>
                Non ci sono tetti commerciali o di piano sulle scritture, ma solo limiti di disponibilità e anti-abuso
                tramite <code>@convex-dev/rate-limiter</code>: 120 richieste/min per grant (240 per utente), 60
                letture/min per grant (120 per utente) e 15 chiamate di scrittura/proposta al minuto per grant (30 per
                utente), più un tetto di 64 KB sia sul corpo della richiesta in streaming sia sulla risposta JSON-RPC
                serializzata (le liste vengono tagliate in modo pulito con <code>truncated: true</code>).
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 6. CSV IMPORT & PROMPT-INJECTION SAFETY */}
        <Section id="csv-and-safety" tone="parchment">
          <SectionHead
            kicker="CSV e sicurezza"
            title="Import CSV con deduplica, Annulla importazione e testo non affidabile"
            subtitle="Come passano gli estratti conto da un assistente a Tracky e dove arrivano le protezioni contro la prompt injection."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="07" title="Import CSV senza inviare il file, deduplica condivisa e annullamento">
              <p>
                Con <code>propose_csv_import</code> Tracky non riceve mai il file CSV originale. È l&apos;assistente a
                leggere il CSV e mappare le colonne in autonomia, inviando via MCP solo da 1 a 100 righe normalizzate
                (data contabile dal <code>1970-01-01</code> fino alla data locale odierna dell&apos;utente — nessuna
                data futura — direzione, importo positivo in unità minime, valuta, descrizione fino a 200 caratteri,
                controparte facoltativa) solo verso un <strong>conto manuale</strong>. Dove venga elaborato il file
                originale dipende dall&apos;assistente che usi.
              </p>
              <p>
                La deduplica condivide <code>convex/lib/csvDedupe.ts</code> con la procedura web: la descrizione viene
                normalizzata NFKC, ripulita dagli spazi e convertita in minuscolo, quindi sottoposta a hash SHA-256 con
                data, direzione, importo e valuta — e ogni riga viene confrontata anche con i movimenti manuali già
                presenti sullo stesso conto e nella stessa data. Se tutte le righe inviate esistono già, Tracky
                restituisce il codice <code>all_rows_duplicates</code> e non importa nulla.
              </p>
              <p>
                I duplicati vengono ricontrollati al momento dell&apos;esecuzione: una proposta può quindi chiudersi
                come <code>executed</code> senza inserire nuovi movimenti (nessuna operazione) se quelle righe sono già
                state aggiunte prima dell&apos;approvazione. Ogni import CSV che aggiunge almeno un movimento — tramite
                proposta approvata oppure tramite Scritture dirette — crea un batch in <code>csvImports</code>, compare
                in <strong>Impostazioni → Cronologia import</strong> (con origine <strong>Web</strong> o{' '}
                <strong>Assistente (MCP)</strong>) e può essere annullato da lì. Cliccando{' '}
                <strong>Annulla importazione</strong> rimuovi esattamente i movimenti aggiunti da quel batch e ne
                inverti l&apos;effetto sul saldo. Tracky rifiuta l&apos;annullamento se l&apos;import è ancora in corso,
                se un movimento importato è stato modificato, riclassificato, eliminato, abbinato come trasferimento o
                collegato a un abbonamento, a una spesa pianificata o a un pagamento di occorrenza pianificata manuale o
                modificato (i pagamenti automatici non toccati vengono annullati in modo atomico), a un salvadanaio, a
                una rata o a un estratto conto carta, se il saldo del conto manuale è stato reimpostato dopo
                l&apos;import oppure se i record collegati non possono essere verificati in modo atomico. Gli assistenti
                non hanno tool di eliminazione o annullamento: puoi annullare solo tu, dentro Tracky.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="08" title="Prompt injection e tutela dei dati">
              <p>
                Causali bancarie, descrizioni degli esercenti, nomi delle controparti e righe CSV sono testo controllato
                da terzi. Nei testi restituiti dai tool di lettura, Tracky rimuove caratteri di controllo, marcatori
                Unicode bidirezionali e caratteri a larghezza zero (<code>convex/mcp/sanitize.ts</code>), limita di
                norma questi campi a 140 caratteri (anteprime e riepiloghi delle proposte possono essere più lunghi),
                esclude <code>note</code> e <code>remittanceInformation</code> e indica nelle descrizioni dei tool di
                trattare i testi restituiti come dati non affidabili. In scrittura, invece, descrizioni e controparti
                CSV che contengono caratteri vietati vengono rifiutate direttamente.
              </p>
              <p>
                Ripulire il testo, da solo, non basta a fermare una prompt injection ben costruita. La protezione
                principale consiste nel limitare le operazioni consentite: Sola lettura predefinita, nessun tool per
                eliminare dati, annullare import, esportare o effettuare chiamate verso la rete, e approvazione separata
                nel browser in modalità Proposte di scrittura. Vale la pena essere espliciti anche su ciò che Tracky non
                può controllare: sebbene <code>get_profile</code> non esponga nome né email, nomi di conti e descrizioni
                dei movimenti possono contenere dati personali, e la Sola lettura impedisce modifiche dentro Tracky ma
                non impedisce a un assistente di inviare ciò che legge ad altri tool o siti. Collega solo assistenti a
                cui affideresti i tuoi dati finanziari.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 7. SELF-HOSTING & DISCOVERY */}
        <Section id="self-hosting-and-discovery">
          <SectionHead
            kicker="Self-hosting e discovery"
            title="MCP su Docker e guide strutturate per assistenti"
            subtitle="Spento per impostazione predefinita in Docker Compose, configurabile a runtime senza ricompilare l'immagine, più /llms.txt e SKILL.md."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="09" title="Attivare MCP su un’istanza Docker self-hosted">
              <p>
                Su un&apos;installazione <a href={DOCKER_GUIDE_URL}>self-hosted con Docker</a>,{' '}
                <code>MCP_ENABLED</code> e <code>MCP_WRITES_ENABLED</code> valgono entrambi <code>false</code>, quindi{' '}
                <code>/mcp</code> e le due rotte di metadati rispondono <code>404</code> finché non li attivi. Per
                abilitarlo, configura Resource Indicator e CIMD (più DCR se serve a un client) nella tua dashboard
                WorkOS, aggiungi le variabili di runtime in <code>.env</code> e ricrea <code>convex-deploy</code> e{' '}
                <code>app</code>:
              </p>
              <B1CodeBlock>{`# Aggiungi a .env (tutte variabili di runtime: non serve ricompilare l'immagine)
MCP_ENABLED=true
MCP_WRITES_ENABLED=false
WORKOS_AUTHKIT_DOMAIN=tuo-ambiente.authkit.app
MCP_RESOURCE_URL=https://tracky.example.com/mcp
MCP_ALLOWED_ORIGINS=

docker compose up -d --force-recreate convex-deploy app`}</B1CodeBlock>
              <p>
                Se esponi <code>/mcp</code> su Internet, imposta limiti di richieste nel tuo reverse proxy (
                <code>docker/edge.mjs</code> non applica rate limiting prima dell&apos;autenticazione). Puoi bloccare le
                sole scritture in qualsiasi momento con <code>MCP_WRITES_ENABLED=false</code> o spegnere del tutto
                l&apos;endpoint con <code>MCP_ENABLED=false</code> ricreando gli stessi due servizi. La procedura
                completa è in{' '}
                <a href={SELFHOST_DOC_IT_URL} target="_blank" rel="noopener noreferrer">
                  docs/self-hosting.it.md ↗
                </a>
                .
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="10" title="Discovery per assistenti: /llms.txt, SKILL.md e riferimenti">
              <p>
                Tracky pubblica due punti di ingresso in testo semplice perché assistenti e sviluppatori possano leggere
                contratti dei tool e regole di sicurezza senza fare scraping HTML:
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <a href={LLMS_TXT_URL}>{LLMS_TXT_URL}</a> — panoramica di configurazione, livelli di accesso, formato
                  degli importi e link alla documentazione di prodotto.
                </li>
                <li>
                  <a href={SKILL_MD_URL}>{SKILL_MD_URL}</a> — guida strutturata in formato <code>SKILL.md</code> con
                  tutti i 12 tool, paginazione, chiavi di idempotenza, regole di report CSV e codici di errore.
                </li>
                <li>
                  <a href={USER_DOC_IT_URL} target="_blank" rel="noopener noreferrer">
                    Collegare un assistente AI (guida utente su GitHub) ↗
                  </a>{' '}
                  — guida passo passo per collegare un assistente, scegliere i livelli di accesso, approvare proposte e
                  annullare import CSV.
                </li>
                <li>
                  <a href={ADR_0028_URL} target="_blank" rel="noopener noreferrer">
                    ADR 0028: architettura e modello di sicurezza del server MCP ↗
                  </a>{' '}
                  — il documento di progetto completo su{' '}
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
            kicker="FAQ su MCP"
            title="Domande su piani, permessi, import CSV e self-hosting."
            subtitle="Risposte dirette verificate sulla versione v0.6.0."
          />
          <B1ArticleFaqList items={connectAiAssistantMcpItFaq} />
        </Section>
      </article>

      {/* OUTSIDE <article>: RELATED + FINAL CTA */}
      <RelatedLinksSection
        kicker="Continua a leggere"
        title="Self-hosting, architettura e funzionamento del budget."
        items={[
          {
            kicker: 'Guida',
            title: 'Self-hosting di Tracky con Docker: guida passo passo',
            description: 'Configurazione Docker Compose, WorkOS, backup e build senza telemetria.',
            href: '/it/blog/self-hosting-tracky-docker',
            ctaLabel: 'Leggi la guida Docker →',
          },
          {
            kicker: 'Funzione',
            title: 'Piano zero-based e target',
            description: 'Come funzionano Da assegnare, bucket del piano, target e Assegnazione automatica.',
            href: '/it/funzioni/piano-zero-based',
            ctaLabel: 'Scopri il Piano →',
          },
          {
            kicker: 'Open source',
            title: 'Architettura, licenza MIT e contributi',
            description: 'Esplora la struttura del repository, la policy di sicurezza e il flusso di sviluppo.',
            href: OPEN_SOURCE_URL.replace(SITE_ORIGIN, ''),
            ctaLabel: 'Leggi Open Source →',
          },
        ]}
      />

      <FinalCta
        headline="Il tuo budget, il tuo assistente, le tue regole."
        meta="OAuth 2.1 con WorkOS · Sola lettura predefinita · Import CSV annullabili · Licenza MIT"
        primaryCta={<AuthCta auth={auth} locale="it" ctaLocation="marketing" variant="marigold" />}
        secondaryCta={
          <a className="mka-btn-outline-light" href={RELEASE_V060_URL} target="_blank" rel="noopener noreferrer">
            Vedi v0.6.0 su GitHub ↗
          </a>
        }
      />
    </AtelierSite>
  );
}
