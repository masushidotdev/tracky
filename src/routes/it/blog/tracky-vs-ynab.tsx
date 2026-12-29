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

const PUBLISH_DATE = '2026-12-03';
const MODIFIED_DATE = '2026-12-03';
const ARTICLE_PATH = '/it/blog/tracky-vs-ynab';
const ARTICLE_TITLE = 'Tracky vs YNAB: quale scegliere?';
const BLOG_IMAGE_BASE = `${SITE_ORIGIN}/blog/tracky-vs-ynab`;

const DEMO_URL = `${SITE_ORIGIN}/it/demo`;
const PRICING_URL = `${SITE_ORIGIN}/it/prezzi`;
const OPEN_SOURCE_URL = `${SITE_ORIGIN}/it/open-source`;
const CASH_FLOW_URL = `${SITE_ORIGIN}/it/funzioni/flusso-di-cassa`;
const ZERO_BASED_PLAN_URL = `${SITE_ORIGIN}/it/funzioni/piano-zero-based`;
const FOR_COUPLES_URL = `${SITE_ORIGIN}/it/per-coppie-e-famiglie`;
const DOCKER_GUIDE_URL = `${SITE_ORIGIN}/it/blog/self-hosting-tracky-docker`;
const VS_ACTUAL_ARTICLE_URL = `${SITE_ORIGIN}/it/blog/tracky-vs-actual-budget`;

export const trackyVsYnabArticleItFaq: Array<FaqItem> = [
  {
    q: 'Tracky è un clone di YNAB?',
    a: 'No. Entrambi applicano l’assegnazione a base zero — dare un lavoro al denaro che hai già — e condividono concetti come i target annuali per le spese non mensili. Tracky è un progetto separato con licenza MIT, un calendario datato del Flusso di cassa, stime del Disponibile dopo le spese e un perimetro diverso.',
  },
  {
    q: 'YNAB ha un piano gratuito?',
    a: 'YNAB offre una prova gratuita di 34 giorni senza carta di credito se ti registri direttamente sul sito, più una prova gratuita di 365 giorni per studenti universitari. Terminata la prova, YNAB è un servizio in abbonamento.',
  },
  {
    q: 'Posso passare da YNAB a Tracky?',
    a: 'Tracky non dispone di un importatore dedicato per YNAB. Puoi esportare piano e movimenti dall’app web di YNAB in formato CSV (o TSV per le valute con virgola decimale) e importare i file CSV dei movimenti in Tracky mappando le colonne. L’export di YNAB non include i target né le note di categoria, che andranno ricreati in Tracky.',
  },
  {
    q: 'Tracky ha il collegamento bancario sull’app ospitata?',
    a: 'No. La sincronizzazione bancaria tramite Enable Banking è disattivata sull’app ospitata su trytracky.app, che lavora con conti manuali e importazione CSV nel browser. Enable Banking è disponibile solo su un’istanza self-hosted configurata con le tue credenziali.',
  },
  {
    q: 'Quanto costa YNAB?',
    a: 'Sulla pagina prezzi di YNAB verificata il 3 dicembre 2026, il piano mensile costa 14,99 USD/mese e il piano annuale 109 USD/anno (9,08 USD/mese con fatturazione annuale), imposte escluse dove applicabili. I prezzi possono cambiare nel tempo: verifica sempre le condizioni aggiornate sulla pagina prezzi di YNAB.',
  },
];

export const Route = createFileRoute('/it/blog/tracky-vs-ynab')({
  loader: loadMarketingAuth,
  head: () => {
    const description =
      'Guida pratica del maintainer di Tracky a confronto con YNAB: budget a base zero, spese annuali, flusso di cassa, banche, prezzi e possesso dei dati.';
    const url = `${SITE_ORIGIN}${ARTICLE_PATH}`;
    const image = ogImageFor('blog-tracky-vs-ynab');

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
        faqJsonLd(trackyVsYnabArticleItFaq.map((entry) => ({ question: entry.q, answer: entry.a }))),
        breadcrumbJsonLd([
          { name: 'Home', path: '/it/' },
          { name: 'Blog', path: '/it/blog' },
          { name: ARTICLE_TITLE, path: ARTICLE_PATH },
        ]),
      ],
    });
  },
  component: TrackyVsYnabIt,
});

function TrackyVsYnabIt() {
  const auth = Route.useLoaderData();
  return <TrackyVsYnabItView auth={auth} />;
}

export function TrackyVsYnabItView({ auth }: { auth: MarketingAuth }) {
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
                  3 dic 2026
                </time>
              </ChipRow>

              <h1 className="mka-hero-headline">
                Tracky vs YNAB: <span className="mka-accent-ink">quale scegliere?</span>
              </h1>

              <p className="mka-hero-dek">
                Entrambi adottano il budget a base zero: dare un compito al denaro che hai già prima di spenderlo. Si
                separano nettamente su costo, proprietà del software, importazione bancaria, app mobile e gestione delle
                scadenze future.
              </p>

              <aside aria-label="Collegamenti rapidi" className="mka-hero-actions">
                <a className="mka-btn-primary mka-btn-primary--lg" href={DEMO_URL}>
                  Prova la demo in sola lettura →
                </a>
                <a className="mka-btn-secondary" href={PRICING_URL}>
                  Vedi i prezzi di Tracky (0 € oggi) →
                </a>
              </aside>
            </div>

            <B1Figure
              src={`${BLOG_IMAGE_BASE}/cover.jpg`}
              webpSrc={`${BLOG_IMAGE_BASE}/cover.webp`}
              alt="Illustrazione in carta ritagliata che mette a confronto, separati da VS, buste di carta ripiegate e monete euro (€) a sinistra e un browser web con un calendario e un nastro ondulato del flusso di cassa a destra."
              caption="Budget a buste a base zero a confronto con un calendario web datato del Flusso di cassa."
              width={1200}
              height={675}
              loading="eager"
              fetchPriority="high"
              style={{ marginTop: '2rem' }}
            />
          </div>
        </header>

        {/* 1 & 2. START HERE + WHAT THEY SHARE */}
        <Section id="start-here" tone="parchment">
          <SectionHead
            kicker="Per iniziare"
            title="Premessa, fonti e cosa hanno in comune"
            subtitle="Stesso principio di budget, due strumenti molto diversi."
          />

          <div className="mka-b1-prose">
            <p>
              Sono il maintainer di Tracky. Ho scritto questa guida per aiutare chi confronta strumenti di budget a base
              zero a fare una scelta ragionata, senza fingere che Tracky sia migliore in tutto. YNAB è un prodotto
              commerciale con guide, supporto e app, e vince in modo netto su app mobile, sincronizzazione bancaria
              ospitata e condivisione multi-utente.
            </p>
            <p>
              Tutti i fatti su YNAB riportati qui arrivano dalle pagine ufficiali e dalla documentazione di supporto di
              YNAB, verificati il <strong>3 dicembre 2026</strong>. Tutti i prezzi di YNAB sono espressi in dollari USA
              (USD) così come pubblicati sulla sua pagina prezzi.
            </p>
            <p>
              Alla base c’è la stessa disciplina: il <strong>budget a base zero</strong>, spesso riassunto nell’idea di
              dare un lavoro a ogni euro o dollaro che possiedi già, invece di spendere contando su stipendi futuri.
              Entrambi tengono inoltre una sola valuta per piano: le FAQ prezzi di YNAB precisano che non è possibile
              mescolare più valute nello stesso piano di spesa, e il <a href={ZERO_BASED_PLAN_URL}>Piano</a> di Tracky
              segue la stessa regola, senza conversioni silenziose.
            </p>
          </div>
        </Section>

        {/* 3, 4, 5. DAY-TO-DAY BUDGETING, TRUE EXPENSES, CASH FLOW */}
        <Section id="daily-workflow">
          <SectionHead
            kicker="Uso quotidiano"
            title="Assegnare il denaro, spese non mensili e uscite in arrivo"
            subtitle="Dove l’abitudine quotidiana coincide e dove i due strumenti prendono strade diverse."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="01" title="Assegnare il denaro giorno per giorno">
              <p>
                <strong>YNAB</strong> ruota attorno all’assegnazione della liquidità nelle categorie finché non resta
                nulla da distribuire. Nell’anteprima della nuova Assign Mode pubblicata il 18 novembre 2026, YNAB
                introduce l’assegnazione automatica per gruppo di categorie, l’azione <em>Add Half</em> e il comando{' '}
                <em>Undo</em> dentro Assign Mode, lasciando comunque disponibile la modalità classica.
              </p>
              <p>
                In <strong>Tracky</strong>, la griglia del <a href={ZERO_BASED_PLAN_URL}>Piano</a> mostra Assegnato,
                Attività e Disponibile per ogni bucket, alimentata dai saldi osservati finché <em>Da assegnare</em>{' '}
                arriva a zero. Digiti direttamente nella colonna <em>Assegnato</em> e dal pannello
                del bucket puoi spostare denaro tra bucket senza cambiare il totale assegnato. L’
                <em>Assegnazione automatica</em> offre sei strategie — <em>Sotto-finanziato</em>,{' '}
                <em>Assegnato il mese scorso</em>, <em>Speso il mese scorso</em>, <em>Media assegnata</em>,{' '}
                <em>Azzera assegnato</em> e <em>Azzera disponibile</em> — sempre con un’anteprima completa delle righe
                proposte e del nuovo <em>Da assegnare</em> prima della conferma.
              </p>
              <B1Figure
                src={`${BLOG_IMAGE_BASE}/assign-euros.jpg`}
                webpSrc={`${BLOG_IMAGE_BASE}/assign-euros.webp`}
                alt="Illustrazione in carta ritagliata di un vassoio con buste di categoria aperte contrassegnate da icone e monete euro (€), una mano che inserisce una moneta euro in una busta e una scatola vuota accanto al vassoio per il denaro ancora da assegnare."
                caption="Assegnazione a base zero: distribuire gli euro disponibili nelle buste di categoria finché la scatola del denaro da assegnare resta vuota."
                width={1200}
                height={675}
                loading="lazy"
              />
            </B1ArticleEntry>

            <B1ArticleEntry num="02" title="Spese non mensili e true expenses">
              <p>
                <strong>YNAB</strong> ha reso celebre questa pratica come Seconda Regola (&ldquo;Embrace Your True
                Expenses&rdquo;): spezzare le spese grandi e irregolari in quote mensili — dividendo una spesa annuale
                per 12 o una trimestrale per 3 — così il denaro è già pronto alla scadenza.
              </p>
              <p>
                <strong>Tracky</strong> gestisce lo stesso scenario con i target a cadenza <em>Annuale</em>, data di
                scadenza e comportamento <em>Rabbocca fino a</em> (la guida di Tracky stessa richiama il concetto YNAB
                di <em>true expense</em>). Invece di chiedere una quota fissa di 50 € al mese su un’assicurazione da
                600 € l’anno, Tracky ricalcola ogni mese il fabbisogno come{' '}
                <code>(importo pieno − già accantonato) ÷ mesi che mancano alla scadenza</code>. Su 600 € in scadenza a
                marzo, a luglio entrambi i comportamenti chiedono 66,67 €; a ottobre, con 200 € già da parte,{' '}
                <em>Rabbocca fino a</em> continua a chiedere 66,67 € mentre <em>Metti da parte altri</em> ne chiederebbe
                100. Se salti un mese o parti a metà anno, la rata mensile si aggiorna da sola.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="03" title="Capire cosa sta per arrivare">
              <p>
                La pagina funzioni di <strong>YNAB</strong> elenca tracciamento degli obiettivi, calcolatore per i
                prestiti e report su spese e patrimonio netto; non elenca una previsione datata del flusso di cassa.
              </p>
              <p>
                <strong>Tracky</strong> affianca al Piano un <a href={CASH_FLOW_URL}>calendario del Flusso di cassa</a>{' '}
                datato e il dato <em>Disponibile dopo le spese</em> in dashboard. Stipendi, bollette pianificate,
                abbonamenti attivi, rate ed estratti conto delle carte vengono disposti in ordine di data contro la
                liquidità osservata per individuare in anticipo eventuali cali. Resta una stima di pianificazione basata
                sulle voci registrate, mai una garanzia.
              </p>
              <p>
                Se vuoi vedere come si presentano la dashboard e i pagamenti in arrivo prima di creare un account, apri
                la <a href={DEMO_URL}>demo di Tracky in sola lettura</a>: usa dati finti in euro e non richiede alcuna
                registrazione.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 6, 7, 8, 9. IMPORTS, PRICING, PLATFORMS, DATA */}
        <Section id="practical-differences" tone="parchment">
          <SectionHead
            kicker="Differenze concrete"
            title="Movimenti, prezzo, piattaforme e gestione dei dati"
            subtitle="Gli aspetti pratici che di solito determinano la scelta finale."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="04" title="Portare dentro i movimenti">
              <p>
                Qui <strong>YNAB</strong> vince per comodità. Le FAQ sulla pagina prezzi indicano che l’importazione
                diretta supporta una selezione di banche in Stati Uniti, Canada, Regno Unito e Unione Europea, affiancata
                dall’importazione da file quando una banca non è collegata.
              </p>
              <p>
                <strong>Tracky</strong> sull’app ospitata usa l’importazione CSV nel browser: il file viene letto in
                locale con mappatura guidata delle colonne e anteprima <em>Valida / Duplicata / Errore</em> prima
                del salvataggio. Il collegamento bancario PSD2 (Enable Banking) è disattivato sull’app ospitata e
                funziona solo su un’istanza self-hosted configurata con le tue credenziali.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="05" title="Prezzo e proprietà del software">
              <p>
                Sulla pagina prezzi di YNAB verificata il <strong>3 dicembre 2026</strong>, <strong>YNAB</strong> offre
                34 giorni di prova gratuita senza carta di credito registrandosi direttamente; poi costa{' '}
                <strong>14,99 USD/mese</strong> con il piano mensile oppure <strong>109 USD/anno</strong> (9,08 USD/mese
                con fatturazione annuale), più imposte dove applicabili. Un singolo abbonamento include la condivisione
                fino a sei persone, e gli studenti universitari hanno 365 giorni di prova gratuita. YNAB dichiara di
                ricavare entrate solo dagli abbonamenti e di non vendere i dati degli utenti. I prezzi di YNAB possono
                variare nel tempo: controlla sempre la sua pagina prezzi.
              </p>
              <p>
                <strong>Tracky</strong> costa <strong>0 € oggi</strong> sia nell’app ospitata sia in self-hosting con
                licenza MIT, senza checkout né carta di credito (vedi <a href={PRICING_URL}>Prezzi</a>). Un piano Pro è
                predisposto nel codice per limiti più alti di Analyst AI, piani multipli e scenari di previsione a lungo
                termine, ma oggi non è in vendita. Il codice sorgente è{' '}
                <a href={OPEN_SOURCE_URL}>open source con licenza MIT</a>.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="06" title="Piattaforme e condivisione">
              <p>
                Anche qui <strong>YNAB</strong> vince nettamente. Offre un’app web per computer dal browser (senza
                versione desktop scaricabile) insieme ad app per iOS e Android, con accesso offline indicato sulla
                pagina funzioni (&ldquo;even offline!&rdquo;), e un abbonamento può essere condiviso con fino a sei
                persone.
              </p>
              <p>
                <strong>Tracky</strong> è solo un’app web — su smartphone si usa dal browser — ed è oggi uno{' '}
                <a href={FOR_COUPLES_URL}>spazio di lavoro monoutente</a>, senza accessi multi-utente separati. Coppie e
                famiglie possono gestire insieme un unico Piano familiare da un solo account, ma non esistono login o
                permessi distinti per persona.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="07" title="Dati, esportazione e limiti del self-hosting">
              <p>
                <strong>YNAB</strong> consente di esportare il piano e i movimenti solo dall’app web, generando due file
                CSV (o TSV per le valute con virgola decimale). Target e note delle categorie non vengono inclusi
                nell’esportazione. Per chi automatizza, YNAB offre un’API REST pubblica in JSON con token di accesso
                personali e OAuth.
              </p>
              <p>
                <strong>Tracky</strong> offre l’esportazione JSON versione 3 dalle Impostazioni e il codice sorgente MIT
                da eseguire sul tuo computer o VPS seguendo la{' '}
                <a href={DOCKER_GUIDE_URL}>guida al self-hosting con Docker</a>. I report possono inoltre esportare CSV
                aggregati (non i singoli movimenti). Un limite da chiarire subito: anche in self-hosting l’accesso usa
                WorkOS AuthKit, che è un servizio esterno. Né Tracky né YNAB sono strumenti desktop del tutto offline e
                privi di server.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 10 & 11. WHERE EACH FITS */}
        <Section id="tradeoffs">
          <SectionHead
            kicker="Compromessi reali"
            title="Dove YNAB è più forte e quando Tracky può fare al caso tuo"
            subtitle="Punti di forza dichiarati con chiarezza da entrambe le parti."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="08" title="Dove YNAB è più forte">
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Guide e supporto:</strong> YNAB pubblica una guida alle sue Quattro Regole e indica il
                  supporto sulla sua pagina funzioni.
                </li>
                <li>
                  <strong>Importazione bancaria sul servizio ospitato:</strong> collegamento diretto per una selezione
                  di banche USA, Canada, Regno Unito e UE senza gestire un proprio server.
                </li>
                <li>
                  <strong>App iOS e Android con accesso offline:</strong> app mobile affiancate all’app web, con
                  accesso offline indicato sulla pagina funzioni.
                </li>
                <li>
                  <strong>Condivisione fino a sei persone:</strong> inclusa in un unico abbonamento, senza condividere
                  le stesse credenziali.
                </li>
                <li>
                  <strong>Pianificazione prestiti:</strong> calcolatore prestiti integrato nel prodotto.
                </li>
                <li>
                  <strong>Age of Money e report:</strong> la Quarta Regola di YNAB (&ldquo;age your money&rdquo;) più
                  report su spese e patrimonio netto.
                </li>
                <li>
                  <strong>API REST pubblica:</strong> API JSON con token di accesso personali e supporto OAuth.
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="09" title="Quando Tracky può fare al caso tuo">
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Open source (MIT) e self-hostable:</strong> codice leggibile e modificabile, eseguibile su
                  Docker con telemetria di prodotto disattivata nella build self-hosted.
                </li>
                <li>
                  <strong>0 € oggi senza abbonamento:</strong> app ospitata e self-hosting disponibili senza checkout né
                  canone.
                </li>
                <li>
                  <strong>Calendario del Flusso di cassa e Disponibile dopo le spese:</strong> stipendi, bollette,
                  abbonamenti, rate ed estratti conto ordinati per data contro la liquidità osservata.
                </li>
                <li>
                  <strong>Target a cadenza annuale:</strong> le spese annuali ricalcolano automaticamente la quota
                  mensile in base a quanto hai già accantonato e ai mesi residui.
                </li>
                <li>
                  <strong>Importazione CSV nel browser:</strong> il file bancario viene analizzato in locale con
                  mappatura guidata e anteprima Valida / Duplicata / Errore prima del caricamento.
                </li>
                <li>
                  <strong>Prodotto in italiano e inglese:</strong> interfaccia e documentazione utente mantenute in
                  entrambe le lingue.
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 12. WHO SHOULD CHOOSE WHICH */}
        <Section id="which-should-you-choose" tone="parchment">
          <SectionHead
            kicker="Guida alla scelta"
            title="Chi dovrebbe scegliere l’uno o l’altro?"
            subtitle="Allinea lo strumento alle abitudini che mantieni davvero nel tempo."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="10" title="Scegli YNAB se…">
              <ul className="mka-b1-plain-list">
                <li>Vuoi la sincronizzazione bancaria diretta sul servizio ospitato senza gestire un server.</li>
                <li>Usi ogni giorno app iOS o Android, con accesso offline indicato sulla pagina funzioni.</li>
                <li>Vuoi condividere il budget con fino a sei persone dentro un unico abbonamento.</li>
                <li>Cerchi il calcolatore prestiti, Age of Money, le guide di YNAB o la sua API REST pubblica.</li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="11" title="Scegli Tracky se…">
              <ul className="mka-b1-plain-list">
                <li>Vuoi codice open source con licenza MIT da ispezionare o ospitare con Docker.</li>
                <li>Preferisci 0 € oggi senza abbonamento e ti trovi bene con l’importazione CSV nel browser (o Enable Banking in self-hosting).</li>
                <li>Vuoi un calendario datato del Flusso di cassa e il Disponibile dopo le spese accanto al Piano zero-based.</li>
                <li>Cerchi un’app web in italiano e inglese con target annuali che si ricalcolano mese per mese.</li>
              </ul>
            </B1ArticleEntry>

            <div className="mka-b1-prose">
              <p>
                <strong>Se usi già YNAB e funziona per te, tienilo.</strong> Un budget che aggiorni ogni settimana vale
                molto più che cambiare strumento per principio.
              </p>
              <p>
                Se vuoi esplorare Tracky prima di registrarti, apri la <a href={DEMO_URL}>demo senza account</a> con
                dati finti in euro. Se decidessi di trasferire i movimenti da YNAB a Tracky, esporta il CSV dall’app web
                di YNAB e importalo con la mappatura CSV di Tracky: non esiste un importatore dedicato per YNAB. (Se ti
                serve un importatore ufficiale da YNAB4 o nYNAB, leggi la nostra guida{' '}
                <a href={VS_ACTUAL_ARTICLE_URL}>Tracky vs Actual Budget</a>, perché Actual Budget documenta importatori
                dedicati per YNAB.)
              </p>
            </div>
          </div>
        </Section>

        {/* 13. FAQ */}
        <Section id="faq">
          <SectionHead
            kicker="FAQ"
            title="Domande frequenti prima di scegliere"
            subtitle="Risposte dirette su costi, migrazione, collegamento bancario e rapporto tra i due strumenti."
          />
          <B1ArticleFaqList items={trackyVsYnabArticleItFaq} />
        </Section>

        {/* 14. SOURCES */}
        <Section id="sources" tone="parchment">
          <SectionHead kicker="Documentazione" title="Fonti" subtitle="Verifica del 3 dicembre 2026" />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="Y" title="Pagine ufficiali e supporto di YNAB">
              <ul className="mka-b1-plain-list">
                <li>
                  <a href="https://www.ynab.com/pricing" target="_blank" rel="noopener noreferrer">
                    Prezzi di YNAB, prova gratuita, condivisione, valuta e FAQ banche ↗
                  </a>
                </li>
                <li>
                  <a href="https://www.ynab.com/features" target="_blank" rel="noopener noreferrer">
                    Funzionalità di YNAB (accesso offline, obiettivi, calcolatore prestiti, report) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.ynab.com/whats-new/sneak-peek-the-new-way-to-assign"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Anteprima YNAB: la nuova Assign Mode (18 nov 2026) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.ynab.com/guide/stop-living-paycheck-to-paycheck"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Guida YNAB: le Quattro Regole (True Expenses, Age Your Money) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://support.ynab.com/en_us/how-to-export-plan-data-Sy_CouWA9"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Supporto YNAB: esportazione dei dati del piano (CSV/TSV) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://support.ynab.com/en_us/the-ynab-app-SyP94gTjkx"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Supporto YNAB: app web, iOS e Android ↗
                  </a>
                </li>
                <li>
                  <a href="https://api.ynab.com/" target="_blank" rel="noopener noreferrer">
                    API REST pubblica di YNAB ↗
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
                  <a href={FOR_COUPLES_URL}>Per coppie e famiglie (spazio di lavoro monoutente)</a>
                </li>
                <li>
                  <a href={DOCKER_GUIDE_URL}>Self-hosting di Tracky con Docker: guida passo passo</a>
                </li>
                <li>
                  <a href={VS_ACTUAL_ARTICLE_URL}>Tracky vs Actual Budget: quale scegliere?</a>
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>
      </article>

      {/* OUTSIDE <article>: RELATED + FINAL CTA */}
      <RelatedLinksSection
        kicker="Continua a leggere"
        title="Esplora le funzioni, confronta le alternative open source o apri la demo."
        items={[
          {
            kicker: 'Demo',
            title: 'Prova la demo in sola lettura',
            description: 'Esplora Tracky con dati finti in euro, senza registrazione e senza salvare nulla.',
            href: '/it/demo',
            ctaLabel: 'Apri la demo →',
          },
          {
            kicker: 'Funzione',
            title: 'Piano zero-based e target',
            description: 'Da assegnare, target annuali per le spese non mensili e sei strategie di Assegnazione automatica.',
            href: '/it/funzioni/piano-zero-based',
            ctaLabel: 'Scopri il Piano →',
          },
          {
            kicker: 'Funzione',
            title: 'Calendario del Flusso di cassa',
            description: 'Stipendi, bollette, abbonamenti datati e stime del Disponibile dopo le spese.',
            href: '/it/funzioni/flusso-di-cassa',
            ctaLabel: 'Scopri il Flusso di cassa →',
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
            title: 'Tracky vs Actual Budget: quale scegliere?',
            description: 'Confronto quotidiano con Actual Budget, inclusi importatori YNAB e app desktop offline.',
            href: '/it/blog/tracky-vs-actual-budget',
            ctaLabel: "Leggi l'articolo →",
          },
          {
            kicker: 'Confronto',
            title: 'Tracky vs Actual Budget (tabella)',
            description: 'Sintesi affiancata su budget, importazioni, collegamento bancario e hosting.',
            href: '/it/vs-actual-budget',
            ctaLabel: 'Vedi il confronto →',
          },
          {
            kicker: 'Prezzi',
            title: 'Prezzi (0 € oggi)',
            description: 'Cosa è incluso gratis nell’app ospitata e in self-hosting MIT, senza checkout.',
            href: '/it/prezzi',
            ctaLabel: 'Leggi Prezzi →',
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
        headline="Prova la demo in sola lettura o inizia gratis."
        meta="Demo senza registrazione con dati finti in euro · App ospitata €0 · Self-host Docker MIT"
        primaryCta={<AuthCta auth={auth} locale="it" ctaLocation="marketing" variant="marigold" />}
        secondaryCta={
          <a className="mka-btn-outline-light" href="/it/demo">
            Prova la demo →
          </a>
        }
      />
    </AtelierSite>
  );
}
