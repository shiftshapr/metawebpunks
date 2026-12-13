// Staging (box #2, staging branch): staging.metawebpunks.xyz. Uses dev Gov Hub.
const { app } = require('./ecosystem.shared');

module.exports = {
  apps: [
    app({
      name: 'metawebpunks-staging',
      port: 3032,
      env: {
        MWP_ENV: 'staging',
        MWP_PUBLIC_BASE: 'https://staging.metawebpunks.xyz',
        GOVHUB_BASE_URL: 'https://dev.interfacehub.net',
        // Web3Auth Sapphire Devnet client ID (estate staging project). staging.metawebpunks.xyz must be an allowed origin.
        WEB3AUTH_CLIENT_ID_DEVNET: 'BL4DIH0p1zqK3qT6GfVIL4V7YIuIlo5po89t5CgkyxnhRYAZOHg4Gs3huxO63UFloj9uJ9LRkbD8n8Ha3FhR2a4',
      },
    }),
  ],
};
