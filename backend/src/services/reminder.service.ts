import { ReminderStatus, ReminderType } from '@prisma/client';
import dayjs from 'dayjs';
import { env, whatsappTestMode } from '../config/env';
import { prisma } from '../config/prisma';
import { logger } from '../config/logger';
import { dayjsLima } from '../utils/dates';
import { normalizePeruPhone } from '../utils/phone';
import { sendTemplateMessage } from './whatsapp.service';
import { createNotification } from './notification.service';

export interface ReminderRunSummary {
  processed: number;
  sent: number;
  failed: number;
  skipped: number;
  testMode: boolean;
  details: { jobId: string; code?: string; type: ReminderType; result: string; message?: string }[];
}

function templateNameFor(type: ReminderType) {
  return type === 'REMINDER_24H' ? env.META_TEMPLATE_24H : env.META_TEMPLATE_3H;
}

function renderBody(body: string, params: string[]) {
  return params.reduce((acc, value, i) => acc.replace(new RegExp(`\\{\\{${i + 1}\\}\\}`, 'g'), value), body);
}

async function skip(jobId: string, reason: string) {
  await prisma.reminderJob.update({
    where: { id: jobId },
    data: { status: ReminderStatus.SKIPPED, lastError: reason, executedAt: new Date() },
  });
}

/**
 * Ejecuta los recordatorios vencidos con control de duplicados y reintentos.
 * Se invoca por node-cron (host persistente) o por endpoint protegido (serverless).
 */
export async function runDueReminders(limit = 25): Promise<ReminderRunSummary> {
  const summary: ReminderRunSummary = {
    processed: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
    testMode: whatsappTestMode,
    details: [],
  };

  const due = await prisma.reminderJob.findMany({
    where: {
      status: { in: [ReminderStatus.PENDING, ReminderStatus.FAILED] },
      scheduledFor: { lte: new Date() },
      attempts: { lt: 3 },
    },
    orderBy: { scheduledFor: 'asc' },
    take: limit,
  });

  for (const job of due) {
    // Claim atómico: evita que dos instancias envíen el mismo recordatorio.
    const claimed = await prisma.reminderJob.updateMany({
      where: {
        id: job.id,
        status: { in: [ReminderStatus.PENDING, ReminderStatus.FAILED] },
        attempts: { lt: 3 },
      },
      data: { status: ReminderStatus.PROCESSING, attempts: { increment: 1 } },
    });
    if (claimed.count === 0) continue;

    summary.processed++;
    try {
      const appointment = await prisma.appointment.findUnique({
        where: { id: job.appointmentId },
        include: { patient: true, dentist: true, specialty: true, office: true },
      });

      if (!appointment) {
        await skip(job.id, 'La cita ya no existe');
        summary.skipped++;
        summary.details.push({ jobId: job.id, type: job.type, result: 'SKIPPED', message: 'Cita inexistente' });
        continue;
      }

      const code = appointment.code;
      if (['CANCELADA', 'ATENDIDA', 'AUSENTE', 'REPROGRAMADA'].includes(appointment.status)) {
        await skip(job.id, `Cita en estado ${appointment.status}`);
        summary.skipped++;
        summary.details.push({ jobId: job.id, code, type: job.type, result: 'SKIPPED', message: appointment.status });
        continue;
      }

      if (appointment.patient.consentStatus !== 'OTORGADO') {
        await skip(job.id, 'El paciente no otorgó consentimiento para mensajería');
        summary.skipped++;
        summary.details.push({ jobId: job.id, code, type: job.type, result: 'SKIPPED', message: 'Sin consentimiento' });
        continue;
      }

      if (!normalizePeruPhone(appointment.patient.phone)) {
        await skip(job.id, 'Teléfono inválido');
        summary.skipped++;
        summary.details.push({ jobId: job.id, code, type: job.type, result: 'SKIPPED', message: 'Teléfono inválido' });
        continue;
      }

      const minutesToStart = (appointment.startsAt.getTime() - Date.now()) / 60000;
      if (minutesToStart < -15) {
        await skip(job.id, 'La cita ya ocurrió');
        summary.skipped++;
        summary.details.push({ jobId: job.id, code, type: job.type, result: 'SKIPPED', message: 'Cita pasada' });
        continue;
      }
      // Un recordatorio de 24 h ya no aporta si la cita es inminente.
      if (job.type === 'REMINDER_24H' && minutesToStart <= 180) {
        await skip(job.id, 'Ventana de 24 h vencida (cita inminente)');
        summary.skipped++;
        summary.details.push({ jobId: job.id, code, type: job.type, result: 'SKIPPED', message: 'Ventana vencida' });
        continue;
      }

      const templateName = templateNameFor(job.type);
      const localTemplate = await prisma.whatsAppTemplate.findFirst({
        where: { name: templateName, active: true },
        orderBy: { language: 'asc' },
      });

      if (!whatsappTestMode && localTemplate && localTemplate.status !== 'APPROVED') {
        await skip(job.id, `La plantilla ${templateName} no está aprobada por Meta (estado: ${localTemplate.status})`);
        summary.skipped++;
        summary.details.push({ jobId: job.id, code, type: job.type, result: 'SKIPPED', message: 'Plantilla no aprobada' });
        continue;
      }

      const params = [
        appointment.patient.firstName,
        dayjsLima(appointment.startsAt).format('dddd DD/MM/YYYY'),
        dayjsLima(appointment.startsAt).format('HH:mm'),
        `Dr(a). ${appointment.dentist.firstName} ${appointment.dentist.lastName}`,
        'Av. Alfredo Mendiola 1400, Comas (Ref. Mall Plaza)',
      ];

      const renderedBody = localTemplate
        ? renderBody(localTemplate.body, params)
        : `Recordatorio de cita ${code}: ${params[1]} ${params[2]}`;

      const result = await sendTemplateMessage({
        patientId: appointment.patientId,
        appointmentId: appointment.id,
        phone: appointment.patient.phone,
        templateName,
        language: localTemplate?.language ?? 'es',
        parameters: params,
        renderedBody,
      });

      if (result.testMode) {
        await prisma.reminderJob.update({
          where: { id: job.id },
          data: {
            status: ReminderStatus.SKIPPED,
            lastError: 'MODO PRUEBAS: no se envió a Meta. Configure credenciales para envío real.',
            messageId: result.message.id,
            executedAt: new Date(),
          },
        });
        summary.skipped++;
        summary.details.push({ jobId: job.id, code, type: job.type, result: 'TEST_MODE', message: 'No enviado a Meta' });
      } else if (result.sentToMeta) {
        await prisma.reminderJob.update({
          where: { id: job.id },
          data: {
            status: ReminderStatus.SENT,
            messageId: result.message.id,
            executedAt: new Date(),
            lastError: null,
          },
        });
        summary.sent++;
        summary.details.push({ jobId: job.id, code, type: job.type, result: 'SENT', message: result.message.metaMessageId ?? undefined });
      } else {
        const attempts = job.attempts + 1;
        await prisma.reminderJob.update({
          where: { id: job.id },
          data: {
            status: ReminderStatus.FAILED,
            lastError: result.error?.message ?? 'Error de envío',
            messageId: result.message.id,
            executedAt: new Date(),
          },
        });
        summary.failed++;
        summary.details.push({ jobId: job.id, code, type: job.type, result: 'FAILED', message: result.error?.message });

        if (attempts >= 3) {
          await createNotification({
            type: 'FALLO_RECORDATORIO',
            severity: 'CRITICAL',
            title: 'Recordatorio no enviado',
            message: `No se pudo enviar el recordatorio ${job.type} de la cita ${code} tras ${attempts} intentos. Revise la conexión con WhatsApp.`,
            appointmentId: appointment.id,
          });
        }
      }
    } catch (err) {
      logger.error({ err, jobId: job.id }, 'Error ejecutando recordatorio');
      await prisma.reminderJob.update({
        where: { id: job.id },
        data: {
          status: ReminderStatus.FAILED,
          lastError: err instanceof Error ? err.message.slice(0, 500) : 'Error desconocido',
          executedAt: new Date(),
        },
      });
      summary.failed++;
      summary.details.push({ jobId: job.id, type: job.type, result: 'FAILED', message: 'Error interno' });
    }
  }

  if (summary.processed > 0) logger.info(summary, 'Ejecución de recordatorios finalizada');
  return summary;
}

/** Crea jobs faltantes para citas próximas (recuperación ante caídas). */
export async function ensureReminderJobs() {
  const upcoming = await prisma.appointment.findMany({
    where: {
      startsAt: { gte: new Date(), lte: dayjs().add(48, 'hour').toDate() },
      status: { in: ['PROGRAMADA', 'PENDIENTE_CONFIRMACION', 'CONFIRMADA'] },
      reminders: { none: {} },
    },
    take: 200,
  });

  let created = 0;
  for (const appointment of upcoming) {
    const offsets: { type: ReminderType; hours: number }[] = [
      { type: 'REMINDER_24H', hours: 24 },
      { type: 'REMINDER_3H', hours: 3 },
    ];
    const jobs = offsets
      .map(({ type, hours }) => ({
        appointmentId: appointment.id,
        type,
        scheduledFor: new Date(appointment.startsAt.getTime() - hours * 3600_000),
      }))
      .filter((j) => j.scheduledFor.getTime() > Date.now());
    if (jobs.length) {
      const res = await prisma.reminderJob.createMany({ data: jobs, skipDuplicates: true });
      created += res.count;
    }
  }
  return { created };
}

export async function retryReminder(jobId: string) {
  const job = await prisma.reminderJob.findUnique({ where: { id: jobId } });
  if (!job) throw new Error('Recordatorio no encontrado');
  if (job.status === ReminderStatus.SENT) throw new Error('El recordatorio ya fue enviado');
  await prisma.reminderJob.update({
    where: { id: jobId },
    data: { status: ReminderStatus.PENDING, attempts: 0, lastError: null, scheduledFor: new Date() },
  });
  return runDueReminders(1);
}

export async function listReminders(params: {
  status?: string;
  type?: string;
  page: number;
  pageSize: number;
}) {
  const where = {
    ...(params.status ? { status: params.status as ReminderStatus } : {}),
    ...(params.type ? { type: params.type as ReminderType } : {}),
  };
  const [data, total] = await Promise.all([
    prisma.reminderJob.findMany({
      where,
      orderBy: { scheduledFor: 'desc' },
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
      include: {
        appointment: {
          include: {
            patient: { select: { id: true, code: true, firstName: true, lastName: true, phone: true } },
            specialty: true,
            dentist: true,
          },
        },
        message: { select: { id: true, status: true, metaMessageId: true, errorMessage: true } },
      },
    }),
    prisma.reminderJob.count({ where }),
  ]);
  return { data, total, page: params.page, pageSize: params.pageSize, totalPages: Math.ceil(total / params.pageSize) };
}

export async function reminderStats() {
  const [pending, sent, failed, skipped] = await Promise.all([
    prisma.reminderJob.count({ where: { status: 'PENDING' } }),
    prisma.reminderJob.count({ where: { status: 'SENT' } }),
    prisma.reminderJob.count({ where: { status: 'FAILED' } }),
    prisma.reminderJob.count({ where: { status: 'SKIPPED' } }),
  ]);
  return { pending, sent, failed, skipped, testMode: whatsappTestMode };
}
