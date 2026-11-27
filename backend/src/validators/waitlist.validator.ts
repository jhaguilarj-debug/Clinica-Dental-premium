import { z } from 'zod';

export const createWaitlistSchema = z.object({
  patientId: z.string().min(1),
  specialtyId: z.string().min(1),
  preferredFrom: z.string().optional().nullable(),
  preferredTo: z.string().optional().nullable(),
  preferredDays: z.array(z.enum(['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB'])).default([]),
  preferredTime: z.enum(['MANANA', 'TARDE', 'INDIFERENTE']).default('INDIFERENTE'),
  priority: z.coerce.number().int().min(1).max(5).default(3),
  notes: z.string().max(400).optional().nullable(),
});

export const updateWaitlistSchema = z.object({
  status: z.enum(['ACTIVO', 'NOTIFICADO', 'CONTACTADO', 'AGENDADO', 'EXPIRADO', 'CANCELADO']).optional(),
  priority: z.coerce.number().int().min(1).max(5).optional(),
  preferredFrom: z.string().optional().nullable(),
  preferredTo: z.string().optional().nullable(),
  preferredDays: z.array(z.enum(['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB'])).optional(),
  preferredTime: z.enum(['MANANA', 'TARDE', 'INDIFERENTE']).optional(),
  notes: z.string().max(400).optional().nullable(),
  recoveredAppointmentId: z.string().optional().nullable(),
});

export const waitlistQuerySchema = z.object({
  status: z.string().optional(),
  specialtyId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});
