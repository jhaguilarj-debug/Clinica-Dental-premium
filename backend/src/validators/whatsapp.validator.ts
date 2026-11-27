import { z } from 'zod';

export const sendMessageSchema = z
  .object({
    patientId: z.string().min(1),
    appointmentId: z.string().optional().nullable(),
    type: z.enum(['TEXT', 'TEMPLATE']).default('TEXT'),
    text: z.string().max(1000).optional(),
    templateName: z.string().max(120).optional(),
    templateLanguage: z.string().max(10).default('es'),
    parameters: z.array(z.string().max(200)).max(10).default([]),
  })
  .refine((d) => (d.type === 'TEXT' ? Boolean(d.text?.trim()) : Boolean(d.templateName)), {
    message: 'Debe indicar el texto o la plantilla',
  });

export const templateSchema = z.object({
  name: z.string().min(3).max(120),
  language: z.string().min(2).max(10).default('es'),
  category: z.enum(['UTILITY', 'MARKETING', 'AUTHENTICATION']).default('UTILITY'),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'PAUSED', 'LOCAL']).default('LOCAL'),
  body: z.string().min(5).max(1024),
  headerText: z.string().max(60).optional().nullable(),
  footerText: z.string().max(60).optional().nullable(),
  buttons: z
    .array(z.object({ type: z.enum(['QUICK_REPLY', 'URL']), text: z.string().max(25), value: z.string().max(200).optional() }))
    .max(3)
    .optional(),
  metaTemplateId: z.string().max(120).optional().nullable(),
  active: z.boolean().default(true),
});

export const messageQuerySchema = z.object({
  patientId: z.string().optional(),
  appointmentId: z.string().optional(),
  status: z.string().optional(),
  direction: z.enum(['INBOUND', 'OUTBOUND']).optional(),
  search: z.string().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
