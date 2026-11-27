import { z } from 'zod';

export const createUserSchema = z.object({
  email: z.string().email('Correo inválido').max(160),
  firstName: z.string().min(2, 'Nombres requeridos').max(80),
  lastName: z.string().min(2, 'Apellidos requeridos').max(80),
  phone: z.string().max(30).optional().nullable(),
  roleCode: z.enum(['ADMIN', 'RECEPCIONISTA', 'SOPORTE']),
  password: z
    .string()
    .min(8, 'Mínimo 8 caracteres')
    .regex(/[A-Z]/, 'Debe incluir una mayúscula')
    .regex(/[a-z]/, 'Debe incluir una minúscula')
    .regex(/[0-9]/, 'Debe incluir un número'),
});

export const updateUserSchema = z.object({
  firstName: z.string().min(2).max(80).optional(),
  lastName: z.string().min(2).max(80).optional(),
  phone: z.string().max(30).optional().nullable(),
  roleCode: z.enum(['ADMIN', 'RECEPCIONISTA', 'SOPORTE']).optional(),
  status: z.enum(['ACTIVO', 'INACTIVO']).optional(),
});
