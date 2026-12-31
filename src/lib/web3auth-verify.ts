/** Identity fields from a Web3Auth idToken's claims (the token itself is verified by Gov Hub). */
export function identityFromWeb3AuthClaims(claims: Record<string, unknown>) {
  const verifierId = String(claims.userId || claims.sub || '').trim();
  if (!verifierId) throw new Error('Token missing userId');
  return {
    verifierId,
    email: claims.email ? String(claims.email).trim().toLowerCase() : null,
    name: claims.name ? String(claims.name).trim() : null,
    profileImage: claims.profileImage ? String(claims.profileImage).trim() : null,
  };
}
