import { Prisma, ReminderStatus, ReminderType } from '@prisma/client';
import { prisma } from '../config/prisma';

type Tx = Prisma.TransactionClient;

export const REMINDER_OFFSETS: { type: ReminderType; hours: number }[] = [
  { type: 'REMINDER_24H', hours: 24 },
  { type: 'REMINDER_3H', hours: 3 },
];

/**
 * Recalcula los recordatorios de una cita.
 * - Elimina programaciones anteriores (evita recordatorios de horarios viejos).
 * - Solo crea jobs futuros y para citas vigentes.
 */
export async function scheduleAppointmentReminders(
  tx: Tx,
  appointment: { id: string; startsAt: Date; status: string },
) {
  await tx.reminderJob.deleteMany({ where: { appointmentId: appointment.id } });

  const eligible = !['CANCELADA', 'ATENDIDA', 'AUSENTE', 'REPROGRAMADA'].includes(appointment.status);
  if (!eligible) return;

  const now = new Date();
  const jobs = REMINDER_OFFSETS.map(({ type, hours }) => ({
    appointmentId: appointment.id,
    type,
    scheduledFor: new Date(appointment.startsAt.getTime() - hours * 60 * 60 * 1000),
  })).filter((job) => job.scheduledFor.getTime() > now.getTime());

  if (jobs.length > 0) {
    await tx.reminderJob.createMany({ data: jobs, skipDuplicates: true });
  }
}

export async function cancelAppointmentReminders(appointmentId: string, reason = 'Cita cancelada') {
  await prisma.reminderJob.updateMany({
    where: { appointmentId, status: { in: [ReminderStatus.PENDING, ReminderStatus.FAILED] } },
    data: { status: ReminderStatus.CANCELLED, lastError: reason },
  });
}

export async function regenerateReminders(appointmentId: string) {
  const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
  if (!appointment) return;
  await prisma.$transaction(async (tx) => {
    await scheduleAppointmentReminders(tx, appointment);
  });
}
