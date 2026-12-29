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

const PUBLISH_DATE = '2026-12-10';
const MODIFIED_DATE = '2026-12-10';
const ARTICLE_PATH = '/it/blog/tracky-vs-firefly-iii';
const ARTICLE_TITLE = 'Tracky vs Firefly III: quale scegliere?';

const DEMO_URL = `${SITE_ORIGIN}/it/demo`;
const PLAN_DEMO_URL = `${SITE_ORIGIN}/it/demo/piano`;
const PRICING_URL = `${SITE_ORIGIN}/it/prezzi`;
const OPEN_SOURCE_URL = `${SITE_ORIGIN}/it/open-source`;
const CASH_FLOW_URL = `${SITE_ORIGIN}/it/funzioni/flusso-di-cassa`;
const ZERO_BASED_PLAN_URL = `${SITE_ORIGIN}/it/funzioni/piano-zero-based`;
const ZERO_BASED_GUIDE_URL = `${SITE_ORIGIN}/it/guide/budget-zero-based`;
const FOR_COUPLES_URL = `${SITE_ORIGIN}/it/per-coppie-e-famiglie`;
const DOCKER_GUIDE_URL = `${SITE_ORIGIN}/it/blog/self-hosting-tracky-docker`;
const VS_YNAB_ARTICLE_URL = `${SITE_ORIGIN}/it/blog/tracky-vs-ynab`;
const VS_ACTUAL_ARTICLE_URL = `${SITE_ORIGIN}/it/blog/tracky-vs-actual-budget`;

const FIREFLY_DEMO_DOC_URL = 'https://docs.firefly-iii.org/explanation/firefly-iii/about/demo/';

export const trackyVsFireflyIiiArticleItFaq: Array<FaqItem> = [
  {
    q: 'Firefly III supporta il budget a base zero?',
    a: 'No. La documentazione di Firefly III spiega che non supporterà il budget a base zero in stile YNAB perché segue un modello diverso. Decidi a inizio mese quanto vuoi spendere, imposti alcuni budget mensili attorno a quella cifra e tieni le entrate separate dal processo di budget e spesa, senza dover allocare tutto fino a zero.',
  },
  {
    q: 'Esiste una versione ospitata di Firefly III?',
    a: 'No. Le FAQ ufficiali di Firefly III precisano che non esiste una versione cloud: è un software self-hosted da installare autonomamente. Esiste però un sito demo pubblico ufficiale con accesso dimostrativo per provare l’interfaccia prima dell’installazione.',
  },
  {
    q: 'Che licenza usa Firefly III?',
    a: 'Firefly III usa la licenza GNU AGPLv3, una licenza copyleft in base alla quale le modifiche devono essere rilasciate con la stessa licenza AGPLv3, anche quando esegui una versione modificata su un server web. Tracky usa la licenza permissiva MIT.',
  },
  {
    q: 'Posso passare da Firefly III a Tracky?',
    a: 'Tracky non dispone di un importatore dedicato per Firefly III. Puoi esportare i movimenti in formato CSV dalla pagina /export di Firefly III e importarli in Tracky tramite l’importazione CSV nel browser con mappatura delle colonne.',
  },
  {
    q: 'Firefly III gestisce più valute?',
    a: 'Sì. Ogni conto in Firefly III ha una valuta principale, i movimenti possono includere un importo in valuta estera e i tassi di cambio opzionali (disattivati per impostazione predefinita) permettono di mostrare gli importi nella valuta primaria. Tracky usa invece una sola valuta per Piano, senza conversioni silenziose.',
  },
];

export const Route = createFileRoute('/it/blog/tracky-vs-firefly-iii')({
  loader: loadMarketingAuth,
  head: () => {
    const description =
      'Guida del maintainer di Tracky a confronto con Firefly III: budget a base zero, flusso di cassa, valute, importazioni, self-hosting e licenze.';
    const url = `${SITE_ORIGIN}${ARTICLE_PATH}`;
    const image = ogImageFor('blog-tracky-vs-firefly-iii');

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
        faqJsonLd(trackyVsFireflyIiiArticleItFaq.map((entry) => ({ question: entry.q, answer: entry.a }))),
        breadcrumbJsonLd([
          { name: 'Home', path: '/it/' },
          { name: 'Blog', path: '/it/blog' },
          { name: ARTICLE_TITLE, path: ARTICLE_PATH },
        ]),
      ],
    });
  },
  component: TrackyVsFireflyIiiIt,
});

function TrackyVsFireflyIiiIt() {
  const auth = Route.useLoaderData();
  return <TrackyVsFireflyIiiItView auth={auth} />;
}

export function TrackyVsFireflyIiiItView({ auth }: { auth: MarketingAuth }) {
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
                <Chip tone="marigold">Self-hosted</Chip>
                <time className="mka-stamp" dateTime={PUBLISH_DATE}>
                  10 dic 2026
                </time>
              </ChipRow>

              <h1 className="mka-hero-headline">
                Tracky vs Firefly III: <span className="mka-accent-ink">quale scegliere?</span>
              </h1>

              <p className="mka-hero-dek">
                Entrambi sono gestori di finanza personale gratuiti, open source e installabili in self-hosting. Partono
                però da idee diverse di budget e fanno scelte molto distinte su valute, previsioni, hosting e licenze.
              </p>

              <aside aria-label="Collegamenti rapidi" className="mka-hero-actions">
                <a className="mka-btn-primary mka-btn-primary--lg" href={PLAN_DEMO_URL}>
                  Prova la demo del Piano →
                </a>
                <a className="mka-btn-secondary" href={DEMO_URL}>
                  Prova la demo della dashboard →
                </a>
              </aside>
            </div>
          </div>
        </header>

        {/* 1. START HERE */}
        <Section id="start-here" tone="parchment">
          <SectionHead
            kicker="Per iniziare"
            title="Premessa, fonti e perché i due progetti divergono"
            subtitle="Open source e self-hosting da entrambe le parti, ma costruiti su modelli mentali diversi."
          />

          <div className="mka-b1-prose">
            <p>
              Sono il maintainer di Tracky. Ho scritto questa guida per aiutare chi confronta strumenti open source di
              finanza personale a fare una scelta ragionata, senza fingere che Tracky superi Firefly III in tutto.
              Firefly III è un gestore di finanza personale self-hosted e vince chiaramente su multi-valuta, Data
              Importer separato, API ed ecosistema di terze parti e accesso locale.
            </p>
            <p>
              Sia Tracky sia Firefly III sono app di finanza personale gratuite, open source e installabili in
              self-hosting, ma nascono attorno a idee diverse di cosa significhi fare budget. Questa scelta influenza
              tutto: da come distribuisci il denaro fino al bisogno di un container cron o alla presenza di un
              calendario datato del flusso di cassa.
            </p>
            <p>
              Tutti i fatti su Firefly III riportati qui arrivano dal suo sito ufficiale, dalla documentazione e dalle
              release su GitHub (ultima versione stabile v6.7.15, pubblicata il 1° dicembre 2026), verificati il{' '}
              <strong>10 dicembre 2026</strong>.
            </p>
          </div>
        </Section>

        {/* 2, 3, 4. BUDGETING, LOOKING AHEAD, CURRENCIES & ACCOUNTING */}
        <Section id="budgeting-and-model">
          <SectionHead
            kicker="Modello di base"
            title="Due idee di budget, guardare avanti e gestione delle valute"
            subtitle="La differenza principale non è una lista di spunte, ma il modo in cui ogni app ti fa ragionare sul denaro."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="01" title="Due idee di budget">
              <p>
                La documentazione di <strong>Firefly III</strong> (&ldquo;What Firefly III isn’t&rdquo;) dichiara in
                modo esplicito che non supporterà il budget a base zero in stile YNAB perché funziona in modo
                fondamentalmente diverso. L’approccio è decidere a inizio mese quanto vuoi spendere, impostare pochi
                budget mensili attorno a quella cifra e mettere le entrate nei risparmi. Non devi allocare tutto fino a
                zero e le entrate restano separate da budget e spese: non puoi assegnare un’entrata a un budget per
                aumentarne automaticamente il limite.
              </p>
              <p>
                In Firefly III i budget raggruppano solo le uscite e agiscono come tetti di spesa per periodo
                (giornaliero, settimanale, mensile, trimestrale, semestrale o annuale). L’importo di un budget va
                impostato a ogni periodo; gli auto-budget e i budget incrementali richiedono un cron job attivo. Gli
                obiettivi di risparmio vanno nei <em>piggy bank</em> (salvadanai), che suddividono il denaro presente su
                un conto: il denaro nei piggy bank non viene sottratto dal saldo totale del conto.
              </p>
              <p>
                <strong>Tracky</strong> nasce sull’<a href={ZERO_BASED_GUIDE_URL}>assegnazione a base zero</a>. Nella griglia del{' '}
                <a href={ZERO_BASED_PLAN_URL}>Piano</a> ogni bucket mostra <em>Assegnato</em>, <em>Attività</em> e{' '}
                <em>Disponibile</em>, alimentati dai saldi liquidi osservati finché <em>Da assegnare</em> arriva a zero.
                I bucket supportano target a cadenza <em>Settimanale</em>, <em>Mensile</em>, <em>Annuale</em> e{' '}
                <em>Personalizzata</em>, mentre l’<em>Assegnazione automatica</em> offre sei strategie —{' '}
                <em>Sotto-finanziato</em>, <em>Assegnato il mese scorso</em>, <em>Speso il mese scorso</em>,{' '}
                <em>Media assegnata</em>, <em>Azzera assegnato</em> e <em>Azzera disponibile</em> — mostrando sempre
                un’anteprima completa prima della conferma.
              </p>
              <p>
                Per provare l’assegnazione a base zero in Tracky prima di registrarti, apri la{' '}
                <a href={PLAN_DEMO_URL}>demo interattiva del Piano</a> (dati finti in euro, senza registrazione).
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="02" title="Guardare avanti">
              <p>
                La pagina &ldquo;What Firefly III isn’t&rdquo; di <strong>Firefly III</strong> chiarisce che il progetto
                non supporterà previsioni, proiezioni o pianificazione finanziaria. Offre però le{' '}
                <em>subscriptions</em> (abbonamenti o bollette ricorrenti attese con importo minimo e massimo e una data
                prevista, utili per stimare quanto ti aspetti di spendere, senza aggiornare automaticamente i budget)
                insieme alle transazioni ricorrenti.
              </p>
              <p>
                <strong>Tracky</strong> affianca al Piano un{' '}
                <a href={CASH_FLOW_URL}>calendario del Flusso di cassa</a> datato e il dato{' '}
                <em>Disponibile dopo le spese</em> in dashboard. Stipendi, bollette pianificate, abbonamenti attivi,
                rate ed estratti conto delle carte vengono disposti in ordine di data contro la liquidità osservata per
                individuare in anticipo eventuali cali. Resta sempre una stima di pianificazione basata sulle voci
                registrate, mai una garanzia.
              </p>
              <p>
                Puoi esplorare dashboard, dettaglio del Disponibile dopo le spese e scadenze in arrivo nella{' '}
                <a href={DEMO_URL}>demo della dashboard in sola lettura</a> (dati finti in euro, senza registrazione).
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="03" title="Valute e contabilità">
              <p>
                <strong>Firefly III vince sul multi-valuta.</strong> Si descrive come un sistema di contabilità in
                partita doppia con movimenti in più valute e gestione integrata delle passività (prestiti e mutui). Ogni
                conto ha una valuta principale, i movimenti possono portare un importo in valuta estera e i tassi di
                cambio opzionali — disattivati per impostazione predefinita, scaricati dal web solo se lo consenti —
                permettono di visualizzare gli importi nella valuta primaria.
              </p>
              <p>
                <strong>Tracky</strong> mantiene una sola valuta per Piano, senza conversioni silenziose, e raggruppa
                totali in dashboard e report per valuta. Gestisce conti, carte di credito, prestiti e rate, ma non è un
                software di contabilità in partita doppia. Se operi spesso su più valute e vuoi viste aggregate con
                conversione, Firefly III è la scelta più adatta.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 5, 6, 7, 8, 9. IMPORTS, RUNNING IT, LICENCES, ECOSYSTEM, DATA */}
        <Section id="operations-and-ownership" tone="parchment">
          <SectionHead
            kicker="Gestione e proprietà"
            title="Importazioni, regole, self-hosting, licenze e dati"
            subtitle="I compromessi operativi che contano quando usi lo strumento ogni settimana."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="04" title="Importare i movimenti e gestire le regole">
              <p>
                <strong>Firefly III</strong> si affida a <em>Firefly III Data Importer</em>, uno strumento separato con
                installazione dedicata. Importa file CSV e CAMT.05x e può scaricare i movimenti da provider di terze
                parti (come Enable Banking e SimpleFIN). Firefly III mette inoltre in evidenza sulla propria homepage un
                motore di regole avanzato come elemento centrale per la gestione automatica delle transazioni.
              </p>
              <p>
                <strong>Tracky</strong> integra l’importazione CSV direttamente nel browser: il file viene letto in
                locale con mappatura guidata delle colonne e anteprima <em>Valida / Duplicata / Errore</em> prima del
                salvataggio. Le regole di categorizzazione di Tracky in Impostazioni sono regole di categoria più
                semplici: confrontano esercente o descrizione per <em>contiene</em>, <em>uguale a</em> o{' '}
                <em>inizia con</em>, possono aggiungere fino a 10 tag e nascondere i movimenti dai Report. La
                sincronizzazione bancaria PSD2 (Enable Banking) è disattivata sull’app ospitata e funziona solo su
                un’istanza self-hosted configurata con le tue credenziali.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="05" title="Come eseguirlo e come accedere">
              <p>
                <strong>Firefly III</strong> è solo self-hosted: le sue FAQ precisano che non esiste una versione cloud
                e che è pensato per utenti con competenze tecniche che lo installano in autonomia. È disponibile
                un’immagine Docker e il file Docker Compose predefinito include un container database MariaDB (
                <code>mariadb:lts</code>) e un container cron (necessario per auto-budget, transazioni ricorrenti,
                avvisi sugli abbonamenti e tassi di cambio). Funziona in modo completamente isolato — contatta server
                esterni solo se lo abiliti esplicitamente — e usa un login locale (email e password) con 2FA. Prima di
                installarlo, puoi provarlo sul{' '}
                <a href={FIREFLY_DEMO_DOC_URL} target="_blank" rel="noopener noreferrer">
                  sito demo pubblico ufficiale ↗
                </a>{' '}
                con credenziali dimostrative.
              </p>
              <p>
                <strong>Tracky</strong> offre un’app ospitata su trytracky.app a <strong>0 € oggi</strong> (vedi{' '}
                <a href={PRICING_URL}>Prezzi</a>) per iniziare senza gestire un server, oppure il self-hosting con Docker
                Compose e backend Convex self-hosted su volume SQLite (vedi la{' '}
                <a href={DOCKER_GUIDE_URL}>guida al self-hosting con Docker</a>). Un confine da chiarire con onestà:
                anche in self-hosting l’accesso usa WorkOS AuthKit, che è un servizio esterno. Nella build self-hosted
                la telemetria di prodotto è disattivata.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="06" title="Licenze">
              <p>
                <strong>Firefly III</strong> è distribuito con licenza <strong>GNU AGPLv3</strong> (copyleft): se lo
                modifichi e lo distribuisci — oppure esegui una versione modificata su un server web — devi rendere
                disponibile agli utenti il codice sorgente modificato sotto AGPLv3.
              </p>
              <p>
                <strong>Tracky</strong> è distribuito con licenza <strong>MIT</strong> (vedi{' '}
                <a href={OPEN_SOURCE_URL}>Open source</a>), una licenza permissiva che consente uso, modifica e
                ridistribuzione mantenendo l’avviso di copyright e licenza. È una descrizione fattuale delle due
                licenze, non una consulenza legale.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="07" title="Utenti, condivisione, mobile ed ecosistema">
              <p>
                <strong>Firefly III</strong> supporta più utenti su una singola installazione, ciascuno con una propria
                amministrazione separata. Condividere una stessa amministrazione con un’altra persona non è ancora
                supportato (la documentazione segnala che è in lavorazione). Non esiste un’app desktop — è tutto via
                web — né un’app mobile ufficiale, ma la documentazione elenca app mobile di terze parti costruite sulla
                sua API, tra cui Waterfly III e Photuris III per Android e Abacus e FireFlow per iPhone. Mette a
                disposizione un’ampia API REST JSON, webhook e un ecosistema comunitario che comprende l’integrazione
                con Home Assistant e server MCP.
              </p>
              <p>
                <strong>Tracky</strong> è oggi uno <a href={FOR_COUPLES_URL}>spazio di lavoro monoutente</a> senza login
                multi-utente separati, ed è solo un’app web (da telefono si usa via browser). Dalle Impostazioni puoi
                scaricare l’esportazione JSON versione 3 dei tuoi dati.
              </p>
            </B1ArticleEntry>

            <B1ArticleEntry num="08" title="Dati ed esportazione">
              <p>
                <strong>Firefly III</strong> esporta i movimenti in CSV dalla pagina <code>/export</code>, mentre da
                riga di comando può esportare conti, budget, categorie, tag, transazioni ricorrenti, regole, abbonamenti
                e piggy bank. La documentazione avverte di non usare l’esportazione come backup, ma di fare il backup
                diretto del database.
              </p>
              <p>
                <strong>Tracky</strong> offre l’esportazione JSON versione 3 dalle Impostazioni (conti, movimenti,
                categorie, regole, piani, target, sottoscrizioni, voci pianificate, salvadanai, linee di credito e
                impostazioni), mentre i Report esportano CSV aggregati per valuta (non i singoli movimenti). In
                self-hosting Docker, fai il backup del volume SQLite <code>convex-data</code> insieme ai segreti del
                file <code>.env</code>.
              </p>
            </B1ArticleEntry>
          </div>
        </Section>

        {/* 10 & 11. WHERE EACH IS STRONGER / FITS */}
        <Section id="tradeoffs">
          <SectionHead
            kicker="Compromessi reali"
            title="Dove Firefly III è più forte e quando Tracky può fare al caso tuo"
            subtitle="Punti di forza dichiarati con chiarezza da entrambe le parti."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="09" title="Dove Firefly III è più forte">
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Multi-valuta con conversione opzionale:</strong> movimenti in valuta estera e tassi di cambio
                  opzionali per visualizzare gli importi nella valuta principale.
                </li>
                <li>
                  <strong>Data Importer separato:</strong> importa file CSV e CAMT.05x e scarica movimenti da provider
                  di terze parti come Enable Banking e SimpleFIN.
                </li>
                <li>
                  <strong>Motore di regole:</strong> gestione automatica dei movimenti tramite regole integrata come
                  funzione centrale.
                </li>
                <li>
                  <strong>API REST JSON, webhook ed ecosistema di terze parti:</strong> app mobile comunitarie (Waterfly
                  III, Photuris III, Abacus, FireFlow), integrazione Home Assistant e server MCP.
                </li>
                <li>
                  <strong>Più utenti separati sulla stessa installazione:</strong> ogni utente ha la propria
                  amministrazione isolata sul medesimo server.
                </li>
                <li>
                  <strong>Accesso locale con 2FA:</strong> autenticazione autonoma senza dipendere da un servizio di
                  identità esterno.
                </li>
                <li>
                  <strong>Documentazione e canali di supporto propri:</strong> documentazione estesa e canali
                  comunitari come GitHub Discussions.
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="10" title="Quando Tracky può fare al caso tuo">
              <ul className="mka-b1-plain-list">
                <li>
                  <strong>Assegnazione a base zero:</strong> <em>Da assegnare</em>, target per bucket e{' '}
                  <em>Assegnazione automatica</em> con anteprima su sei strategie.
                </li>
                <li>
                  <strong>Calendario del Flusso di cassa e Disponibile dopo le spese:</strong> stipendi, bollette,
                  abbonamenti, rate ed estratti conto ordinati per data contro la liquidità osservata.
                </li>
                <li>
                  <strong>App ospitata a 0 € oggi:</strong> puoi iniziare subito senza configurare né mantenere un
                  server.
                </li>
                <li>
                  <strong>Licenza MIT:</strong> licenza open source permissiva per leggere, modificare o ospitare il
                  codice.
                </li>
                <li>
                  <strong>Prodotto e documentazione bilingue EN/IT:</strong> interfaccia e guide utente mantenute in
                  inglese e in italiano.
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
            subtitle="Scegli il modello e la gestione tecnica che manterrai davvero nel tempo."
          />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="11" title="Scegli Firefly III se…">
              <ul className="mka-b1-plain-list">
                <li>
                  Cerchi il modello a partita doppia descritto da Firefly III, gestione multi-valuta e conversione opzionale dei tassi di
                  cambio.
                </li>
                <li>
                  Preferisci budget come limiti di spesa e piggy bank invece di assegnare ogni euro fino a zero.
                </li>
                <li>
                  Vuoi un self-hosting completamente isolato con login locale, 2FA e più amministrazioni utente
                  separate.
                </li>
                <li>
                  Fai affidamento su API REST JSON, webhook, importazioni CAMT.05x, Home Assistant o app mobile di terze
                  parti.
                </li>
              </ul>
            </B1ArticleEntry>

            <B1ArticleEntry num="12" title="Scegli Tracky se…">
              <ul className="mka-b1-plain-list">
                <li>
                  Vuoi l’assegnazione a base zero con <em>Da assegnare</em>, target e <em>Assegnazione automatica</em>{' '}
                  con anteprima.
                </li>
                <li>
                  Vuoi un calendario datato del Flusso di cassa e la stima <em>Disponibile dopo le spese</em> accanto al
                  budget.
                </li>
                <li>
                  Preferisci iniziare su un’app ospitata a 0 € oggi senza gestire un server (con il self-hosting Docker
                  MIT come opzione).
                </li>
                <li>
                  Cerchi un progetto con licenza MIT, interfaccia e documentazione curate in italiano e in inglese.
                </li>
              </ul>
            </B1ArticleEntry>

            <div className="mka-b1-prose">
              <p>
                <strong>Se usi già Firefly III e funziona per te, tienilo.</strong> Uno strumento che tieni aggiornato
                ogni settimana vale molto più che migrare solo per provare qualcosa di nuovo.
              </p>
              <p>
                Se stai ancora valutando, entrambi i progetti si possono provare prima di decidere: Firefly III mette a
                disposizione un{' '}
                <a href={FIREFLY_DEMO_DOC_URL} target="_blank" rel="noopener noreferrer">
                  sito demo pubblico ufficiale ↗
                </a>, mentre Tracky offre una <a href={DEMO_URL}>demo della dashboard senza account</a> e una{' '}
                <a href={PLAN_DEMO_URL}>demo interattiva del Piano</a> con dati finti in euro. Se in futuro volessi
                spostare i movimenti da Firefly III a Tracky, esporta il CSV da Firefly III e importalo tramite la
                mappatura colonne di Tracky: non esiste un importatore dedicato per Firefly III.
              </p>
            </div>
          </div>
        </Section>

        {/* 13. FAQ */}
        <Section id="faq">
          <SectionHead
            kicker="FAQ"
            title="Domande frequenti prima di scegliere"
            subtitle="Risposte dirette su budget a base zero, hosting, licenze, migrazione e valute."
          />
          <B1ArticleFaqList items={trackyVsFireflyIiiArticleItFaq} />
        </Section>

        {/* 14. SOURCES */}
        <Section id="sources" tone="parchment">
          <SectionHead kicker="Documentazione" title="Fonti" subtitle="Verifica del 10 dicembre 2026" />

          <div className="mka-b1-article-stack">
            <B1ArticleEntry num="F" title="Sito ufficiale, documentazione e release di Firefly III">
              <ul className="mka-b1-plain-list">
                <li>
                  <a href="https://www.firefly-iii.org/" target="_blank" rel="noopener noreferrer">
                    Sito ufficiale di Firefly III ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/firefly-iii/about/introduction/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Introduzione a Firefly III (self-hosting, Docker, 2FA, passività) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/more-information/what-its-not/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Cosa non è Firefly III (budget a base zero, previsioni, condivisione) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/financial-concepts/budgets/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Concetto di budget in Firefly III ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/how-to/firefly-iii/finances/budgets/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Come gestire i budget in Firefly III ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/financial-concepts/piggy-banks/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Piggy bank in Firefly III ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/financial-concepts/subscriptions/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Subscriptions (spese ricorrenti) in Firefly III ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/how-to/firefly-iii/features/currencies/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Valute in Firefly III ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/financial-concepts/exchange-rates/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Tassi di cambio in Firefly III ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/data-importer/introduction/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Introduzione a Firefly III Data Importer ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/tutorials/data-importer/data-providers/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Provider dati di Firefly III Data Importer (Enable Banking, SimpleFIN) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/tutorials/firefly-iii/exporting-data/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Esportare i dati da Firefly III ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/how-to/firefly-iii/advanced/cron/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Cron job e Docker Compose di Firefly III ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/references/faq/firefly-iii/general/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    FAQ generali di Firefly III (multi-utente, nessuna versione cloud, zero-sum) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/references/firefly-iii/third-parties/apps/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    App di terze parti per Firefly III (mobile, Home Assistant, server MCP) ↗
                  </a>
                </li>
                <li>
                  <a href={FIREFLY_DEMO_DOC_URL} target="_blank" rel="noopener noreferrer">
                    Sito demo ufficiale di Firefly III ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://docs.firefly-iii.org/explanation/more-information/license/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Licenza di Firefly III (GNU AGPLv3) ↗
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/firefly-iii/firefly-iii/releases"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Release GitHub di Firefly III (ultima stabile v6.7.15, 1 dic 2026) ↗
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
                  <a href={PLAN_DEMO_URL}>Demo interattiva del Piano (dati finti in euro, senza registrazione)</a>
                </li>
              </ul>
            </B1ArticleEntry>
          </div>
        </Section>
      </article>

      {/* OUTSIDE <article>: RELATED + FINAL CTA */}
      <RelatedLinksSection
        kicker="Continua a leggere"
        title="Prova la demo del Piano, confronta le altre alternative o leggi la guida al self-hosting."
        items={[
          {
            kicker: 'Demo',
            title: 'Prova la demo interattiva del Piano',
            description: 'Modifica bucket zero-based e Da assegnare nel browser con dati finti in euro, senza registrazione.',
            href: '/it/demo/piano',
            ctaLabel: 'Apri la demo del Piano →',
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
            title: 'Tracky vs YNAB: quale scegliere?',
            description: 'Confronto su budget a base zero, spese annuali, flusso di cassa, banche, prezzi e possesso dei dati.',
            href: '/it/blog/tracky-vs-ynab',
            ctaLabel: "Leggi l'articolo →",
          },
          {
            kicker: 'Articolo',
            title: 'Tracky vs Actual Budget: quale scegliere?',
            description: 'Due budget planner zero-based con licenza MIT a confronto su flusso quotidiano, desktop e self-hosting.',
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
            kicker: 'Guida',
            title: 'Guida al budget zero-based',
            description: 'Come funziona nella pratica assegnare fino a zero il denaro già presente sui conti.',
            href: '/it/guide/budget-zero-based',
            ctaLabel: 'Leggi la guida →',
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
