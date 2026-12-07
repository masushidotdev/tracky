import type { MarketingAuth } from '@/components/marketing/atelier';
import type { AppLocale } from '@/lib/i18n';
import { DemoPageShell } from '@/components/demo/demo-page';
import { DemoPlan } from '@/components/demo/demo-plan';

const demoPlanPageCopy = {
  en: {
    path: '/demo/plan',
    homeHref: '/',
    demoHref: '/demo',
    demoLabel: 'Demo',
    planLabel: 'Plan',
    heading: 'Zero-based plan demo',
    dek: 'In a zero-based plan, every euro of real income gets a job across category buckets until Ready to assign reaches zero. Inspect how a sample monthly euro household tracks Assigned, Activity, and Available without signing up.',
    backToDashboardLabel: '← Back to the dashboard demo',
  },
  it: {
    path: '/it/demo/piano',
    homeHref: '/it/',
    demoHref: '/it/demo',
    demoLabel: 'Demo',
    planLabel: 'Piano',
    heading: 'Demo del piano zero-based',
    dek: 'In un piano zero-based ogni euro di entrate reali riceve un compito tra i bucket di categoria finché Da assegnare arriva a zero. Esplora come una famiglia di esempio in euro tiene traccia di Assegnato, Attività e Disponibile senza registrazione.',
    backToDashboardLabel: '← Torna alla demo della dashboard',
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
      switcherLink={{ href: copy.demoHref, label: copy.backToDashboardLabel }}
    >
      <DemoPlan locale={locale} today={today} />
    </DemoPageShell>
  );
}
