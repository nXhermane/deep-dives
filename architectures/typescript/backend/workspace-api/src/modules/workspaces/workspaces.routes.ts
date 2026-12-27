import express from 'express';
import { validate } from '../../middlewares/validate.ts';
import {
  CreateWorkspaceSchema,
  GetWorkspaceParamsSchema,
  UpdateWorkspaceSchema,
  WorkspaceListQuerySchema,
} from './workspaces.types.ts';
import {
  createWorkspace,
  getWorkspace,
  listWorkspaces,
  toggleWorkspaceStatus,
  updateWorkspace,
} from './workspaces.service.ts';
import type { Pool } from 'pg';
import { authenticate } from '../../middlewares/authenticate.ts';
import { authorize } from '../../middlewares/authorize.ts';
import { requireWorkspaceManagement } from '../../middlewares/workspace-policy.ts';
import { Permission } from '../auth/auth.policy.ts';
import type { JwtSecret } from '../../lib/env.ts';

export const workspaceRouter = (pool: Pool, jwtSecret: JwtSecret) => {
  const router = express.Router();
  const requireAuth = authenticate(pool, jwtSecret);

  router.get('/', validate({ query: WorkspaceListQuerySchema }), async (req, res) => {
    const result = await listWorkspaces(pool, req.query);
    res.status(200).json(result);
  });

  router.post(
    '/',
    validate({ body: CreateWorkspaceSchema }),
    requireAuth,
    authorize(Permission.WORKSPACE_CREATE),
    async (req, res) => {
      const managerUserId = res.locals.auth?.role === 'manager' ? res.locals.auth.id : null;
      const created = await createWorkspace(pool, req.body, managerUserId);
      res.status(201).json({ workspaceId: created.id });
    },
  );
  router.get('/:id', validate({ params: GetWorkspaceParamsSchema }), async (req, res) => {
    const workspace = await getWorkspace(pool, req.params.id);
    res.status(200).json({
      workspace,
    });
  });

  router.patch(
    '/:id/toggle/status',
    validate({ params: GetWorkspaceParamsSchema }),
    requireAuth,
    authorize(Permission.WORKSPACE_UPDATE),
    requireWorkspaceManagement(pool),
    async (req, res) => {
      await toggleWorkspaceStatus(pool, req.params.id);
      res.status(204).end();
    },
  );

  router.patch(
    '/:id',
    validate({ params: GetWorkspaceParamsSchema, body: UpdateWorkspaceSchema }),
    requireAuth,
    authorize(Permission.WORKSPACE_UPDATE),
    requireWorkspaceManagement(pool),
    async (req, res) => {
      const workspace = await updateWorkspace(pool, req.params.id, req.body);
      res.status(200).json({ workspace });
    },
  );

  return router;
};
