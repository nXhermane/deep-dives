import type { Pool } from 'pg';
import type { RequestHandler } from 'express';
import { Unauthorized } from '../lib/errors.ts';
import { authQueries } from '../modules/auth/auth.queries.ts';
import { verifyAccessToken } from '../modules/auth/auth.service.ts';
import type { JwtSecret } from '../lib/env.ts';

export function authenticate(pool: Pool, jwtSecret: JwtSecret): RequestHandler {
  return async (req, res, next) => {
    const authorization = req.get('authorization');
    const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);
    if (!match) throw new Unauthorized();

    let claims: Awaited<ReturnType<typeof verifyAccessToken>>;
    try {
      claims = await verifyAccessToken(match[1], jwtSecret);
    } catch {
      throw new Unauthorized();
    }

    const user = await authQueries.findActiveSessionUser(pool, claims.userId, claims.sessionId);
    if (!user) throw new Unauthorized();
    res.locals.auth = user;
    next();
  };
}
