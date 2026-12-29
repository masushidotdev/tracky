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

const PUBLISH_DATE = '2026-12-29';
const MODIFIED_DATE = '2026-12-29';
const ARTICLE_PATH = '/it/blog/tracky-vs-goodbudget';
const ARTICLE_TITLE = 'Tracky vs Goodbudget: quale scegliere?';

const DEMO_URL = `${SITE_ORIGIN}/it/demo`;
const PLAN_DEMO_URL = `${SITE_ORIGIN}/it/demo/piano`;
const CASH_FLOW_DEMO_URL = `${SITE_ORIGIN}/it/demo/flusso-di-cassa`;
const PRICING_URL = `${SITE_ORIGIN}/it/prezzi`;
const OPEN_SOURCE_URL = `${SITE_ORIGIN}/it/open-source`;
const CASH_FLOW_URL = `${SITE_ORIGIN}/it/funzioni/flusso-di-cassa`;
const ZERO_BASED_PLAN_URL = `${SITE_ORIGIN}/it/funzioni/piano-zero-based`;
const BANK_CONNECTIONS_URL = `${SITE_ORIGIN}/it/funzioni/collegamento-bancario`;
const ZERO_BASED_GUIDE_URL = `${SITE_ORIGIN}/it/guide/budget-zero-based`;
const FOR_COUPLES_URL = `${SITE_ORIGIN}/it/per-coppie-e-famiglie`;
const DOCKER_GUIDE_URL = `${SITE_ORIGIN}/it/blog/self-hosting-tracky-docker`;
const VS_YNAB_ARTICLE_URL = `${SITE_ORIGIN}/it/blog/tracky-vs-ynab`;
const VS_ACTUAL_ARTICLE_URL = `${SITE_ORIGIN}/it/blog/tracky-vs-actual-budget`;
const VS_FIREFLY_ARTICLE_URL = `${SITE_ORIGIN}/it/blog/tracky-vs-firefly-iii`;
const CSV_ARTICLE_URL = `${SITE_ORIGIN}/it/blog/import-bank-csv-without-duplicates`;
const MCP_ARTICLE_URL = `${SITE_ORIGIN}/it/blog/connect-ai-assistant-mcp`;

const GOODBUDGET_HOME_URL = 'https://goodbudget.com/';
const GOODBUDGET_SIGNUP_URL = 'https://goodbudget.com/signup/';
const GOODBUDGET_WHAT_YOU_GET_URL = 'https://goodbudget.com/what-you-get/';
const GOODBUDGET_IMPORT_URL = 'https://goodbudget.com/help/using-accounts/import/';
const GOODBUDGET_BANK_SYNC_URL = 'https://goodbudget.com/help/automatic-bank-sync/';
const GOODBUDGET_WHICH_BANKS_URL =
  'https://goodbudget.com/help/automatic-bank-sync/which-banks-can-i-link-to-my-accounts/';
const GOODBUDGET_SHARE_URL = 'https://goodbudget.com/help/mobile-apps/share-budget-w-partner/';
const GOODBUDGET_MOBILE_URL = 'https://goodbudget.com/help/mobile-apps/';
const GOODBUDGET_GOALS_URL = 'https://goodbudget.com/help/budgeting-with-goodbudget/goals-and-annuals/';
const GOODBUDGET_SCHEDULED_URL = 'https://goodbudget.com/help/customize-your-goodbudget/scheduled-not-posting/';
const GOODBUDGET_DEBT_URL = 'https://goodbudget.com/help/tackling-debt/starting-with-debt/';
const GOODBUDGET_CURRENCY_URL =
  'https://goodbudget.com/help/budgeting-with-goodbudget/how-can-i-select-a-currency/';

export const trackyVsGoodbudgetArticleItFaq: Array<FaqItem> = [
  {
    q: 'Goodbudget è gratuito?',
    a: 'Goodbudget ha un piano Free a 0 $ con alcuni limiti: 10 buste regolari, 10 buste aggiuntive (More Envelopes), 1 conto, 2 dispositivi mobili, 1 anno di storico, monitoraggio dei debiti e supporto della community. Goodbudget Premium costa 10 $/mese o 80 $/anno, rende illimitati conti, buste regolari e buste aggiuntive, consente fino a 5 dispositivi mobili e 7 anni di storico, e aggiunge la sincronizzazione bancaria automatica per le banche statunitensi e il supporto via email. Tracky costa 0 € oggi sia sull’app ospitata sia in self-hosting MIT, senza checkout.',
  },
  {
    q: 'Goodbudget ha app mobile?',
    a: 'Sì. Goodbudget offre app native per iPhone e Android che sincronizzano il budget familiare tra telefoni e web. Tracky è invece solo un’app web, accessibile da telefono tramite browser.',
  },
  {
    q: 'Goodbudget si sincronizza con le banche europee?',
    a: 'No. La sincronizzazione bancaria automatica di Goodbudget usa Plaid sul piano Premium ed è disponibile solo per banche negli Stati Uniti. L’importazione manuale di file QFX, OFX e CSV resta comunque disponibile ovunque. Tracky supporta la sincronizzazione bancaria europea PSD2 tramite Enable Banking solo su un’istanza self-hosted configurata con le tue credenziali, mentre conti manuali e import CSV funzionano ovunque.',
  },
  {
    q: 'Posso installare Goodbudget in self-hosting?',
    a: 'Goodbudget è un servizio ospitato: il suo sito e il centro assistenza descrivono l’app web e le app mobile, non una versione self-hosted. Tracky è distribuito con licenza MIT e può essere installato in self-hosting con Docker Compose, anche se l’accesso si appoggia comunque al servizio esterno WorkOS AuthKit.',
  },
  {
    q: 'Posso passare da Goodbudget a Tracky?',
    a: 'Tracky non dispone di un importatore dedicato per Goodbudget. Esporta lo storico dei movimenti da Goodbudget in CSV, poi in Tracky seleziona il conto manuale di destinazione, mappa le colonne e controlla l’anteprima Valida / Duplicata / Errore prima di salvare. Trovi tutti i passaggi nella guida all’importazione CSV.',
    aNode: (
      <>
        Tracky non dispone di un importatore dedicato per Goodbudget. Esporta lo storico dei movimenti da Goodbudget in
        CSV, poi in Tracky seleziona il conto manuale di destinazione, mappa le colonne e controlla l’anteprima{' '}
        <em>Valida / Duplicata / Errore</em> prima di salvare. Trovi tutti i passaggi nella{' '}
        <a href={CSV_ARTICLE_URL}>guida all’importazione CSV</a>.
      </>
    ),
  },
];

export const Route = createFileRoute('/it/blog/tracky-vs-goodbudget')({
  loader: loadMarketingAuth,
  head: () => {
    const description =
      'Guida del maintainer di Tracky a confronto con Goodbudget: budget a buste, prezzi, banche, app mobile, condivisione, flusso di cassa e self-hosting.';
    const url = `${SITE_ORIGIN}${ARTICLE_PATH}`;
    const image = ogImageFor('blog-tracky-vs-goodbudget');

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
          dateModified: MODIFIED_DATE,
          inLanguage: 'it',
        }),
        faqJsonLd(trackyVsGoodbudgetArticleItFaq.map((entry) => ({ question: entry.q, answer: entry.a }))),
        breadcrumbJsonLd([
          { name: 'Home', path: '/it/' },
          { name: 'Blog', path: '/it/blog' },
          { name: ARTICLE_TITLE, path: ARTICLE_PATH },
        ]),
      ],
    });
  },
  component: TrackyVsGoodbudgetIt,
});

function TrackyVsGoodbudgetIt() {
  const auth = Route.useLoaderData();
  return <TrackyVsGoodbudgetItView auth={auth} />;
}

export function TrackyVsGoodbudgetItView({ auth }: { auth: MarketingAuth }) {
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
                <Chip tone="sage">Confronto</Chip>
                <Chip tone="cobalt">Budget a buste</Chip>
                <time className="mka-stamp" dateTime={PUBLISH_DATE}>
                  29 dic 2026
                </time>
              </ChipRow>

              <h1 className="mka-hero-headline">
                Tracky vs Goodbudget: <span className="mka-accent-ink">quale scegliere?</span>
              </h1>

              <p className="mka-hero-dek">
                Entrambe le app partono dall’idea delle buste: Goodbudget le chiama buste, mentre il Piano zero-based di
                Tracky usa i bucket. Si differenziano però nettamente su app mobile, condivisione in famiglia,
                collegamenti bancari, previsione del flusso di cassa e self-hosting.
              </p>

              <aside aria-label="Collegamenti rapidi" className="mka-hero-actions">
                <a className="mka-btn-primary mka-btn-primary--lg" href={PLAN_DEMO_URL}>
                  Prova la demo del Piano →
                </a>
                <a className="mka-btn-secondary" href={CASH_FLOW_DEMO_URL}>
                  Prova la demo del Flusso di cassa →
                </a>
              </aside>
            </div>
          </div>
        </header>

        {/* 1. INTRO & SHORT VERDICT */}
        <Section id="start-here" tone="parchment">
          <SectionHead
            kicker="Per iniziare"
            title="Premessa, verdetto rapido e fonti"
            subtitle="Due strumenti ispirati al metodo delle buste, costruiti attorno a priorità diverse."
          />

          <div className="mka-b1-prose">
            <p>
              Sono il maintainer di Tracky. Sia Goodbudget sia Tracky si basano sulla stessa abitudine di fondo:
              accantonare il denaro in buste — o bucket, nel Piano zero-based di Tracky — prima di spenderlo. Ho
              scritto questa guida per offrire un confronto onesto, senza fingere che Tracky superi Goodbudget in ogni
              aspetto.
            </p>
            <p>
              <strong>In sintesi:</strong> Goodbudget è la scelta migliore se cerchi app native per iPhone e Android,
              vuoi condividere il budget familiare con il partner sul suo telefono o preferisci un’app a buste ospitata
              semplice con un piano gratuito. Tracky è adatto se vuoi un Piano zero-based che puoi ispezionare e
              installare in self-hosting con licenza MIT, una previsione datata del flusso di cassa, la sincronizzazione
              bancaria europea PSD2 sulla tua istanza o la possibilità di provare lo strumento con demo senza
              registrazione.
            </p>
            <p>
              Tutte le informazioni su Goodbudget riportate in questo articolo provengono dal sito ufficiale e dal centro
              assistenza di Goodbudget, verificati il <strong>29 dicembre 2026</strong>.
            </p>
          </div>
        </Section>

        {/* 2, 3, 4, 5. METHOD, PRICE, IMPORTS & BANK SYNC, LOOKING AHEAD */}
        <Section id="method-price-and-workflow">
          <SectionHead
            kicker="Flusso quotidiano"
            title="Metodo di budget, prezzi, sincronizzazione bancaria e sguardo al futuro"
            subtitle="Radici comuni nel budget a buste, risposte diverse su abbonamenti, banche e scadenze datate."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="01" title="Metodo di budget">
              <p>
                <strong>Goodbudget</strong> si fonda direttamente sul sistema del budget a buste: crei buste per le tue
                categorie di spesa e vi accantoni il denaro in anticipo. Accanto alle buste regolari mette a
                disposizione <em>Annual Envelopes</em> (annuali, con importo e scadenza) e <em>Goal Envelopes</em>{' '}
                (obiettivi una tantum, con importo e scadenza) per risparmiare in vista di spese grandi o irregolari.
              </p>
              <p>
                <strong>Tracky</strong> applica il <a href={ZERO_BASED_GUIDE_URL}>budget a base zero</a> nella griglia
                del <a href={ZERO_BASED_PLAN_URL}>Piano</a>. Ogni bucket mostra <em>Assegnato</em>, <em>Attività</em> e{' '}
                <em>Disponibile</em>. Alimenti i bucket a partire dalla liquidità osservata finché <em>Da assegnare</em>{' '}
                arriva a zero, e ogni saldo <em>Disponibile</em> positivo si riporta automaticamente al mese successivo.
                I bucket supportano target a cadenza <em>Settimanale</em>, <em>Mensile</em>, <em>Annuale</em> e{' '}
                <em>Personalizzata</em>, mentre l’<em>Assegnazione automatica</em> offre sei strategie —{' '}
                <em>Sotto-finanziato</em>, <em>Assegnato il mese scorso</em>, <em>Speso il mese scorso</em>,{' '}
                <em>Media assegnata</em>, <em>Azzera assegnato</em> e <em>Azzera disponibile</em> — mostrando sempre
                un’anteprima completa prima della conferma.
              </p>
              <p>
                I due metodi sono parenti stretti. Nessuno dei due è superiore in assoluto: la scelta dipende dal fatto
                che tu preferisca l’impostazione classica a buste di Goodbudget oppure la griglia zero-based con target
                di Tracky.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="02" title="Prezzi">
              <p>
                <strong>Goodbudget</strong> offre un piano Free a <strong>0 $</strong> che include 10 buste regolari, 10
                buste aggiuntive (per risparmi e obiettivi), 1 conto, 2 dispositivi mobili, 1 anno di storico,
                monitoraggio dei debiti e supporto della community. Per una gestione essenziale, il piano gratuito di
                Goodbudget è concretamente utile.
              </p>
              <p>
                <strong>Goodbudget Premium</strong> costa <strong>10 $/mese</strong> oppure <strong>80 $/anno</strong>.
                È il percorso a pagamento per avere la sincronizzazione bancaria automatica (solo banche statunitensi),
                buste regolari e aggiuntive illimitate, conti illimitati, fino a 5 dispositivi mobili, 7 anni di
                storico, monitoraggio dei debiti e supporto via email.
              </p>
              <p>
                <strong>Tracky</strong> costa <strong>0 € oggi</strong> sia sull’app ospitata su trytracky.app sia in
                self-hosting con licenza MIT, senza carta né checkout (vedi <a href={PRICING_URL}>Prezzi</a>). Nel
                codice è riservato un piano Pro (pensato per una soglia giornaliera più alta dell’Analyst AI, più Piani
                e scenari di previsione pluriennali), ma oggi non è in vendita.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="03" title="Inserire i movimenti e sincronizzazione bancaria">
              <p>
                <strong>Goodbudget</strong> permette di importare manualmente file <strong>QFX</strong> (Quicken),{' '}
                <strong>OFX</strong> (MS Money) e <strong>CSV</strong> (indicato per utenti esperti) su conti Checking,
                Savings, Cash e Credit Card. Durante l’importazione puoi creare nuovi movimenti o abbinarli a quelli già
                presenti, con una revisione a colori: verde per corrispondenza esatta, giallo per corrispondenza
                probabile e grigio per righe senza corrispondenza. Sul piano Premium, la sincronizzazione bancaria
                automatica passa da <strong>Plaid</strong> ed è disponibile{' '}
                <strong>solo per banche negli Stati Uniti</strong> (conti correnti, risparmio e carte di credito; sono
                esclusi investimenti, criptovalute e debiti/prestiti), con i nuovi movimenti che compaiono di solito
                dopo 1–3 giorni dall’acquisto.
              </p>
              <p>
                <strong>Tracky</strong> integra l’<a href={CSV_ARTICLE_URL}>importazione CSV nel browser</a>: il file
                viene elaborato localmente con mappatura guidata delle colonne e anteprima{' '}
                <em>Valida / Duplicata / Errore</em> prima del salvataggio, con rilevamento duplicati e lotti
                annullabili. La sincronizzazione bancaria europea PSD2 tramite{' '}
                <a href={BANK_CONNECTIONS_URL}>Enable Banking</a> è disattivata sull’app ospitata e funziona solo su
                un’istanza self-hosted configurata con il tuo app ID Enable Banking, la tua chiave privata PEM e un
                callback HTTPS.
              </p>
              <p>
                Per valutare in modo equilibrato: per chi usa banche statunitensi e vuole una sincronizzazione
                automatica ospitata senza gestire un server, Goodbudget Premium la offre subito. Per le banche europee
                la sincronizzazione automatica di Goodbudget non è disponibile, mentre Tracky offre PSD2 solo in
                self-hosting.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="04" title="Guardare avanti">
              <p>
                <strong>Goodbudget</strong> include i movimenti programmati (che vengono registrati tra la mezzanotte e
                le 3 del mattino nell’orario locale) e le buste Annual e Goal con importo e data di scadenza per
                preparare spese future.
              </p>
              <p>
                <strong>Tracky</strong> affianca al Piano un{' '}
                <a href={CASH_FLOW_URL}>calendario del Flusso di cassa</a> datato e il dato{' '}
                <em>Disponibile dopo le spese</em> in dashboard. Stipendi, bollette pianificate, abbonamenti attivi,
                rate ed estratti conto delle carte vengono ordinati per data e confrontati con la liquidità registrata
                per individuare in anticipo una settimana con poca liquidità. Resta sempre una stima di pianificazione
                basata sulle voci registrate,
                mai una garanzia. Puoi provarlo senza account nella{' '}
                <a href={CASH_FLOW_DEMO_URL}>demo del Flusso di cassa</a>.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 6, 7, 8. DEBT, PHONES & SHARING & CURRENCIES, HOSTING & DATA */}
        <Section id="debt-devices-and-ownership" tone="parchment">
          <SectionHead
            kicker="Uso quotidiano e controllo"
            title="Debiti, telefoni, condivisione familiare, valute e hosting"
            subtitle="Dove app mobile, accesso condiviso e self-hosting distinguono i due strumenti."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="05" title="Debiti">
              <p>
                <strong>Goodbudget</strong> mette a disposizione i <em>Debt Accounts</em> sul web per seguire
                l’avanzamento del rimborso — sono gratuiti e senza limite al numero di debiti tracciabili — oltre a
                guide dedicate nel centro assistenza su come gestire i pagamenti con carta di credito.
              </p>
              <p>
                <strong>Tracky</strong> gestisce linee di credito, estratti conto delle carte (con bucket dedicati al
                pagamento carta nel Piano), piani a rate, prestiti e mutui con saldo residuo, tasso di interesse e data
                di estinzione contrattuale o stimata. Entrambi offrono un modo ordinato per tenere i debiti accanto alle
                spese correnti.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="06" title="Telefoni, condivisione e valute">
              <p>
                <strong>Goodbudget vince nettamente su mobile e condivisione familiare.</strong> Dispone di app native
                per iPhone e Android sincronizzate tra telefoni e web. Puoi condividere il budget domestico con un
                partner che accede usando lo stesso nome utente o indirizzo email e la stessa password della famiglia.
                Il piano Free consente la condivisione su un massimo di due dispositivi mobili, mentre Premium arriva
                fino a cinque (l’accesso via web non incide sul limite di dispositivi).
              </p>
              <p>
                <strong>Tracky</strong> è solo un’app web (usabile da smartphone tramite browser) ed è oggi uno{' '}
                <a href={FOR_COUPLES_URL}>spazio di lavoro monoutente</a>, senza login multi-utente separati.
              </p>
              <p>
                <strong>Valute:</strong> Goodbudget è neutrale rispetto alla valuta (nessun simbolo valutario), è
                progettato per tracciare una sola valuta alla volta e non esegue conversioni con tassi di cambio in
                tempo reale. Tracky usa una sola valuta per Piano: i totali in valute diverse restano separati in
                dashboard e nei Report e non vengono mai convertiti silenziosamente. Nessuno dei due strumenti punta al
                consolidamento automatico multi-valuta.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="07" title="Hosting, codice sorgente e dati">
              <p>
                <strong>Goodbudget</strong> è un servizio ospitato gestito da Dayspring Technologies, Inc.; il sito e il
                centro assistenza descrivono l’app web e le app mobile, non una versione self-hosted. Lo storico dei
                movimenti si può esportare in CSV tramite il comando <em>Export CSV</em> sopra l’elenco delle
                transazioni.
              </p>
              <p>
                <strong>Tracky</strong> è <a href={OPEN_SOURCE_URL}>open source con licenza MIT</a> e si può installare
                in self-hosting con <a href={DOCKER_GUIDE_URL}>Docker Compose</a> e backend Convex self-hosted su volume
                SQLite. Un limite da dichiarare con chiarezza: anche in self-hosting l’accesso usa il servizio esterno
                WorkOS AuthKit. Nella build self-hosted la telemetria di prodotto è disattivata. Dalle Impostazioni puoi
                scaricare un’esportazione JSON versione 3 dei tuoi dati, mentre i Report esportano totali CSV aggregati
                per valuta.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 9 & 10. WHERE EACH IS STRONGER / FITS */}
        <Section id="tradeoffs">
          <SectionHead
            kicker="Compromessi reali"
            title="Dove Goodbudget è più forte e quando Tracky può fare al caso tuo"
            subtitle="Punti di forza dichiarati con chiarezza da entrambe le parti."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="08" title="Dove Goodbudget è più forte">
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>App native per iPhone e Android:</strong> app mobile dedicate e sincronizzate tra telefoni e
                  web.
                </li>
                <li>
                  <strong>Condivisione del budget familiare sui telefoni dei partner:</strong> sincronizza un unico
                  budget domestico su un massimo di due dispositivi mobili nel piano Free e fino a cinque in Premium.
                </li>
                <li>
                  <strong>Piano gratuito per gestioni essenziali e supporto ospitato:</strong> un servizio ospitato con
                  centro assistenza, forum della community e supporto via email su Premium.
                </li>
                <li>
                  <strong>Sincronizzazione bancaria ospitata per banche USA su Premium:</strong> collega conti correnti,
                  risparmio e carte di credito via Plaid senza self-hosting.
                </li>
                <li>
                  <strong>Importazione QFX e OFX oltre al CSV:</strong> importazione manuale di file bancari con
                  abbinamento esatto o probabile dei movimenti.
                </li>
                <li>
                  <strong>Debt Accounts per seguire il rimborso dei debiti:</strong> gratuiti e senza limite al numero di
                  debiti gestibili.
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="09" title="Quando Tracky può fare al caso tuo">
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Open source MIT e self-hosting:</strong> puoi leggere il codice o eseguirlo sul tuo server con
                  Docker Compose.
                </li>
                <li>
                  <strong>Piano zero-based:</strong> <em>Da assegnare</em>, target per bucket e{' '}
                  <em>Assegnazione automatica</em> con anteprima su sei strategie.
                </li>
                <li>
                  <strong>Previsione datata del Flusso di cassa e Disponibile dopo le spese:</strong> stipendi,
                  bollette, abbonamenti, rate ed estratti conto ordinati per data e confrontati con la liquidità
                  registrata.
                </li>
                <li>
                  <strong>Sincronizzazione PSD2 via Enable Banking sulla tua istanza:</strong> usi le tue credenziali
                  Enable Banking in self-hosting.
                </li>
                <li>
                  <strong>Importazione CSV nel browser con rilevamento duplicati:</strong> mappatura colonne locale,
                  anteprima di validazione e lotti annullabili.
                </li>
                <li>
                  <strong>Server MCP (v0.6.0):</strong> <a href={MCP_ARTICLE_URL}>collega un assistente AI</a> via
                  OAuth 2.1 con livelli di permesso per singolo assistente.
                </li>
                <li>
                  <strong>Bilingue EN/IT:</strong> interfaccia e documentazione utente curate sia in italiano sia in
                  inglese.
                </li>
                <li>
                  <strong>Demo senza registrazione:</strong> esplora la <a href={DEMO_URL}>dashboard</a>, il{' '}
                  <a href={PLAN_DEMO_URL}>Piano</a> e il <a href={CASH_FLOW_DEMO_URL}>Flusso di cassa</a> con dati finti
                  in euro prima di creare un account.
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 11. WHO SHOULD CHOOSE WHICH */}
        <Section id="which-should-you-choose" tone="parchment">
          <SectionHead
            kicker="Guida alla scelta"
            title="Chi dovrebbe scegliere l’uno o l’altro?"
            subtitle="Allinea lo strumento ai dispositivi, all’area bancaria e al modello di controllo che ti servono davvero."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="10" title="Scegli Goodbudget se…">
              <ul className="mka-b1-plain-list">
                <li>
                  Vuoi app native per iPhone e Android per registrare le spese e controllare le buste in mobilità.
                </li>
                <li>
                  Condividi il budget familiare con un partner su telefoni diversi e vuoi entrambi i dispositivi
                  sincronizzati.
                </li>
                <li>
                  Hai banche negli Stati Uniti e desideri la sincronizzazione automatica ospitata su Premium senza
                  gestire un server, oppure importi file QFX/OFX.
                </li>
                <li>
                  Ti bastano i limiti del piano Free di Goodbudget (10 buste regolari, 10 aggiuntive, 1 conto) oppure
                  preferisci l’abbonamento Premium a 10 $/mese o 80 $/anno.
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="11" title="Scegli Tracky se…">
              <ul className="mka-b1-plain-list">
                <li>
                  Cerchi un Piano zero-based con licenza MIT, <em>Da assegnare</em>, target e{' '}
                  <em>Assegnazione automatica</em> con anteprima.
                </li>
                <li>
                  Vuoi un calendario datato del Flusso di cassa e la stima <em>Disponibile dopo le spese</em> accanto al
                  budget.
                </li>
                <li>
                  Vuoi fare self-hosting con Docker Compose (inclusa la sincronizzazione bancaria europea PSD2 via
                  Enable Banking con le tue chiavi) oppure usare un’app web ospitata che oggi costa 0 €.
                </li>
                <li>
                  Preferisci prodotto e guide bilingue EN/IT o un server MCP per collegare un assistente AI.
                </li>
              </ul>
            </B1ArticleEntry>

            <div className="mka-b1-prose">
              <p>
                <strong>Se usi già Goodbudget e funziona per te, tienilo.</strong> Un budget che aggiorni ogni settimana
                vale più di una migrazione fatta solo per inseguire una funzione in più.
              </p>
              <p>
                Se vuoi provare Tracky prima di registrarti, apri la <a href={DEMO_URL}>demo della dashboard</a>, la{' '}
                <a href={PLAN_DEMO_URL}>demo del Piano</a> o la{' '}
                <a href={CASH_FLOW_DEMO_URL}>demo del Flusso di cassa</a> (dati finti in euro, senza registrazione). Se
                in futuro vorrai spostare i movimenti da Goodbudget a Tracky, non esiste un importatore dedicato:
                esporta lo storico dei movimenti da Goodbudget in CSV, poi in Tracky seleziona il conto manuale di
                destinazione, mappa le colonne e controlla l’anteprima <em>Valida / Duplicata / Errore</em> prima di
                salvare (vedi la <a href={CSV_ARTICLE_URL}>guida all’importazione CSV</a>).
              </p>
            </div>
          </div>
        </Section>

        {/* 12. FAQ */}
        <Section id="faq">
          <SectionHead
            kicker="FAQ"
            title="Domande frequenti prima di scegliere"
            subtitle="Risposte dirette su prezzi, app mobile, banche europee, self-hosting e migrazione dei dati."
          />
          <B1ArticleFaqList items={trackyVsGoodbudgetArticleItFaq} />
        </Section>

        {/* 13. SOURCES */}
        <Section id="sources" tone="parchment">
          <SectionHead kicker="Documentazione" title="Fonti" subtitle="Verifica del 29 dicembre 2026" />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="G" title="Sito ufficiale e centro assistenza di Goodbudget">
              <ul className="mka-b1-plain-list">
                <li>
                  <a href={GOODBUDGET_HOME_URL} target="_blank" rel="noopener noreferrer">
                    Home di Goodbudget ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_SIGNUP_URL} target="_blank" rel="noopener noreferrer">
                    Prezzi e registrazione di Goodbudget (piani Free e Premium) ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_WHAT_YOU_GET_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget — What You Get ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_IMPORT_URL} target="_blank" rel="noopener noreferrer">
                    Importazione manuale su Goodbudget (QFX, OFX, CSV, colori di abbinamento) ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_BANK_SYNC_URL} target="_blank" rel="noopener noreferrer">
                    Sincronizzazione bancaria automatica di Goodbudget ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_WHICH_BANKS_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget — Quali banche si possono collegare (Plaid, solo USA) ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_SHARE_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget — Condividere il budget con il partner ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_MOBILE_URL} target="_blank" rel="noopener noreferrer">
                    App mobile e limiti dispositivi di Goodbudget ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_GOALS_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget — Goal e Annual Envelopes ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_SCHEDULED_URL} target="_blank" rel="noopener noreferrer">
                    Finestra di pubblicazione dei movimenti programmati su Goodbudget ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_DEBT_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget — Iniziare con i Debt Accounts ↗
                  </a>
                </li>
                <li>
                  <a href={GOODBUDGET_CURRENCY_URL} target="_blank" rel="noopener noreferrer">
                    Goodbudget — Come selezionare una valuta ↗
                  </a>
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="T" title="Documentazione e pagine di Tracky">
              <ul className="mka-b1-plain-list">
                <li>
                  <a href={PRICING_URL}>Prezzi di Tracky (0 € oggi, piano Pro riservato)</a>
                </li>
                <li>
                  <a href={OPEN_SOURCE_URL}>Tracky open source e licenza MIT</a>
                </li>
                <li>
                  <a href={CASH_FLOW_URL}>Calendario del Flusso di cassa e Disponibile dopo le spese</a>
                </li>
                <li>
                  <a href={ZERO_BASED_PLAN_URL}>Piano zero-based, target e Assegnazione automatica</a>
                </li>
                <li>
                  <a href={BANK_CONNECTIONS_URL}>Collegamento bancario (Enable Banking in self-hosting)</a>
                </li>
                <li>
                  <a href={ZERO_BASED_GUIDE_URL}>Guida al budget zero-based</a>
                </li>
                <li>
                  <a href={FOR_COUPLES_URL}>Per coppie e famiglie (spazio di lavoro monoutente)</a>
                </li>
                <li>
                  <a href={DOCKER_GUIDE_URL}>Self-hosting di Tracky con Docker: guida passo passo</a>
                </li>
                <li>
                  <a href={VS_YNAB_ARTICLE_URL}>Tracky vs YNAB: quale scegliere?</a>
                </li>
                <li>
                  <a href={VS_ACTUAL_ARTICLE_URL}>Tracky vs Actual Budget: quale scegliere?</a>
                </li>
                <li>
                  <a href={VS_FIREFLY_ARTICLE_URL}>Tracky vs Firefly III: quale scegliere?</a>
                </li>
                <li>
                  <a href={CSV_ARTICLE_URL}>Importare CSV bancari in Tracky senza duplicati né errori negli importi</a>
                </li>
                <li>
                  <a href={MCP_ARTICLE_URL}>Collega il tuo assistente AI a Tracky con MCP (v0.6.0)</a>
                </li>
                <li>
                  <a href={DEMO_URL}>Demo della dashboard (dati finti in euro, senza registrazione)</a>
                </li>
                <li>
                  <a href={PLAN_DEMO_URL}>Demo interattiva del Piano (dati finti in euro, senza registrazione)</a>
                </li>
                <li>
                  <a href={CASH_FLOW_DEMO_URL}>Demo del Flusso di cassa (dati finti in euro, senza registrazione)</a>
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>
      </article>

      {/* OUTSIDE <article>: RELATED + FINAL CTA */}
      <RelatedLinksSection
        kicker="Continua a leggere"
        title="Prova le demo, confronta le altre alternative o leggi la guida al self-hosting."
        items={[
          {
            kicker: 'Demo',
            title: 'Prova la demo interattiva del Piano',
            description:
              'Modifica bucket zero-based e Da assegnare nel browser con dati finti in euro, senza registrazione.',
            href: '/it/demo/piano',
            ctaLabel: 'Apri la demo del Piano →',
          },
          {
            kicker: 'Demo',
            title: 'Prova la demo del Flusso di cassa',
            description:
              'Esplora stipendi, bollette, abbonamenti datati e Disponibile dopo le spese con dati finti in euro.',
            href: '/it/demo/flusso-di-cassa',
            ctaLabel: 'Apri la demo del Flusso di cassa →',
          },
          {
            kicker: 'Articolo',
            title: 'Tracky vs YNAB: quale scegliere?',
            description: 'Confronto su budget a base zero, spese annuali, flusso di cassa, banche, prezzi e possesso dei dati.',
            href: '/it/blog/tracky-vs-ynab',
            ctaLabel: "Leggi l'articolo →",
          },
          {
            kicker: 'Articolo',
            title: 'Tracky vs Actual Budget: quale scegliere?',
            description:
              'Due budget planner zero-based con licenza MIT a confronto su flusso quotidiano, desktop e self-hosting.',
            href: '/it/blog/tracky-vs-actual-budget',
            ctaLabel: "Leggi l'articolo →",
          },
          {
            kicker: 'Articolo',
            title: 'Tracky vs Firefly III: quale scegliere?',
            description:
              'Budget a base zero e Flusso di cassa a confronto con partita doppia, multi-valuta e self-hosting di Firefly III.',
            href: '/it/blog/tracky-vs-firefly-iii',
            ctaLabel: "Leggi l'articolo →",
          },
          {
            kicker: 'Guida',
            title: 'Importare CSV bancari senza duplicati',
            description: 'Parsing CSV locale nel browser, decimali europei, deduplica SHA-256 e annullamento protetto.',
            href: '/it/blog/import-bank-csv-without-duplicates',
            ctaLabel: 'Leggi la guida CSV →',
          },
          {
            kicker: 'Rilascio',
            title: 'Collega il tuo assistente AI con MCP (v0.6.0)',
            description: 'OAuth 2.1 con WorkOS, 12 tool e tre livelli di permesso per singolo assistente.',
            href: '/it/blog/connect-ai-assistant-mcp',
            ctaLabel: "Leggi l'articolo MCP →",
          },
          {
            kicker: 'Guida',
            title: 'Self-hosting di Tracky con Docker',
            description: 'Comandi Docker Compose, configurazione WorkOS, backup e flag di telemetria.',
            href: '/it/blog/self-hosting-tracky-docker',
            ctaLabel: 'Leggi la guida Docker →',
          },
          {
            kicker: 'Progetto',
            title: 'Tracky open source',
            description: 'Licenza MIT, struttura del repository e confini del self-hosting con Docker.',
            href: '/it/open-source',
            ctaLabel: 'Leggi Open Source →',
          },
        ]}
      />

      <FinalCta
        headline="Prova la demo interattiva del Piano o inizia gratis."
        meta="Demo senza registrazione con dati finti in euro · App ospitata €0 · Self-host Docker MIT"
        primaryCta={<AuthCta auth={auth} locale="it" ctaLocation="marketing" variant="marigold" />}
        secondaryCta={
          <a className="mka-btn-outline-light" href="/it/demo/piano">
            Prova la demo del Piano →
          </a>
        }
      />
    </AtelierSite>
  );
}
