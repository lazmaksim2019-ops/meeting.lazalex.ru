/**
 * Tiny in-memory rate limiter, one bucket per client IP.
 * The app runs as a single Node process on one server, so an in-memory
 * map is enough and keeps the deployment free of extra services.
 * It protects the shared model quota from accidental loops and bots.
 */

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 10;

const buckets = new Map<string, number[]>();

export function isRateLimited(ip: string, now = Date.now()): boolean {
  // Keep the map bounded: sweep expired buckets once it grows large.
  if (buckets.size > 10_000) {
    for (const [key, times] of buckets) {
      if (times.every((t) => now - t >= WINDOW_MS)) buckets.delete(key);
    }
  }
  const recent = (buckets.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    buckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  buckets.set(ip, recent);
  return false;
}
