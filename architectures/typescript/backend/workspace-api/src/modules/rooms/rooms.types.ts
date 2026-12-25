import * as v from 'valibot';

const IdSchema = v.pipe(v.string(), v.regex(/^[1-9]\d*$/));

export const RoomSchema = v.strictObject({
  id: v.string(),
  workspaceId: v.string(),
  name: v.pipe(v.string(), v.trim(), v.nonEmpty()),
  capacity: v.pipe(v.number(), v.integer(), v.minValue(1)),
  equipment: v.array(v.pipe(v.string(), v.trim(), v.nonEmpty())),
  reservationPolicy: v.pipe(v.string(), v.trim(), v.nonEmpty()),
  createdAt: v.pipe(v.string(), v.isoDateTimeSecond(), v.toDate()),
  updatedAt: v.pipe(v.string(), v.isoDateTimeSecond(), v.toDate()),
});

export type Room = v.InferOutput<typeof RoomSchema>;

export const RoomResponseSchema = v.strictObject({
  room: RoomSchema,
});

export const CreateRoomResponseSchema = v.strictObject({
  roomId: v.string(),
});

export const RoomListResponseSchema = v.strictObject({
  rooms: v.array(RoomSchema),
  page: v.pipe(v.number(), v.integer(), v.minValue(1)),
  limit: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)),
  total: v.pipe(v.number(), v.integer(), v.minValue(0)),
});

export const CreateRoomSchema = v.strictObject({
  name: v.pipe(v.string(), v.trim(), v.nonEmpty()),
  capacity: v.pipe(v.number(), v.integer(), v.minValue(1)),
  equipment: v.array(v.pipe(v.string(), v.trim(), v.nonEmpty())),
  reservationPolicy: v.pipe(v.string(), v.trim(), v.nonEmpty()),
});

export type CreateRoomInput = v.InferOutput<typeof CreateRoomSchema>;

export const UpdateRoomSchema = v.pipe(
  v.partial(CreateRoomSchema),
  v.check((input) => Object.keys(input).length > 0, 'Au moins un champ est requis'),
);

export type UpdateRoomInput = v.InferOutput<typeof UpdateRoomSchema>;

export const GetRoomParamsSchema = v.object({
  id: IdSchema,
});

export const CreateWorkspaceRoomParamsSchema = v.object({
  workspaceId: IdSchema,
});

const PositiveIntegerQuerySchema = v.pipe(
  v.string(),
  v.regex(/^[1-9]\d*$/),
  v.transform(Number),
  v.integer(),
  v.minValue(1),
);

const LimitQuerySchema = v.pipe(
  v.string(),
  v.regex(/^(?:[1-9]\d?|100)$/),
  v.transform(Number),
  v.integer(),
  v.minValue(1),
  v.maxValue(100),
);

export const RoomListQueryParametersSchema = v.object({
  workspaceId: v.optional(IdSchema),
  minCapacity: v.optional(PositiveIntegerQuerySchema),
  maxCapacity: v.optional(PositiveIntegerQuerySchema),
  equipment: v.optional(
    v.pipe(
      v.string(),
      v.description('Équipements séparés par des virgules.'),
      v.transform((value) => value.split(',').map((item) => item.trim())),
      v.array(v.pipe(v.string(), v.nonEmpty())),
    ),
  ),
  sortBy: v.optional(v.picklist(['name', 'capacity', 'createdAt']), 'name'),
  sortOrder: v.optional(v.picklist(['asc', 'desc']), 'asc'),
  page: v.optional(PositiveIntegerQuerySchema),
  limit: v.optional(LimitQuerySchema),
});

export const RoomListQuerySchema = v.pipe(
  RoomListQueryParametersSchema,
  v.check(
    ({ minCapacity, maxCapacity }) =>
      minCapacity === undefined || maxCapacity === undefined || minCapacity <= maxCapacity,
    'La capacité minimale doit être inférieure ou égale à la capacité maximale',
  ),
  v.transform(({ page = 1, limit = 20, ...filters }) => ({
    ...filters,
    page,
    limit,
  })),
);

export type RoomListQuery = v.InferOutput<typeof RoomListQuerySchema>;
