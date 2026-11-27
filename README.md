# Dental Premium | Gestión Inteligente de Citas

Sistema web profesional para la gestión automatizada de citas odontológicas de **Clínica Dental Premium — Sede Comas**, integrado con la **WhatsApp Cloud API oficial de Meta**.

## Estructura

```
DENTAL_PREMIUM_SYSTEM/
├── frontend/      # React + Vite + TypeScript + Tailwind
├── backend/       # Node.js + Express + TypeScript + Prisma
├── database/      # schema.prisma, migraciones, seed
├── docs/          # arquitectura, instalación, despliegue, manual
├── tests/
├── .env.example
└── README.md
```

## Ejecución local

### 1. Base de datos (PostgreSQL 16)

```bash
# Cree la base de datos
psql -U postgres -c "CREATE DATABASE dental_premium;"
```

### 2. Backend

```bash
cd backend
cp .env.example .env
# Edite DATABASE_URL, JWT_SECRET y, si aplica, las credenciales de Meta
npm install
npx prisma migrate deploy
npm run seed
npm run dev
```

El backend quedará en `http://localhost:4000`. Health check: `GET /api/health`.

### 3. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

El frontend quedará en `http://localhost:5173`.

## Credenciales de demostración

| Correo | Contraseña | Rol |
| --- | --- | --- |
| admin@dentalpremium.pe | Admin123* | Administrador |
| recepcion@dentalpremium.pe | Recepcion123* | Recepcionista |
| soporte@dentalpremium.pe | Soporte123* | Soporte técnico |

## WhatsApp Cloud API

El sistema funciona en **modo pruebas** por defecto (`WHATSAPP_TEST_MODE=true` o sin credenciales). En este modo los mensajes se registran con estado `TEST_MODE` y **no se envían a Meta ni se marcan como entregados**.

Para habilitar envíos reales:

1. Cree una app en Meta for Developers y agregue el producto WhatsApp.
2. Obtenga `META_PHONE_NUMBER_ID`, `META_WABA_ID` y un `META_ACCESS_TOKEN` (permanente).
3. Defina `META_VERIFY_TOKEN` y `META_APP_SECRET`.
4. Configure el webhook público: `https://<backend>/api/webhooks/whatsapp`.
5. Suscriba el webhook a los campos `messages` y `message_status`.
6. Cree y apruebe las plantillas `recordatorio_cita_24h` y `recordatorio_cita_3h` (UTILITY).
7. Desactive `WHATSAPP_TEST_MODE` y reinicie el backend.

## Despliegue

- Frontend: Vercel (build `npm run build`, output `dist`).
- Backend: Render / Railway / Fly.io (Node 20+, comando `npm start`, migrate deploy en build).
- Base de datos: PostgreSQL administrado (Neon, Supabase, RDS).
- Tareas programadas: en hosts persistentes se ejecutan con `node-cron`; en serverless use el endpoint `POST /api/internal/jobs/run` con header `x-cron-secret` y un cron externo (cron-job.org, Render Cron).

## Marca de agua

© 2026 Premium Clinica Dental S.L.P
