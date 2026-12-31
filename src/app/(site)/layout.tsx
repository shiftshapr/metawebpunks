/* eslint-disable @next/next/no-css-tags */
import type { Metadata, Viewport } from 'next';
import { AuthProvider } from '@/lib/auth-context';
import { SiteNav } from './SiteNav';

export const metadata: Metadata = {
  title: 'Metaweb Punks',
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: '#e79a22' };

/** Next.js pages for visitors, in the same look as the plain HTML pages in public/ (home.css). */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="/home.css" />
        <link rel="stylesheet" href="/request/request.css" />
        <link rel="stylesheet" href="/support/support.css" />
      </head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="top">
          <a className="brand" href="/"><span className="brand-name">Metaweb Punks</span></a>
          <SiteNav />
        </header>
        <AuthProvider>
          <main id="main">{children}</main>
        </AuthProvider>
        <footer className="site-footer">
          <div className="wrap">
            <div className="footer-inner">
              <p>&copy; Metaweb Punks. Contact: <a href="mailto:contact@metawebpunks.xyz">contact@metawebpunks.xyz</a></p>
              <div className="footer-links">
                <a href="/support/">Support</a>
                <a href="https://x.com/metawebpunks" target="_blank" rel="noopener noreferrer">X</a>
                <a href="https://theoverweb.org">Overweb</a>
                <a href="https://webfour.foundation">Webfour</a>
              </div>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
