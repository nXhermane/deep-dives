import type { Pool, PoolClient } from 'pg';
import { sql } from '../../lib/sql.ts';
import type { AuthenticatedUser, RegisterInput, UserRecord } from './auth.types.ts';

type Queryable = Pick<Pool, 'query'> | PoolClient;

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  familyId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedByTokenId: string | null;
}

const USER_COLUMNS = sql.raw(`
  id,
  username,
  email,
  password_hash AS "passwordHash",
  role,
  last_login_at AS "lastLoginAt",
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`);

const PUBLIC_USER_COLUMNS = sql.raw(`
  id,
  username,
  email,
  role
`);

const QUALIFIED_PUBLIC_USER_COLUMNS = sql.raw(`
  u.id,
  u.username,
  u.email,
  u.role
`);

export const authQueries = {
  async insertUser(pool: Pool, input: RegisterInput, passwordHash: string): Promise<UserRecord> {
    const result = await pool.query<UserRecord>(sql`
      INSERT INTO app.users (username, email, password_hash)
      VALUES (${input.username}, ${input.email}, ${passwordHash})
      RETURNING ${USER_COLUMNS}
    `);
    return result.rows[0];
  },

  async findByIdentifier(pool: Pool, identifier: string): Promise<UserRecord | null> {
    const result = await pool.query<UserRecord>(sql`
      SELECT ${USER_COLUMNS}
      FROM app.users
      WHERE lower(username) = lower(${identifier}) OR lower(email) = lower(${identifier})
      LIMIT 1
    `);
    return result.rows[0] ?? null;
  },

  async findByEmail(pool: Pool, email: string): Promise<{ id: string; email: string } | null> {
    const result = await pool.query<{ id: string; email: string }>(sql`
      SELECT id, email
      FROM app.users
      WHERE lower(email) = lower(${email})
      LIMIT 1
    `);
    return result.rows[0] ?? null;
  },

  async findPublicById(pool: Pool, userId: string): Promise<AuthenticatedUser | null> {
    const result = await pool.query<AuthenticatedUser>(sql`
      SELECT ${PUBLIC_USER_COLUMNS}
      FROM app.users
      WHERE id = ${userId}
    `);
    return result.rows[0] ?? null;
  },

  async updateLastLogin(pool: Pool, userId: string): Promise<void> {
    await pool.query(sql`
      UPDATE app.users
      SET last_login_at = now(), updated_at = now()
      WHERE id = ${userId}
    `);
  },

  async insertRefreshToken(
    db: Queryable,
    token: {
      id: string;
      userId: string;
      familyId: string;
      tokenHash: string;
      expiresAt: Date;
    },
  ): Promise<{ id: string }> {
    const result = await db.query<{ id: string }>(sql`
      INSERT INTO app.refresh_tokens (id, user_id, family_id, token_hash, expires_at)
      VALUES (${token.id}, ${token.userId}, ${token.familyId}, ${token.tokenHash}, ${token.expiresAt})
      RETURNING id
    `);
    return result.rows[0];
  },

  async findRefreshTokenForUpdate(
    client: PoolClient,
    tokenHash: string,
  ): Promise<RefreshTokenRecord | null> {
    const result = await client.query<RefreshTokenRecord>(sql`
      SELECT
        id,
        user_id AS "userId",
        family_id AS "familyId",
        expires_at AS "expiresAt",
        revoked_at AS "revokedAt",
        replaced_by_token_id AS "replacedByTokenId"
      FROM app.refresh_tokens
      WHERE token_hash = ${tokenHash}
      FOR UPDATE
    `);
    return result.rows[0] ?? null;
  },

  async replaceRefreshToken(
    client: PoolClient,
    oldTokenId: string,
    newTokenId: string,
  ): Promise<void> {
    await client.query(sql`
      UPDATE app.refresh_tokens
      SET revoked_at = now(), replaced_by_token_id = ${newTokenId}
      WHERE id = ${oldTokenId} AND revoked_at IS NULL
    `);
  },

  async revokeRefreshFamily(client: PoolClient, familyId: string): Promise<void> {
    await client.query(sql`
      UPDATE app.refresh_tokens
      SET revoked_at = COALESCE(revoked_at, now())
      WHERE family_id = ${familyId}
    `);
  },

  async revokeRefreshFamilyByHash(pool: Pool, tokenHash: string): Promise<void> {
    await pool.query(sql`
      UPDATE app.refresh_tokens
      SET revoked_at = COALESCE(revoked_at, now())
      WHERE family_id = (
        SELECT family_id FROM app.refresh_tokens WHERE token_hash = ${tokenHash}
      )
    `);
  },

  async findActiveSessionUser(
    pool: Pool,
    userId: string,
    familyId: string,
  ): Promise<AuthenticatedUser | null> {
    const result = await pool.query<AuthenticatedUser>(sql`
      SELECT ${QUALIFIED_PUBLIC_USER_COLUMNS}
      FROM app.users u
      WHERE u.id = ${userId}
        AND EXISTS (
          SELECT 1
          FROM app.refresh_tokens rt
          WHERE rt.user_id = u.id
            AND rt.family_id = ${familyId}
            AND rt.revoked_at IS NULL
            AND rt.expires_at > now()
        )
    `);
    return result.rows[0] ?? null;
  },

  async savePasswordRecoveryToken(
    pool: Pool,
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await pool.query(sql`
      UPDATE app.users
      SET password_reset_token_hash = ${tokenHash},
          password_reset_expires_at = ${expiresAt},
          updated_at = now()
      WHERE id = ${userId}
    `);
  },

  async findPasswordResetUserForUpdate(
    client: PoolClient,
    tokenHash: string,
  ): Promise<{ id: string } | null> {
    const result = await client.query<{ id: string }>(sql`
      SELECT id
      FROM app.users
      WHERE password_reset_token_hash = ${tokenHash}
        AND password_reset_expires_at > now()
      FOR UPDATE
    `);
    return result.rows[0] ?? null;
  },

  async resetPassword(client: PoolClient, userId: string, passwordHash: string): Promise<void> {
    await client.query(sql`
      UPDATE app.users
      SET password_hash = ${passwordHash},
          password_reset_token_hash = NULL,
          password_reset_expires_at = NULL,
          updated_at = now()
      WHERE id = ${userId}
    `);
    await client.query(sql`
      UPDATE app.refresh_tokens
      SET revoked_at = COALESCE(revoked_at, now())
      WHERE user_id = ${userId}
    `);
  },
};
