/**
 * Web3Auth Sapphire Devnet client ID for this deployment. No default: production and
 * staging each set their own in the PM2 config (desirableproperties.org learned the hard
 * way that a fallback lets staging run on production's ID unnoticed).
 */
export function getWeb3AuthClientId(): string {
  const clientId = String(process.env.WEB3AUTH_CLIENT_ID_DEVNET || '').trim();
  if (!clientId) {
    throw new Error('WEB3AUTH_CLIENT_ID_DEVNET is not set. Sign-in is disabled until it is set (see ecosystem*.config.js).');
  }
  return clientId;
}

/** Devnet only by design: Web3Auth sapphire_mainnet is a paid plan the estate does not hold. */
export function getWeb3AuthPublicConfig() {
  return {
    clientId: getWeb3AuthClientId(),
    web3AuthNetwork: 'sapphire_devnet',
    googleVerifier: 'web3auth-google-sapphire-devnet',
  };
}

/** Gov Hub verifies the Web3Auth idToken and returns the estate account. Prefer a loopback URL when Gov Hub runs on the same box. */
export function getGovHubAuthBaseUrl(): string {
  const internal = String(process.env.GOVHUB_INTERNAL_BASE_URL || '').trim();
  if (internal) return internal.replace(/\/$/, '');
  return String(process.env.GOVHUB_BASE_URL || 'https://interfacehub.net').trim().replace(/\/$/, '');
}
