import * as v from 'valibot';

export type ErrorDetails = Record<string, unknown>;

export const ErrorResponseSchema = v.strictObject({
  code: v.string(),
  message: v.string(),
  details: v.optional(v.record(v.string(), v.unknown())),
});

export type ErrorResponse = v.InferOutput<typeof ErrorResponseSchema>;

export abstract class AppError extends Error {
  abstract readonly statusCode: number;
  abstract readonly code: string;

  readonly details?: ErrorDetails;

  constructor(message: string, details?: ErrorDetails) {
    super(message);
    this.details = details;
  }
}

export class Unauthorized extends AppError {
  readonly statusCode = 401;
  readonly code = 'unauthorized';

  constructor(message?: string, details?: ErrorDetails) {
    super(message ?? 'Session invalide ou expirée', details);
    this.name = 'UnauthorizedError';
  }
}

export class NotFound extends AppError {
  readonly statusCode = 404;
  readonly code = 'not_found';

  constructor(resource: string, details?: ErrorDetails) {
    super(`Ressource introuvable : ${resource}`, details);
    this.name = 'NotFoundError';
  }
}

export class Forbidden extends AppError {
  readonly statusCode = 403;
  readonly code = 'forbidden';

  constructor(reason?: string, details?: ErrorDetails) {
    super(reason ?? 'Accès refusé', details);
    this.name = 'ForbiddenError';
  }
}

export class BusinessRuleViolation extends AppError {
  readonly statusCode = 422;
  readonly code = 'business_rule_violation';

  constructor(message: string, details?: ErrorDetails & { rule: string }) {
    super(message, details);
    this.name = 'BusinessRuleViolation';
  }
}

export class Validation extends AppError {
  readonly statusCode = 422;
  readonly code = 'validation';

  constructor(message: string, details?: ErrorDetails) {
    super(message, details);
    this.name = 'ValidationError';
  }
}

export class Conflict extends AppError {
  readonly statusCode = 409;
  readonly code = 'conflict';

  constructor(message: string, details?: ErrorDetails) {
    super(message, details);
    this.name = 'ConflictError';
  }
}

export class TooManyRequests extends AppError {
  readonly statusCode = 429;
  readonly code = 'too_many_requests';
  readonly retryAfterMs?: number;
  constructor(retryAfterMs?: number) {
    super('Trop de tentatives. Réessayez plus tard.');
    this.name = 'TooManyRequestsError';
    this.retryAfterMs = retryAfterMs;
  }
}
