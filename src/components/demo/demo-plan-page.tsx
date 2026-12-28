import type { MarketingAuth } from '@/components/marketing/atelier';
import type { AppLocale } from '@/lib/i18n';
import { DemoPageShell } from '@/components/demo/demo-page';
import { DemoPlan } from '@/components/demo/demo-plan';

const demoPlanPageCopy = {
  en: {
    path: '/demo/plan',
    homeHref: '/',
    demoHref: '/demo',
    cashflowHref: '/demo/cash-flow',
    demoLabel: 'Demo',
    planLabel: 'Plan',
    bannerBadge: 'Interactive sandbox',
    modeChip: 'Interactive sandbox',
    heading: 'Zero-based plan demo',
    dek: 'In a zero-based plan, every euro of income gets a job across category buckets until Ready to assign reaches zero. Edit any bucket, add a sample bonus, or clear and budget from scratch right in your browser—no sign-up required.',
    backToDashboardLabel: '← Back to the dashboard demo',
    cashflowSandboxLabel: 'Try the cash-flow forecast sandbox →',
  },
  it: {
    path: '/it/demo/piano',
    homeHref: '/it/',
    demoHref: '/it/demo',
    cashflowHref: '/it/demo/flusso-di-cassa',
    demoLabel: 'Demo',
    planLabel: 'Piano',
    bannerBadge: 'Sandbox interattiva',
    modeChip: 'Sandbox interattiva',
    heading: 'Demo del piano zero-based',
    dek: 'In un piano zero-based ogni euro di entrate riceve un compito tra i bucket di categoria finché Da assegnare arriva a zero. Modifica qualsiasi bucket, aggiungi un bonus di esempio o riparti da zero nel browser, senza registrazione.',
    backToDashboardLabel: '← Torna alla demo della dashboard',
    cashflowSandboxLabel: 'Prova la sandbox del flusso di cassa →',
  },
} as const;

export function DemoPlanPageView({ auth, locale, today }: { auth: MarketingAuth; locale: AppLocale; today?: Date }) {
  const copy = demoPlanPageCopy[locale];

  return (
    <DemoPageShell
      auth={auth}
      locale={locale}
      path={copy.path}
      breadcrumbItems={[
        { label: 'Home', href: copy.homeHref },
        { label: copy.demoLabel, href: copy.demoHref },
        { label: copy.planLabel },
      ]}
      heading={copy.heading}
      dek={copy.dek}
      bannerBadge={copy.bannerBadge}
      modeChip={copy.modeChip}
      switcherLinks={[
        { href: copy.demoHref, label: copy.backToDashboardLabel },
        { href: copy.cashflowHref, label: copy.cashflowSandboxLabel },
      ]}
    >
      <DemoPlan locale={locale} today={today} />
    </DemoPageShell>
  );
}
