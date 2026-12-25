import type { Pool, PoolClient } from 'pg';
import { sql } from '../../lib/sql.ts';
import type { Room, RoomListQuery, CreateRoomInput } from './rooms.types.ts';

const ROOM_COLUMNS = sql.raw(`
  id,
  workspace_id AS "workspaceId",
  name,
  capacity,
  equipment,
  reservation_policy AS "reservationPolicy",
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`);

export const roomQueries = {
  async insert(
    client: Pool | PoolClient,
    workspaceId: string,
    data: CreateRoomInput,
  ): Promise<Room> {
    const result = await client.query<Room>(sql`
      INSERT INTO app.rooms
        (workspace_id, name, capacity, equipment, reservation_policy)
      VALUES
        (${workspaceId}, ${data.name}, ${data.capacity}, ${data.equipment}, ${data.reservationPolicy})
      RETURNING ${ROOM_COLUMNS}
    `);
    return result.rows[0];
  },
  async findById(pool: Pool, id: string): Promise<Room | null> {
    const result = await pool.query<Room>(sql`
      SELECT ${ROOM_COLUMNS} FROM app.rooms WHERE id = ${id}
    `);
    return result.rows[0] ?? null;
  },
  async findByWorkspaceId(pool: Pool, workspaceId: string): Promise<Room[]> {
    const result = await pool.query<Room>(sql`
      SELECT ${ROOM_COLUMNS}
      FROM app.rooms
      WHERE workspace_id = ${workspaceId}
      ORDER BY id ASC
    `);
    return result.rows;
  },
  async list(pool: Pool, filters: RoomListQuery): Promise<{ rooms: Room[]; total: number }> {
    const sortColumns = {
      name: 'r.name',
      capacity: 'r.capacity',
      createdAt: 'r.created_at',
    };
    const sortColumn = sortColumns[filters.sortBy];

    const [roomResult, countResult] = await Promise.all([
      pool.query<Room>(sql`
        SELECT ${ROOM_COLUMNS}
        FROM app.rooms r
        WHERE (${filters.workspaceId ?? null}::bigint IS NULL OR r.workspace_id = ${filters.workspaceId ?? null})
          AND (${filters.minCapacity ?? null}::integer IS NULL OR r.capacity >= ${filters.minCapacity ?? null})
          AND (${filters.maxCapacity ?? null}::integer IS NULL OR r.capacity <= ${filters.maxCapacity ?? null})
          AND (${filters.equipment ?? null}::text[] IS NULL OR r.equipment @> ${filters.equipment ?? []}::text[])
        ORDER BY ${sql.raw(sortColumn)} ${sql.raw(filters.sortOrder.toUpperCase())}, r.id ASC
        LIMIT ${filters.limit} OFFSET ${(filters.page - 1) * filters.limit}
      `),
      pool.query<{ total: number }>(sql`
        SELECT count(*)::int AS total
        FROM app.rooms r
        WHERE (${filters.workspaceId ?? null}::bigint IS NULL OR r.workspace_id = ${filters.workspaceId ?? null})
          AND (${filters.minCapacity ?? null}::integer IS NULL OR r.capacity >= ${filters.minCapacity ?? null})
          AND (${filters.maxCapacity ?? null}::integer IS NULL OR r.capacity <= ${filters.maxCapacity ?? null})
          AND (${filters.equipment ?? null}::text[] IS NULL OR r.equipment @> ${filters.equipment ?? []}::text[])
      `),
    ]);

    return {
      rooms: roomResult.rows,
      total: countResult.rows[0]?.total ?? 0,
    };
  },
};
