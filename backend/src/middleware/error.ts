import { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { logger } from '../config/logger';
import { ApiError } from '../utils/ApiError';
import { env } from '../config/env';

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: `Ruta no encontrada: ${req.method} ${req.originalUrl}` },
  });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Ocurrió un error inesperado';
  let details: unknown;

  if (err instanceof ApiError) {
    status = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Datos inválidos';
    details = err.errors.map((e) => ({ path: e.path.join('.'), message: e.message }));
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      status = 409;
      code = 'DUPLICATE';
      message = 'Ya existe un registro con esos datos';
      details = { fields: err.meta?.target };
    } else if (err.code === 'P2003' || err.code === 'P2014') {
      status = 409;
      code = 'RELATION_CONFLICT';
      message = 'El registro está relacionado con otros datos y no puede modificarse';
    } else if (err.code === 'P2025') {
      status = 404;
      code = 'NOT_FOUND';
      message = 'El registro solicitado no existe';
    } else {
      status = 400;
      code = `DB_${err.code}`;
      message = 'No se pudo completar la operación en la base de datos';
    }
  } else if (err instanceof SyntaxError && 'body' in err) {
    status = 400;
    code = 'INVALID_JSON';
    message = 'JSON inválido en la solicitud';
  }

  if (status >= 500) {
    logger.error({ err, path: req.originalUrl, method: req.method }, 'Error no controlado');
  }

  res.status(status).json({
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      ...(env.NODE_ENV === 'development' && status >= 500 && err instanceof Error
        ? { stack: err.stack }
        : {}),
    },
  });
}
