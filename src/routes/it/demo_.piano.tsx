import { createFileRoute } from '@tanstack/react-router';

import type { MarketingAuth } from '@/components/marketing/atelier';
import { DemoPlanPageView } from '@/components/demo/demo-plan-page';
import { loadMarketingAuth } from '@/lib/marketing/auth';
import { SITE_ORIGIN } from '@/lib/marketing/pages';
import { breadcrumbJsonLd, buildMarketingHead, ogImageFor, softwareAppJsonLd } from '@/lib/marketing/seo';

const path = '/it/demo/piano';
const title = 'Demo Piano Tracky — Piano zero-based in sola lettura';
const description =
  'Esplora il Piano zero-based di Tracky con dati finti in euro, senza registrazione. Vedi Da assegnare a zero insieme ad Assegnato, Attività e Disponibile.';
const breadcrumbs = [
  { name: 'Home', path: '/it/' },
  { name: 'Demo', path: '/it/demo' },
  { name: 'Piano', path },
];

export const Route = createFileRoute('/it/demo_/piano')({
  loader: loadMarketingAuth,
  head: () =>
    buildMarketingHead({
      title,
      description,
      locale: 'it',
      path,
      ogImage: ogImageFor('demo-plan'),
      jsonLd: [softwareAppJsonLd({ url: SITE_ORIGIN + path, inLanguage: ['it', 'en'] }), breadcrumbJsonLd(breadcrumbs)],
    }),
  component: DemoPlanIt,
});

function DemoPlanIt() {
  const auth = Route.useLoaderData();
  return <DemoPlanItView auth={auth} />;
}

export function DemoPlanItView({ auth, today }: { auth: MarketingAuth; today?: Date }) {
  return <DemoPlanPageView auth={auth} locale="it" today={today} />;
}
