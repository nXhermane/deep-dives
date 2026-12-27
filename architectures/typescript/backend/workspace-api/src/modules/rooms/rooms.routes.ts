import express from 'express';
import type { Pool } from 'pg';
import { validate } from '../../middlewares/validate.ts';
import { authenticate } from '../../middlewares/authenticate.ts';
import { authorize } from '../../middlewares/authorize.ts';
import { requireWorkspaceManagement } from '../../middlewares/workspace-policy.ts';
import { Permission } from '../auth/auth.policy.ts';
import {
  CreateRoomSchema,
  CreateWorkspaceRoomParamsSchema,
  GetRoomParamsSchema,
  RoomListQuerySchema,
} from './rooms.types.ts';
import { createRoom, getRoom, listRooms } from './rooms.service.ts';
import type { JwtSecret } from '../../lib/env.ts';

export const roomRouter = (pool: Pool, jwtSecret: JwtSecret) => {
  const router = express.Router();
  const requireAuth = authenticate(pool, jwtSecret);

  router.post(
    '/workspaces/:workspaceId/rooms',
    validate({
      params: CreateWorkspaceRoomParamsSchema,
      body: CreateRoomSchema,
    }),
    requireAuth,
    authorize(Permission.ROOM_CREATE),
    requireWorkspaceManagement(pool, 'workspaceId'),
    async (req, res) => {
      const room = await createRoom(pool, req.params.workspaceId, req.body);
      res.status(201).json({ roomId: room.id });
    },
  );

  router.get('/rooms', validate({ query: RoomListQuerySchema }), async (req, res) => {
    const result = await listRooms(pool, req.query);
    res.status(200).json(result);
  });

  router.get('/rooms/:id', validate({ params: GetRoomParamsSchema }), async (req, res) => {
    const room = await getRoom(pool, req.params.id);
    res.status(200).json({ room });
  });

  return router;
};
