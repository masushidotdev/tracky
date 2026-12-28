import { createFileRoute } from '@tanstack/react-router';

import type { MarketingAuth } from '@/components/marketing/atelier';
import { DemoCashflowPageView } from '@/components/demo/demo-cashflow-page';
import { formatUtcIso, parseUtcIso } from '@/lib/demo/demo-cashflow-state';
import { loadMarketingAuth } from '@/lib/marketing/auth';
import { SITE_ORIGIN } from '@/lib/marketing/pages';
import { breadcrumbJsonLd, buildMarketingHead, ogImageFor, softwareAppJsonLd } from '@/lib/marketing/seo';

const path = '/demo/cash-flow';
const title = 'Tracky Cash-Flow Forecast Demo — Interactive what-if sandbox';
const description =
  'Test Tracky’s interactive cash-flow forecast sandbox in your browser—no sign-up required. Toggle what-if shocks and spot negative balances early.';
const breadcrumbs = [
  { name: 'Home', path: '/' },
  { name: 'Demo', path: '/demo' },
  { name: 'Cash flow', path },
];

export const Route = createFileRoute('/demo_/cash-flow')({
  loader: async () => {
    const auth = await loadMarketingAuth();
    return { auth, todayIso: formatUtcIso(new Date()) };
  },
  head: () =>
    buildMarketingHead({
      title,
      description,
      locale: 'en',
      path,
      ogImage: ogImageFor('demo-cashflow'),
      jsonLd: [softwareAppJsonLd({ url: SITE_ORIGIN + path, inLanguage: ['en', 'it'] }), breadcrumbJsonLd(breadcrumbs)],
    }),
  component: DemoCashflowEn,
});

function DemoCashflowEn() {
  const { auth, todayIso } = Route.useLoaderData();
  return <DemoCashflowEnView auth={auth} today={parseUtcIso(todayIso)} />;
}

export function DemoCashflowEnView({ auth, today }: { auth: MarketingAuth; today?: Date }) {
  return <DemoCashflowPageView auth={auth} locale="en" today={today} />;
}
