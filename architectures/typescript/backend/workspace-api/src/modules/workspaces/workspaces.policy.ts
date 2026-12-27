import type { AuthenticatedUser } from '../auth/auth.types.ts';
import { UserRole } from '../auth/auth.types.ts';

export function canManageWorkspace(
  actor: AuthenticatedUser,
  managerUserId: string | null,
): boolean {
  return (
    actor.role === UserRole.ADMIN || (actor.role === UserRole.MANAGER && actor.id === managerUserId)
  );
}
