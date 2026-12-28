import * as React from 'react';

import type { MarketingAuth } from '@/components/marketing/atelier';
import type { DemoCtaKind, DemoPlacement } from '@/lib/analytics/events';
import type { AppLocale } from '@/lib/i18n';
import { DemoAnalytics } from '@/components/demo/demo-analytics';
import { DemoDashboard } from '@/components/demo/demo-dashboard';
import { AtelierSite, AuthCta, Breadcrumb, Chip, ChipRow, FinalCta } from '@/components/marketing/atelier';
import { analyticsEvents, buildDemoCtaClickedProps, trackEvent } from '@/lib/analytics/events';

const sharedDemoCopy = {
  en: {
    homeHref: '/',
    breadcrumbAriaLabel: 'Breadcrumb',
    bannerAriaLabel: 'Demo notice',
    bannerBadge: 'Read-only demo',
    bannerText: 'Demo – fake data. Nothing here is real and nothing is saved.',
    ctaLoggedOut: 'Create your free account',
    ctaLoggedIn: 'Open your workspace →',
    backHomeLabel: 'Back to home',
    chips: ['No sign-up required', 'Fake EUR data', 'Read-only preview'] as const,
    finalHeadline: 'Ready to run Tracky with your own numbers?',
    finalMeta: '€0 hosted workspace · Manual accounts, browser-side CSV import, Plan, and Cash Flow',
    dockerHref: '/blog/self-hosting-tracky-docker',
    dockerLabel: 'Self-host with Docker →',
  },
  it: {
    homeHref: '/it/',
    breadcrumbAriaLabel: 'Percorso di navigazione',
    bannerAriaLabel: 'Avviso demo',
    bannerBadge: 'Demo in sola lettura',
    bannerText: 'Demo – dati finti. Niente qui è reale e niente viene salvato.',
    ctaLoggedOut: 'Crea il tuo account gratuito',
    ctaLoggedIn: 'Apri il tuo spazio →',
    backHomeLabel: 'Torna alla home',
    chips: ['Senza registrazione', 'Dati finti in EUR', 'Anteprima in sola lettura'] as const,
    finalHeadline: 'Vuoi usare Tracky con i tuoi numeri reali?',
    finalMeta: 'Spazio gratuito a 0 € · Conti manuali, import CSV nel browser, Piano e Flusso di cassa',
    dockerHref: '/it/blog/self-hosting-tracky-docker',
    dockerLabel: 'Self-host con Docker →',
  },
} as const;

export type DemoPageShellProps = {
  auth: MarketingAuth;
  locale: AppLocale;
  path: string;
  breadcrumbItems: Array<{ label: string; href?: string }>;
  heading: string;
  dek: string;
  bannerBadge?: string;
  modeChip?: string;
  switcherLink?: { href: string; label: string };
  switcherLinks?: Array<{ href: string; label: string }>;
  children: React.ReactNode;
};

export function DemoPageShell({
  auth,
  locale,
  path,
  breadcrumbItems,
  heading,
  dek,
  bannerBadge,
  modeChip,
  switcherLink,
  switcherLinks,
  children,
}: DemoPageShellProps) {
  const resolvedSwitcherLinks = switcherLinks ?? (switcherLink ? [switcherLink] : []);
  const copy = sharedDemoCopy[locale];
  const authCta: DemoCtaKind = auth.user ? 'open_app' : 'signup';
  const trackDemoCta = (cta: DemoCtaKind, placement: DemoPlacement) => {
    trackEvent(analyticsEvents.demoCtaClicked, buildDemoCtaClickedProps({ locale, cta, placement }), {
      sendBeacon: true,
    });
  };

  return (
    <AtelierSite locale={locale} auth={auth} currentPath={path}>
      <DemoAnalytics locale={locale} />
      <div className="mka-demo-banner" role="region" aria-label={copy.bannerAriaLabel}>
        <div className="mka-demo-container mka-demo-banner-inner">
          <p className="mka-demo-banner-copy">
            <Chip tone="marigold">{bannerBadge ?? copy.bannerBadge}</Chip>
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
          <Breadcrumb ariaLabel={copy.breadcrumbAriaLabel} items={breadcrumbItems} />
          <ChipRow>
            <Chip tone="cobalt">{copy.chips[0]}</Chip>
            <Chip tone="marigold">{copy.chips[1]}</Chip>
            <Chip tone="sage">{modeChip ?? copy.chips[2]}</Chip>
          </ChipRow>
          <h1 className="mka-hero-headline">{heading}</h1>
          <p className="mka-hero-dek">{dek}</p>
          {resolvedSwitcherLinks.length > 0 ? (
            <p className="mka-demo-switch">
              {resolvedSwitcherLinks.map((link) => (
                <a key={link.href} className="mka-text-link" href={link.href}>
                  {link.label}
                </a>
              ))}
            </p>
          ) : null}
        </div>
      </section>

      <section className="mka-demo-stage" aria-label={heading}>
        <div className="mka-demo-container">{children}</div>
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
          <a className="mka-btn-outline-light" href={copy.dockerHref} onClick={() => trackDemoCta('docker', 'final')}>
            {copy.dockerLabel}
          </a>
        }
      />
    </AtelierSite>
  );
}

const demoDashboardPageCopy = {
  en: {
    path: '/demo',
    homeHref: '/',
    breadcrumbTitle: 'Demo',
    heading: 'Interactive Tracky dashboard demo',
    dek: 'Explore Tracky’s Safe to spend breakdown, zero-based Plan progress, cash-flow projection, and balance history using fictional euro accounts. Click the Safe to spend card to inspect the breakdown sheet.',
    planDemoHref: '/demo/plan',
    planDemoLabel: 'See the zero-based plan demo →',
    cashflowDemoHref: '/demo/cash-flow',
    cashflowDemoLabel: 'Try the cash-flow forecast sandbox →',
  },
  it: {
    path: '/it/demo',
    homeHref: '/it/',
    breadcrumbTitle: 'Demo',
    heading: 'Demo interattiva della dashboard di Tracky',
    dek: 'Esplora il Disponibile dopo le spese, l’avanzamento del Piano zero-based, la proiezione del flusso di cassa e lo storico del saldo con conti finti in euro. Fai clic sulla scheda Disponibile dopo le spese per aprire il dettaglio.',
    planDemoHref: '/it/demo/piano',
    planDemoLabel: 'Guarda la demo del piano zero-based →',
    cashflowDemoHref: '/it/demo/flusso-di-cassa',
    cashflowDemoLabel: 'Prova la sandbox del flusso di cassa →',
  },
} as const;

export function DemoPageView({ auth, locale, today }: { auth: MarketingAuth; locale: AppLocale; today?: Date }) {
  const copy = demoDashboardPageCopy[locale];

  return (
    <DemoPageShell
      auth={auth}
      locale={locale}
      path={copy.path}
      breadcrumbItems={[{ label: 'Home', href: copy.homeHref }, { label: copy.breadcrumbTitle }]}
      heading={copy.heading}
      dek={copy.dek}
      switcherLinks={[
        { href: copy.planDemoHref, label: copy.planDemoLabel },
        { href: copy.cashflowDemoHref, label: copy.cashflowDemoLabel },
      ]}
    >
      <DemoDashboard locale={locale} today={today} />
    </DemoPageShell>
  );
}
