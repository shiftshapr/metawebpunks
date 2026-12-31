// Production (box #1, main branch): metawebpunks.com (metawebpunks.xyz redirects here)
const { app } = require('./ecosystem.shared');

module.exports = {
  apps: [
    app({
      name: 'metawebpunks',
      port: 3031,
      env: {
        MWP_ENV: 'prod',
        MWP_PUBLIC_BASE: 'https://metawebpunks.com',
        GOVHUB_BASE_URL: 'https://interfacehub.net',
        // Web3Auth Sapphire Devnet client ID: public, fixed per environment (estate production project).
        // https://metawebpunks.com must be on its allowed origins in the Web3Auth dashboard.
        WEB3AUTH_CLIENT_ID_DEVNET: 'BKvRj4akAwrNHHk4UyYCC4zt9KWigdiuosCX5-idVNclsk9hPPQ4_b8grcl0JF4NhT26oLWb3O5K949SVv6lTGk',
      },
    }),
  ],
};
