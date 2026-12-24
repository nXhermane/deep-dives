import express from "express";
import { validate } from "../../middlewares/validate.ts";
import { CreateWorkspaceSchema } from "./workspaces.types.ts";
import { createWorkspace } from "./workspaces.service.ts";
import type { Pool } from "pg";

export const workspaceRouter = (pool: Pool) => {
  const router = express.Router();

  router.post(
    "/",
    validate({ body: CreateWorkspaceSchema }),
    async (req, res) => {
      const created = await createWorkspace(pool, req.body);
      res.status(201).json({
        workspaceId: created.id,
      });
      return;
    },
  );

  return router;
};
