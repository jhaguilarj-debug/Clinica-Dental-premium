import 'dotenv/config';
import { z } from 'zod';

const booleanFromString = z
  .string()
  .optional()
  .transform((v) => v === 'true' || v === '1');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_URL: z.string().default('http://localhost:5173'),
  API_PUBLIC_URL: z.string().default('http://localhost:4000'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL es obligatoria'),
  JWT_SECRET: z.string().min(24, 'JWT_SECRET debe tener al menos 24 caracteres'),
  JWT_EXPIRES_IN: z.string().default('8h'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  CRON_SECRET: z.string().default('dev-cron-secret'),
  ENABLE_CRON: booleanFromString,
  TRUST_PROXY: z.coerce.number().default(0),
  WHATSAPP_TEST_MODE: booleanFromString,
  META_GRAPH_VERSION: z.string().default('v21.0'),
  META_PHONE_NUMBER_ID: z.string().optional().default(''),
  META_WABA_ID: z.string().optional().default(''),
  META_ACCESS_TOKEN: z.string().optional().default(''),
  META_VERIFY_TOKEN: z.string().default('dental-premium-verify-token'),
  META_APP_SECRET: z.string().optional().default(''),
  META_TEMPLATE_24H: z.string().default('recordatorio_cita_24h'),
  META_TEMPLATE_3H: z.string().default('recordatorio_cita_3h'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().default('Dental Premium <no-reply@dentalpremium.pe>'),
  ADMIN_ALERT_EMAIL: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('❌ Variables de entorno inválidas:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export const corsOrigins = env.CORS_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const whatsappConfigured = Boolean(
  env.META_PHONE_NUMBER_ID && env.META_ACCESS_TOKEN && env.META_GRAPH_VERSION,
);

/** Modo pruebas = sin credenciales o forzado por variable. Jamás simula entregas reales. */
export const whatsappTestMode = env.WHATSAPP_TEST_MODE || !whatsappConfigured;
