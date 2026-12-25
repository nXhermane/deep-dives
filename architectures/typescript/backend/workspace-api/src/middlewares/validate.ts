import type { RequestHandler } from 'express';
import * as v from 'valibot';
import { Validation } from '../lib/errors.ts';

type ObjectSchema = v.GenericSchema<unknown, Record<string, unknown>>;

type ValidationTarget = {
  body?: v.GenericSchema;
  query?: ObjectSchema;
  params?: ObjectSchema;
};

type InferTarget<T, Default> = T extends v.GenericSchema ? v.InferOutput<T> : Default;

export function validate<T extends ValidationTarget>(
  schemas: T,
): RequestHandler<
  InferTarget<T['params'], Record<string, string>>,
  unknown,
  InferTarget<T['body'], unknown>,
  InferTarget<T['query'], Record<string, unknown>>
> {
  return (req, _res, next) => {
    const errors: Record<string, unknown> = {};

    if (schemas.params) {
      const result = v.safeParse(schemas.params, req.params);
      if (!result.success) {
        errors.params = v.flatten(result.issues).nested;
      } else {
        Object.assign(req.params, result.output);
      }
    }

    if (schemas.query) {
      const result = v.safeParse(schemas.query, req.query);
      if (!result.success) {
        errors.query = v.flatten(result.issues).nested;
      } else {
        Object.defineProperty(req, 'query', {
          configurable: true,
          enumerable: true,
          writable: true,
          value: result.output,
        });
      }
    }

    if (schemas.body) {
      const result = v.safeParse(schemas.body, req.body);
      if (!result.success) {
        errors.body = v.flatten(result.issues).nested;
      } else {
        req.body = result.output as InferTarget<T['body'], unknown>;
      }
    }

    if (Object.keys(errors).length > 0) {
      throw new Validation('Erreur de validation', errors);
    }

    next();
  };
}
