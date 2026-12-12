import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { URLS } from '@promptlab/config/site';
import { Analytics } from '@/components/Analytics';
import { FixtureNotice } from '@/components/editorial';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { getSite } from '@/lib/site';
import './globals.css';

export function generateMetadata(): Metadata {
  const { env } = getSite();
  const description =
    'Tested AI prompts for photography, product images, graphic design and 3D, plus downloadable Claude skills — each documented with the model, date and limitations.';
  const other: Record<string, string> = {};
  if ((env.ads.mode === 'verify' || env.ads.mode === 'live') && env.ads.publisherId) {
    other['google-adsense-account'] = env.ads.publisherId;
  }
  return {
    metadataBase: new URL(`${env.siteUrl}/`),
    title: { default: env.siteName, template: `%s — ${env.siteName}` },
    description,
    applicationName: env.siteName,
    robots: env.indexable ? { index: true, follow: true } : { index: false, follow: false },
    alternates: { types: { 'application/rss+xml': [{ url: URLS.rss(), title: `${env.siteName} RSS` }] } },
    ...(env.searchConsoleVerification ? { verification: { google: env.searchConsoleVerification } } : {}),
    other: env.contentMode === 'fixtures' ? { ...other, 'promptlab-content-mode': 'fixtures' } : other,
    formatDetection: { telephone: false, email: false, address: false },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#faf9f6',
  colorScheme: 'light',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const { env, index } = getSite();
  const adsLive =
    env.ads.mode === 'live' &&
    env.ads.approved &&
    env.ads.publisherId &&
    env.deployEnv === 'production' &&
    env.contentMode === 'production';
  return (
    <html lang="en-GB">
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only-focusable fixed top-3 left-3 z-50 rounded-full bg-ink px-4 py-3 text-[0.9375rem] font-semibold text-surface no-underline"
        >
          Skip to content
        </a>
        {env.contentMode === 'fixtures' && <FixtureNotice />}
        <SiteHeader siteName={env.siteName} />
        <main id="main" tabIndex={-1} className="outline-none">
          {children}
        </main>
        <SiteFooter
          siteName={env.siteName}
          social={env.social}
          pages={index.pages.map((p) => ({ slug: p.slug, title: p.title }))}
        />
        <Analytics gaId={env.analytics.gaId} consentMode={env.analytics.consentMode} />
        {adsLive && (
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${env.ads.publisherId}`}
            crossOrigin="anonymous"
          />
        )}
      </body>
    </html>
  );
}
