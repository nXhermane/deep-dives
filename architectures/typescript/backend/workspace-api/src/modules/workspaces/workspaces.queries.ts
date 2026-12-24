import { Pool } from "pg";
import type { CreateWorkspaceInput, Workspace } from "./workspaces.types.ts";
import { sql } from "../../lib/sql.ts";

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
  async insert(pool: Pool, data: CreateWorkspaceInput): Promise<Workspace> {
    const query = sql`
      insert into app.workspaces (name, address, city)
      values (${data.name}, ${data.address}, ${data.city})
      returning ${WORKSPACE_COLUMNS}
    `;

    const result = await pool.query<Workspace>(query);

    return result.rows[0];
  },
};
