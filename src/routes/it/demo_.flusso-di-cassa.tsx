import { createFileRoute } from '@tanstack/react-router';

import type { MarketingAuth } from '@/components/marketing/atelier';
import { DemoCashflowPageView } from '@/components/demo/demo-cashflow-page';
import { formatUtcIso, parseUtcIso } from '@/lib/demo/demo-cashflow-state';
import { loadMarketingAuth } from '@/lib/marketing/auth';
import { SITE_ORIGIN } from '@/lib/marketing/pages';
import { breadcrumbJsonLd, buildMarketingHead, ogImageFor, softwareAppJsonLd } from '@/lib/marketing/seo';

const path = '/it/demo/flusso-di-cassa';
const title = 'Demo Flusso di cassa Tracky — Sandbox interattiva';
const description =
  'Prova la sandbox interattiva del flusso di cassa di Tracky nel browser, senza registrazione. Attiva scenari ipotetici e scopri subito i saldi negativi.';
const breadcrumbs = [
  { name: 'Home', path: '/it/' },
  { name: 'Demo', path: '/it/demo' },
  { name: 'Flusso di cassa', path },
];

export const Route = createFileRoute('/it/demo_/flusso-di-cassa')({
  loader: async () => {
    const auth = await loadMarketingAuth();
    return { auth, todayIso: formatUtcIso(new Date()) };
  },
  head: () =>
    buildMarketingHead({
      title,
      description,
      locale: 'it',
      path,
      ogImage: ogImageFor('demo-cashflow'),
      jsonLd: [softwareAppJsonLd({ url: SITE_ORIGIN + path, inLanguage: ['it', 'en'] }), breadcrumbJsonLd(breadcrumbs)],
    }),
  component: DemoCashflowIt,
});

function DemoCashflowIt() {
  const { auth, todayIso } = Route.useLoaderData();
  return <DemoCashflowItView auth={auth} today={parseUtcIso(todayIso)} />;
}

export function DemoCashflowItView({ auth, today }: { auth: MarketingAuth; today?: Date }) {
  return <DemoCashflowPageView auth={auth} locale="it" today={today} />;
}
