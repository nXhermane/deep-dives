import type { ErrorRequestHandler } from 'express';
import { AppError, TooManyRequests } from '../lib/errors.ts';

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof TooManyRequests && err.retryAfterMs) {
    const retryAfterSeconds = Math.ceil(err.retryAfterMs / 1000);
    res.setHeader('retry-after', String(retryAfterSeconds));
    res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
      ...(err.details && { details: err.details }),
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
      ...(err.details && { details: err.details }),
    });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      code: 'invalid_json',
      message: 'Le corps de la requête JSON est malformé',
    });
    return;
  }

  console.error('[Unhandled Error]:', err);

  res.status(500).json({
    code: 'internal_server_error',
    message: 'Une erreur interne est survenue',
  });
};
