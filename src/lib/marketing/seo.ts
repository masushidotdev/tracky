import { SITE_ORIGIN, alternateFor } from './pages';

import type { AppLocale } from '@/lib/i18n';

export type MarketingHead = {
  title: string;
  description: string;
  locale: AppLocale;
  /** absolute path of this page, e.g. `/it/prezzi` */
  path: string;
  /** absolute OG image URL (already absolute) */
  ogImage: string;
  /** JSON-LD blocks to inject */
  jsonLd: Array<Record<string, unknown>>;
};

/**
 * Builds the head() payload shared by every marketing route:
 * canonical, hreflang triple (en/it/x-default→EN), OG/Twitter, JSON-LD.
 */
export function buildMarketingHead(input: MarketingHead) {
  const canonical = `${SITE_ORIGIN}${input.path}`;
  const alternates = alternateFor(input.path);
  const enHref = `${SITE_ORIGIN}${alternates?.en ?? input.path}`;
  const itHref = `${SITE_ORIGIN}${alternates?.it ?? input.path}`;
  const ogLocale = input.locale === 'it' ? 'it_IT' : 'en_US';
  const ogLocaleAlternate = input.locale === 'it' ? 'en_US' : 'it_IT';

  return {
    meta: [
      { title: input.title },
      { name: 'description', content: input.description },
      { name: 'robots', content: 'index, follow' },
      { property: 'og:title', content: input.title },
      { property: 'og:description', content: input.description },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: canonical },
      { property: 'og:image', content: input.ogImage },
      { property: 'og:locale', content: ogLocale },
      { property: 'og:locale:alternate', content: ogLocaleAlternate },
      { property: 'og:site_name', content: 'Tracky' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: input.title },
      { name: 'twitter:description', content: input.description },
      { name: 'twitter:image', content: input.ogImage },
    ],
    links: [
      { rel: 'canonical', href: canonical },
      { rel: 'alternate', hrefLang: 'en', href: enHref },
      { rel: 'alternate', hrefLang: 'it', href: itHref },
      { rel: 'alternate', hrefLang: 'x-default', href: enHref },
    ],
    scripts: input.jsonLd.map((block) => ({
      type: 'application/ld+json',
      children: JSON.stringify(block),
    })),
  };
}

/** Base SoftwareApplication block — no ratings, no fake proof. */
export function softwareAppJsonLd(args: { url: string; inLanguage: Array<'en' | 'it'> }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Tracky',
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    url: args.url,
    license: 'https://github.com/masushidotdev/tracky/blob/main/LICENSE',
    author: { '@type': 'Organization', name: 'Tracky contributors' },
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    inLanguage: args.inLanguage,
  };
}

export function faqJsonLd(qa: Array<{ question: string; answer: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: qa.map((entry) => ({
      '@type': 'Question',
      name: entry.question,
      acceptedAnswer: { '@type': 'Answer', text: entry.answer },
    })),
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${SITE_ORIGIN}${item.path}`,
    })),
  };
}

export function blogPostingJsonLd(args: {
  headline: string;
  description: string;
  url: string;
  image: string;
  datePublished: string;
  dateModified: string;
  inLanguage: 'en' | 'it';
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: args.headline,
    description: args.description,
    url: args.url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': args.url },
    image: args.image,
    datePublished: args.datePublished,
    dateModified: args.dateModified,
    inLanguage: args.inLanguage,
    author: { '@type': 'Organization', name: 'Tracky contributors' },
    publisher: { '@type': 'Organization', name: 'Tracky contributors', url: SITE_ORIGIN },
  };
}

export function blogIndexJsonLd(args: {
  name: string;
  description: string;
  url: string;
  inLanguage: 'en' | 'it';
  posts: Array<{
    headline: string;
    url: string;
    datePublished: string;
    inLanguage: 'en' | 'it';
  }>;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    'name': args.name,
    'description': args.description,
    'url': args.url,
    'inLanguage': args.inLanguage,
    'publisher': { '@type': 'Organization', 'name': 'Tracky contributors', 'url': SITE_ORIGIN },
    'blogPost': args.posts.map((post) => ({
      '@type': 'BlogPosting',
      'headline': post.headline,
      'url': post.url,
      'datePublished': post.datePublished,
      'inLanguage': post.inLanguage,
    })),
  };
}

const OG_FILES: Record<string, string> = {
  home: 'og-home.png',
  pricing: 'og-pricing.png',
  faq: 'og-faq.png',
  'feature-plan': 'og-feature-plan.png',
  'feature-cashflow': 'og-feature-cashflow.png',
  'feature-banksync': 'og-feature-banksync.png',
  'feature-analyst': 'og-feature-analyst.png',
  'feature-reports': 'og-feature-reports.png',
  'for-couples': 'og-for-couples.png',
  'for-freelancers': 'og-for-freelancers.png',
  'open-source': 'og-open-source.png',
  'vs-spreadsheets': 'og-vs-spreadsheets.png',
  'guide-budget': 'og-guide-budget.png',
  'guide-cashflow': 'og-guide-cashflow.png',
  'guide-subscriptions': 'og-guide-subscriptions.png',
  'blog-v0-1-0': 'og-blog-v0-1-0.png',
  'blog-self-hosting-docker': 'og-blog-self-hosting-docker.png',
  'blog-tracky-vs-actual-budget': 'og-blog-tracky-vs-actual-budget.jpg',
  'blog-tracky-vs-ynab': 'og-blog-tracky-vs-ynab.jpg',
  'blog-tracky-vs-firefly-iii': 'og-blog-tracky-vs-firefly-iii.png',
  'blog-tracky-vs-goodbudget': 'og-blog-tracky-vs-goodbudget.png',
  'blog-connect-ai-assistant-mcp': 'og-blog-connect-ai-assistant-mcp.png',
  'blog-import-bank-csv-without-duplicates': 'og-blog-import-bank-csv-without-duplicates.png',
};

export function ogImageFor(key: string): string {
  return `${SITE_ORIGIN}/og/${OG_FILES[key] ?? 'og-default.png'}`;
}
