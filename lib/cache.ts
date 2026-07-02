interface CacheEntry {
  buffer: Buffer;
  title: string;
  createdAt: number;
}

const TTL_MS = 15 * 60 * 1000;
const MAX_ENTRIES = 50;

// In-memory only: best-effort caching within a single warm server instance. Serverless
// cold starts (e.g. a fresh Vercel invocation) will simply miss and re-crawl.
const cache = new Map<string, CacheEntry>();

function evictExpired(): void {
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (now - entry.createdAt > TTL_MS) cache.delete(key);
  }
}

export function getCachedPdf(key: string): CacheEntry | undefined {
  evictExpired();
  return cache.get(key);
}

export function setCachedPdf(key: string, buffer: Buffer, title: string): void {
  evictExpired();
  if (cache.size >= MAX_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(key, { buffer, title, createdAt: Date.now() });
}
