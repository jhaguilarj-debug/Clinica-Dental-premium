import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { prisma } from '../config/prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiError } from '../utils/ApiError';
import { nextCode } from '../utils/codes';
import { audit } from '../middleware/audit';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const search = (req.query.search as string) || '';
  const users = await prisma.user.findMany({
    where: search
      ? {
          OR: [
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {},
    include: { role: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json({
    success: true,
    data: users.map((u) => ({
      id: u.id,
      code: u.code,
      email: u.email,
      firstName: u.firstName,
      lastName: u.lastName,
      phone: u.phone,
      status: u.status,
      role: u.role.code,
      roleName: u.role.name,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
    })),
  });
});

export const roles = asyncHandler(async (_req: Request, res: Response) => {
  const data = await prisma.role.findMany({ orderBy: { name: 'asc' } });
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const { email, firstName, lastName, phone, roleCode, password } = req.body;
  const role = await prisma.role.findUnique({ where: { code: roleCode } });
  if (!role) throw ApiError.badRequest('Rol inválido');

  const exists = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (exists) throw ApiError.conflict('Ya existe un usuario con ese correo');

  const user = await prisma.$transaction(async (tx) => {
    const code = await nextCode(tx, 'USER');
    return tx.user.create({
      data: {
        code,
        email: email.toLowerCase(),
        passwordHash: await bcrypt.hash(password, 12),
        firstName,
        lastName,
        phone,
        roleId: role.id,
      },
      include: { role: true },
    });
  });

  await audit(req, { action: 'CREATE_USER', entity: 'User', entityId: user.id, details: { role: roleCode } });
  res.status(201).json({ success: true, data: { id: user.id, code: user.code, email: user.email }, message: 'Usuario creado' });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const { firstName, lastName, phone, roleCode, status } = req.body;
  const role = roleCode ? await prisma.role.findUnique({ where: { code: roleCode } }) : null;
  if (roleCode && !role) throw ApiError.badRequest('Rol inválido');

  if (req.params.id === req.user?.id && status === 'INACTIVO') {
    throw ApiError.badRequest('No puede desactivar su propio usuario');
  }

  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: {
      ...(firstName ? { firstName } : {}),
      ...(lastName ? { lastName } : {}),
      ...(phone !== undefined ? { phone } : {}),
      ...(role ? { roleId: role.id } : {}),
      ...(status ? { status } : {}),
    },
    include: { role: true },
  });

  await audit(req, { action: 'UPDATE_USER', entity: 'User', entityId: user.id, details: { status: user.status, role: user.role.code } });
  res.json({ success: true, data: { id: user.id, status: user.status }, message: 'Usuario actualizado' });
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const temporary = `Dp${crypto.randomBytes(4).toString('hex')}${Math.floor(Math.random() * 90 + 10)}`;
  await prisma.user.update({
    where: { id: req.params.id },
    data: { passwordHash: await bcrypt.hash(temporary, 12), resetTokenHash: null, resetTokenExpiry: null },
  });
  await audit(req, { action: 'RESET_USER_PASSWORD', entity: 'User', entityId: req.params.id });
  res.json({
    success: true,
    data: { temporaryPassword: temporary },
    message: 'Contraseña temporal generada. Compártala de forma segura; no se volverá a mostrar.',
  });
});
