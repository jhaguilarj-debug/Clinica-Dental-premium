import cron from 'node-cron';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { runDueReminders, ensureReminderJobs } from '../services/reminder.service';
import { prisma } from '../config/prisma';

let running = false;

/** Cada minuto: envía recordatorios de 24 h y 3 h que ya vencieron. */
export function startReminderCron() {
  cron.schedule(
    '* * * * *',
    async () => {
      if (running) return;
      running = true;
      try {
        const summary = await runDueReminders(25);
        if (summary.processed > 0) logger.info({ summary }, 'Cron de recordatorios ejecutado');
      } catch (err) {
        logger.error({ err }, 'Error en cron de recordatorios');
      } finally {
        running = false;
      }
    },
    { timezone: 'America/Lima' },
  );

  // Cada día a las 02:10 (America/Lima) recupera jobs faltantes y limpia eventos antiguos.
  cron.schedule(
    '10 2 * * *',
    async () => {
      try {
        const created = await ensureReminderJobs();
        const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
        const cleaned = await prisma.whatsAppWebhookEvent.deleteMany({
          where: { receivedAt: { lt: cutoff }, processed: true },
        });
        logger.info({ created, cleaned: cleaned.count }, 'Mantenimiento diario completado');
      } catch (err) {
        logger.error({ err }, 'Error en mantenimiento diario');
      }
    },
    { timezone: 'America/Lima' },
  );

  logger.info('Motor de recordatorios iniciado (zona America/Lima, cada minuto)');
}

export function startJobs() {
  if (!env.ENABLE_CRON) {
    logger.info('ENABLE_CRON=false: tareas programadas internas deshabilitadas (use cron externo)');
    return;
  }
  startReminderCron();
}
