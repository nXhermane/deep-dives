import type { RequestHandler } from 'express';
import { TooManyRequests } from '../lib/errors.ts';

interface RateLimitOptions {
  limit: number;
  windowMs: number;
  key: (request: Parameters<RequestHandler>[0]) => string;
}

export function rateLimit(options: RateLimitOptions): RequestHandler {
  const attempts = new Map<string, { count: number; expiresAt: number }>();

  return (req, _res, next) => {
    const now = Date.now();
    if (attempts.size >= 10_000) {
      for (const [key, attempt] of attempts) {
        if (attempt.expiresAt <= now) attempts.delete(key);
      }
    }

    const key = options.key(req);
    const current = attempts.get(key);
    if (current && current.expiresAt > now) {
      if (current.count >= options.limit) throw new TooManyRequests(current.expiresAt - now);
      current.count += 1;
    } else {
      if (attempts.size >= 10_000) {
        const oldestKey = attempts.keys().next().value;
        if (oldestKey !== undefined) {
          attempts.delete(oldestKey);
        }
      }
      attempts.set(key, { count: 1, expiresAt: now + options.windowMs });
    }

    next();
  };
}
