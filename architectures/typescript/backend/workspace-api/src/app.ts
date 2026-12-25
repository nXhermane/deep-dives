import express from 'express';
import swaggerUi from 'swagger-ui-express';
import type { Pool } from 'pg';
import { workspaceRouter } from './modules/workspaces/workspaces.routes.ts';
import { roomRouter } from './modules/rooms/rooms.routes.ts';
import { errorHandler } from './middlewares/error-handler.ts';
import { openApiDocument } from './openapi.ts';

export function createApp(pool: Pool) {
  const app = express();

  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/openapi.json', (_req, res) => {
    res.json(openApiDocument);
  });
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));

  app.use('/api/workspaces', workspaceRouter(pool));
  app.use('/api', roomRouter(pool));

  app.use(errorHandler);

  return app;
}
