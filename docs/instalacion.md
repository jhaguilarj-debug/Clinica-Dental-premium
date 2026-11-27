# Instalación — Dental Premium

## Requisitos

- Node.js 20+
- PostgreSQL 16
- npm 10+

## Pasos

1. Clonar/descargar el repositorio.
2. Crear la base de datos `dental_premium`.
3. Backend:
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npx prisma migrate deploy
   npm run seed
   npm run dev
   ```
4. Frontend:
   ```bash
   cd frontend
   cp .env.example .env
   npm install
   npm run dev
   ```
5. Abrir `http://localhost:5173` e ingresar con las credenciales de demostración.

## Variables críticas

- `DATABASE_URL`
- `JWT_SECRET`
- `CORS_ORIGIN`
- `CRON_SECRET`
- `WHATSAPP_TEST_MODE`
- `META_*` (solo para producción)
