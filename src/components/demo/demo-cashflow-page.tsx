import type { MarketingAuth } from '@/components/marketing/atelier';
import type { AppLocale } from '@/lib/i18n';
import { DemoCashflow } from '@/components/demo/demo-cashflow';
import { DemoPageShell } from '@/components/demo/demo-page';

const demoCashflowPageCopy = {
  en: {
    path: '/demo/cash-flow',
    homeHref: '/',
    demoHref: '/demo',
    planHref: '/demo/plan',
    demoLabel: 'Demo',
    cashflowLabel: 'Cash flow',
    bannerBadge: 'Interactive sandbox',
    modeChip: 'Interactive sandbox',
    heading: 'Cash-flow forecast demo',
    dek: 'See how upcoming bills, payday timing, and unexpected shocks shape your daily balance over 30, 60, or 90 days. Toggle what-if scenarios, edit monthly amounts, or add custom expenses right in your browser—no sign-up required.',
    backToDashboardLabel: '← Back to the dashboard demo',
    planSandboxLabel: 'Try the zero-based plan sandbox →',
  },
  it: {
    path: '/it/demo/flusso-di-cassa',
    homeHref: '/it/',
    demoHref: '/it/demo',
    planHref: '/it/demo/piano',
    demoLabel: 'Demo',
    cashflowLabel: 'Flusso di cassa',
    bannerBadge: 'Sandbox interattiva',
    modeChip: 'Sandbox interattiva',
    heading: 'Demo del flusso di cassa',
    dek: 'Scopri come scadenze ricorrenti, data dello stipendio e spese impreviste muovono il saldo giornaliero su 30, 60 o 90 giorni. Attiva scenari ipotetici, modifica gli importi o aggiungi nuove spese nel browser, senza registrazione.',
    backToDashboardLabel: '← Torna alla demo della dashboard',
    planSandboxLabel: 'Prova la sandbox del piano zero-based →',
  },
} as const;

export function DemoCashflowPageView({
  auth,
  locale,
  today,
}: {
  auth: MarketingAuth;
  locale: AppLocale;
  today?: Date;
}) {
  const copy = demoCashflowPageCopy[locale];

  return (
    <DemoPageShell
      auth={auth}
      locale={locale}
      path={copy.path}
      breadcrumbItems={[
        { label: 'Home', href: copy.homeHref },
        { label: copy.demoLabel, href: copy.demoHref },
        { label: copy.cashflowLabel },
      ]}
      heading={copy.heading}
      dek={copy.dek}
      bannerBadge={copy.bannerBadge}
      modeChip={copy.modeChip}
      switcherLinks={[
        { href: copy.demoHref, label: copy.backToDashboardLabel },
        { href: copy.planHref, label: copy.planSandboxLabel },
      ]}
    >
      <DemoCashflow locale={locale} today={today} />
    </DemoPageShell>
  );
}
