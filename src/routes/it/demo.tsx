import { createFileRoute } from '@tanstack/react-router';

import type { MarketingAuth } from '@/components/marketing/atelier';
import { DemoPageView } from '@/components/demo/demo-page';
import { loadMarketingAuth } from '@/lib/marketing/auth';
import { SITE_ORIGIN } from '@/lib/marketing/pages';
import { breadcrumbJsonLd, buildMarketingHead, ogImageFor, softwareAppJsonLd } from '@/lib/marketing/seo';

const path = '/it/demo';
const title = 'Demo Tracky — Dashboard interattiva in sola lettura';
const description =
  'Esplora la dashboard di Tracky per budget e flusso di cassa con dati finti in euro, senza registrazione. Anteprima di Disponibile, Piano e saldo storico.';
const breadcrumbs = [
  { name: 'Home', path: '/it/' },
  { name: 'Demo', path },
];

export const Route = createFileRoute('/it/demo')({
  loader: loadMarketingAuth,
  head: () =>
    buildMarketingHead({
      title,
      description,
      locale: 'it',
      path,
      ogImage: ogImageFor('demo'),
      jsonLd: [
        softwareAppJsonLd({ url: SITE_ORIGIN + path, inLanguage: ['it', 'en'] }),
        breadcrumbJsonLd(breadcrumbs),
      ],
    }),
  component: DemoIt,
});

function DemoIt() {
  const auth = Route.useLoaderData();
  return <DemoItView auth={auth} />;
}

export function DemoItView({ auth, today }: { auth: MarketingAuth; today?: Date }) {
  return <DemoPageView auth={auth} locale="it" today={today} />;
}
