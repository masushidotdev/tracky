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

const PUBLISH_DATE = '2026-12-24';
const ARTICLE_PATH = '/it/blog/import-bank-csv-without-duplicates';
const ARTICLE_TITLE = 'Importare CSV bancari in Tracky senza duplicati né errori negli importi';

const REPO_URL = 'https://github.com/masushidotdev/tracky';
const USER_DOC_IT_URL =
  'https://github.com/masushidotdev/tracky/blob/main/src/content/user-docs/it/csv-import.mdx';
const CSV_DEDUPE_SRC_URL = 'https://github.com/masushidotdev/tracky/blob/main/convex/lib/csvDedupe.ts';
const CSV_PARSE_SRC_URL = 'https://github.com/masushidotdev/tracky/blob/main/src/lib/csv/parse.ts';
const CSV_IMPORT_SRC_URL = 'https://github.com/masushidotdev/tracky/blob/main/convex/banking/csvImport.ts';

const ZERO_BASED_GUIDE_URL = `${SITE_ORIGIN}/it/guide/budget-zero-based`;
const BANK_CONNECTIONS_URL = `${SITE_ORIGIN}/it/funzioni/collegamento-bancario`;
const MCP_BLOG_URL = `${SITE_ORIGIN}/it/blog/connect-ai-assistant-mcp`;
const DOCKER_GUIDE_URL = `${SITE_ORIGIN}/it/blog/self-hosting-tracky-docker`;
const DEMO_URL = `${SITE_ORIGIN}/it/demo`;

export const importBankCsvItFaq: Array<FaqItem> = [
  {
    q: 'Tracky carica sui propri server il mio file CSV bancario originale?',
    a: 'No. La procedura guidata legge il file con File.text() e lo analizza localmente nel browser tramite PapaParse quando procedi alla mappatura delle colonne, quindi il CSV originale non lascia mai il dispositivo. Prima della conferma, l’Anteprima invia le chiavi hash SHA-256 e l’ID del conto di destinazione per riconoscere le righe CSV già importate. Dopo la conferma, le righe normalizzate arrivano a Convex, dove le righe idonee rimaste non categorizzate possono essere sottoposte al triage AI esterno tramite OpenRouter quando configurato.',
  },
  {
    q: 'Posso importare un CSV su un conto bancario collegato o mescolare più valute nello stesso file?',
    a: 'No. L’importazione CSV accetta solo conti manuali attivi (come conto corrente CACC, carta di credito CARD, contanti CASH o risparmio SVGS) e rifiuta lato server i conti bancari collegati. Ogni riga eredita la valuta del conto di destinazione: se l’estratto conto mescola più valute, dividilo per valuta prima di importarlo.',
  },
  {
    q: 'Cosa succede se reimporto un intervallo di date sovrapposto o un movimento inserito a mano?',
    a: 'L’Anteprima segna come Duplicata le righe ripetute nello stesso file e quelle già importate da CSV controllando le chiavi SHA-256 salvate (calcolate da data contabile, direzione, importo in unità minime, valuta e descrizione normalizzata NFKC). Durante l’importazione il server ricalcola la chiave canonica e confronta anche i movimenti già presenti sullo stesso conto e nella stessa data: un movimento inserito a mano può quindi apparire Valida in Anteprima ed essere poi saltato lato server senza modificare il saldo.',
  },
  {
    q: 'Perché Tracky può impedire di annullare un’importazione CSV?',
    a: 'L’annullamento adotta un approccio fail-closed per proteggere la contabilità. Tracky lo blocca se l’importazione è ancora in stato importing, se il conto manuale non è più attivo o sono cambiati conto o provider di una transazione, se l’inversione del saldo esce dai limiti a 64 bit, se hai reimpostato manualmente il saldo del conto dopo l’import, se una riga importata è stata eliminata, modificata, annotata o riclassificata da te, oppure se è collegata a un giroconto confermato (anche scollegare un giroconto confermato aggiorna updatedAtMs e può bloccare l’annullamento), un abbonamento, un pagamento di spesa pianificata manuale o modificato, un contributo a un salvadanaio, una rata o un ciclo di estratto conto carta. Le importazioni precedenti all’introduzione degli ID di batch non sono annullabili. Il solo triage automatico di sistema non blocca l’annullamento.',
  },
  {
    q: 'Posso importare un CSV bancario tramite un assistente AI invece della procedura web?',
    a: 'Sì. Attraverso il server MCP di Tracky, un assistente con permessi di scrittura può chiamare propose_csv_import inviando da 1 a 100 righe normalizzate verso un conto manuale. Tracky non riceve comunque il file originale, applica la stessa deduplica SHA-256 e sui movimenti manuali, e registra il batch in Impostazioni → Cronologia import (/app/settings/import), dove solo tu puoi cliccare Annulla importazione.',
  },
];

export const Route = createFileRoute('/it/blog/import-bank-csv-without-duplicates')({
  loader: loadMarketingAuth,
  head: () => {
    const description =
      'Importa CSV bancari in un budget zero-based senza duplicati né errori negli importi europei: parsing locale, deduplica SHA-256 e annullamento protetto.';
    const url = `${SITE_ORIGIN}${ARTICLE_PATH}`;
    const image = ogImageFor('blog-import-bank-csv-without-duplicates');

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
        faqJsonLd(importBankCsvItFaq.map((entry) => ({ question: entry.q, answer: entry.a }))),
        breadcrumbJsonLd([
          { name: 'Home', path: '/it/' },
          { name: 'Blog', path: '/it/blog' },
          { name: ARTICLE_TITLE, path: ARTICLE_PATH },
        ]),
      ],
    });
  },
  component: ImportBankCsvIt,
});

function ImportBankCsvIt() {
  const auth = Route.useLoaderData();
  return <ImportBankCsvItView auth={auth} />;
}

export function ImportBankCsvItView({ auth }: { auth: MarketingAuth }) {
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
                <Chip tone="cobalt">Guida</Chip>
                <Chip tone="sage">Import CSV</Chip>
                <Chip tone="marigold">Licenza MIT</Chip>
                <time className="mka-stamp" dateTime={PUBLISH_DATE}>
                  24 dic 2026
                </time>
              </ChipRow>

              <h1 className="mka-hero-headline">
                Importare CSV bancari in un budget zero-based <span className="mka-accent-ink">senza duplicati.</span>
              </h1>

              <p className="mka-hero-dek">
                Come Tracky legge gli estratti conto nel browser prima dell&apos;elaborazione lato server, gestisce
                virgole decimali europee e date ambigue senza numeri in virgola mobile, evita i duplicati anche rispetto
                ai movimenti manuali e consente di annullare un&apos;importazione idonea in modo atomico.
              </p>

              <aside aria-label="Link a demo e documentazione" className="mka-hero-actions">
                <a className="mka-btn-primary mka-btn-primary--lg" href={DEMO_URL}>
                  Prova la demo in sola lettura →
                </a>
                <a className="mka-btn-secondary" href={USER_DOC_IT_URL} target="_blank" rel="noopener noreferrer">
                  Leggi la guida utente CSV ↗
                </a>
              </aside>
            </div>
          </div>
        </header>

        {/* 2. INTRO */}
        <Section tone="parchment">
          <div className="mka-b1-prose">
            <p>
              In un <a href={ZERO_BASED_GUIDE_URL}>budget zero-based</a> ogni euro del Piano è agganciato direttamente ai
              saldi reali dei conti e alle spese effettive. Per questo un import CSV fatto male fa danni immediati che un
              semplice tracker di spese nasconde: un intervallo di date sovrapposto raddoppia la spesa del mese, una
              virgola decimale europea come <code>1.234,56</code> letta male sballa i centesimi, un timestamp ISO slitta
              al giorno prima per colpa del fuso orario, e un abbinamento colonne sbagliato ti lascia centinaia di righe
              da cancellare a mano.
            </p>
            <p>
              L&apos;importazione CSV è indispensabile ogni volta che il{' '}
              <a href={BANK_CONNECTIONS_URL}>collegamento bancario</a> PSD2 non è attivo. Sull&apos;app ospitata la
              sincronizzazione Enable Banking è attualmente disattivata — per usarla serve un&apos;istanza configurata
              con le tue credenziali Enable Banking, ad esempio seguendo la guida al{' '}
              <a href={DOCKER_GUIDE_URL}>self-hosting con Docker</a> — e perfino quando la sincronizzazione è attiva,
              carte di credito, contanti o lo storico degli anni passati arrivano spesso da fogli esportati. Qui sotto
              trovi come funziona il motore CSV di Tracky tra client e server nel codice MIT, quali casi gestisce in
              automatico e dove intervengono i controlli di sicurezza.
            </p>
          </div>
        </Section>

        {/* 3. PRIVACY & TARGET ACCOUNTS */}
        <Section id="local-parsing">
          <SectionHead
            kicker="Parsing locale e perimetro"
            title="Il CSV originale resta sul dispositivo — e cosa raggiunge il server"
            subtitle="Analisi lato client con PapaParse, verifica degli hash in Anteprima, solo conti manuali attivi e una valuta per importazione."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="01" title="Lettura nel browser, delimitatori e flusso esatto dei dati">
              <p>
                Quando scegli un file nella procedura in quattro passaggi (<code>/app/import</code>) e clicchi{' '}
                <strong>Continua</strong> per passare alla mappatura delle colonne, Tracky lo legge in locale con{' '}
                <code>file.text()</code> e lo analizza dentro il browser tramite{' '}
                <a href={CSV_PARSE_SRC_URL} target="_blank" rel="noopener noreferrer">
                  <code>src/lib/csv/parse.ts</code> ↗
                </a>{' '}
                usando PapaParse (<code>header: true</code>, <code>skipEmptyLines: &apos;greedy&apos;</code> e pulizia
                degli spazi nelle intestazioni). I delimitatori tipici delle banche italiane ed europee — virgola, punto
                e virgola, tabulazione o pipe — vengono riconosciuti automaticamente.
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>File grezzo locale, motore condiviso tra client e server:</strong> il CSV originale non viene
                  mai caricato su Convex né salvato in uno storage remoto. Prima della conferma, però, l&apos;Anteprima
                  invia gli hash SHA-256 calcolati e l&apos;<code>accountId</code> di destinazione a{' '}
                  <code>findExistingDedupeKeys</code> per segnalare le righe CSV già importate. Una volta confermato,
                  le righe normalizzate passano a Convex per validazione, deduplica, aggiornamento del saldo e
                  riconciliazione — e, se OpenRouter è configurato, le righe idonee rimaste non categorizzate possono
                  ricevere il triage AI esterno (dettagli più sotto).
                </li>
                <li>
                  <strong>Nessun tetto arbitrario lato client sui megabyte:</strong> il passaggio di caricamento
                  verifica soltanto che il file contenga almeno un&apos;intestazione e una riga di dati. La telemetria
                  invia al massimo una fascia numerica del conteggio righe, mai nomi file o descrizioni.
                </li>
                <li>
                  <strong>Solo conti manuali attivi:</strong> l&apos;importazione CSV lavora esclusivamente su conti con{' '}
                  <code>provider === &apos;manual&apos;</code> attivi (ad esempio conto corrente <code>CACC</code>,
                  carta di credito <code>CARD</code>, contanti <code>CASH</code> o conto risparmio <code>SVGS</code>).
                  Se non ne hai ancora uno, puoi crearlo direttamente dal passaggio di mappatura. I conti bancari
                  collegati sono esclusi dall&apos;interfaccia e rifiutati anche lato server.
                </li>
                <li>
                  <strong>Una sola valuta per importazione:</strong> il CSV non sovrascrive la valuta. Tutte le righe
                  ereditano la valuta ISO del conto manuale scelto e il server rifiuta qualsiasi discrepanza. Se la tua
                  banca esporta EUR e USD nello stesso foglio, separali per valuta e importa ogni blocco nel conto
                  corrispondente.
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 4. DATES & EUROPEAN DECIMALS */}
        <Section id="dates-and-numbers" tone="parchment">
          <SectionHead
            kicker="Regole di parsing"
            title="Date, decimali europei e aritmetica esatta in unità minime"
            subtitle="Niente float sugli importi, nessuno slittamento di fuso orario sulle date e gestione pulita dei formati EU, svizzeri e US."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="02" title="Come parseAmount e parseDate evitano errori silenziosi">
              <p>
                Tracky memorizza ogni importo come intero a 64 bit in unità minime (<code>BigInt</code>) abbinato al
                codice valuta ISO — mai come <code>number</code> in virgola mobile. In <code>parseAmount()</code> Tracky
                elimina spazi, spazi unificatori (<code>\u00a0</code>), apostrofi svizzeri (<code>&apos;</code>) e
                simboli di valuta, interpreta le parentesi contabili come <code>(45,50)</code> come importi negativi e
                risolve il separatore decimale usando le cifre decimali ufficiali della valuta tramite{' '}
                <code>Intl.NumberFormat</code> (0 per <code>JPY</code>, 2 per <code>EUR</code>/<code>USD</code>, 3 per{' '}
                <code>KWD</code> e così via).
              </p>
              <p>
                Quando compaiono sia virgola sia punto, l&apos;ultimo dei due è il separatore decimale (quindi{' '}
                <code>1.234,56</code> e <code>1,234.56</code> producono entrambi <code>123456n</code>). Quando compare
                un solo separatore, viene trattato come decimale soltanto se ricorre una volta con un numero di cifre
                successive compreso tra 1 e <code>fractionDigits</code>: così <code>1.234</code> su un conto in EUR (3
                cifre dopo il punto) viene letto come milleduecentotrentaquattro euro e non come 1,234 euro. Gli importi
                pari a zero vengono sempre scartati.
              </p>
              <p>
                Sul fronte date, <code>parseDate()</code> valida il calendario reale con <code>Date.UTC</code> (rifiutando
                date impossibili come <code>31/02/2026</code>). In modalità <code>Rileva automaticamente</code>, le date
                con barra ambigue come <code>03/04/2026</code> seguono l&apos;ordine europeo giorno/mese (
                <code>DD/MM/YYYY</code>) e passano a mese/giorno solo se il secondo numero supera 12; per export
                statunitensi seleziona esplicitamente <code>MM/DD/YYYY</code>. I timestamp ISO completi come{' '}
                <code>2026-12-04T00:15:00+01:00</code> mantengono la data letterale <code>2026-12-04</code> senza
                slittare al giorno precedente per via dell&apos;offset UTC. Infine, eventuali movimenti con data futura
                (strettamente successiva a oggi nel tuo fuso orario locale) vengono salvati come programmati (
                <code>SCHD</code>) anziché contabilizzati (<code>BOOK</code>), così non alterano in anticipo il saldo
                contabile.
              </p>
            </B1ArticleEntry>

            <div className="mka-table-wrap">
              <table className="mka-table">
                <caption className="mka-sr-only">Formati di data e importo CSV supportati da Tracky</caption>
                <thead>
                  <tr>
                    <th scope="col">Valore nel CSV</th>
                    <th scope="col">Impostazione</th>
                    <th scope="col">Risultato (conto EUR)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">
                      <code>1.234,56</code> / <code>-42,50 €</code>
                    </th>
                    <td>Un importo con segno</td>
                    <td>
                      <code>CRDT 123456</code> / <code>DBIT 4250</code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">
                      <code>1,234.56</code> / <code>1&apos;234.50</code>
                    </th>
                    <td>Un importo con segno</td>
                    <td>
                      <code>CRDT 123456</code> / <code>CRDT 123450</code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">
                      <code>(45,50)</code>
                    </th>
                    <td>Un importo con segno</td>
                    <td>
                      <code>DBIT 4550</code> (parentesi = negativo)
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Colonne Addebito + Accredito</th>
                    <td>Addebito e accredito separati</td>
                    <td>Esattamente una colonna compilata per riga; entrambe piene o vuote → Errore</td>
                  </tr>
                  <tr>
                    <th scope="row">
                      <code>2026-12-04T00:15:00+01:00</code>
                    </th>
                    <td>
                      <code>auto</code> o <code>YYYY-MM-DD</code>
                    </td>
                    <td>
                      <code>2026-12-04</code> (nessuno slittamento di fuso)
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">
                      <code>03/04/2026</code>
                    </th>
                    <td>
                      <code>auto</code> vs <code>MM/DD/YYYY</code>
                    </td>
                    <td>
                      <code>2026-04-03</code> in <code>auto</code> (giorno/mese); <code>2026-03-04</code> in{' '}
                      <code>MM/DD/YYYY</code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">
                      <code>04.12.2026</code>
                    </th>
                    <td>
                      <code>auto</code> o <code>DD.MM.YYYY</code>
                    </td>
                    <td>
                      <code>2026-12-04</code>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </Section>

        {/* 5. DEDUPLICATION */}
        <Section id="deduplication">
          <SectionHead
            kicker="Deduplicazione"
            title="Come Tracky blocca i duplicati sugli estratti conto sovrapposti"
            subtitle="Chiave SHA-256 deterministica, ricalcolo lato server e confronto sul contenuto con i movimenti inseriti a mano."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="03" title="La formula esatta SHA-256 e i tre livelli di controllo">
              <p>
                Quasi nessun CSV bancario porta un ID univoco stabile per singola operazione. Invece di affidarsi al
                numero di riga, Tracky genera un&apos;impronta deterministica in{' '}
                <a href={CSV_DEDUPE_SRC_URL} target="_blank" rel="noopener noreferrer">
                  <code>convex/lib/csvDedupe.ts</code> ↗
                </a>
                :
              </p>
              <B1CodeBlock>{`// convex/lib/csvDedupe.ts
normalized = description.normalize('NFKC').trim().toLowerCase().replace(/\\s+/g, ' ')
input      = [bookingDate, direction, amountMinor.toString(), currency.toUpperCase(), normalized].join('|')
dedupeKey  = 'csv|' + sha256Hex(utf8(input))`}</B1CodeBlock>
              <p>
                Ogni riga supera tre controlli distinti prima di entrare nei tuoi movimenti:
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>1. Controllo in Anteprima nel browser:</strong> Tracky intercetta le chiavi ripetute nello
                  stesso file (<em>Ripetuta in questo file</em>) e interroga <code>findExistingDedupeKeys</code> a
                  blocchi di <strong>500 chiavi</strong> (limite imposto anche lato server) sul conto selezionato (
                  <em>Già importata in questo conto</em>). Entrambe ricevono il badge <strong>Duplicata</strong> e
                  vengono escluse dall&apos;importazione.
                </li>
                <li>
                  <strong>2. Ricalcolo canonico lato server:</strong> in{' '}
                  <a href={CSV_IMPORT_SRC_URL} target="_blank" rel="noopener noreferrer">
                    <code>convex/banking/csvImport.ts</code> ↗
                  </a>{' '}
                  la mutazione non si fida mai ciecamente della chiave inviata dal client. La ricalcola dal contenuto
                  validato della riga e controlla sia i duplicati interni al batch sia l&apos;indice{' '}
                  <code>by_accountId_and_dedupeKey</code>.
                </li>
                <li>
                  <strong>3. Confronto con i movimenti inseriti a mano (lato server):</strong> se ieri hai registrato
                  una spesa manualmente (che ha una chiave casuale <code>manual|&lt;uuid&gt;</code>) e oggi importi
                  l&apos;estratto del mese, l&apos;Anteprima controlla solo le chiavi CSV salvate e quindi quella riga
                  può apparire <strong>Valida</strong>. Durante l&apos;importazione, però, il server confronta la riga
                  con i movimenti esistenti sullo stesso conto e nella stessa data tramite{' '}
                  <code>matchesExistingTransactionContent()</code> — verificando direzione, importo in unità minime,
                  valuta in maiuscolo e descrizione normalizzata NFKC — e salta automaticamente il doppione senza
                  modificare il saldo.
                </li>
              </ul>
              <p>
                <strong>Un compromesso da conoscere:</strong> l&apos;importatore non usa un eventuale ID transazione
                della banca (anche quando è presente nel CSV). Se fai davvero due acquisti identici nello stesso giorno,
                dallo stesso esercente, per lo stesso importo esatto e con la stessa identica causale (per esempio due
                caffè da 3,50 € con descrizione uguale), la seconda riga verrà segnata come <strong>Duplicata</strong>.
                In quel caso aggiungi il secondo movimento reale manualmente <strong>dopo</strong> l&apos;importazione,
                oppure differenzia leggermente la descrizione prima di importare.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 6. STEP-BY-STEP WORKFLOW & BUDGET INTEGRATION */}
        <Section id="workflow" tone="parchment">
          <SectionHead
            kicker="Flusso completo"
            title="Quattro passaggi dal CSV bancario al Piano zero-based aggiornato"
            subtitle="Riconoscimento automatico delle intestazioni, anteprima fino a 200 righe, batch da 100, regole e trasferimenti."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="04" title="Carica, abbina colonne, controlla l’anteprima e importa a batch da 100">
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Passaggio 1 — Carica:</strong> apri <strong>Importa</strong> (<code>/app/import</code>),
                  scegli il CSV esportato dalla banca e clicca <strong>Continua</strong> per passare alla mappatura: a
                  quel punto Tracky legge e analizza il file localmente nella memoria del browser.
                </li>
                <li>
                  <strong>Passaggio 2 — Abbina colonne:</strong> seleziona conto manuale, colonna e formato data,
                  colonna descrizione, eventuale controparte e struttura dell&apos;importo (
                  <strong>Un importo con segno</strong> oppure <strong>Addebito e accredito separati</strong>). Tracky
                  propone in automatico le intestazioni italiane e inglesi più comuni (<code>data</code>/
                  <code>date</code>, <code>descrizione</code>/<code>causale</code>/<code>description</code>,{' '}
                  <code>controparte</code>/<code>merchant</code>/<code>counterparty</code>, <code>importo</code>/
                  <code>amount</code>, <code>addebito</code>/<code>debit</code>, <code>accredito</code>/
                  <code>credit</code>).
                </li>
                <li>
                  <strong>Passaggio 3 — Anteprima:</strong> ogni riga riceve il badge <strong>Valida</strong>,{' '}
                  <strong>Duplicata</strong> o <strong>Errore</strong> con i totali in alto. Le righe non valide
                  mostrano sotto la descrizione il motivo esatto (descrizione mancante, importo nullo, data non valida o
                  addebito e accredito entrambi compilati) e restano escluse. Sui file lunghi la tabella visualizza le
                  prime <strong>200 righe</strong>, mentre l&apos;importazione include tutte le righe valide.
                </li>
                <li>
                  <strong>Passaggio 4 — Importa in batch da 100:</strong> cliccando{' '}
                  <strong>Importa N transazioni</strong> il client invia le righe idonee a blocchi di{' '}
                  <strong>100</strong> (tetto massimo lato server per singola mutazione). Un&apos;importazione divisa in
                  più batch condivide un unico <code>importBatchId</code> mantenendo <code>keepOpen: true</code> fino
                  all&apos;ultimo blocco. Se un blocco successivo fallisce mentre la pagina ha già un ID di batch e
                  connessione attiva, Tracky tenta in modalità best-effort una chiamata a{' '}
                  <code>finalizeCsvImportBatch</code> (ignorando eventuali errori) per chiudere il batch parziale come{' '}
                  <code>active</code>. Se invece chiudi il browser o resti offline prima della finalizzazione, il batch
                  può restare in stato <code>importing</code>, impedendo l&apos;annullamento — anche se rilanciare lo
                  stesso file in seguito continuerà a saltare le righe già salvate grazie alla deduplica.
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="05" title="Cosa succede dopo l’import: saldi, regole, triage e possibili giroconti">
              <p>
                Importare un CSV su un conto manuale non significa solo riempire una tabella. Per ogni batch Tracky
                esegue la stessa pipeline che mantiene coerente il budget zero-based:
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Al massimo uno snapshot aggregato del saldo per mutazione:</strong> Tracky somma in{' '}
                  <code>BigInt</code> l&apos;effetto netto di tutte le righe contabilizzate (<code>BOOK</code>) del
                  batch, verifica i limiti degli interi a 64 bit, salva al massimo uno snapshot sintetico in{' '}
                  <code>accountBalances</code> (evitando di crearlo se la variazione netta è zero, come negli import di
                  sole righe programmate o con movimenti che si compensano) e invalida gli snapshot del Piano interessati
                  così <em>Da assegnare</em>, l&apos;<em>Attività</em> dei bucket e il{' '}
                  <em>Disponibile dopo le spese</em> si aggiornano subito.
                </li>
                <li>
                  <strong>Categorizzazione deterministica prima del triage AI:</strong> se scegli una categoria
                  esplicita durante la mappatura, questa prevale sulle <code>categoryRules</code> (partendo con{' '}
                  <code>classificationSource: &apos;user&apos;</code>), anche se negli import web un&apos;eventuale
                  conferma automatica di giroconto può riclassificare successivamente la riga come <code>transfer</code>
                  . Lasciando invece attivo <strong>Applica automaticamente le regole</strong>, Tracky valuta fino a 200{' '}
                  <code>categoryRules</code> ordinate per priorità sui <code>DBIT</code> idonei (confronto{' '}
                  <em>contiene</em>, <em>uguale a</em> o <em>inizia con</em> su descrizione o controparte, con eventuale
                  assegnazione di massimo 10 tag o esclusione dai Report).
                </li>
                <li>
                  <strong>Residui non categorizzati e triage AI in background:</strong> le righe senza categoria
                  esplicita né regola corrispondente <strong>partono</strong> come <code>uncategorized</code> invece di
                  forzare una classificazione automatica su spesa o entrata. Nel flusso di importazione non esiste un
                  interruttore per singolo file: se OpenRouter è configurato sul server, il triage automatico in
                  background accoda fino a 100 righe non categorizzate per batch entro il budget giornaliero del piano
                  (50/giorno su Free, 500/giorno su Pro), inviando campi minimizzati all&apos;endpoint Decisions di
                  OpenRouter. Il triage può classificare automaticamente la riga, salvare un suggerimento di confidenza
                  lasciandola da confermare oppure mantenerla in coda di revisione — restando sempre su{' '}
                  <code>uncategorized</code> se il budget finisce o la chiamata esterna non va a buon fine. Le tue
                  modifiche manuali vincono sempre.
                </li>
                <li>
                  <strong>Spese pianificate e possibili giroconti:</strong> sugli import web, Tracky riconcilia le righe
                  compatibili con le spese pianificate in scadenza e controlla al massimo 200 movimenti sugli altri conti
                  entro ±7 giorni (escludendo le righe programmate <code>SCHD</code>) cercando un movimento di segno
                  opposto nella stessa valuta entro una tolleranza d&apos;importo. Le corrispondenze ad alta confidenza
                  possono essere confermate automaticamente, mentre i casi ambigui vengono salvati come possibili
                  giroconti da rivedere: un candidato da solo non riclassifica nessuno dei due movimenti né li esclude
                  dalle spese del Piano finché il giroconto non viene confermato.
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 7. UNDO IMPORT & GUARDRAILS */}
        <Section id="undo-guardrails">
          <SectionHead
            kicker="Rete di sicurezza"
            title="Annullare un’importazione — e quando Tracky lo blocca"
            subtitle="Ogni import CSV viene registrato in Impostazioni → Cronologia import così puoi annullare in blocco le importazioni idonee prima di modificarle o collegarle."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="06" title="Annullare un’importazione idonea con un clic">
              <p>
                Ogni import CSV che inserisce almeno un movimento — che siano 20 righe o 500 righe suddivise in più
                batch — crea una voce in <code>csvImports</code>. Apri{' '}
                <strong>Impostazioni → Cronologia import</strong> (<code>/app/settings/import</code>) ed espandi la
                sezione <strong>Cronologia import</strong> per rivedere gli import passati, filtrare con{' '}
                <strong>Solo attive</strong> o caricare le pagine precedenti. Ogni voce mostra il badge di origine (
                <strong>Web</strong> o <strong>Assistente (MCP)</strong>), il conto di destinazione, il numero di righe
                importate, i duplicati saltati dal server (le righe già escluse in Anteprima non vengono inviate al
                server e non rientrano in questo contatore) e l&apos;eventuale <code>sourceName</code> passato via MCP
                (la procedura web non invia mai il nome del file locale).
              </p>
              <p>
                Cliccando <strong>Annulla importazione</strong> parte una singola mutazione atomica su Convex (
                <code>undoCsvImport</code>): rimuove tutte le transazioni legate a quell&apos;<code>importBatchId</code>
                , ripulisce eventuali possibili giroconti non confermati e i pagamenti automatici non toccati di
                occorrenze pianificate creati durante l&apos;import, inverte l&apos;esatta variazione di saldo delle
                righe contabilizzate (entro i limiti degli interi a 64 bit), invalida gli snapshot del Piano coinvolti e
                imposta il batch come <code>undone</code>. Dopo il successo, l&apos;interfaccia rimuove il pulsante e
                mostra data e ora dell&apos;annullamento; un&apos;eventuale richiesta API ripetuta è idempotente (
                <code>already_undone</code>).
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="07" title="Quando non puoi annullare un’importazione">
              <p>
                Annullare alla cieca un&apos;importazione dopo che ci hai lavorato sopra rovinerebbe saldi riconciliati e
                record collegati. <code>undoCsvImport</code> verifica ogni invariante prima di toccare il database e si
                ferma con un errore chiaro in questi casi:
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Importazione ancora in corso o non finalizzata:</strong> un caricamento multi-batch ancora in
                  stato <code>importing</code> non può essere annullato finché non termina o viene finalizzato.
                </li>
                <li>
                  <strong>Conto non attivo, conto/provider cambiato o limiti di saldo:</strong> il conto manuale di
                  destinazione deve essere ancora attivo, tutte le righe devono mantenere stesso conto e{' '}
                  <code>provider === &apos;manual&apos;</code>, e l&apos;inversione del saldo deve rientrare nei limiti
                  degli interi a 64 bit.
                </li>
                <li>
                  <strong>Saldo manuale reimpostato dopo l’import:</strong> se hai impostato manualmente un nuovo saldo
                  di riferimento dopo l&apos;importazione (<code>manualBalanceResetAtMs &gt; batch.createdAtMs</code>),
                  invertire il vecchio delta sballerebbe il saldo aggiornato.
                </li>
                <li>
                  <strong>Righe modificate, annotate, riclassificate o eliminate:</strong> se hai cambiato categoria,
                  importo o data, aggiunto una nota o cancellato anche un solo movimento del batch, l&apos;annullamento
                  viene rifiutato. Tracky registra un marcatore persistente <code>userModifiedAtMs</code> così un triage
                  di sistema ritardato non cancella mai la traccia della tua modifica — al contrario, il solo triage
                  automatico (<code>lastSystemTriageAtMs</code>) <strong>non</strong> impedisce di annullare.
                </li>
                <li>
                  <strong>Collegamenti a valle:</strong> qualsiasi riga associata a un giroconto{' '}
                  <strong>confermato</strong> (nota che anche scollegare un giroconto confermato aggiorna{' '}
                  <code>updatedAtMs</code> e può comunque impedire l&apos;annullamento), un abbonamento, un pagamento di
                  occorrenza pianificata manuale o modificato, un contributo a un salvadanaio, una spesa pianificata, un
                  piano o pagamento rateale oppure un ciclo di estratto conto carta blocca l&apos;annullamento.
                </li>
                <li>
                  <strong>Limite di verifica atomica o importazioni precedenti:</strong> se una delle 7 tabelle
                  collegate supera le 2.000 righe per il tuo utente (oltre la soglia verificabile in sicurezza in una
                  singola transazione Convex), Tracky rifiuta invece di cancellare solo una parte delle righe. Le
                  importazioni più vecchie create prima degli ID di batch non hanno un <code>importBatchId</code> su cui
                  agire e non possono essere annullate in blocco.
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 8. AI ASSISTANT CSV IMPORT VIA MCP */}
        <Section id="mcp-csv" tone="parchment">
          <SectionHead
            kicker="Percorso MCP opzionale"
            title="Importare CSV bancari tramite assistente AI con lo stesso motore"
            subtitle="Preferisci far sistemare un CSV disordinato a Claude o ChatGPT? Passa comunque dalla stessa deduplica e dallo stesso Annulla."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="08" title="Come propose_csv_import riusa le stesse protezioni del wizard">
              <p>
                Se colleghi un assistente al <a href={MCP_BLOG_URL}>server MCP remoto</a> di Tracky, il tool{' '}
                <code>propose_csv_import</code> lascia la lettura e la mappatura del foglio all&apos;assistente e invia
                da <strong>1 a 100</strong> righe normalizzate su un conto manuale. Come nella procedura web, Tracky non
                riceve mai il file CSV grezzo e il backend esegue esattamente gli stessi moduli{' '}
                <code>convex/lib/csvDedupe.ts</code> e <code>importManualTransactionsBatchCore</code>.
              </p>
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Validazione rigorosa:</strong> la data contabile deve cadere tra <code>1970-01-01</code> e
                  oggi nel fuso orario configurato sull&apos;account (con ripiego su <code>UTC</code>; nessuna data
                  futura via MCP), le descrizioni oltre i 200 caratteri vengono rifiutate invece che troncate
                  silenziosamente (preservando la deduplica), il nome controparte opzionale ha un limite di 120
                  caratteri, i caratteri di controllo e bidi Unicode vengono respinti e ogni chiamata richiede una{' '}
                  <code>idempotencyKey</code> tra 16 e 64 caratteri del set <code>[A-Za-z0-9._:-]</code>.
                </li>
                <li>
                  <strong>Nessun effetto collaterale nascosto:</strong> gli import MCP girano con{' '}
                  <code>strictApprovedWrite: true</code>, quindi l&apos;approvazione non modifica mai movimenti su conti
                  bancari collegati né crea collegamenti automatici fuori da ciò che hai controllato. Se tutte le righe
                  esistono già, Tracky risponde con <code>all_rows_duplicates</code>.
                </li>
                <li>
                  <strong>Annullamento sempre in mano tua:</strong> che tu confermi tramite il link di anteprima da 15
                  minuti <code>/app/mcp/approve/$proposalId</code> (in <em>Proposte di scrittura</em>) o attivi le{' '}
                  <em>Scritture dirette</em>, il batch compare in <strong>Impostazioni → Cronologia import</strong> (
                  <code>/app/settings/import</code>) con il badge <strong>Assistente (MCP)</strong> e lo stesso pulsante{' '}
                  <strong>Annulla importazione</strong>. Gli assistenti non hanno tool di eliminazione o annullamento.
                </li>
              </ul>
              <p>
                Puoi leggere tutti e tre i moduli direttamente nel repository MIT su{' '}
                <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
                  GitHub ↗
                </a>
                : <code>src/lib/csv/parse.ts</code>, <code>convex/lib/csvDedupe.ts</code> e{' '}
                <code>convex/banking/csvImport.ts</code>.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 9. FAQ */}
        <Section id="faq">
          <SectionHead
            kicker="FAQ sull’import CSV"
            title="Domande su privacy, valute, duplicati, annullamento e MCP."
            subtitle="Risposte dirette verificate sul codice di Tracky."
          />
          <B1ArticleFaqList items={importBankCsvItFaq} />
        </Section>
      </article>

      {/* OUTSIDE <article>: RELATED + FINAL CTA */}
      <RelatedLinksSection
        kicker="Continua a leggere"
        title="Budget zero-based, scelte di sincronizzazione e MCP."
        items={[
          {
            kicker: 'Guida',
            title: 'Budget zero-based in 5 passaggi',
            description: 'Come Da assegnare, bucket mensili e target trasformano i movimenti importati in un piano chiaro.',
            href: '/it/guide/budget-zero-based',
            ctaLabel: 'Leggi la guida al budget →',
          },
          {
            kicker: 'Rilascio',
            title: 'Collega il tuo assistente AI a Tracky con MCP (v0.6.0)',
            description: 'OAuth 2.1 con WorkOS, 12 tool, 3 livelli di accesso e import CSV annullabili via assistente.',
            href: '/it/blog/connect-ai-assistant-mcp',
            ctaLabel: 'Leggi la guida MCP →',
          },
          {
            kicker: 'Funzione',
            title: 'Collegamento bancario vs import CSV nel browser',
            description: 'Quando usare la sync PSD2 Enable Banking in self-hosting rispetto ai conti manuali con CSV.',
            href: '/it/funzioni/collegamento-bancario',
            ctaLabel: 'Confronta le opzioni →',
          },
        ]}
      />

      <FinalCta
        headline="Import CSV puliti, deduplica condivisa e annullamento protetto."
        meta="Parsing locale nel browser · Unità minime esatte · Deduplica SHA-256 condivisa · Licenza MIT"
        primaryCta={<AuthCta auth={auth} locale="it" ctaLocation="marketing" variant="marigold" />}
        secondaryCta={
          <a className="mka-btn-outline-light" href="/it/demo">
            Prova la demo in sola lettura →
          </a>
        }
      />
    </AtelierSite>
  );
}
