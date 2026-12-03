import { createFileRoute } from '@tanstack/react-router';

import type { ComparisonRow, FaqItem, MarketingAuth } from '@/components/marketing/atelier';
import {
  AtelierSite,
  AuthCta,
  Breadcrumb,
  Chip,
  ChipRow,
  ComparisonTable,
  FaqSection,
  FinalCta,
  Section,
  SectionHead,
} from '@/components/marketing/atelier';
import { RelatedLinksSection } from '@/components/marketing/atelier/b1-components';
import { loadMarketingAuth } from '@/lib/marketing/auth';
import { SITE_ORIGIN } from '@/lib/marketing/pages';
import { breadcrumbJsonLd, buildMarketingHead, faqJsonLd, ogImageFor, softwareAppJsonLd } from '@/lib/marketing/seo';

export const vsActualBudgetItFaq: Array<FaqItem> = [
  {
    q: 'Posso usare uno dei due strumenti senza server?',
    a: 'Con l’app desktop di Actual Budget puoi gestire il budget, le scadenze, i report e le importazioni da file anche offline, senza un server. Tracky è un’app web e richiede un’infrastruttura server e l’accesso tramite WorkOS AuthKit, anche con Docker Compose.',
  },
  {
    q: 'In quali formati posso importare i movimenti?',
    a: 'Actual Budget supporta CSV, QIF, OFX, QFX e CAMT.053. Tracky documenta l’importazione CSV con associazione delle colonne nel browser, anteprima delle righe valide, duplicate o con errori ed esclusione dei duplicati.',
  },
  {
    q: 'Entrambe le app supportano Enable Banking?',
    a: 'Sì. Actual Budget richiede actual-server e credenziali del provider. Con Tracky servono un’istanza self-hosted, un proprio ID applicazione, una chiave PEM e un indirizzo di callback HTTPS.',
  },
  {
    q: 'La crittografia end-to-end di Actual Budget copre le credenziali bancarie?',
    a: 'Actual Budget offre la crittografia end-to-end facoltativa per i dati del budget. Le credenziali per la sincronizzazione bancaria restano sul server e sono escluse da questa protezione.',
  },
  {
    q: 'Cosa include l’app ospitata di Tracky?',
    a: 'L’app ospitata a 0 € include Piano, importazione CSV, Flusso di cassa e Report. Il collegamento bancario e Analyst AI sono disponibili solo sulle istanze self-hosted configurate per usarli.',
  },
];

const comparisonRows: Array<ComparisonRow> = [
  {
    capability: 'Metodo di budget',
    demo: { text: 'Categorie a buste, riporto mensile e azzeramento dell’importo da assegnare', tone: 'yes' },
    selfHost: { text: 'Piano a base zero alimentato da saldi osservati a una data precisa', tone: 'yes' },
  },
  {
    capability: 'Uso locale e offline',
    demo: { text: 'App desktop con budget, scadenze, importazioni e report senza server', tone: 'yes' },
    selfHost: { text: 'App web con infrastruttura server e accesso tramite WorkOS AuthKit', tone: 'opt' },
  },
  {
    capability: 'Formati dei movimenti',
    demo: { text: 'CSV, QIF, OFX, QFX e CAMT.053', tone: 'yes' },
    selfHost: {
      text: 'CSV con associazione delle colonne nel browser e anteprima delle righe valide, duplicate o con errori',
      tone: 'opt',
    },
  },
  {
    capability: 'Collegamento bancario',
    demo: {
      text: 'Enable Banking, GoCardless BankAccountData, SimpleFIN Bridge, Akahu e Pluggy.ai tramite actual-server',
      tone: 'yes',
    },
    selfHost: { text: 'Solo Enable Banking su un’istanza self-hosted opportunamente configurata', tone: 'opt' },
  },
  {
    capability: 'Flusso di cassa e report',
    demo: {
      text: 'Report sul flusso di cassa e sul patrimonio netto, scadenze e report personalizzabili',
      tone: 'yes',
    },
    selfHost: {
      text: 'Calendario con Disponibile dopo le spese e prima data negativa, report CSV per valuta e backup JSON',
      tone: 'yes',
    },
  },
  {
    capability: 'Self-hosting',
    demo: { text: 'Immagini Docker ufficiali per il server di sincronizzazione opzionale', tone: 'yes' },
    selfHost: {
      text: 'Docker Compose con accesso tramite WorkOS AuthKit e telemetria di prodotto disattivata',
      tone: 'yes',
    },
  },
];

const path = '/it/vs-actual-budget';
const title = 'Tracky vs Actual Budget';
const breadcrumbs = [
  { name: 'Home', path: '/it/' },
  { name: title, path },
];

export const Route = createFileRoute('/it/vs-actual-budget')({
  loader: loadMarketingAuth,
  head: () =>
    buildMarketingHead({
      title,
      description:
        'Confronta Tracky e Actual Budget per uso offline, importazione dei movimenti, collegamenti bancari, self-hosting e calendario dei flussi di cassa.',
      locale: 'it',
      path,
      ogImage: ogImageFor('vs-actual-budget'),
      jsonLd: [
        softwareAppJsonLd({ url: SITE_ORIGIN + path, inLanguage: ['en', 'it'] }),
        faqJsonLd(vsActualBudgetItFaq.map(({ q, a }) => ({ question: q, answer: a }))),
        breadcrumbJsonLd(breadcrumbs),
      ],
    }),
  component: VsActualBudgetIt,
});

function VsActualBudgetIt() {
  const auth = Route.useLoaderData();
  return <VsActualBudgetItView auth={auth} />;
}

export function VsActualBudgetItView({ auth }: { auth: MarketingAuth }) {
  return (
    <AtelierSite locale="it" auth={auth} currentPath={path}>
      <section className="mka-hero mka-hero--page">
        <div className="mka-container">
          <div className="mka-hero-single">
            <Breadcrumb
              ariaLabel="Percorso di navigazione"
              items={[{ label: 'Home', href: '/it/' }, { label: title }]}
            />
            <ChipRow>
              <Chip tone="sage">Budget a base zero</Chip>
              <Chip tone="cobalt">Open source · MIT</Chip>
            </ChipRow>
            <h1 className="mka-hero-headline">{title}</h1>
            <p className="mka-hero-dek">
              Tracky e Actual Budget sono due strumenti open source con licenza MIT per il budget a buste e a base zero.
              Il confronto parte dall’uso quotidiano, dalla gestione del budget offline al controllo delle prossime
              scadenze.
            </p>
            <div className="mka-hero-actions">
              <AuthCta auth={auth} locale="it" ctaLocation="marketing" variant="primary-lg" />
              <a className="mka-btn-secondary" href="/it/open-source">
                Scopri Tracky open source →
              </a>
            </div>
          </div>
        </div>
      </section>

      <Section id="comparison" tone="parchment">
        <SectionHead kicker="In sintesi" title="Budget, importazione e hosting a confronto" />
        <ComparisonTable
          caption="Funzioni di budget, importazione, sincronizzazione bancaria e report in Actual Budget e Tracky"
          headers={['Funzione', 'Actual Budget', 'Tracky']}
          rows={comparisonRows}
        />
      </Section>

      <Section id="actual-budget">
        <SectionHead kicker="Budget in locale" title="Dove Actual Budget è più solido" />
        <div className="mka-editorial-grid">
          <article className="mka-editorial-card">
            <h3>Budget in locale con l’app desktop</h3>
            <p>
              Actual Budget offre un sistema di budget a buste consolidato. Con l’app desktop puoi gestire il budget,
              importare file, consultare i report e organizzare le scadenze anche offline. Dalla versione 26.12.0 puoi
              inoltre pianificare il budget fino a 5 anni in avanti. Il server aggiunge funzioni
              come la sincronizzazione tra dispositivi e quella bancaria. La crittografia end-to-end è facoltativa e
              protegge i dati di budget. Le credenziali della sincronizzazione bancaria restano sul server e sono
              escluse da questa protezione.
            </p>
          </article>
          <article className="mka-editorial-card">
            <h3>Più formati e strumenti di migrazione</h3>
            <p>
              Oltre al CSV, Actual Budget importa file QIF, OFX, QFX e CAMT.053. Offre anche strumenti ufficiali per
              importare da YNAB4 e nYNAB, un’API pubblica (con chiavi API per singolo budget creabili e revocabili dalle
              impostazioni di sicurezza dalla 26.12.0), la possibilità di annullare e ripristinare le modifiche e
              report personalizzabili. La versione 26.12.0 aggiunge inoltre opzioni sperimentali per confrontare fino a
              quattro linee di previsione del saldo e inserire prelievi una tantum nel report Monte Carlo. Tracky
              documenta l’importazione dei movimenti da CSV.
            </p>
          </article>
          <article className="mka-editorial-card">
            <h3>Collegamenti bancari in più aree geografiche</h3>
            <p>
              Actual Budget documenta Enable Banking in Europa, SimpleFIN Bridge in Nord America, Akahu in Nuova Zelanda
              e Pluggy.ai in Brasile. Dalla versione 26.12.0 Enable Banking e Akahu sono disponibili per tutti senza
              dover attivare una funzione sperimentale. Per l’Europa indica anche GoCardless BankAccountData, che ha
              chiuso le registrazioni. Per la sincronizzazione servono actual-server e le proprie credenziali del
              provider. Tracky documenta solo Enable Banking.
            </p>
          </article>
        </div>
      </Section>

      <Section id="tracky" tone="parchment">
        <SectionHead kicker="Budget via web" title="Quando Tracky può fare al caso tuo" />
        <div className="mka-editorial-grid">
          <article className="mka-editorial-card">
            <h3>Un Piano basato sulla liquidità osservata</h3>
            <p>
              Distribuisci i saldi osservati a una data precisa tra i bucket finché Da assegnare arriva a zero. Ogni
              bucket mostra Assegnato, Attività e Disponibile. Ogni Piano usa una sola valuta, con saldi separati e
              senza conversioni automatiche. I plafond delle carte sono esclusi dalla liquidità da assegnare.
            </p>
          </article>
          <article className="mka-editorial-card">
            <h3>Le prossime scadenze in un calendario</h3>
            <p>
              Nell’app web in italiano e inglese, il Flusso di cassa mette in ordine cronologico stipendi, bollette,
              abbonamenti confermati, rate ed estratti conto delle carte e li confronta con la liquidità osservata. Il
              Disponibile dopo le spese e la prima data negativa sono stime basate sulle voci registrate. Puoi provarli
              nell’app ospitata a 0 €, insieme al Piano, all’importazione CSV nel browser e ai Report.
            </p>
          </article>
          <article className="mka-editorial-card">
            <h3>Funzioni opzionali sulla tua istanza</h3>
            <p>
              Docker Compose avvia l’infrastruttura server di Tracky. Per accedere serve WorkOS AuthKit e le build
              self-hosted disattivano la telemetria di prodotto. Enable Banking, con consenso in sola lettura, e Analyst
              AI sono riservati al self-hosting. Per Enable Banking servono un proprio ID applicazione, una chiave PEM e
              un indirizzo di callback HTTPS. Analyst AI richiede l’abilitazione nella configurazione, una propria
              chiave del gateway AI e l’approvazione prima di scrivere dati.
            </p>
          </article>
        </div>
      </Section>

      <Section id="fit">
        <SectionHead kicker="Scelta dello strumento" title="Quale strumento si adatta alle tue abitudini?" />
        <div className="mka-editorial-grid">
          <article className="mka-editorial-card">
            <h3>Actual Budget può fare al caso tuo</h3>
            <p>
              Prendilo in considerazione se cerchi un budget a buste consolidato su desktop, l’uso offline, la
              crittografia end-to-end facoltativa o una scelta più ampia di formati e collegamenti bancari. Per
              sincronizzare i dati puoi gestire il server in autonomia o appoggiarti a un servizio come PikaPods.
            </p>
          </article>
          <article className="mka-editorial-card">
            <h3>Tracky può fare al caso tuo</h3>
            <p>
              Prendilo in considerazione se cerchi un’app web bilingue e vuoi sapere quanto margine hai per spendere e
              quando potresti restare a corto di liquidità. Puoi iniziare nell’app ospitata o usare Docker
              per attivare Enable Banking e Analyst AI sulla tua istanza.
            </p>
          </article>
        </div>
      </Section>

      <FaqSection
        id="faq"
        kicker="FAQ"
        title="Domande frequenti su Actual Budget e Tracky"
        subtitle="Cosa funziona offline, quali file puoi importare e cosa serve per iniziare."
        items={vsActualBudgetItFaq}
      />

      <Section id="sources" tone="parchment">
        <SectionHead kicker="Documentazione" title="Fonti" subtitle="Verifica del 3 dicembre 2026" />
        <div className="mka-editorial-grid">
          <article className="mka-editorial-card">
            <h3>Actual Budget</h3>
            <ul>
              <li>
                <a className="mka-text-link" href="https://github.com/actualbudget/actual">
                  Codice sorgente e licenza MIT
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/">
                  Presentazione e crittografia end-to-end
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/install/">
                  App desktop, server, Docker e opzioni di hosting
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/budgeting/">
                  Budget a buste
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/transactions/importing/">
                  Formati per l’importazione dei movimenti
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/advanced/bank-sync/">
                  Provider bancari e ambito della crittografia
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/reports/">
                  Report e dashboard personalizzate
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/api/">
                  API pubblica e importazione da YNAB
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/getting-started/tips-tricks/#undoredo">
                  Annullare e ripristinare le modifiche
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="https://actualbudget.org/docs/releases/">
                  Note di rilascio (26.12.0)
                </a>
              </li>
            </ul>
          </article>
          <article className="mka-editorial-card">
            <h3>Tracky</h3>
            <ul>
              <li>
                <a className="mka-text-link" href="/it/open-source">
                  Scopri Tracky open source
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="/it/blog/self-hosting-tracky-docker">
                  Leggi la guida a Docker
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="/it/funzioni/collegamento-bancario">
                  Collegamento bancario
                </a>
              </li>
              <li>
                <a className="mka-text-link" href="/it/funzioni/flusso-di-cassa">
                  Flusso di cassa
                </a>
              </li>
            </ul>
          </article>
        </div>
      </Section>

      <RelatedLinksSection
        kicker="Guide Tracky"
        title="Approfondisci le funzioni di Tracky"
        items={[
          {
            kicker: 'Articolo',
            title: 'Tracky vs Actual Budget: quale scegliere?',
            description: 'Una guida pratica all’uso quotidiano per capire quale dei due strumenti fa al caso tuo.',
            href: '/it/blog/tracky-vs-actual-budget',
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
            kicker: 'Confronto',
            title: 'Tracky vs fogli di calcolo',
            description: 'Confronta il Piano e l’importazione CSV nel browser con il lavoro su un foglio di calcolo.',
            href: '/it/vs-fogli-di-calcolo',
            ctaLabel: 'Approfondisci →',
          },
          {
            kicker: 'Funzione',
            title: 'Collegamento bancario',
            description: 'Verifica i requisiti di Enable Banking per il self-hosting.',
            href: '/it/funzioni/collegamento-bancario',
            ctaLabel: 'Approfondisci →',
          },
          {
            kicker: 'Funzione',
            title: 'Flusso di cassa',
            description: 'Scopri come le scadenze incidono sul Disponibile dopo le spese e sulla prima data negativa.',
            href: '/it/funzioni/flusso-di-cassa',
            ctaLabel: 'Approfondisci →',
          },
          {
            kicker: 'Progetto',
            title: 'Tracky open source',
            description: 'Consulta il codice pubblico e scopri le differenze tra app ospitata e self-hosting.',
            href: '/it/open-source',
            ctaLabel: 'Approfondisci →',
          },
        ]}
      />

      <FinalCta
        headline="Prova il Piano e il Flusso di cassa"
        meta="App ospitata a 0 € · Piano, importazione CSV, Flusso di cassa e Report"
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
