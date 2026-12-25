import * as v from 'valibot';
import { RoomSchema } from '../rooms/rooms.types.ts';

export const WorkspaceStatus = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
} as const;

export type WorkspaceStatus = (typeof WorkspaceStatus)[keyof typeof WorkspaceStatus];

export const WorkspaceSchema = v.strictObject({
  id: v.string(),
  name: v.pipe(v.string(), v.trim(), v.minLength(2), v.maxLength(100)),
  address: v.pipe(v.string(), v.trim(), v.minLength(2), v.maxLength(100)),
  city: v.pipe(v.string(), v.trim(), v.minLength(2), v.maxLength(100)),
  status: v.enum(WorkspaceStatus),
  createdAt: v.pipe(v.string(), v.isoDateTimeSecond(), v.toDate()),
  updatedAt: v.pipe(v.string(), v.isoDateTimeSecond(), v.toDate()),
  rooms: v.array(RoomSchema),
});

export type Workspace = v.InferOutput<typeof WorkspaceSchema>;
export const WorkspaceRecordSchema = v.omit(WorkspaceSchema, ['rooms']);
export type WorkspaceRecord = v.InferOutput<typeof WorkspaceRecordSchema>;

export const WorkspaceResponseSchema = v.strictObject({
  workspace: WorkspaceSchema,
});

export const CreateWorkspaceResponseSchema = v.strictObject({
  workspaceId: v.string(),
});

export const WorkspaceListResponseSchema = v.strictObject({
  workspaces: v.array(WorkspaceRecordSchema),
  page: v.pipe(v.number(), v.integer(), v.minValue(1)),
  limit: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)),
  total: v.pipe(v.number(), v.integer(), v.minValue(0)),
});

export const CreateWorkspaceSchema = v.strictObject({
  name: v.pipe(v.string(), v.trim(), v.minLength(2), v.maxLength(100)),
  address: v.pipe(v.string(), v.trim(), v.minLength(2), v.maxLength(100)),
  city: v.pipe(v.string(), v.trim(), v.minLength(2), v.maxLength(100)),
});
export type CreateWorkspaceInput = v.InferOutput<typeof CreateWorkspaceSchema>;

export const UpdateWorkspaceSchema = v.pipe(
  v.partial(CreateWorkspaceSchema),
  v.check((input) => Object.keys(input).length > 0, 'Au moins un champ est requis'),
);
export type UpdateWorkspaceInput = v.InferOutput<typeof UpdateWorkspaceSchema>;

const IdSchema = v.pipe(v.string(), v.regex(/^[1-9]\d*$/));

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

export const GetWorkspaceParamsSchema = v.object({
  id: IdSchema,
});

export const UpdateWorkspaceParamsSchema = GetWorkspaceParamsSchema;

export const WorkspaceListQueryParametersSchema = v.object({
  city: v.optional(v.pipe(v.string(), v.trim(), v.minLength(1))),
  status: v.optional(v.enum(WorkspaceStatus)),
  equipment: v.optional(
    v.pipe(
      v.string(),
      v.description(
        'Équipements séparés par des virgules; tous doivent être présents dans une même salle.',
      ),
      v.transform((value) => value.split(',').map((item) => item.trim())),
      v.array(v.pipe(v.string(), v.nonEmpty())),
    ),
  ),
  sortBy: v.optional(v.picklist(['name', 'city', 'createdAt']), 'name'),
  sortOrder: v.optional(v.picklist(['asc', 'desc']), 'asc'),
  page: v.optional(PositiveIntegerQuerySchema),
  limit: v.optional(LimitQuerySchema),
});

export const WorkspaceListQuerySchema = v.pipe(
  WorkspaceListQueryParametersSchema,
  v.transform(({ page = 1, limit = 20, ...filters }) => ({
    ...filters,
    page,
    limit,
  })),
);

export type WorkspaceListQuery = v.InferOutput<typeof WorkspaceListQuerySchema>;
