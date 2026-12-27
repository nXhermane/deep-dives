import express, { type CookieOptions } from 'express';
import type { Pool } from 'pg';
import { Unauthorized } from '../../lib/errors.ts';
import { authenticate } from '../../middlewares/authenticate.ts';
import { rateLimit } from '../../middlewares/rate-limit.ts';
import { validate } from '../../middlewares/validate.ts';
import {
  LoginSchema,
  PasswordRecoverySchema,
  PasswordResetSchema,
  RefreshSchema,
  RegisterSchema,
} from './auth.types.ts';
import {
  loginUser,
  logout,
  registerUser,
  requestPasswordRecovery,
  resetPassword,
  rotateRefreshToken,
  type RecoveryTokenSink,
} from './auth.service.ts';
import { env, type JwtSecret } from '../../lib/env.ts';

interface AuthRouterOptions {
  jwtSecret: JwtSecret;
  recoveryTokenSink?: RecoveryTokenSink;
}

const RATE_WINDOW_MS = 15 * 60 * 1000;
const COOKIE_NAME = 'refresh_token';
const COOKIE_PATH = '/api/auth';

type HeaderAndBodyRequest = Pick<express.Request, 'get' | 'body'>;

function cookieOptions():CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: COOKIE_PATH,
  };
}

function getCookie(req: HeaderAndBodyRequest, name: string): string | undefined {
  const cookies = req.get('cookie')?.split(';') ?? [];
  for (const cookie of cookies) {
    const separator = cookie.indexOf('=');
    if (separator < 0 || cookie.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(cookie.slice(separator + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function usesJsonTokenTransport(req: HeaderAndBodyRequest): boolean {
  return (
    req.get('x-token-strategy')?.toLowerCase() === 'json' ||
    req.get('x-client-type')?.toLowerCase() === 'mobile'
  );
}

function sendTokens(
  req: HeaderAndBodyRequest,
  res: express.Response,
  tokens: { accessToken: string; refreshToken: string },
) {
  const jsonTransport = usesJsonTokenTransport(req);
  if (!jsonTransport) {
    res.cookie(COOKIE_NAME, tokens.refreshToken, {
      ...cookieOptions(),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }
  res.status(200).json({
    access_token: tokens.accessToken,
    expires_in: 120,
    ...(jsonTransport ? { refresh_token: tokens.refreshToken } : {}),
  });
}

function suppliedRefreshToken(req: HeaderAndBodyRequest): string | undefined {
  return getCookie(req, COOKIE_NAME) ?? req.body?.refresh_token;
}

const loginIpLimit = rateLimit({
  limit: 100,
  windowMs: RATE_WINDOW_MS,
  key: (req) => `login-ip:${req.ip ?? 'unknown'}`,
});

const loginIdentifierLimit = rateLimit({
  limit: 10,
  windowMs: RATE_WINDOW_MS,
  key: (req) =>
    `login-id:${String(req.body?.identifier ?? '')
      .trim()
      .toLowerCase()}`,
});

const recoveryIpLimit = rateLimit({
  limit: 20,
  windowMs: RATE_WINDOW_MS,
  key: (req) => `recovery-ip:${req.ip ?? 'unknown'}`,
});

const recoveryEmailLimit = rateLimit({
  limit: 3,
  windowMs: RATE_WINDOW_MS,
  key: (req) =>
    `recovery-email:${String(req.body?.email ?? '')
      .trim()
      .toLowerCase()}`,
});

export function authRouter(pool: Pool, options: AuthRouterOptions) {
  const router = express.Router();

  router.post('/register', validate({ body: RegisterSchema }), async (req, res) => {
    const user = await registerUser(pool, req.body);
    res.status(201).json({ user });
  });

  router.post(
    '/login',
    validate({ body: LoginSchema }),
    loginIpLimit,
    loginIdentifierLimit,
    async (req, res) => {
      const { tokens } = await loginUser(pool, req.body, options.jwtSecret);
      sendTokens(req, res, tokens);
    },
  );

  router.post('/refresh', validate({ body: RefreshSchema }), async (req, res) => {
    const refreshToken = suppliedRefreshToken(req);
    if (!refreshToken) throw new Unauthorized();
    const tokens = await rotateRefreshToken(pool, refreshToken, options.jwtSecret);
    sendTokens(req, res, tokens);
  });

  router.post('/logout', validate({ body: RefreshSchema }), async (req, res) => {
    await logout(pool, suppliedRefreshToken(req));
    res.clearCookie(COOKIE_NAME, cookieOptions());
    res.status(204).end();
  });

  router.get('/me', authenticate(pool, options.jwtSecret), (req, res) => {
    const { id, username, email, role } = res.locals.auth!;
    res.status(200).json({ id, username, email, role });
  });

  router.post(
    '/password-recovery',
    validate({ body: PasswordRecoverySchema }),
    recoveryIpLimit,
    recoveryEmailLimit,
    async (req, res) => {
      await requestPasswordRecovery(pool, req.body.email, options.recoveryTokenSink);
      res.status(202).json({
        message: 'Si un compte correspond à cette adresse, des instructions seront envoyées.',
      });
    },
  );

  router.post('/password-reset', validate({ body: PasswordResetSchema }), async (req, res) => {
    await resetPassword(pool, req.body.token, req.body.password);
    res.status(204).end();
  });

  return router;
}
