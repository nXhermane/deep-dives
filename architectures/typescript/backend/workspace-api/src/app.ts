import express from "express";
import type { Pool } from "pg";
import { workspaceRouter } from "./modules/workspaces/workspaces.routes.ts";
import { errorHandler } from "./middlewares/error-handler.ts";

export function createApp(pool: Pool) {
  const app = express();

  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Routers
  app.use("/api/workspaces", workspaceRouter(pool));

  // toujour en dernier
  app.use(errorHandler);

  return app;
}
