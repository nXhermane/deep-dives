import type { RequestHandler } from 'express';
import { Forbidden, Unauthorized } from '../lib/errors.ts';
import { hasPermission, type Permission } from '../modules/auth/auth.policy.ts';

export function authorize(permission: Permission): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) throw new Unauthorized();
    if (!hasPermission(req.auth.role, permission)) throw new Forbidden();
    next();
  };
}
