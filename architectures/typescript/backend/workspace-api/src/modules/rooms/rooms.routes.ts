import express from 'express';
import type { Pool } from 'pg';
import { validate } from '../../middlewares/validate.ts';
import {
  CreateRoomSchema,
  CreateWorkspaceRoomParamsSchema,
  GetRoomParamsSchema,
  RoomListQuerySchema,
} from './rooms.types.ts';
import { createRoom, getRoom, listRooms } from './rooms.service.ts';

export const roomRouter = (pool: Pool) => {
  const router = express.Router();

  router.post(
    '/workspaces/:workspaceId/rooms',
    validate({
      params: CreateWorkspaceRoomParamsSchema,
      body: CreateRoomSchema,
    }),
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
