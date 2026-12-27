import * as v from 'valibot';

export const UserRole = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  CLIENT: 'client',
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const RegisterSchema = v.strictObject({
  username: v.pipe(v.string(), v.trim(), v.minLength(3), v.maxLength(40)),
  email: v.pipe(
    v.string(),
    v.trim(),
    v.email(),
    v.maxLength(254),
    v.transform((email) => email.toLowerCase()),
  ),
  password: v.pipe(v.string(), v.minLength(12), v.maxLength(128)),
});
export type RegisterInput = v.InferOutput<typeof RegisterSchema>;

export const LoginSchema = v.strictObject({
  identifier: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(254)),
  password: v.pipe(v.string(), v.minLength(1), v.maxLength(128)),
});
export type LoginInput = v.InferOutput<typeof LoginSchema>;

export const RefreshSchema = v.strictObject({
  refresh_token: v.optional(v.pipe(v.string(), v.minLength(20), v.maxLength(512))),
});

export const PasswordRecoverySchema = v.strictObject({
  email: v.pipe(
    v.string(),
    v.trim(),
    v.email(),
    v.maxLength(254),
    v.transform((email) => email.toLowerCase()),
  ),
});

export const PasswordResetSchema = v.strictObject({
  token: v.pipe(v.string(), v.minLength(20), v.maxLength(512)),
  password: v.pipe(v.string(), v.minLength(12), v.maxLength(128)),
});

export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
}

export interface UserRecord extends AuthenticatedUser {
  passwordHash: string;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

declare global {
  namespace Express {
    interface Locals {
      auth?: AuthenticatedUser;
    }
  }
}
