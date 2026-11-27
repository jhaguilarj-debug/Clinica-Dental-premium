import { z } from 'zod';

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const createAppointmentSchema = z.object({
  patientId: z.string().min(1, 'Paciente requerido'),
  dentistId: z.string().min(1, 'Odontólogo requerido'),
  specialtyId: z.string().min(1, 'Especialidad requerida'),
  officeId: z.string().min(1, 'Consultorio requerido'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (YYYY-MM-DD)'),
  time: z.string().regex(timeRegex, 'Hora inválida (HH:mm)'),
  durationMin: z.coerce.number().int().min(15).max(240).default(45),
  status: z.enum(['PROGRAMADA', 'PENDIENTE_CONFIRMACION', 'CONFIRMADA']).default('PROGRAMADA'),
  observations: z.string().max(500).optional().nullable(),
  sendReminders: z.boolean().default(true),
});

export const updateAppointmentSchema = createAppointmentSchema.partial();

export const rescheduleAppointmentSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(timeRegex),
  dentistId: z.string().optional(),
  officeId: z.string().optional(),
  durationMin: z.coerce.number().int().min(15).max(240).optional(),
  reason: z.string().max(300).optional(),
});

export const appointmentStatusSchema = z.object({
  status: z.enum(['PROGRAMADA', 'PENDIENTE_CONFIRMACION', 'CONFIRMADA', 'CANCELADA', 'REPROGRAMADA', 'ATENDIDA', 'AUSENTE']),
  reason: z.string().max(300).optional(),
});

export const appointmentQuerySchema = z.object({
  search: z.string().max(120).optional(),
  status: z.string().optional(),
  specialtyId: z.string().optional(),
  dentistId: z.string().optional(),
  officeId: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  patientId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export const calendarQuerySchema = z.object({
  view: z.enum(['day', 'week', 'month']).default('week'),
  date: z.string().optional(),
  specialtyId: z.string().optional(),
  dentistId: z.string().optional(),
  officeId: z.string().optional(),
});

export const availabilityQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dentistId: z.string().min(1),
  officeId: z.string().optional(),
  durationMin: z.coerce.number().int().min(15).max(240).default(45),
});
