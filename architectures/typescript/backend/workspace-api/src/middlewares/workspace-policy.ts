import type { Pool } from 'pg';
import type { RequestHandler } from 'express';
import { NotFound, Unauthorized } from '../lib/errors.ts';
import { UserRole } from '../modules/auth/auth.types.ts';
import { canManageWorkspace } from '../modules/workspaces/workspaces.policy.ts';
import { workspaceQueries } from '../modules/workspaces/workspaces.queries.ts';

export function requireWorkspaceManagement(pool: Pool, parameterName = 'id'): RequestHandler {
  return async (req, _res, next) => {
    if (!req.auth) throw new Unauthorized();
    if (req.auth.role === UserRole.ADMIN) {
      next();
      return;
    }

    const workspaceId = req.params[parameterName];
    if (typeof workspaceId !== 'string' || !workspaceId) throw new NotFound('Workspace');
    const managerUserId = await workspaceQueries.findManagerUserId(pool, workspaceId);
    if (managerUserId === undefined) throw new NotFound('Workspace');
    if (!canManageWorkspace(req.auth, managerUserId)) throw new NotFound('Workspace');
    next();
  };
}
