// @vitest-environment jsdom
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';

import { extractVisibleText } from './test-html';
import { AtelierSite, AuthCta } from '@/components/marketing/atelier';
import { B2AppCta } from '@/components/marketing/atelier/b2-sections';
import { HomeEnView } from '@/routes/index';
import { HomeItView } from '@/routes/it/index';

const loggedOutAuth = {
  user: null,
  signInUrl: 'https://auth.trytracky.app/sign-in',
  signUpUrl: 'https://auth.trytracky.app/sign-up',
};

const loggedInAuth = {
  user: { id: 'user_test_123' },
  signInUrl: 'https://auth.trytracky.app/sign-in',
  signUpUrl: 'https://auth.trytracky.app/sign-up',
};

describe('Signup & hosted-app CTA copy (demo reserved for /demo and /it/demo)', () => {
  test('AuthCta and B2AppCta default logged-out and logged-in labels match the EN/IT glossary', () => {
    expect(
      extractVisibleText(
        renderToStaticMarkup(React.createElement(AuthCta, { auth: loggedOutAuth, locale: 'en', ctaLocation: 'marketing' })),
      ),
    ).toBe('Start free →');
    expect(
      extractVisibleText(
        renderToStaticMarkup(React.createElement(AuthCta, { auth: loggedOutAuth, locale: 'it', ctaLocation: 'marketing' })),
      ),
    ).toBe('Inizia gratis →');

    expect(
      extractVisibleText(
        renderToStaticMarkup(React.createElement(AuthCta, { auth: loggedInAuth, locale: 'en', ctaLocation: 'marketing' })),
      ),
    ).toBe('Open the app →');
    expect(
      extractVisibleText(
        renderToStaticMarkup(React.createElement(AuthCta, { auth: loggedInAuth, locale: 'it', ctaLocation: 'marketing' })),
      ),
    ).toBe("Apri l'app →");

    expect(
      extractVisibleText(renderToStaticMarkup(React.createElement(B2AppCta, { auth: loggedOutAuth, locale: 'en' }))),
    ).toBe('Start free →');
    expect(
      extractVisibleText(renderToStaticMarkup(React.createElement(B2AppCta, { auth: loggedOutAuth, locale: 'it' }))),
    ).toBe('Inizia gratis →');

    expect(
      extractVisibleText(renderToStaticMarkup(React.createElement(B2AppCta, { auth: loggedInAuth, locale: 'en' }))),
    ).toBe('Open the app →');
    expect(
      extractVisibleText(renderToStaticMarkup(React.createElement(B2AppCta, { auth: loggedInAuth, locale: 'it' }))),
    ).toBe("Apri l'app →");
  });

  test('AtelierSite header nav uses Cloud vs self-host / Cloud o self-host and keeps Demo pointing to /demo', () => {
    const enHtml = renderToStaticMarkup(
      <AtelierSite locale="en" auth={loggedOutAuth} currentPath="/">
        {null}
      </AtelierSite>,
    );
    expect(enHtml).toContain('<a href="#deployment">Cloud vs self-host</a>');
    expect(enHtml).toContain('<a href="/demo">Demo</a>');
    expect(enHtml).not.toContain('Demo vs self-host');
    expect(enHtml).not.toContain('Try the demo free');
    expect(enHtml).not.toContain('Try demo →');

    const itHtml = renderToStaticMarkup(
      <AtelierSite locale="it" auth={loggedOutAuth} currentPath="/it/">
        {null}
      </AtelierSite>,
    );
    expect(itHtml).toContain('<a href="#deployment">Cloud o self-host</a>');
    expect(itHtml).toContain('<a href="/it/demo">Demo</a>');
    expect(itHtml).not.toContain('Demo vs self-host');
    expect(itHtml).not.toContain('Prova gratis la demo');
    expect(itHtml).not.toContain('Prova demo →');

    const enLoggedInHtml = renderToStaticMarkup(
      <AtelierSite locale="en" auth={loggedInAuth} currentPath="/pricing">
        {null}
      </AtelierSite>,
    );
    expect(enLoggedInHtml).toContain('<a href="/open-source">Cloud vs self-host</a>');
    expect(enLoggedInHtml).toContain('Open the app →');
    expect(enLoggedInHtml).toContain('Open app →');
    expect(enLoggedInHtml).not.toContain('Open the demo');
    expect(enLoggedInHtml).not.toContain('Open demo →');

    const itLoggedInHtml = renderToStaticMarkup(
      <AtelierSite locale="it" auth={loggedInAuth} currentPath="/it/prezzi">
        {null}
      </AtelierSite>,
    );
    expect(itLoggedInHtml).toContain('<a href="/it/open-source">Cloud o self-host</a>');
    expect(itLoggedInHtml).toContain('Apri l&#x27;app →');
    expect(itLoggedInHtml).not.toContain('Apri la demo');
    expect(itLoggedInHtml).not.toContain('Apri demo →');
  });

  test('rendered EN and IT home HTML keeps /demo CTA and never calls signup a demo', () => {
    const enHomeHtml = renderToStaticMarkup(React.createElement(HomeEnView, { auth: loggedOutAuth }));
    const enVisible = extractVisibleText(enHomeHtml);
    expect(enHomeHtml).toContain('<a class="mka-btn-secondary" href="/demo">Try the demo →</a>');
    expect(enVisible).toContain('Start free →');
    expect(enVisible).toContain('Cloud vs self-host');
    expect(enVisible).not.toContain('Try the demo free');
    expect(enVisible).not.toMatch(/hosted demo/i);

    const itHomeHtml = renderToStaticMarkup(React.createElement(HomeItView, { auth: loggedOutAuth }));
    const itVisible = extractVisibleText(itHomeHtml);
    expect(itHomeHtml).toContain('<a class="mka-btn-secondary" href="/it/demo">Prova la demo →</a>');
    expect(itVisible).toContain('Inizia gratis →');
    expect(itVisible).toContain('Cloud o self-host');
    expect(itVisible).not.toContain('Prova gratis la demo');
    expect(itVisible).not.toMatch(/demo ospitata/i);
  });
});
