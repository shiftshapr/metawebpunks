'use client';

import { useState } from 'react';

/** The string of flags, as in the plain HTML pages in public/ (site.js does the menu button there). */
export function SiteNav() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="nav-toggle" type="button" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen((o) => !o)}>
        Menu
      </button>
      <nav id="site-nav" className={open ? 'site-nav is-open' : 'site-nav'} aria-label="Primary">
        <a href="/#listen">Listen</a>
        <a href="/songs/">Daily Bangers</a>
        <a href="/request/">Request a song</a>
        <a href="/#collection">Collection</a>
        <a href="/bangers/">Album Bangers</a>
        <a href="/#overweb">Overweb</a>
      </nav>
    </>
  );
}
