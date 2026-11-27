import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { UserStatus } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';

interface TokenPayload {
  sub: string;
  role: string;
  type: 'access';
}

export function signAccessToken(userId: string, role: string): string {
  return jwt.sign({ sub: userId, role, type: 'access' }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    issuer: 'dental-premium',
    audience: 'dental-premium-web',
  });
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw ApiError.unauthorized('Token no proporcionado');

    const token = header.slice(7);
    let payload: TokenPayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET, {
        issuer: 'dental-premium',
        audience: 'dental-premium-web',
      }) as TokenPayload;
    } catch {
      throw ApiError.unauthorized('Sesión inválida o expirada');
    }

    if (payload.type !== 'access') throw ApiError.unauthorized('Token inválido');

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: { role: true },
    });

    if (!user || user.status !== UserStatus.ACTIVO) {
      throw ApiError.unauthorized('Usuario inactivo o inexistente');
    }

    const permissions = Array.isArray(user.role.permissions)
      ? (user.role.permissions as string[])
      : [];

    req.user = {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      code: user.code,
      role: user.role.code,
      roleName: user.role.name,
      permissions,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requirePermission(...permissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(ApiError.unauthorized());
    const ok = permissions.some((p) => req.user!.permissions.includes(p));
    if (!ok) return next(ApiError.forbidden());
    next();
  };
}

export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
    next();
  };
}
