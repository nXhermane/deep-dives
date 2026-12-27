import type { Pool } from 'pg';
import type {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
  WorkspaceListQuery,
  WorkspaceRecord,
} from './workspaces.types.ts';
import { sql } from '../../lib/sql.ts';

const WORKSPACE_COLUMNS = sql.raw(`
  id,
  name,
  address,
  city,
  status,
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`);

export const workspaceQueries = {
  async insert(
    pool: Pool,
    data: CreateWorkspaceInput,
    managerUserId: string | null = null,
  ): Promise<WorkspaceRecord> {
    const query = sql`
        INSERT INTO
            app.workspaces (name, address, city, manager_user_id)
        VALUES
            (
                ${data.name},
                ${data.address},
                ${data.city},
                ${managerUserId}
            ) returning ${WORKSPACE_COLUMNS}
    `;

    const result = await pool.query<WorkspaceRecord>(query);

    return result.rows[0];
  },
  async findById(pool: Pool, id: string): Promise<WorkspaceRecord | null> {
    const query = sql`
        SELECT
            ${WORKSPACE_COLUMNS}
        FROM
            app.workspaces
        WHERE
            id = ${id}
      `;

    const result = await pool.query<WorkspaceRecord>(query);
    return result.rows[0] ?? null;
  },
  async findManagerUserId(pool: Pool, id: string): Promise<string | null | undefined> {
    const result = await pool.query<{ managerUserId: string | null }>(sql`
      SELECT manager_user_id AS "managerUserId"
      FROM app.workspaces
      WHERE id = ${id}
    `);
    return result.rows[0]?.managerUserId;
  },
  async updateById(
    pool: Pool,
    id: string,
    data: UpdateWorkspaceInput,
  ): Promise<WorkspaceRecord | null> {
    const result = await pool.query<WorkspaceRecord>(sql`
        UPDATE app.workspaces
        SET
            name = COALESCE(${data.name ?? null}, name),
            address = COALESCE(${data.address ?? null}, address),
            city = COALESCE(${data.city ?? null}, city),
            updated_at = now ()
        WHERE
            id = ${id} RETURNING ${WORKSPACE_COLUMNS}
    `);
    return result.rows[0] ?? null;
  },
  async toggleStatus(pool: Pool, id: string): Promise<boolean> {
    const result = await pool.query(sql`
        UPDATE app.workspaces
        SET
            status = CASE
                WHEN status = 'active' THEN 'inactive'
                ELSE 'active'
            END,
            updated_at = now ()
        WHERE
            id = ${id} returning id
    `);
    return (result.rowCount ?? 0) > 0;
  },
  async list(
    pool: Pool,
    filters: WorkspaceListQuery,
  ): Promise<{ workspaces: WorkspaceRecord[]; total: number }> {
    const sortColumns = {
      name: 'w.name',
      city: 'w.city',
      createdAt: 'w.created_at',
    };
    const sortColumn = sortColumns[filters.sortBy];

    const [workspaceResult, countResult] = await Promise.all([
      pool.query<WorkspaceRecord>(sql`
        SELECT ${WORKSPACE_COLUMNS}
        FROM app.workspaces w
        WHERE (${filters.city ?? null}::text IS NULL OR w.city = ${filters.city ?? null})
          AND (${filters.status ?? null}::text IS NULL OR w.status = ${filters.status ?? null})
          AND (${filters.equipment ?? null}::text[] IS NULL OR EXISTS (
            SELECT 1 FROM app.rooms r
            WHERE r.workspace_id = w.id AND r.equipment @> ${filters.equipment ?? []}::text[]
          ))
        ORDER BY ${sql.raw(sortColumn)} ${sql.raw(filters.sortOrder.toUpperCase())}, w.id ASC
        LIMIT ${filters.limit} OFFSET ${(filters.page - 1) * filters.limit}
      `),
      pool.query<{ total: number }>(sql`
        SELECT count(*)::int AS total
        FROM app.workspaces w
        WHERE (${filters.city ?? null}::text IS NULL OR w.city = ${filters.city ?? null})
          AND (${filters.status ?? null}::text IS NULL OR w.status = ${filters.status ?? null})
          AND (${filters.equipment ?? null}::text[] IS NULL OR EXISTS (
            SELECT 1 FROM app.rooms r
            WHERE r.workspace_id = w.id AND r.equipment @> ${filters.equipment ?? []}::text[]
          ))
      `),
    ]);

    return {
      workspaces: workspaceResult.rows,
      total: countResult.rows[0]?.total ?? 0,
    };
  },
};
