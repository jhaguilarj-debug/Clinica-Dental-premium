import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { UserStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';
import { signAccessToken } from '../middleware/auth';
import { logger } from '../config/logger';

const RESET_TTL_MS = 60 * 60 * 1000;

function publicUser(user: {
  id: string;
  code: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  status: UserStatus;
  lastLoginAt: Date | null;
  role: { code: string; name: string; permissions: unknown };
}) {
  return {
    id: user.id,
    code: user.code,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    status: user.status,
    lastLoginAt: user.lastLoginAt,
    role: user.role.code,
    roleName: user.role.name,
    permissions: Array.isArray(user.role.permissions) ? user.role.permissions : [],
  };
}

export async function login(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    include: { role: true },
  });

  // Comparación constante para no revelar si el correo existe.
  const hash = user?.passwordHash ?? '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidin';
  const valid = await bcrypt.compare(password, hash);

  if (!user || !valid) throw ApiError.unauthorized('Correo o contraseña incorrectos');
  if (user.status !== UserStatus.ACTIVO) throw ApiError.forbidden('Usuario inactivo. Contacte al administrador.');

  const token = signAccessToken(user.id, user.role.code);
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  return { token, user: publicUser(user) };
}

export async function me(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
  if (!user) throw ApiError.unauthorized();
  return publicUser(user);
}

export async function forgotPassword(email: string) {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });

  // Respuesta uniforme para evitar enumeración de cuentas.
  if (!user) return { sent: true, devToken: undefined as string | undefined };

  const token = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  await prisma.user.update({
    where: { id: user.id },
    data: { resetTokenHash: hash, resetTokenExpiry: new Date(Date.now() + RESET_TTL_MS) },
  });

  const resetUrl = `${env.APP_URL}/restablecer-password?token=${token}`;
  if (env.SMTP_HOST && env.SMTP_USER) {
    // Envío opcional; si SMTP no está configurado no se simula un envío.
    logger.info({ email }, 'Solicitud de recuperación registrada (SMTP configurado)');
  } else {
    logger.warn({ email, resetUrl }, 'SMTP no configurado: enlace de recuperación generado en modo desarrollo');
  }

  return {
    sent: true,
    // Solo se expone en desarrollo para poder probar el flujo sin correo.
    devToken: env.NODE_ENV === 'production' ? undefined : token,
  };
}

export async function resetPassword(token: string, password: string) {
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await prisma.user.findFirst({
    where: { resetTokenHash: hash, resetTokenExpiry: { gt: new Date() } },
  });
  if (!user) throw ApiError.badRequest('El enlace de recuperación es inválido o expiró');

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await bcrypt.hash(password, 12),
      resetTokenHash: null,
      resetTokenExpiry: null,
    },
  });
  return { success: true };
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw ApiError.unauthorized();
  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) throw ApiError.badRequest('La contraseña actual no es correcta');
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(newPassword, 12) },
  });
  return { success: true };
}

export { publicUser };
