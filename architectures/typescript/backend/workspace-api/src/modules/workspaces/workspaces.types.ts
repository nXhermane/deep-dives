import * as v from "valibot";

export const WorkspaceStatus = {
  ACTIVE: "active",
  INACTIVE: "inactive",
} as const;

export type WorkspaceStatus =
  (typeof WorkspaceStatus)[keyof typeof WorkspaceStatus];

export const WorkspaceSchema = v.strictObject({
  id: v.string(),
  name: v.pipe(v.string(), v.trim(), v.minLength(2)),
  address: v.pipe(v.string(), v.trim(), v.minLength(2)),
  city: v.pipe(v.string(), v.trim(), v.minLength(2)),
  status: v.enum(WorkspaceStatus),
  createdAt: v.pipe(v.string(), v.isoDateTimeSecond(), v.toDate()),
  updatedAt: v.pipe(v.string(), v.isoDateTimeSecond(), v.toDate()),
});

export type Workspace = v.InferOutput<typeof WorkspaceSchema>;

export const RoomSchema = v.strictObject({
  id: v.string(),
  workspaceId: v.string(),
  name: v.pipe(v.string(), v.trim(), v.minLength(2)),
  capacity: v.pipe(v.number(), v.minValue(1)),
  equipment: v.pipe(
    v.array(v.pipe(v.string(), v.trim(), v.nonEmpty())),
    v.nonEmpty(),
  ),
  reservationPolicy: v.pipe(v.string(), v.trim(), v.minLength(5)),
  createdAt: v.pipe(v.string(), v.isoDateTimeSecond(), v.toDate()),
  updatedAt: v.pipe(v.string(), v.isoDateTimeSecond(), v.toDate()),
});

export type Room = v.InferOutput<typeof RoomSchema>;

export const CreateWorkspaceSchema = v.omit(WorkspaceSchema, [
  "createdAt",
  "id",
  "updatedAt",
  "status",
]);
export type CreateWorkspaceInput = v.InferOutput<typeof CreateWorkspaceSchema>;

export const UpdateWorkspaceSchema = v.partial(CreateWorkspaceSchema);
export type UpdateWorkspaceInput = v.InferOutput<typeof UpdateWorkspaceSchema>;

export const CreateRoomSchema = v.omit(RoomSchema, [
  "createdAt",
  "updatedAt",
  "id",
  "workspaceId",
]);
export type CreateRoomInput = v.InferOutput<typeof CreateRoomSchema>;

export const UpdateRoomSchema = v.partial(CreateRoomSchema);
export type UpdateRoominput = v.InferOutput<typeof UpdateRoomSchema>;
