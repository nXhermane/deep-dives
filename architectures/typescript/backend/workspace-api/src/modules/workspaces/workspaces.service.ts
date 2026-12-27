import { DatabaseError, type Pool } from 'pg';
import type {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
  Workspace,
  WorkspaceListQuery,
  WorkspaceRecord,
} from './workspaces.types.ts';
import { workspaceQueries } from './workspaces.queries.ts';
import { Conflict, NotFound } from '../../lib/errors.ts';
import { roomQueries } from '../rooms/rooms.queries.ts';

export async function createWorkspace(
  pool: Pool,
  input: CreateWorkspaceInput,
  managerUserId: string | null = null,
): Promise<WorkspaceRecord> {
  try {
    return await workspaceQueries.insert(pool, input, managerUserId);
  } catch (error) {
    if (
      error instanceof DatabaseError &&
      error.code === '23505' &&
      error.constraint === 'uq_workspace_location'
    ) {
      throw new Conflict(
        `Un workspace nommé "${input.name}" existe déjà à l'adresse "${input.address}" (${input.city}).`,
      );
    }
    throw error;
  }
}

export async function getWorkspace(pool: Pool, id: string): Promise<Workspace> {
  const workspace = await workspaceQueries.findById(pool, id);
  if (!workspace) throw new NotFound('Workspace', { workspaceId: id });
  const rooms = await roomQueries.findByWorkspaceId(pool, id);
  return { ...workspace, rooms };
}

export async function updateWorkspace(
  pool: Pool,
  id: string,
  input: UpdateWorkspaceInput,
): Promise<WorkspaceRecord> {
  try {
    const workspace = await workspaceQueries.updateById(pool, id, input);
    if (!workspace) throw new NotFound('Workspace', { workspaceId: id });
    return workspace;
  } catch (error) {
    if (
      error instanceof DatabaseError &&
      error.code === '23505' &&
      error.constraint === 'uq_workspace_location'
    ) {
      throw new Conflict('Un workspace avec ces nom et adresse existe déjà.');
    }
    throw error;
  }
}

export async function toggleWorkspaceStatus(pool: Pool, id: string): Promise<void> {
  const updated = await workspaceQueries.toggleStatus(pool, id);
  if (!updated) throw new NotFound('Workspace', { workspaceId: id });
}

export async function listWorkspaces(
  pool: Pool,
  filters: WorkspaceListQuery,
): Promise<{
  workspaces: WorkspaceRecord[];
  page: number;
  limit: number;
  total: number;
}> {
  const result = await workspaceQueries.list(pool, filters);
  return {
    ...result,
    page: filters.page,
    limit: filters.limit,
  };
}
