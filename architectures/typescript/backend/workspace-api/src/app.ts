import express from 'express';
import swaggerUi from 'swagger-ui-express';
import type { Pool } from 'pg';
import { workspaceRouter } from './modules/workspaces/workspaces.routes.ts';
import { roomRouter } from './modules/rooms/rooms.routes.ts';
import { errorHandler } from './middlewares/error-handler.ts';
import { openApiDocument } from './openapi.ts';
import { authRouter } from './modules/auth/auth.routes.ts';
import type { RecoveryTokenSink } from './modules/auth/auth.service.ts';
import type { JwtSecret } from './lib/env.ts';

export function createApp(
  pool: Pool,
  options: { jwtSecret: JwtSecret; recoveryTokenSink?: RecoveryTokenSink },
) {
  const app = express();

  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/openapi.json', (_req, res) => {
    res.json(openApiDocument);
  });
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));

  app.use('/api/auth', authRouter(pool, options));
  app.use('/api/workspaces', workspaceRouter(pool, options.jwtSecret));
  app.use('/api', roomRouter(pool, options.jwtSecret));

  app.use(errorHandler);

  return app;
}
