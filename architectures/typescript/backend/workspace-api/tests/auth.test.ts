import assert from 'node:assert/strict';
import test from 'node:test';
import type { Pool, PoolClient, QueryConfig } from 'pg';
import { SignJWT } from 'jose';
import { safeParse } from 'valibot';
import type { Request, Response } from 'express';
import { authenticate } from '../src/middlewares/authenticate.ts';
import { authQueries } from '../src/modules/auth/auth.queries.ts';
import { hasPermission, Permission } from '../src/modules/auth/auth.policy.ts';
import { rotateRefreshToken, verifyAccessToken } from '../src/modules/auth/auth.service.ts';
import {
  LoginSchema,
  RegisterSchema,
  UserRole,
  type AuthenticatedUser,
} from '../src/modules/auth/auth.types.ts';
import { canManageWorkspace } from '../src/modules/workspaces/workspaces.policy.ts';
import * as v from 'valibot';
import { JwtSecretSchema, type JwtSecret } from '../src/lib/env.ts';

function valideJwt(jwt: string): JwtSecret {
  return v.parse(JwtSecretSchema, jwt);
}
const JWT_SECRET =valideJwt('test-secret-with-at-least-thirty-two-bytes');
const USER_ID = 'c3a9aa42-855f-4d3f-8bf5-bde0391c1e49';
const SESSION_ID = '7dcb16cf-06bb-486a-988d-1d6250920927';

const asPool = (mock: unknown) => mock as Pool;

test('auth schemas normalize email and reject weak passwords or client-supplied roles', () => {
  const valid = safeParse(RegisterSchema, {
    username: 'Alice',
    email: ' ALICE@example.com ',
    password: 'a-strong-password',
  });
  assert.equal(valid.success, true);
  if (valid.success) assert.equal(valid.output.email, 'alice@example.com');

  assert.equal(
    safeParse(RegisterSchema, {
      username: 'Alice',
      email: 'alice@example.com',
      password: 'short',
    }).success,
    false,
  );
  assert.equal(
    safeParse(RegisterSchema, {
      username: 'Alice',
      email: 'alice@example.com',
      password: 'a-strong-password',
      role: UserRole.ADMIN,
    }).success,
    false,
  );
  assert.equal(safeParse(LoginSchema, { identifier: ' ', password: 'pass' }).success, false);
});

test('role permissions and workspace ownership are evaluated independently', () => {
  const manager = {
    id: USER_ID,
    username: 'manager',
    email: 'm@example.com',
    role: UserRole.MANAGER,
  };
  const otherManager = { ...manager, id: 'another-user' };

  assert.equal(hasPermission(UserRole.MANAGER, Permission.WORKSPACE_UPDATE), true);
  assert.equal(hasPermission(UserRole.CLIENT, Permission.WORKSPACE_UPDATE), false);
  assert.equal(canManageWorkspace(manager, USER_ID), true);
  assert.equal(canManageWorkspace(manager, 'another-user'), false);
  assert.equal(canManageWorkspace(otherManager, USER_ID), false);
  assert.equal(canManageWorkspace({ ...manager, role: UserRole.ADMIN }, null), true);
});

test('user insert stores the supplied hash as a bound SQL value', async () => {
  let captured: QueryConfig | undefined;
  const user = {
    id: USER_ID,
    username: 'Alice',
    email: 'alice@example.com',
    passwordHash: '$argon2id$hashed-value',
    role: UserRole.CLIENT,
    lastLoginAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const pool = asPool({
    query: async (query: QueryConfig) => {
      captured = query;
      return { rows: [user] };
    },
  });

  await authQueries.insertUser(
    pool,
    { username: 'Alice', email: 'alice@example.com', password: 'never-store-this' },
    user.passwordHash,
  );

  assert.ok(captured);
  assert.equal(captured.text.includes('never-store-this'), false);
  assert.ok(captured.values?.includes(user.passwordHash));
  assert.match(captured.text, /INSERT INTO app\.users/);
});

test('JWT verification enforces the expected claims and signed session identity', async () => {
  const token = await new SignJWT({ sid: SESSION_ID })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(USER_ID)
    .setIssuer('workspace-api')
    .setAudience('workspace-api')
    .setIssuedAt()
    .setExpirationTime('2m')
    .sign(new TextEncoder().encode(JWT_SECRET));

  assert.deepEqual(await verifyAccessToken(token, JWT_SECRET), {
    userId: USER_ID,
    sessionId: SESSION_ID,
  });
  await assert.rejects(verifyAccessToken(token, valideJwt('wrong-secret-with-at-least-thirty-two-bytes')));
});

test('authentication middleware loads current user only from an active server session', async () => {
  const token = await new SignJWT({ sid: SESSION_ID })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(USER_ID)
    .setIssuer('workspace-api')
    .setAudience('workspace-api')
    .setIssuedAt()
    .setExpirationTime('2m')
    .sign(new TextEncoder().encode(JWT_SECRET));
  const pool = asPool({
    query: async (query: QueryConfig) => {
      assert.match(query.text, /app\.refresh_tokens/);
      assert.ok(query.values?.includes(SESSION_ID));
      return {
        rows: [
          { id: USER_ID, username: 'Alice', email: 'alice@example.com', role: UserRole.CLIENT },
        ],
      };
    },
  });
  const request = { get: () => `Bearer ${token}` } as unknown as Request;
  const response = { locals: {} } as unknown as Response;
  let authenticated: AuthenticatedUser | undefined;
  const done = new Promise<unknown>((resolve) => {
    authenticate(pool, JWT_SECRET)(request, response, (error) => {
      authenticated = response.locals.auth;
      resolve(error);
    });
  });

  assert.equal(await done, undefined);
  assert.deepEqual(authenticated, {
    id: USER_ID,
    username: 'Alice',
    email: 'alice@example.com',
    role: UserRole.CLIENT,
  });
});

test('refresh rotation commits a replacement token and replay revokes its family', async () => {
  const oldToken = 'opaque-refresh-token-with-enough-entropy';
  const activeToken = {
    id: USER_ID,
    userId: USER_ID,
    familyId: SESSION_ID,
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null,
    replacedByTokenId: null,
  };
  const statements: string[] = [];
  let replayed = false;
  const client = {
    query: async (query: string | QueryConfig) => {
      const text = typeof query === 'string' ? query : query.text;
      statements.push(text);
      if (text.includes('FROM app.refresh_tokens') && text.includes('FOR UPDATE')) {
        return { rows: [{ ...activeToken, revokedAt: replayed ? new Date() : null }] };
      }
      if (text.includes('INSERT INTO app.refresh_tokens')) {
        return { rows: [{ id: 'replacement-refresh-token-id' }], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    },
    release: () => undefined,
  };
  const pool = asPool({ connect: async () => client as unknown as PoolClient });

  const rotated = await rotateRefreshToken(pool, oldToken, JWT_SECRET);
  assert.notEqual(rotated.refreshToken, oldToken);
  assert.ok(statements.includes('BEGIN'));
  assert.ok(statements.includes('COMMIT'));
  assert.ok(statements.some((statement) => statement.includes('replaced_by_token_id')));
  assert.equal((await verifyAccessToken(rotated.accessToken, JWT_SECRET)).sessionId, SESSION_ID);

  replayed = true;
  statements.length = 0;
  await assert.rejects(rotateRefreshToken(pool, oldToken, JWT_SECRET), { statusCode: 401 });
  assert.ok(statements.some((statement) => statement.includes('SET revoked_at = COALESCE')));
  assert.ok(statements.includes('COMMIT'));
});
