import { createApp } from './app';
import { env, whatsappTestMode } from './config/env';
import { logger } from './config/logger';
import { prisma } from './config/prisma';
import { startJobs } from './jobs/reminder.job';

async function bootstrap() {
  try {
    await prisma.$connect();
    logger.info('Conexión a PostgreSQL establecida');
  } catch (err) {
    logger.error({ err }, 'No se pudo conectar a PostgreSQL. Verifique DATABASE_URL.');
    process.exit(1);
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        env: env.NODE_ENV,
        whatsapp: whatsappTestMode ? 'MODO PRUEBAS (sin envíos reales)' : 'PRODUCCIÓN',
        docs: `${env.API_PUBLIC_URL}/api/health`,
      },
      'Dental Premium API iniciada',
    );
  });

  startJobs();

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Cerrando servidor');
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
