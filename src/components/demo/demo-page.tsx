import type { MarketingAuth } from '@/components/marketing/atelier';
import type { DemoCtaKind, DemoPlacement } from '@/lib/analytics/events';
import type { AppLocale } from '@/lib/i18n';
import { DemoAnalytics } from '@/components/demo/demo-analytics';
import { DemoDashboard } from '@/components/demo/demo-dashboard';
import { AtelierSite, AuthCta, Breadcrumb, Chip, ChipRow, FinalCta } from '@/components/marketing/atelier';
import { analyticsEvents, buildDemoCtaClickedProps, trackEvent } from '@/lib/analytics/events';

const demoPageCopy = {
  en: {
    path: '/demo',
    homeHref: '/',
    breadcrumbAriaLabel: 'Breadcrumb',
    breadcrumbTitle: 'Demo',
    bannerAriaLabel: 'Demo notice',
    bannerBadge: 'Read-only demo',
    bannerText: 'Demo – fake data. Nothing here is real and nothing is saved.',
    ctaLoggedOut: 'Create your free account',
    ctaLoggedIn: 'Open your workspace →',
    backHomeLabel: 'Back to home',
    chips: ['No sign-up required', 'Fake EUR data', 'Read-only preview'],
    heading: 'Interactive Tracky dashboard demo',
    dek: 'Explore Tracky’s Safe to spend breakdown, zero-based Plan progress, cash-flow projection, and balance history using fictional euro accounts. Click the Safe to spend card to inspect the breakdown sheet.',
    finalHeadline: 'Ready to run Tracky with your own numbers?',
    finalMeta: '€0 hosted workspace · Manual accounts, browser-side CSV import, Plan, and Cash Flow',
    dockerHref: '/blog/self-hosting-tracky-docker',
    dockerLabel: 'Self-host with Docker →',
  },
  it: {
    path: '/it/demo',
    homeHref: '/it/',
    breadcrumbAriaLabel: 'Percorso di navigazione',
    breadcrumbTitle: 'Demo',
    bannerAriaLabel: 'Avviso demo',
    bannerBadge: 'Demo in sola lettura',
    bannerText: 'Demo – dati finti. Niente qui è reale e niente viene salvato.',
    ctaLoggedOut: 'Crea il tuo account gratuito',
    ctaLoggedIn: 'Apri il tuo spazio →',
    backHomeLabel: 'Torna alla home',
    chips: ['Senza registrazione', 'Dati finti in EUR', 'Anteprima in sola lettura'],
    heading: 'Demo interattiva della dashboard di Tracky',
    dek: 'Esplora il Disponibile dopo le spese, l’avanzamento del Piano zero-based, la proiezione del flusso di cassa e lo storico del saldo con conti finti in euro. Fai clic sulla scheda Disponibile dopo le spese per aprire il dettaglio.',
    finalHeadline: 'Vuoi usare Tracky con i tuoi numeri reali?',
    finalMeta: 'Spazio gratuito a 0 € · Conti manuali, import CSV nel browser, Piano e Flusso di cassa',
    dockerHref: '/it/blog/self-hosting-tracky-docker',
    dockerLabel: 'Self-host con Docker →',
  },
} as const;

export function DemoPageView({ auth, locale, today }: { auth: MarketingAuth; locale: AppLocale; today?: Date }) {
  const copy = demoPageCopy[locale];
  const authCta: DemoCtaKind = auth.user ? 'open_app' : 'signup';
  const trackDemoCta = (cta: DemoCtaKind, placement: DemoPlacement) => {
    trackEvent(analyticsEvents.demoCtaClicked, buildDemoCtaClickedProps({ locale, cta, placement }), {
      sendBeacon: true,
    });
  };

  return (
    <AtelierSite locale={locale} auth={auth} currentPath={copy.path}>
      <DemoAnalytics locale={locale} />
      <div className="mka-demo-banner" role="region" aria-label={copy.bannerAriaLabel}>
        <div className="mka-demo-container mka-demo-banner-inner">
          <p className="mka-demo-banner-copy">
            <Chip tone="marigold">{copy.bannerBadge}</Chip>
            <span>{copy.bannerText}</span>
          </p>
          <div className="mka-demo-banner-actions">
            <AuthCta
              auth={auth}
              locale={locale}
              ctaLocation="marketing"
              variant="primary"
              loggedOutLabel={copy.ctaLoggedOut}
              loggedInLabel={copy.ctaLoggedIn}
              onCtaClick={() => trackDemoCta(authCta, 'banner')}
            />
            <a
              className="mka-btn-secondary mka-btn-secondary--sm"
              href={copy.homeHref}
              onClick={() => trackDemoCta('home', 'banner')}
            >
              {copy.backHomeLabel}
            </a>
          </div>
        </div>
      </div>

      <section className="mka-demo-header">
        <div className="mka-demo-container">
          <Breadcrumb
            ariaLabel={copy.breadcrumbAriaLabel}
            items={[{ label: 'Home', href: copy.homeHref }, { label: copy.breadcrumbTitle }]}
          />
          <ChipRow>
            <Chip tone="cobalt">{copy.chips[0]}</Chip>
            <Chip tone="marigold">{copy.chips[1]}</Chip>
            <Chip tone="sage">{copy.chips[2]}</Chip>
          </ChipRow>
          <h1 className="mka-hero-headline">{copy.heading}</h1>
          <p className="mka-hero-dek">{copy.dek}</p>
        </div>
      </section>

      <section className="mka-demo-stage" aria-label={copy.heading}>
        <div className="mka-demo-container">
          <DemoDashboard locale={locale} today={today} />
        </div>
      </section>

      <FinalCta
        headline={copy.finalHeadline}
        meta={copy.finalMeta}
        primaryCta={
          <AuthCta
            auth={auth}
            locale={locale}
            ctaLocation="marketing"
            variant="marigold"
            loggedOutLabel={copy.ctaLoggedOut}
            loggedInLabel={copy.ctaLoggedIn}
            onCtaClick={() => trackDemoCta(authCta, 'final')}
          />
        }
        secondaryCta={
          <a
            className="mka-btn-outline-light"
            href={copy.dockerHref}
            onClick={() => trackDemoCta('docker', 'final')}
          >
            {copy.dockerLabel}
          </a>
        }
      />
    </AtelierSite>
  );
}
