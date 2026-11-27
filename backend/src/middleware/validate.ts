import { NextFunction, Request, Response } from 'express';
import { ZodError, ZodTypeAny } from 'zod';
import { ApiError } from '../utils/ApiError';

type Source = 'body' | 'query' | 'params';

/** Valida y reemplaza una parte del request con el resultado tipado de Zod. */
export function validate(schema: ZodTypeAny, source: Source = 'body') {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      const parsed = schema.parse(req[source]);
      if (source === 'query') {
        Object.keys(req.query).forEach((k) => delete (req.query as Record<string, unknown>)[k]);
      }
      req[source] = parsed;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        return next(
          ApiError.badRequest('Datos inválidos', {
            fields: err.errors.map((e) => ({
              path: e.path.join('.'),
              message: e.message,
            })),
          }),
        );
      }
      next(err);
    }
  };
}
