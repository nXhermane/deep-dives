import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { JwtSecret } from './env.ts';

export function getJwtKey(secret: JwtSecret): Uint8Array {
  return new TextEncoder().encode(secret);
}

export function hashOpaqueToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function createRefreshCredentials(
  userId: string,
  refrestTokenTtlMs: number,
  familyId: string = randomUUID(),
) {
  const token = randomBytes(32).toString('base64url');
  return {
    id: randomUUID(),
    userId,
    familyId,
    token,
    tokenHash: hashOpaqueToken(token),
    expiresAt: new Date(Date.now() + refrestTokenTtlMs),
  };
}
