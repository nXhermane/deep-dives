import { DatabaseError, type Pool } from "pg";
import type { CreateWorkspaceInput, Workspace } from "./workspaces.types.ts";
import { workspaceQueries } from "./workspaces.queries.ts";
import { Conflict } from "../../lib/errors.ts";

export async function createWorkspace(
  pool: Pool,
  input: CreateWorkspaceInput,
): Promise<Workspace> {
  try {
    return await workspaceQueries.insert(pool, input);
  } catch (error) {
    if (
      error instanceof DatabaseError &&
      error.code === "23505" &&
      error.constraint === "uq_workspace_location"
    ) {
      throw new Conflict(
        `Un workspace nommé "${input.name}" existe déjà à l'adresse "${input.address}" (${input.city}).`,
      );
    }
    throw error;
  }
}
