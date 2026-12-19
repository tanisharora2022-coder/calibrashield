/**
 * Lightweight in-memory sliding-window rate limiter & client-IP extractor.
 * Protects /api/evaluate from quota abuse and /api/policies/sync from brute-force key guessing.
 */

export interface RateLimitConfig {
  bucket: string;
  maxRequests: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const bucketStore = new Map<string, number[]>();

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "local";
}

export function checkRateLimit(
  clientKey: string,
  config: RateLimitConfig,
  nowMs: number = Date.now()
): RateLimitResult {
  const key = `${config.bucket}:${clientKey}`;
  const cutoff = nowMs - config.windowMs;
  const existing = bucketStore.get(key) ?? [];
  const active = existing.filter((ts) => ts > cutoff);

  if (active.length >= config.maxRequests) {
    const oldest = active[0] ?? nowMs;
    const retryMs = Math.max(1_000, oldest + config.windowMs - nowMs);
    bucketStore.set(key, active);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryMs / 1_000),
    };
  }

  active.push(nowMs);
  bucketStore.set(key, active);

  // Prevent unbounded memory growth across many unique IPs
  if (bucketStore.size > 2_000) {
    const firstKey = bucketStore.keys().next().value;
    if (firstKey) bucketStore.delete(firstKey);
  }

  return {
    allowed: true,
    remaining: Math.max(0, config.maxRequests - active.length),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitBuckets(): void {
  bucketStore.clear();
}

export function checkContentLengthLimit(
  request: Request,
  maxBytes: number
): boolean {
  const raw = request.headers.get("content-length");
  if (!raw) return true;
  const bytes = Number.parseInt(raw, 10);
  if (!Number.isFinite(bytes) || bytes < 0) return false;
  return bytes <= maxBytes;
}
