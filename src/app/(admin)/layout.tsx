/* eslint-disable @next/next/no-css-tags */
import type { Metadata } from 'next';
import { AuthProvider } from '@/lib/auth-context';
import './app.css';

export const metadata: Metadata = {
  title: 'Metaweb Punks',
  robots: { index: false },
};

/** Layout for /admin/. The support page has its own layout in (site); the rest of the site is plain HTML in public/. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fahkwang:wght@400;600;700&family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Space+Grotesk:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        <link rel="stylesheet" href="/styles.css" />
      </head>
      <body>
        <header className="site-header">
          <a className="brand" href="/">
            <span className="brand-mark">MP</span>
            <span>Metaweb Punks</span>
          </a>
          <nav className="site-nav is-open-desktop" aria-label="Primary">
            <a href="/songs/">Daily Bangers</a>
            <a href="/request/">Request a song</a>
            <a href="/support/">Support</a>
          </nav>
        </header>
        <AuthProvider>
          <main id="main" className="app-main">
            {children}
          </main>
        </AuthProvider>
      </body>
    </html>
  );
}
