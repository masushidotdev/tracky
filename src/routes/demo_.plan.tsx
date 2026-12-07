import { createFileRoute } from '@tanstack/react-router';

import type { MarketingAuth } from '@/components/marketing/atelier';
import { DemoPlanPageView } from '@/components/demo/demo-plan-page';
import { loadMarketingAuth } from '@/lib/marketing/auth';
import { SITE_ORIGIN } from '@/lib/marketing/pages';
import { breadcrumbJsonLd, buildMarketingHead, ogImageFor, softwareAppJsonLd } from '@/lib/marketing/seo';

const path = '/demo/plan';
const title = 'Tracky Plan Demo — Read-only zero-based budgeting plan';
const description =
  'Explore Tracky’s zero-based Plan with sample euro buckets—no sign-up required. See Ready to assign at zero alongside Assigned, Activity, and Available.';
const breadcrumbs = [
  { name: 'Home', path: '/' },
  { name: 'Demo', path: '/demo' },
  { name: 'Plan', path },
];

export const Route = createFileRoute('/demo_/plan')({
  loader: loadMarketingAuth,
  head: () =>
    buildMarketingHead({
      title,
      description,
      locale: 'en',
      path,
      ogImage: ogImageFor('demo-plan'),
      jsonLd: [softwareAppJsonLd({ url: SITE_ORIGIN + path, inLanguage: ['en', 'it'] }), breadcrumbJsonLd(breadcrumbs)],
    }),
  component: DemoPlanEn,
});

function DemoPlanEn() {
  const auth = Route.useLoaderData();
  return <DemoPlanEnView auth={auth} />;
}

export function DemoPlanEnView({ auth, today }: { auth: MarketingAuth; today?: Date }) {
  return <DemoPlanPageView auth={auth} locale="en" today={today} />;
}
