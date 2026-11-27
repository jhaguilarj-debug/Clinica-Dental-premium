# Despliegue — Dental Premium

## Frontend (Vercel)

- Framework: Vite.
- Build command: `npm run build`.
- Output directory: `dist`.
- Variables de entorno: `VITE_API_URL=https://<backend>/api`.

## Backend

- Plataforma: Render, Railway o Fly.io.
- Build command: `npm install && npx prisma migrate deploy && npm run build`.
- Start command: `npm start`.
- Variables secretas: todas las de `.env.example` (sin subir `.env`).
- Node version: 20.

## Base de datos

- PostgreSQL administrado (Neon, Supabase, RDS).
- Aplicar migraciones con `prisma migrate deploy`.
- Ejecutar `npm run seed` solo en entornos de demostración.

## Webhook de Meta

- URL pública HTTPS: `https://<backend>/api/webhooks/whatsapp`.
- Verificación: `hub.verify_token` = `META_VERIFY_TOKEN`.
- Suscribir a `messages` y `message_status`.
- Firma HMAC validada con `META_APP_SECRET`.

## Tareas programadas

- Host persistente: `node-cron` (cada minuto).
- Serverless: cron externo cada minuto a `POST /api/internal/jobs/run` con header `x-cron-secret`.
