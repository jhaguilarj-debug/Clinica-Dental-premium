import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import crypto from 'crypto';
import { env, corsOrigins, whatsappTestMode } from './config/env';
import { logger } from './config/logger';
import { errorHandler, notFoundHandler } from './middleware/error';
import authRoutes from './routes/auth.routes';
import patientRoutes from './routes/patient.routes';
import appointmentRoutes from './routes/appointment.routes';
import whatsappRoutes from './routes/whatsapp.routes';
import reminderRoutes from './routes/reminder.routes';
import waitlistRoutes from './routes/waitlist.routes';
import dashboardRoutes from './routes/dashboard.routes';
import adminRoutes from './routes/admin.routes';
import { receiveWebhook, verifyWebhook } from './webhooks/whatsapp.webhook';
import { runDueReminders } from './services/reminder.service';
import { prisma } from './config/prisma';

export function createApp() {
  const app = express();

  if (env.TRUST_PROXY > 0) app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || corsOrigins.includes(origin)) return callback(null, true);
        return callback(new Error('Origen no permitido por CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-cron-secret'],
      maxAge: 86400,
    }),
  );

  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url === '/api/health' },
    }),
  );

  // El webhook necesita el cuerpo crudo para validar la firma HMAC de Meta.
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as express.Request).rawBody = Buffer.from(buf);
      },
    }),
  );
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  app.get('/api/health', async (_req, res) => {
    let db = 'ok';
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      db = 'error';
    }
    res.status(db === 'ok' ? 200 : 503).json({
      status: db === 'ok' ? 'ok' : 'degraded',
      service: 'dental-premium-api',
      version: '1.0.0',
      database: db,
      whatsapp: whatsappTestMode ? 'test_mode' : 'production',
      time: new Date().toISOString(),
    });
  });

  // Webhook público de Meta (sin JWT, valida firma HMAC).
  app.get('/api/webhooks/whatsapp', verifyWebhook);
  app.post('/api/webhooks/whatsapp', receiveWebhook);

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path.startsWith('/webhooks') || req.path.startsWith('/internal'),
    message: { success: false, error: { code: 'RATE_LIMITED', message: 'Demasiadas solicitudes. Intente más tarde.' } },
  });
  app.use('/api', apiLimiter);

  // Ejecución de tareas programadas para entornos serverless (Render Cron, cron-job.org).
  app.post('/api/internal/jobs/run', async (req, res) => {
    const secret = req.headers['x-cron-secret'];
    const expected = env.CRON_SECRET;
    const valid =
      typeof secret === 'string' &&
      secret.length === expected.length &&
      crypto.timingSafeEqual(Buffer.from(secret), Buffer.from(expected));
    if (!valid) return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Secreto inválido' } });

    const result = await runDueReminders(50);
    return res.json({ success: true, data: result });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/patients', patientRoutes);
  app.use('/api/appointments', appointmentRoutes);
  app.use('/api/whatsapp', whatsappRoutes);
  app.use('/api/reminders', reminderRoutes);
  app.use('/api/waitlist', waitlistRoutes);
  app.use('/api', dashboardRoutes);
  app.use('/api', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
