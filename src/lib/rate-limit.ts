/**
 * In-memory sliding window, per key (client IP, email). One PM2 process per box, so a
 * per-process window is enough; a restart only forgets recent counts.
 */
const hits = new Map<string, number[]>();

export function rateLimited(key: string, max: number, windowMs: number, now = Date.now()): boolean {
  const cutoff = now - windowMs;
  const list = (hits.get(key) || []).filter((t) => t > cutoff);
  if (list.length >= max) {
    hits.set(key, list);
    return true;
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => t > cutoff)) hits.delete(k);
  }
  return false;
}

export function clientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for') || '';
  return fwd.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
}
