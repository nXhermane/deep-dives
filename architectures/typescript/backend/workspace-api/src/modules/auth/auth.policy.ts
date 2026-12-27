import type { UserRole } from './auth.types.ts';

export const Permission = {
  WORKSPACE_CREATE: 'workspace:create',
  WORKSPACE_READ: 'workspace:read',
  WORKSPACE_UPDATE: 'workspace:update',
  ROOM_CREATE: 'room:create',
  ROOM_READ: 'room:read',
} as const;

export type Permission = (typeof Permission)[keyof typeof Permission];

const rolePermissions: Record<UserRole, readonly Permission[]> = {
  admin: Object.values(Permission),
  manager: [
    Permission.WORKSPACE_CREATE,
    Permission.WORKSPACE_READ,
    Permission.WORKSPACE_UPDATE,
    Permission.ROOM_CREATE,
    Permission.ROOM_READ,
  ],
  client: [Permission.WORKSPACE_READ, Permission.ROOM_READ],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return rolePermissions[role]?.includes(permission) ?? false;
}
