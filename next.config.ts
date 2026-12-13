import type { NextConfig } from 'next';

/**
 * The hand-written site (home, daily song pads, Request a song) lives in public/ as plain
 * HTML and is served as is. trailingSlash keeps its URLs (/songs/, /request/) and the
 * relative links inside each pad working. A folder URL with no Next.js route falls back
 * to that folder's index.html.
 */
const nextConfig: NextConfig = {
  trailingSlash: true,
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  async rewrites() {
    return {
      beforeFiles: [{ source: '/', destination: '/index.html' }],
      afterFiles: [],
      fallback: [{ source: '/:path*/', destination: '/:path*/index.html' }],
    };
  },
};

export default nextConfig;
