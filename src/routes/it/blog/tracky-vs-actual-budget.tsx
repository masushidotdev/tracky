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
  B1Figure,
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

const PUBLISH_DATE = '2026-12-01';
const MODIFIED_DATE = '2026-12-03';
const ARTICLE_PATH = '/it/blog/tracky-vs-actual-budget';
const ARTICLE_TITLE = 'Tracky vs Actual Budget: quale scegliere?';
const BLOG_IMAGE_BASE = `${SITE_ORIGIN}/blog/tracky-vs-actual-budget`;

const VS_ACTUAL_URL = `${SITE_ORIGIN}/it/vs-actual-budget`;
const DOCKER_GUIDE_URL = `${SITE_ORIGIN}/it/blog/self-hosting-tracky-docker`;
const BANK_CONNECTIONS_URL = `${SITE_ORIGIN}/it/funzioni/collegamento-bancario`;
const CASH_FLOW_URL = `${SITE_ORIGIN}/it/funzioni/flusso-di-cassa`;
const OPEN_SOURCE_URL = `${SITE_ORIGIN}/it/open-source`;

export const trackyVsActualBudgetArticleItFaq: Array<FaqItem> = [
  {
    q: 'Posso provare Tracky senza fare self-hosting?',
    a: 'Sì. L’app ospitata a 0 € include Piano, importazione CSV nel browser, Flusso di cassa e Report, senza carta di credito né checkout. Il collegamento bancario e Analyst AI sono disattivati sull’app ospitata e richiedono un’istanza self-hosted configurata.',
  },
  {
    q: 'Posso usare Actual Budget senza un server?',
    a: 'Sì. Le app desktop di Actual Budget per Windows, Mac e Linux gestiscono offline il budget di base, le scadenze, l’importazione di file e i report senza bisogno di un server. Il server è opzionale e aggiunge sincronizzazione tra dispositivi, collegamento bancario, API pubblica e accesso da browser o mobile.',
  },
  {
    q: 'Ho conti in Europa: quali collegamenti bancari posso usare?',
    a: 'Actual Budget documenta Enable Banking per le banche europee (oltre a GoCardless BankAccountData, che non accetta più nuovi account) tramite actual-server. Tracky documenta solo Enable Banking, su un’istanza self-hosted con il tuo app ID, chiave PEM e callback HTTPS. In entrambi i casi servono credenziali proprie del provider.',
  },
  {
    q: 'Tracky è del tutto self-hosted e offline?',
    a: 'No. Docker Compose esegue l’app e il backend Convex sulla tua macchina e la build self-hosted disattiva la telemetria di prodotto, ma l’accesso utilizza comunque WorkOS AuthKit, che resta un servizio esterno.',
  },
];

export const Route = createFileRoute('/it/blog/tracky-vs-actual-budget')({
  loader: loadMarketingAuth,
  head: () => {
    const description =
      'Guida pratica del maintainer di Tracky su Actual Budget e Tracky: budget quotidiano, uso offline su desktop, import, collegamenti bancari e Flusso di cassa.';
    const url = `${SITE_ORIGIN}${ARTICLE_PATH}`;
    const image = ogImageFor('blog-tracky-vs-actual-budget');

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
        faqJsonLd(trackyVsActualBudgetArticleItFaq.map((entry) => ({ question: entry.q, answer: entry.a }))),
        breadcrumbJsonLd([
          { name: 'Home', path: '/it/' },
          { name: 'Blog', path: '/it/blog' },
          { name: ARTICLE_TITLE, path: ARTICLE_PATH },
        ]),
      ],
    });
  },
  component: TrackyVsActualBudgetIt,
});

function TrackyVsActualBudgetIt() {
  const auth = Route.useLoaderData();
  return <TrackyVsActualBudgetItView auth={auth} />;
}

export function TrackyVsActualBudgetItView({ auth }: { auth: MarketingAuth }) {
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
                <Chip tone="cobalt">Open source</Chip>
                <Chip tone="marigold">MIT</Chip>
                <time className="mka-stamp" dateTime={PUBLISH_DATE}>
                  1 dic 2026
                </time>
              </ChipRow>

              <h1 className="mka-hero-headline">
                Tracky vs Actual Budget: <span className="mka-accent-ink">quale scegliere?</span>
              </h1>

              <p className="mka-hero-dek">
                Sono entrambi strumenti open source con licenza MIT per il budget a buste a base zero. Questa guida
                esamina l’uso quotidiano per aiutarti a scegliere — oppure puoi consultare la{' '}
                <a href={VS_ACTUAL_URL}>pagina di confronto rapido</a> se ti serve solo la tabella riassuntiva.
              </p>

              <aside aria-label="Collegamenti al confronto" className="mka-hero-actions">
                <a className="mka-btn-primary mka-btn-primary--lg" href={VS_ACTUAL_URL}>
                  Vedi la tabella di confronto →
                </a>
                <a className="mka-btn-secondary" href={DOCKER_GUIDE_URL}>
                  Leggi la guida a Docker →
                </a>
              </aside>
            </div>

            <B1Figure
              src={`${BLOG_IMAGE_BASE}/cover.jpg`}
              webpSrc={`${BLOG_IMAGE_BASE}/cover.webp`}
              alt="Illustrazione in carta ritagliata che mette a confronto, separati da VS, un computer desktop rétro circondato da buste di carta a sinistra e un browser web con un calendario e un nastro ondulato a destra."
              caption="Budget a buste local-first su desktop a confronto con un calendario web datato del Flusso di cassa."
              width={1200}
              height={675}
              loading="eager"
              fetchPriority="high"
              style={{ marginTop: '2rem' }}
            />
          </div>
        </header>

        {/* A. START HERE */}
        <Section id="start-here" tone="parchment">
          <SectionHead
            kicker="Per iniziare"
            title="Due strumenti onesti, con architetture diverse"
            subtitle="Perché questa guida affianca la pagina di confronto e da dove provengono i dati."
          />

          <div className="mka-b1-prose">
            <p>
              Se cerchi una sintesi immediata per colonne, trovi tutto nella pagina{' '}
              <a href={VS_ACTUAL_URL}>Tracky vs Actual Budget</a>. Qui scendiamo nel concreto: come si lavora giorno per
              giorno quando assegni la liquidità, importi i movimenti, controlli le scadenze e decidi come ospitare i
              tuoi dati.
            </p>
            <p>
              Una premessa trasparente: sono il maintainer di Tracky. Tutti i fatti su Actual Budget in questo articolo
              provengono dalla sua documentazione ufficiale e dal repository MIT, verificati il{' '}
              <strong>3 dicembre 2026</strong>. Ci sono diversi ambiti in cui Actual Budget è oggi più maturo e
              completo: li elenchiamo con chiarezza, senza aggirarli.
            </p>
          </div>
        </Section>

        {/* B, C, D. DAY-TO-DAY WORKFLOWS */}
        <Section id="daily-workflows">
          <SectionHead
            kicker="Uso quotidiano"
            title="Budget, importazione dello storico e scadenze in arrivo"
            subtitle="Dove i due flussi si somigliano e dove cambiano le abitudini di tutti i giorni."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="01" title="Come gestisci il budget ogni giorno">
              <p>
                <strong>Actual Budget</strong> segue il budget a buste classico. Puoi assegnare solo denaro che hai già
                a disposizione: ogni mese porti a zero l’importo <em>To budget</em> distribuendolo nelle categorie, e i
                fondi non spesi si riportano al mese successivo. Dalla versione 26.12.0 puoi pianificare il budget fino
                a 5 anni in avanti.
              </p>
              <p>
                <strong>Tracky</strong> usa un Piano a base zero alimentato da saldi osservati a una data precisa, fino
                a portare a zero <em>Da assegnare</em>. Ogni bucket mostra <em>Assegnato</em>, <em>Attività</em> e{' '}
                <em>Disponibile</em>. Ogni Piano lavora su una singola valuta, mantenendo separati i saldi senza
                conversioni silenziose, e i plafond delle carte di credito restano fuori dalla liquidità assegnabile.
              </p>
              <p>
                Nessuno dei due metodi è più &ldquo;corretto&rdquo; dell’altro: entrambi ti ancorano alla liquidità
                reale. La differenza emerge nel modo in cui controlli le uscite future e in come scegli di eseguire
                l’applicazione.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="02" title="Portare dentro lo storico dei movimenti">
              <p>
                <strong>Actual Budget</strong> legge file CSV, QIF, OFX, QFX e file CAMT, oltre a includere gli
                strumenti ufficiali per importare da YNAB4 e nYNAB. Se arrivi da anni di archivi o usi una banca che
                esporta estratti conto strutturati, gestisce quei formati in modo nativo.
              </p>
              <p>
                <strong>Tracky</strong> documenta soltanto l’importazione CSV. L’analisi avviene nel browser con
                mappatura guidata delle colonne, un’anteprima delle righe <em>Valide / Duplicate / Con errori</em> prima
                del salvataggio e lo scarto automatico dei duplicati.
              </p>
              <p>
                Qui c’è una distanza concreta: se la tua banca esporta solo OFX, QFX, QIF o file CAMT — oppure vuoi
                importare direttamente un archivio YNAB — Actual Budget evita conversioni manuali che Tracky oggi non
                copre.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="03" title="Capire cosa sta per arrivare">
              <p>
                <strong>Actual Budget</strong> combina scadenze programmate (schedules), report su flusso di cassa e
                patrimonio netto e un motore per creare report personalizzati. Se vuoi costruire grafici e tabelle su
                misura per categoria, beneficiario o conto, il suo sistema di reportistica è molto più flessibile. La
                versione 26.12.0 introduce inoltre opzioni sperimentali per confrontare fino a quattro linee di
                previsione del saldo e inserire prelievi una tantum nel report Monte Carlo.
              </p>
              <p>
                <strong>Tracky</strong> mette gli impegni datati nel{' '}
                <a href={CASH_FLOW_URL}>calendario del Flusso di cassa</a> all’interno dell’app web in italiano e
                inglese. Stipendi, bollette, abbonamenti confermati, rate ed estratti conto delle carte vengono
                confrontati con la liquidità osservata. Il <em>Disponibile dopo le spese</em> e la{' '}
                <em>prima data negativa</em> sono stime calcolate sulle voci registrate. Per l’esportazione, Tracky
                offre report CSV per valuta e backup JSON.
              </p>
              <B1Figure
                src={`${BLOG_IMAGE_BASE}/cash-flow-calendar.jpg`}
                webpSrc={`${BLOG_IMAGE_BASE}/cash-flow-calendar.webp`}
                alt="Illustrazione in carta ritagliata di un calendario su cui una mano posa una busta accanto a una casella blu payday con una moneta euro (€), mentre una linea di saldo in carta sale al giorno di paga e scende con le spese verso una bandierina."
                caption="Illustrazione di come stipendi datati e uscite in arrivo modellano l’andamento del saldo nel corso del mese."
                width={1200}
                height={675}
                loading="lazy"
              />
              <p>
                In pratica la differenza è netta: report e scadenze ti aiutano ad analizzare l’andamento nel tempo,
                mentre un calendario datato risponde a una domanda immediata — se l’ordine delle uscite prima del
                prossimo stipendio rischia di mandarti sotto in un giorno preciso.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* E, F. HOSTING & BANK CONNECTIONS */}
        <Section id="hosting-and-banks" tone="parchment">
          <SectionHead
            kicker="Hosting e banche"
            title="Come si installa e fin dove arriva la sincronizzazione bancaria"
            subtitle="App desktop local-first con server opzionale contro app web con Docker Compose e WorkOS."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="04" title="Come lo esegui">
              <p>
                <strong>Actual Budget</strong> è local-first. Le app desktop per Windows, Mac e Linux permettono di fare
                budget, importare file, consultare report e gestire scadenze offline senza alcun server. Il server è
                facoltativo e aggiunge sincronizzazione tra dispositivi, sincronizzazione bancaria, API pubblica e uso
                da browser o mobile come web app. La documentazione ufficiale include immagini Docker per il server di
                sincronizzazione opzionale e cita PikaPods come opzione gestita a pagamento.
              </p>
              <p>
                <strong>Tracky</strong> è un’applicazione web: richiede sempre uno stack server e l’accesso tramite
                WorkOS AuthKit, anche in self-hosting con Docker Compose. Oggi questo significa che il self-hosting di
                Tracky non è al 100% offline né indipendente, perché WorkOS resta un servizio SaaS esterno (con piano
                developer gratuito disponibile). La build self-hosted disattiva la telemetria di prodotto. Per i comandi
                esatti e i limiti, leggi la nostra <a href={DOCKER_GUIDE_URL}>guida al self-hosting con Docker</a>.
              </p>
              <p>
                Se vuoi usare Tracky prima di configurare Docker, l’app ospitata a 0 € include Piano, importazione
                CSV, Flusso di cassa e Report, senza carta di credito né checkout. Il collegamento bancario e Analyst AI
                sono solo per il self-hosting — Analyst richiede configurazione dell’ambiente, una tua chiave di gateway
                AI e approvazione esplicita prima di ogni scrittura.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="05" title="Collegamenti bancari e relativi limiti">
              <p>
                <strong>Actual Budget</strong> copre più provider e aree geografiche: Enable Banking (banche europee),
                SimpleFIN Bridge (Nord America), Akahu (Nuova Zelanda), Pluggy.ai (Brasile) e GoCardless BankAccountData
                (banche europee, non più aperto a nuovi account). Dalla versione 26.12.0 Enable Banking e Akahu sono
                disponibili per tutti senza dover attivare alcuna funzione sperimentale. La sincronizzazione richiede{' '}
                <code>actual-server</code> e le tue credenziali del provider.
              </p>
              <p>
                Actual Budget chiarisce anche un confine importante di sicurezza: la crittografia end-to-end facoltativa
                protegge i dati del budget, mentre le credenziali per la sincronizzazione bancaria restano sul server al
                di fuori di quella protezione.
              </p>
              <p>
                <strong>Tracky</strong> documenta solo <a href={BANK_CONNECTIONS_URL}>Enable Banking</a>, esclusivamente
                su un’istanza self-hosted configurata, con il tuo app ID, la chiave PEM e un indirizzo di callback
                HTTPS.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* G. WHERE ACTUAL BUDGET IS STRONGER */}
        <Section id="where-actual-is-stronger">
          <SectionHead
            kicker="Compromessi reali"
            title="Dove Actual Budget è più forte"
            subtitle="Funzionalità documentate da Actual Budget che oggi Tracky non offre."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="06" title="I vantaggi concreti di Actual Budget oggi">
              <p>
                Se uno dei punti seguenti è essenziale per il tuo modo di lavorare, oggi Actual Budget è la scelta più
                solida:
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Uso desktop local-first e offline:</strong> le app per Windows, Mac e Linux funzionano senza
                  server per budget, importazioni, scadenze e report.
                </li>
                <li>
                  <strong>Più formati di importazione e migrazione YNAB:</strong> file CSV, QIF, OFX, QFX e CAMT, oltre
                  agli importer ufficiali per YNAB4 e nYNAB.
                </li>
                <li>
                  <strong>Copertura bancaria più ampia:</strong> SimpleFIN Bridge, Akahu, Pluggy.ai ed Enable Banking
                  (oltre agli account GoCardless BankAccountData già esistenti).
                </li>
                <li>
                  <strong>Crittografia end-to-end facoltativa:</strong> disponibile per i dati del budget (con le
                  credenziali bancarie conservate separatamente sul server).
                </li>
                <li>
                  <strong>API pubblica, annulla/ripristina e report personalizzati:</strong> accesso programmatico
                  documentato (con chiavi API per singolo budget creabili e revocabili dalle impostazioni di sicurezza
                  dalla 26.12.0), undo/redo e motore per report su misura.
                </li>
              </ul>
              <p>Oggi Tracky non copre questi aspetti.</p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* H. WHICH SHOULD YOU CHOOSE? */}
        <Section id="which-should-you-choose" tone="parchment">
          <SectionHead
            kicker="Guida alla scelta"
            title="Quale scegliere?"
            subtitle="Scegli in base al tuo flusso di lavoro e a come vuoi gestire l’infrastruttura."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="07" title="Scegli Actual Budget se…">
              <ul className="mka-b1-plain-list">
                <li>Cerchi un budget a buste consolidato su desktop che funzioni offline senza server.</li>
                <li>Vuoi la crittografia end-to-end facoltativa per i dati del budget.</li>
                <li>Ti servono importazioni QIF, OFX, QFX o CAMT, oppure gli importer ufficiali YNAB4 / nYNAB.</li>
                <li>
                  Ti serve la sincronizzazione bancaria fuori da Enable Banking / Europa, un’API pubblica, undo/redo o
                  report personalizzati.
                </li>
                <li>
                  Preferisci gestire in Docker solo il server di sincronizzazione opzionale o usare un host come
                  PikaPods.
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="08" title="Scegli Tracky se…">
              <ul className="mka-b1-plain-list">
                <li>Vuoi un’app web bilingue (italiano e inglese) invece di un’impostazione incentrata sul desktop.</li>
                <li>
                  Vuoi un calendario del Flusso di cassa datato che metta stipendi, bollette, abbonamenti, rate ed
                  estratti conto contro la liquidità osservata per stimare Disponibile dopo le spese e prima data
                  negativa.
                </li>
                <li>
                  Ti va bene eseguire uno stack server con accesso WorkOS AuthKit in self-hosting, oppure vuoi prima
                  iniziare sull’app ospitata a 0 €.
                </li>
                <li>
                  L’importazione CSV (o Enable Banking in self-hosting in Europa) copre già il modo in cui ricevi i tuoi
                  movimenti.
                </li>
              </ul>
            </B1ArticleEntry>

            <div className="mka-b1-prose">
              <p>
                È del tutto sensato scegliere Actual Budget per la gestione local-first e non cambiare mai. Entrambi i
                progetti sono open source con licenza MIT: conta scegliere lo strumento che continuerai davvero ad
                aggiornare ogni settimana.
              </p>
            </div>
          </div>
        </Section>

        {/* I. FAQ */}
        <Section id="faq">
          <SectionHead
            kicker="FAQ"
            title="Domande frequenti prima di scegliere"
            subtitle="Risposte dirette su app ospitata, uso offline, banche europee e limiti del self-hosting."
          />
          <B1ArticleFaqList items={trackyVsActualBudgetArticleItFaq} />
        </Section>

        {/* J. SOURCES */}
        <Section id="sources" tone="parchment">
          <SectionHead kicker="Documentazione" title="Fonti" subtitle="Verifica del 3 dicembre 2026" />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="A" title="Documentazione ufficiale di Actual Budget">
              <ul className="mka-b1-plain-list">
                <li>
                  <a href="https://github.com/actualbudget/actual" target="_blank" rel="noopener noreferrer">
                    Repository GitHub e licenza MIT ↗
                  </a>
                </li>
                <li>
                  <a href="https://actualbudget.org/" target="_blank" rel="noopener noreferrer">
                    Panoramica del prodotto e crittografia end-to-end ↗
                  </a>
                </li>
                <li>
                  <a href="https://actualbudget.org/docs/install/" target="_blank" rel="noopener noreferrer">
                    App desktop, server opzionale, Docker e PikaPods ↗
                  </a>
                </li>
                <li>
                  <a href="https://actualbudget.org/docs/budgeting/" target="_blank" rel="noopener noreferrer">
                    Budget a buste ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://actualbudget.org/docs/transactions/importing/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Formati di importazione dei movimenti ↗
                  </a>
                </li>
                <li>
                  <a href="https://actualbudget.org/docs/advanced/bank-sync/" target="_blank" rel="noopener noreferrer">
                    Provider bancari e ambito della crittografia ↗
                  </a>
                </li>
                <li>
                  <a href="https://actualbudget.org/docs/reports/" target="_blank" rel="noopener noreferrer">
                    Flusso di cassa, patrimonio netto e report personalizzati ↗
                  </a>
                </li>
                <li>
                  <a href="https://actualbudget.org/docs/api/" target="_blank" rel="noopener noreferrer">
                    API pubblica e importazione da YNAB ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://actualbudget.org/docs/getting-started/tips-tricks/#undoredo"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Annulla e ripristina (undo/redo) ↗
                  </a>
                </li>
                <li>
                  <a href="https://actualbudget.org/docs/releases/" target="_blank" rel="noopener noreferrer">
                    Note di rilascio (inclusa la 26.12.0) ↗
                  </a>
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="T" title="Documentazione e pagine di Tracky">
              <ul className="mka-b1-plain-list">
                <li>
                  <a href={VS_ACTUAL_URL}>Pagina di confronto Tracky vs Actual Budget</a>
                </li>
                <li>
                  <a href={DOCKER_GUIDE_URL}>Self-hosting di Tracky con Docker: guida passo passo</a>
                </li>
                <li>
                  <a href={BANK_CONNECTIONS_URL}>Collegamento bancario (Enable Banking in self-hosting)</a>
                </li>
                <li>
                  <a href={CASH_FLOW_URL}>Calendario del Flusso di cassa e Disponibile dopo le spese</a>
                </li>
                <li>
                  <a href={OPEN_SOURCE_URL}>Tracky open source e licenza MIT</a>
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>
      </article>

      {/* OUTSIDE <article>: RELATED + FINAL CTA */}
      <RelatedLinksSection
        kicker="Continua a leggere"
        title="Consulta la tabella di confronto o esplora lo stack."
        items={[
          {
            kicker: 'Confronto',
            title: 'Tracky vs Actual Budget (tabella)',
            description: 'Sintesi affiancata su budget, importazioni, collegamento bancario e hosting.',
            href: '/it/vs-actual-budget',
            ctaLabel: 'Vedi il confronto →',
          },
          {
            kicker: 'Articolo',
            title: 'Tracky vs Goodbudget: quale scegliere?',
            description:
              'Confronto su budget a buste, app mobile native, condivisione familiare, banche, flusso di cassa e self-hosting.',
            href: '/it/blog/tracky-vs-goodbudget',
            ctaLabel: "Leggi l'articolo →",
          },
          {
            kicker: 'Articolo',
            title: 'Tracky vs Firefly III: quale scegliere?',
            description:
              'Budget a base zero e Flusso di cassa a confronto con contabilità in partita doppia, multi-valuta e self-hosting di Firefly III.',
            href: '/it/blog/tracky-vs-firefly-iii',
            ctaLabel: "Leggi l'articolo →",
          },
          {
            kicker: 'Articolo',
            title: 'Tracky vs YNAB: quale scegliere?',
            description: 'Confronto su budget a base zero, spese annuali, flusso di cassa, banche, prezzi e possesso dei dati.',
            href: '/it/blog/tracky-vs-ynab',
            ctaLabel: "Leggi l'articolo →",
          },
          {
            kicker: 'Guida',
            title: 'Self-hosting di Tracky con Docker',
            description: 'Comandi Docker Compose, configurazione WorkOS, backup e flag di telemetria.',
            href: '/it/blog/self-hosting-tracky-docker',
            ctaLabel: 'Leggi la guida Docker →',
          },
          {
            kicker: 'Funzione',
            title: 'Calendario del Flusso di cassa',
            description: 'Come scadenze, stipendi ed estratti conto incidono sul Disponibile dopo le spese.',
            href: '/it/funzioni/flusso-di-cassa',
            ctaLabel: 'Scopri il Flusso di cassa →',
          },
          {
            kicker: 'Progetto',
            title: 'Tracky open source',
            description: 'Licenza MIT, struttura del repository e differenze tra app ospitata e self-host.',
            href: '/it/open-source',
            ctaLabel: 'Leggi Open Source →',
          },
        ]}
      />

      <FinalCta
        headline="Inizia gratis o leggi la guida a Docker."
        meta="App ospitata €0 (Piano, import CSV, Flusso di cassa, Report) · Self-host Docker con licenza MIT"
        primaryCta={<AuthCta auth={auth} locale="it" ctaLocation="marketing" variant="marigold" />}
        secondaryCta={
          <a className="mka-btn-outline-light" href="/it/blog/self-hosting-tracky-docker">
            Leggi la guida a Docker →
          </a>
        }
      />
    </AtelierSite>
  );
}
