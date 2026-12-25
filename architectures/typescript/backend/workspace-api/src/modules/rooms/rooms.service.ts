import { DatabaseError, type Pool } from 'pg';
import { Conflict, NotFound } from '../../lib/errors.ts';
import { sql } from '../../lib/sql.ts';
import { roomQueries } from './rooms.queries.ts';
import type { CreateRoomInput, Room, RoomListQuery } from './rooms.types.ts';

export async function createRoom(
  pool: Pool,
  workspaceId: string,
  input: CreateRoomInput,
): Promise<Room> {
  const client = await pool.connect();

  try {
    await client.query(sql`BEGIN`);
    const workspaceResult = await client.query<{ status: string }>(sql`
      SELECT status FROM app.workspaces WHERE id = ${workspaceId} FOR UPDATE
    `);
    const workspace = workspaceResult.rows[0];

    if (!workspace) throw new NotFound('Workspace', { workspaceId });
    if (workspace.status === 'inactive') {
      throw new Conflict('Une salle ne peut pas être ajoutée à un workspace inactif.');
    }

    const room = await roomQueries.insert(client, workspaceId, input);
    await client.query(sql`COMMIT`);
    return room;
  } catch (error) {
    await client.query(sql`ROLLBACK`).catch(() => undefined);
    if (
      error instanceof DatabaseError &&
      error.code === '23505' &&
      error.constraint === 'uq_rooms_name'
    ) {
      throw new Conflict('Une salle portant ce nom existe déjà dans ce workspace.');
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function getRoom(pool: Pool, id: string): Promise<Room> {
  const room = await roomQueries.findById(pool, id);
  if (!room) throw new NotFound('Room', { roomId: id });
  return room;
}

export async function listRooms(
  pool: Pool,
  filters: RoomListQuery,
): Promise<{ rooms: Room[]; page: number; limit: number; total: number }> {
  return {
    ...(await roomQueries.list(pool, filters)),
    page: filters.page,
    limit: filters.limit,
  };
}
