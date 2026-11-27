import { z } from 'zod';

export const createPatientSchema = z.object({
  firstName: z.string().min(2, 'Nombres requeridos').max(80),
  lastName: z.string().min(2, 'Apellidos requeridos').max(80),
  phone: z.string().min(9, 'Teléfono inválido').max(20),
  email: z.string().email('Correo inválido').max(160).optional().nullable().or(z.literal('')),
  documentType: z.enum(['DNI', 'CE', 'PASAPORTE']).optional().nullable(),
  documentNumber: z.string().max(20).optional().nullable(),
  birthDate: z.string().optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
  consent: z.boolean().default(false),
  consentSource: z.string().max(80).optional().default('Recepción presencial'),
});

export const updatePatientSchema = createPatientSchema.partial().extend({
  status: z.enum(['ACTIVO', 'INACTIVO', 'BLOQUEADO']).optional(),
});

export const consentSchema = z.object({
  status: z.enum(['OTORGADO', 'RECHAZADO', 'REVOCADO']),
  source: z.string().min(3).max(80),
  evidence: z.string().max(500).optional(),
});

export const patientQuerySchema = z.object({
  search: z.string().max(120).optional(),
  status: z.enum(['ACTIVO', 'INACTIVO', 'BLOQUEADO']).optional(),
  consentStatus: z.enum(['PENDIENTE', 'OTORGADO', 'RECHAZADO', 'REVOCADO']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});
