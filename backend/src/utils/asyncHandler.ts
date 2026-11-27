import { NextFunction, Request, Response } from 'express';

/** Envuelve controladores async para que los errores lleguen al middleware global. */
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
