import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import type { Pool } from 'pg';
import { SignJWT, jwtVerify } from 'jose';
import { Conflict, Unauthorized } from '../../lib/errors.ts';
import type { AuthenticatedUser, LoginInput, RegisterInput, UserRecord } from './auth.types.ts';
import { authQueries } from './auth.queries.ts';
import type { JwtSecret } from '../../lib/env.ts';
import { createRefreshCredentials, getJwtKey, hashOpaqueToken } from '../../lib/utils.ts';

const ACCESS_TOKEN_TTL = '2m';
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RECOVERY_TOKEN_TTL_MS = 30 * 60 * 1000;
const JWT_ISSUER = 'workspace-api';
const JWT_AUDIENCE = 'workspace-api';
const ARGON2_OPTIONS = {
  type: 2 as const,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
}

export type RecoveryTokenSink = (email: string, token: string) => void | Promise<void>;

let dummyPasswordHash: Promise<string> | undefined;

async function signAccessToken(
  userId: string,
  sessionId: string,
  key: Uint8Array,
): Promise<string> {
  return new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(userId)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(ACCESS_TOKEN_TTL)
    .sign(key);
}

export async function verifyAccessToken(
  token: string,
  secret: JwtSecret,
): Promise<{ userId: string; sessionId: string }> {
  const { payload } = await jwtVerify(token, getJwtKey(secret), {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    maxTokenAge: ACCESS_TOKEN_TTL,
  });
  if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string') {
    throw new Unauthorized();
  }
  return { userId: payload.sub, sessionId: payload.sid };
}

function toPublicUser(user: UserRecord): AuthenticatedUser {
  return { id: user.id, username: user.username, email: user.email, role: user.role };
}

export async function registerUser(pool: Pool, input: RegisterInput): Promise<AuthenticatedUser> {
  const passwordHash = await argon2.hash(input.password, ARGON2_OPTIONS);
  try {
    return toPublicUser(await authQueries.insertUser(pool, input, passwordHash));
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
      throw new Conflict('Un utilisateur existe déjà avec ces identifiants.');
    }
    throw error;
  }
}

export async function loginUser(
  pool: Pool,
  input: LoginInput,
  jwtSecret: JwtSecret,
): Promise<{ user: AuthenticatedUser; tokens: AuthTokens }> {
  const key = getJwtKey(jwtSecret);
  const user = await authQueries.findByIdentifier(pool, input.identifier);
  const hash =
    user?.passwordHash ??
    (await (dummyPasswordHash ??= argon2.hash(
      randomBytes(32).toString('base64url'),
      ARGON2_OPTIONS,
    )));

  let validPassword = false;
  try {
    validPassword = await argon2.verify(hash, input.password);
  } catch {
    validPassword = false;
  }
  if (!user || !validPassword) throw new Unauthorized('Identifiant ou mot de passe invalide.');

  await authQueries.updateLastLogin(pool, user.id);
  const credentials = createRefreshCredentials(user.id, REFRESH_TOKEN_TTL_MS);
  await authQueries.insertRefreshToken(pool, credentials);
  const accessToken = await signAccessToken(user.id, credentials.familyId, key);
  return {
    user: toPublicUser(user),
    tokens: {
      accessToken,
      refreshToken: credentials.token,
      sessionId: credentials.familyId,
    },
  };
}

export async function rotateRefreshToken(
  pool: Pool,
  token: string,
  jwtSecret: JwtSecret,
): Promise<AuthTokens> {
  const key = getJwtKey(jwtSecret);
  const client = await pool.connect();
  let inTransaction = false;
  let result: AuthTokens | undefined;

  try {
    await client.query('BEGIN');
    inTransaction = true;
    const current = await authQueries.findRefreshTokenForUpdate(client, hashOpaqueToken(token));
    if (!current) throw new Unauthorized();

    if (current.revokedAt || current.expiresAt.getTime() <= Date.now()) {
      await authQueries.revokeRefreshFamily(client, current.familyId);
      await client.query('COMMIT');
      inTransaction = false;
      throw new Unauthorized();
    }

    const replacement = createRefreshCredentials(
      current.userId,
      REFRESH_TOKEN_TTL_MS,
      current.familyId,
    );
    const newRefreshId = await authQueries.insertRefreshToken(client, replacement);
    await authQueries.replaceRefreshToken(client, current.id, newRefreshId.id);
    await client.query('COMMIT');
    inTransaction = false;

    result = {
      accessToken: await signAccessToken(current.userId, current.familyId, key),
      refreshToken: replacement.token,
      sessionId: current.familyId,
    };
  } catch (error) {
    if (inTransaction) await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }

  if (!result) throw new Unauthorized();
  return result;
}

export async function logout(pool: Pool, token?: string): Promise<void> {
  if (!token) return;
  await authQueries.revokeRefreshFamilyByHash(pool, hashOpaqueToken(token));
}

export async function requestPasswordRecovery(
  pool: Pool,
  email: string,
  tokenSink?: RecoveryTokenSink,
): Promise<void> {
  const user = await authQueries.findByEmail(pool, email);
  if (!user) return;

  const token = randomBytes(32).toString('base64url');
  await authQueries.savePasswordRecoveryToken(
    pool,
    user.id,
    hashOpaqueToken(token),
    new Date(Date.now() + RECOVERY_TOKEN_TTL_MS),
  );
  await tokenSink?.(user.email, token);
}

export async function resetPassword(pool: Pool, token: string, password: string): Promise<void> {
  const passwordHash = await argon2.hash(password, ARGON2_OPTIONS);
  const client = await pool.connect();
  let inTransaction = false;
  try {
    await client.query('BEGIN');
    inTransaction = true;
    const user = await authQueries.findPasswordResetUserForUpdate(client, hashOpaqueToken(token));
    if (!user) throw new Unauthorized('Jeton de récupération invalide ou expiré.');
    await authQueries.resetPassword(client, user.id, passwordHash);
    await client.query('COMMIT');
    inTransaction = false;
  } catch (error) {
    if (inTransaction) await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
