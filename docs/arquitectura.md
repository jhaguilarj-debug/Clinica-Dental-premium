# Arquitectura — Dental Premium | Gestión Inteligente de Citas

## Capas

- **Frontend (React + Vite + TypeScript + Tailwind)**: SPA servida en Vercel, consume la API REST mediante Axios.
- **Backend (Node.js + Express + TypeScript)**: API REST, webhook de WhatsApp Cloud API, motor de recordatorios.
- **Base de datos (PostgreSQL + Prisma)**: modelo relacional con integridad transaccional.
- **Integración**: WhatsApp Cloud API oficial de Meta (Graph API v21.0).

## Módulos backend

`controllers/`, `routes/`, `services/`, `middleware/`, `validators/`, `webhooks/`, `jobs/`, `config/`, `utils/`.

## Seguridad

Helmet, CORS restringido, rate limiting, JWT, bcrypt, validación Zod, Prisma (sin SQL inyectado), auditoría, gestión de secretos por variables de entorno, logs con redacción de secretos.

## Datos

Tablas principales: users, roles, patients, patient_consents, specialties, dentists, offices, appointments, appointment_status_history, whatsapp_templates, whatsapp_messages, whatsapp_webhook_events, reminder_jobs, waitlist, notifications, conversation_sessions, audit_logs, clinic_settings, counters.

## Integridad

- Locks asesorativos de PostgreSQL (`pg_advisory_xact_lock`) por odontólogo/consultorio/día.
- Restricciones `EXCLUDE USING gist` para evitar solapamientos de horario.
- Transacciones para registro de citas, consentimientos y cambios de estado.

## Zona horaria

Todas las fechas operativas se calculan en `America/Lima` mediante `dayjs` con plugin `timezone`.

## Recordatorios

`node-cron` (hosts persistentes) o endpoint `POST /api/internal/jobs/run` (serverless). Cada minuto ejecuta `runDueReminders`, que reclama jobs atómicamente y envía plantillas aprobadas con prevención de duplicados y reintentos.
