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

export const workspaceRouter = (pool: Pool) => {
  const router = express.Router();

  router.get('/', validate({ query: WorkspaceListQuerySchema }), async (req, res) => {
    const result = await listWorkspaces(pool, req.query);
    res.status(200).json(result);
  });

  router.post('/', validate({ body: CreateWorkspaceSchema }), async (req, res) => {
    const created = await createWorkspace(pool, req.body);
    res.status(201).json({
      workspaceId: created.id,
    });
    return;
  });
  router.get('/:id', validate({ params: GetWorkspaceParamsSchema }), async (req, res) => {
    const workspace = await getWorkspace(pool, req.params.id);
    res.status(200).json({
      workspace,
    });
  });

  router.patch(
    '/:id/toggle/status',
    validate({ params: GetWorkspaceParamsSchema }),
    async (req, res) => {
      await toggleWorkspaceStatus(pool, req.params.id);
      res.status(204).end();
    },
  );

  router.patch(
    '/:id',
    validate({ params: GetWorkspaceParamsSchema, body: UpdateWorkspaceSchema }),
    async (req, res) => {
      const workspace = await updateWorkspace(pool, req.params.id, req.body);
      res.status(200).json({ workspace });
    },
  );

  return router;
};
