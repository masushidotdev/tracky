import { createFileRoute } from '@tanstack/react-router';

import type { MarketingAuth } from '@/components/marketing/atelier';
import { DemoPageView } from '@/components/demo/demo-page';
import { loadMarketingAuth } from '@/lib/marketing/auth';
import { SITE_ORIGIN } from '@/lib/marketing/pages';
import { breadcrumbJsonLd, buildMarketingHead, ogImageFor, softwareAppJsonLd } from '@/lib/marketing/seo';

const path = '/demo';
const title = 'Tracky Demo — Interactive read-only budgeting dashboard';
const description =
  'Explore Tracky’s budgeting and cash-flow dashboard with sample euro data—no sign-up required. Preview Safe to spend, Plan progress, and balance history.';
const breadcrumbs = [
  { name: 'Home', path: '/' },
  { name: 'Demo', path },
];

export const Route = createFileRoute('/demo')({
  loader: loadMarketingAuth,
  head: () =>
    buildMarketingHead({
      title,
      description,
      locale: 'en',
      path,
      ogImage: ogImageFor('demo'),
      jsonLd: [
        softwareAppJsonLd({ url: SITE_ORIGIN + path, inLanguage: ['en', 'it'] }),
        breadcrumbJsonLd(breadcrumbs),
      ],
    }),
  component: DemoEn,
});

function DemoEn() {
  const auth = Route.useLoaderData();
  return <DemoEnView auth={auth} />;
}

export function DemoEnView({ auth, today }: { auth: MarketingAuth; today?: Date }) {
  return <DemoPageView auth={auth} locale="en" today={today} />;
}
