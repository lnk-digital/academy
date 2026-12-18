import type { Context, MiddlewareHandler } from 'hono';
import { AppError } from './errors';
import type { AppEnv } from './types';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateLimitBucket>();

function getClientIp(c: Context<AppEnv>): string {
  return (
    c.req.header('cf-connecting-ip') ||
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    'local'
  );
}

function pruneExpired(now: number): void {
  if (buckets.size < 2000) return;
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

export interface RateLimitOptions {
  maxRequests: number;
  windowMs: number;
  keySuffix?: (c: Context<AppEnv>) => string;
}

/**
 * Lightweight in-memory sliding-window rate limiter for Cloudflare Workers isolates.
 */
export function rateLimit(options: RateLimitOptions): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const now = Date.now();
    pruneExpired(now);

    const ip = getClientIp(c);
    const suffix = options.keySuffix ? options.keySuffix(c) : '';
    const key = `${c.req.path}:${ip}:${suffix}`;

    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      await next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      c.header('Retry-After', String(retryAfterSec));
      throw new AppError(
        429,
        'RATE_LIMIT_EXCEEDED',
        'تم تجاوز الحد المسموح من المحاولات، يرجى الانتظار قليلاً ثم المحاولة مرة أخرى'
      );
    }

    existing.count += 1;
    await next();
  };
}
