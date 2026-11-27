import {
  AppointmentStatus,
  Prisma,
  ReminderStatus,
} from '@prisma/client';
import dayjs from 'dayjs';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { nextCode } from '../utils/codes';
import { dayjsLima, limaDateTime } from '../utils/dates';
import { createNotification } from './notification.service';
import { notifyWaitlistForCancellation } from './waitlist.service';
import { scheduleAppointmentReminders } from './reminderScheduler';

const ACTIVE_STATUSES: AppointmentStatus[] = [
  'PROGRAMADA',
  'PENDIENTE_CONFIRMACION',
  'CONFIRMADA',
  'REPROGRAMADA',
];

const ALLOWED_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  PROGRAMADA: ['PENDIENTE_CONFIRMACION', 'CONFIRMADA', 'CANCELADA', 'REPROGRAMADA', 'ATENDIDA', 'AUSENTE'],
  PENDIENTE_CONFIRMACION: ['PROGRAMADA', 'CONFIRMADA', 'CANCELADA', 'REPROGRAMADA', 'ATENDIDA', 'AUSENTE'],
  CONFIRMADA: ['CANCELADA', 'REPROGRAMADA', 'ATENDIDA', 'AUSENTE'],
  CANCELADA: ['PROGRAMADA'],
  REPROGRAMADA: ['PROGRAMADA', 'PENDIENTE_CONFIRMACION', 'CONFIRMADA', 'CANCELADA', 'ATENDIDA', 'AUSENTE'],
  ATENDIDA: [],
  AUSENTE: ['ATENDIDA'],
};

const appointmentInclude = {
  patient: {
    select: {
      id: true,
      code: true,
      firstName: true,
      lastName: true,
      phone: true,
      consentStatus: true,
      status: true,
    },
  },
  dentist: { include: { specialty: true } },
  specialty: true,
  office: true,
} satisfies Prisma.AppointmentInclude;

export async function listAppointments(params: {
  search?: string;
  status?: string;
  specialtyId?: string;
  dentistId?: string;
  officeId?: string;
  dateFrom?: string;
  dateTo?: string;
  patientId?: string;
  page: number;
  pageSize: number;
}) {
  const where: Prisma.AppointmentWhereInput = {
    ...(params.status ? { status: { in: params.status.split(',') as AppointmentStatus[] } } : {}),
    ...(params.specialtyId ? { specialtyId: params.specialtyId } : {}),
    ...(params.dentistId ? { dentistId: params.dentistId } : {}),
    ...(params.officeId ? { officeId: params.officeId } : {}),
    ...(params.patientId ? { patientId: params.patientId } : {}),
    ...(params.dateFrom || params.dateTo
      ? {
          startsAt: {
            ...(params.dateFrom ? { gte: limaDateTime(params.dateFrom, '00:00') } : {}),
            ...(params.dateTo ? { lte: limaDateTime(params.dateTo, '23:59') } : {}),
          },
        }
      : {}),
    ...(params.search
      ? {
          OR: [
            { code: { contains: params.search, mode: 'insensitive' } },
            { patient: { firstName: { contains: params.search, mode: 'insensitive' } } },
            { patient: { lastName: { contains: params.search, mode: 'insensitive' } } },
            { patient: { phoneNormalized: { contains: params.search.replace(/\D/g, '') } } },
            { dentist: { lastName: { contains: params.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.appointment.findMany({
      where,
      include: appointmentInclude,
      orderBy: { startsAt: 'desc' },
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    }),
    prisma.appointment.count({ where }),
  ]);

  return {
    data,
    total,
    page: params.page,
    pageSize: params.pageSize,
    totalPages: Math.ceil(total / params.pageSize),
  };
}

export async function getAppointment(id: string) {
  const appointment = await prisma.appointment.findUnique({
    where: { id },
    include: {
      ...appointmentInclude,
      statusHistory: { orderBy: { createdAt: 'desc' }, include: { changedBy: { select: { firstName: true, lastName: true } } } },
      messages: { orderBy: { createdAt: 'desc' }, take: 30 },
      reminders: { orderBy: { scheduledFor: 'asc' } },
      rescheduledFrom: { select: { id: true, code: true, startsAt: true } },
      rescheduledTo: { select: { id: true, code: true, startsAt: true } },
    },
  });
  if (!appointment) throw ApiError.notFound('Cita no encontrada');
  return appointment;
}

async function lockResources(tx: Prisma.TransactionClient, dentistId: string, officeId: string, dateKey: string) {
  const keys = [`dentist:${dentistId}:${dateKey}`, `office:${officeId}:${dateKey}`].sort();
  for (const key of keys) {
    // Lock transaccional de PostgreSQL: serializa reservas concurrentes del mismo día.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key})::bigint)`;
  }
}

async function assertNoConflict(
  tx: Prisma.TransactionClient,
  input: { dentistId: string; officeId: string; startsAt: Date; endsAt: Date; excludeId?: string },
) {
  const base = {
    id: input.excludeId ? { not: input.excludeId } : undefined,
    status: { not: AppointmentStatus.CANCELADA },
    startsAt: { lt: input.endsAt },
    endsAt: { gt: input.startsAt },
  };

  const dentistConflict = await tx.appointment.findFirst({
    where: { ...base, dentistId: input.dentistId },
    include: { patient: { select: { firstName: true, lastName: true } } },
  });
  if (dentistConflict) {
    throw ApiError.conflict(
      `El odontólogo ya tiene una cita de ${dentistConflict.patient.firstName} ${dentistConflict.patient.lastName} en ese horario (${dentistConflict.code}).`,
      { type: 'DENTIST_CONFLICT', appointmentId: dentistConflict.id },
    );
  }

  const officeConflict = await tx.appointment.findFirst({
    where: { ...base, officeId: input.officeId },
    include: { patient: { select: { firstName: true, lastName: true } } },
  });
  if (officeConflict) {
    throw ApiError.conflict(
      `El consultorio ya está ocupado por la cita ${officeConflict.code} en ese horario.`,
      { type: 'OFFICE_CONFLICT', appointmentId: officeConflict.id },
    );
  }
}

export async function createAppointment(
  input: {
    patientId: string;
    dentistId: string;
    specialtyId: string;
    officeId: string;
    date: string;
    time: string;
    durationMin: number;
    status: AppointmentStatus;
    observations?: string | null;
    sendReminders?: boolean;
  },
  userId?: string,
) {
  const startsAt = limaDateTime(input.date, input.time);
  const endsAt = new Date(startsAt.getTime() + input.durationMin * 60 * 1000);

  if (startsAt.getTime() < Date.now() - 5 * 60 * 1000) {
    throw ApiError.badRequest('No se puede agendar una cita en el pasado');
  }

  const [patient, dentist, specialty, office] = await Promise.all([
    prisma.patient.findUnique({ where: { id: input.patientId } }),
    prisma.dentist.findUnique({ where: { id: input.dentistId } }),
    prisma.specialty.findUnique({ where: { id: input.specialtyId } }),
    prisma.office.findUnique({ where: { id: input.officeId } }),
  ]);
  if (!patient) throw ApiError.notFound('Paciente no encontrado');
  if (patient.status !== 'ACTIVO') throw ApiError.badRequest('El paciente está inactivo o bloqueado');
  if (!dentist || !dentist.active) throw ApiError.badRequest('Odontólogo no disponible');
  if (!specialty || !specialty.active) throw ApiError.badRequest('Especialidad no disponible');
  if (!office || !office.active) throw ApiError.badRequest('Consultorio no disponible');
  if (dentist.specialtyId !== specialty.id) {
    throw ApiError.badRequest('El odontólogo no corresponde a la especialidad seleccionada');
  }

  return prisma.$transaction(async (tx) => {
    await lockResources(tx, input.dentistId, input.officeId, input.date);
    await assertNoConflict(tx, { dentistId: input.dentistId, officeId: input.officeId, startsAt, endsAt });

    const code = await nextCode(tx, 'APPOINTMENT');
    const appointment = await tx.appointment.create({
      data: {
        code,
        patientId: input.patientId,
        dentistId: input.dentistId,
        specialtyId: input.specialtyId,
        officeId: input.officeId,
        startsAt,
        endsAt,
        durationMin: input.durationMin,
        status: input.status,
        observations: input.observations,
        confirmationRequestedAt: input.status === 'PENDIENTE_CONFIRMACION' ? new Date() : null,
        confirmedAt: input.status === 'CONFIRMADA' ? new Date() : null,
        createdById: userId,
        statusHistory: {
          create: { toStatus: input.status, changedById: userId, reason: 'Registro de cita' },
        },
      },
      include: appointmentInclude,
    });

    if (input.sendReminders !== false) {
      await scheduleAppointmentReminders(tx, appointment);
    }
    return appointment;
  });
}

export async function updateAppointment(
  id: string,
  input: {
    patientId?: string;
    dentistId?: string;
    specialtyId?: string;
    officeId?: string;
    date?: string;
    time?: string;
    durationMin?: number;
    status?: AppointmentStatus;
    observations?: string | null;
    sendReminders?: boolean;
  },
  userId?: string,
) {
  const current = await prisma.appointment.findUnique({ where: { id } });
  if (!current) throw ApiError.notFound('Cita no encontrada');

  const dentistId = input.dentistId ?? current.dentistId;
  const officeId = input.officeId ?? current.officeId;
  const specialtyId = input.specialtyId ?? current.specialtyId;
  const durationMin = input.durationMin ?? current.durationMin;
  const dateKey = input.date ?? dayjsLima(current.startsAt).format('YYYY-MM-DD');
  const time = input.time ?? dayjsLima(current.startsAt).format('HH:mm');
  const startsAt = limaDateTime(dateKey, time);
  const endsAt = new Date(startsAt.getTime() + durationMin * 60 * 1000);
  const timeChanged =
    startsAt.getTime() !== current.startsAt.getTime() ||
    dentistId !== current.dentistId ||
    officeId !== current.officeId ||
    durationMin !== current.durationMin;

  const [dentist, specialty, office] = await Promise.all([
    prisma.dentist.findUnique({ where: { id: dentistId } }),
    prisma.specialty.findUnique({ where: { id: specialtyId } }),
    prisma.office.findUnique({ where: { id: officeId } }),
  ]);
  if (!dentist || !specialty || !office) throw ApiError.badRequest('Odontólogo, especialidad o consultorio inválido');
  if (dentist.specialtyId !== specialtyId) throw ApiError.badRequest('El odontólogo no corresponde a la especialidad');

  return prisma.$transaction(async (tx) => {
    if (timeChanged) {
      await lockResources(tx, dentistId, officeId, dateKey);
      await assertNoConflict(tx, { dentistId, officeId, startsAt, endsAt, excludeId: id });
    }

    const appointment = await tx.appointment.update({
      where: { id },
      data: {
        ...(input.patientId ? { patientId: input.patientId } : {}),
        dentistId,
        specialtyId,
        officeId,
        durationMin,
        startsAt,
        endsAt,
        ...(input.observations !== undefined ? { observations: input.observations } : {}),
        ...(timeChanged && input.status === undefined ? { status: AppointmentStatus.PROGRAMADA } : {}),
        ...(timeChanged ? { confirmedAt: null, confirmationRequestedAt: null } : {}),
      },
      include: appointmentInclude,
    });

    if (timeChanged) {
      await tx.appointmentStatusHistory.create({
        data: {
          appointmentId: id,
          fromStatus: current.status,
          toStatus: appointment.status,
          reason: 'Reprogramación de fecha u hora',
          changedById: userId,
        },
      });
      if (input.sendReminders !== false) await scheduleAppointmentReminders(tx, appointment);
      else await tx.reminderJob.updateMany({ where: { appointmentId: id }, data: { status: ReminderStatus.CANCELLED } });
    }

    return appointment;
  });
}

export async function rescheduleAppointment(
  id: string,
  input: { date: string; time: string; dentistId?: string; officeId?: string; durationMin?: number; reason?: string },
  userId?: string,
  actorLabel = 'Recepción',
) {
  const current = await prisma.appointment.findUnique({ where: { id }, include: { patient: true } });
  if (!current) throw ApiError.notFound('Cita no encontrada');
  if (current.status === AppointmentStatus.CANCELADA) {
    throw ApiError.badRequest('No se puede reprogramar una cita cancelada. Registre una nueva cita.');
  }
  if (current.status === AppointmentStatus.ATENDIDA) {
    throw ApiError.badRequest('No se puede reprogramar una cita ya atendida');
  }

  const dentistId = input.dentistId ?? current.dentistId;
  const officeId = input.officeId ?? current.officeId;
  const durationMin = input.durationMin ?? current.durationMin;
  const startsAt = limaDateTime(input.date, input.time);
  const endsAt = new Date(startsAt.getTime() + durationMin * 60 * 1000);

  if (startsAt.getTime() < Date.now()) throw ApiError.badRequest('La nueva fecha debe ser futura');

  return prisma.$transaction(async (tx) => {
    await lockResources(tx, dentistId, officeId, input.date);
    await assertNoConflict(tx, { dentistId, officeId, startsAt, endsAt, excludeId: id });

    // Cancela recordatorios antiguos antes de mover la cita.
    await tx.reminderJob.updateMany({
      where: { appointmentId: id, status: { in: ['PENDING', 'FAILED'] } },
      data: { status: ReminderStatus.CANCELLED, lastError: 'Reprogramación de cita' },
    });

    const appointment = await tx.appointment.update({
      where: { id },
      data: {
        dentistId,
        officeId,
        durationMin,
        startsAt,
        endsAt,
        status: AppointmentStatus.PROGRAMADA,
        confirmedAt: null,
        confirmationRequestedAt: null,
        observations: input.reason
          ? `${current.observations ? current.observations + ' | ' : ''}Reprogramada por ${actorLabel}: ${input.reason}`
          : current.observations,
      },
      include: appointmentInclude,
    });

    await tx.appointmentStatusHistory.create({
      data: {
        appointmentId: id,
        fromStatus: current.status,
        toStatus: AppointmentStatus.PROGRAMADA,
        reason: `Reprogramada por ${actorLabel}${input.reason ? ': ' + input.reason : ''}`,
        changedById: userId,
      },
    });

    await scheduleAppointmentReminders(tx, appointment);

    await createNotification({
      type: 'SISTEMA',
      severity: 'INFO',
      title: 'Cita reprogramada',
      message: `${current.patient.firstName} ${current.patient.lastName} pasó del ${dayjsLima(current.startsAt).format('DD/MM/YYYY HH:mm')} al ${dayjsLima(startsAt).format('DD/MM/YYYY HH:mm')} (${current.code}).`,
      appointmentId: id,
    });

    return appointment;
  });
}

export async function changeStatus(
  id: string,
  status: AppointmentStatus,
  reason: string | undefined,
  userId?: string,
  actorLabel = 'Recepción',
) {
  const current = await prisma.appointment.findUnique({ where: { id }, include: { patient: true } });
  if (!current) throw ApiError.notFound('Cita no encontrada');
  if (current.status === status) return current;

  const allowed = ALLOWED_TRANSITIONS[current.status];
  if (!allowed.includes(status)) {
    throw ApiError.badRequest(`No se puede pasar de ${current.status} a ${status}`);
  }

  const appointment = await prisma.$transaction(async (tx) => {
    const updated = await tx.appointment.update({
      where: { id },
      data: {
        status,
        ...(status === 'CONFIRMADA' ? { confirmedAt: new Date(), confirmationRequestedAt: current.confirmationRequestedAt ?? new Date() } : {}),
        ...(status === 'CANCELADA' ? { cancelledAt: new Date(), cancellationReason: reason ?? 'Cancelada por ' + actorLabel } : {}),
        ...(status === 'ATENDIDA' ? { attendedAt: new Date() } : {}),
        ...(status === 'PENDIENTE_CONFIRMACION' ? { confirmationRequestedAt: new Date() } : {}),
      },
      include: appointmentInclude,
    });

    await tx.appointmentStatusHistory.create({
      data: {
        appointmentId: id,
        fromStatus: current.status,
        toStatus: status,
        reason: reason ?? `Actualizado por ${actorLabel}`,
        changedById: userId,
      },
    });

    if (['CANCELADA', 'ATENDIDA', 'AUSENTE', 'REPROGRAMADA'].includes(status)) {
      await tx.reminderJob.updateMany({
        where: { appointmentId: id, status: { in: ['PENDING', 'FAILED'] } },
        data: { status: ReminderStatus.CANCELLED, lastError: `Cita ${status.toLowerCase()}` },
      });
    }
    return updated;
  });

  if (status === 'CANCELADA') {
    await createNotification({
      type: 'CANCELACION',
      severity: 'CRITICAL',
      title: 'Cita cancelada — cupo liberado',
      message: `${current.patient.firstName} ${current.patient.lastName} canceló ${current.code} del ${dayjsLima(current.startsAt).format('DD/MM/YYYY HH:mm')}. Revisar lista de espera.`,
      appointmentId: id,
    });
    await notifyWaitlistForCancellation({
      id: current.id,
      code: current.code,
      specialtyId: current.specialtyId,
      startsAt: current.startsAt,
    });
  }

  if (status === 'CONFIRMADA') {
    await createNotification({
      type: 'CONFIRMACION',
      severity: 'SUCCESS',
      title: 'Cita confirmada',
      message: `${current.patient.firstName} ${current.patient.lastName} confirmó ${current.code} (${dayjsLima(current.startsAt).format('DD/MM/YYYY HH:mm')}).`,
      appointmentId: id,
    });
  }

  return appointment;
}

export async function deleteAppointment(id: string) {
  const appointment = await prisma.appointment.findUnique({ where: { id } });
  if (!appointment) throw ApiError.notFound('Cita no encontrada');
  await prisma.appointment.delete({ where: { id } });
  return { deleted: true };
}

export function calendarRange(view: 'day' | 'week' | 'month', date?: string) {
  const base = dayjsLima(date || undefined);
  if (view === 'day') {
    return { start: base.startOf('day'), end: base.endOf('day') };
  }
  if (view === 'week') {
    const monday = base.subtract((base.day() + 6) % 7, 'day').startOf('day');
    return { start: monday, end: monday.add(7, 'day') };
  }
  const first = base.startOf('month');
  const gridStart = first.subtract((first.day() + 6) % 7, 'day');
  return { start: gridStart, end: gridStart.add(42, 'day') };
}

export async function getCalendar(params: {
  view: 'day' | 'week' | 'month';
  date?: string;
  specialtyId?: string;
  dentistId?: string;
  officeId?: string;
}) {
  const { start, end } = calendarRange(params.view, params.date);
  const appointments = await prisma.appointment.findMany({
    where: {
      startsAt: { gte: start.toDate(), lt: end.toDate() },
      ...(params.specialtyId ? { specialtyId: params.specialtyId } : {}),
      ...(params.dentistId ? { dentistId: params.dentistId } : {}),
      ...(params.officeId ? { officeId: params.officeId } : {}),
    },
    include: appointmentInclude,
    orderBy: { startsAt: 'asc' },
  });

  return {
    view: params.view,
    start: start.toISOString(),
    end: end.toISOString(),
    appointments,
    summary: {
      total: appointments.length,
      confirmed: appointments.filter((a) => a.status === 'CONFIRMADA').length,
      cancelled: appointments.filter((a) => a.status === 'CANCELADA').length,
      pending: appointments.filter((a) => a.status === 'PENDIENTE_CONFIRMACION').length,
    },
  };
}

const WORK_HOURS: Record<number, { start: number; end: number }> = {
  0: { start: 0, end: 0 }, // domingo cerrado
  1: { start: 9, end: 19 },
  2: { start: 9, end: 19 },
  3: { start: 9, end: 19 },
  4: { start: 9, end: 19 },
  5: { start: 9, end: 19 },
  6: { start: 9, end: 14 },
};

export async function getAvailableSlots(params: {
  date: string;
  dentistId: string;
  officeId?: string;
  durationMin?: number;
}) {
  const duration = params.durationMin ?? 45;
  const day = dayjsLima(params.date);
  const weekday = day.day();
  const hours = WORK_HOURS[weekday];
  if (!hours || hours.end === 0) return { date: params.date, slots: [], reason: 'La clínica no atiende ese día' };

  const dayStart = limaDateTime(params.date, '00:00');
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

  const booked = await prisma.appointment.findMany({
    where: {
      status: { not: 'CANCELADA' },
      startsAt: { lt: dayEnd },
      endsAt: { gt: dayStart },
      OR: [
        { dentistId: params.dentistId },
        ...(params.officeId ? [{ officeId: params.officeId }] : []),
      ],
    },
    select: { startsAt: true, endsAt: true },
  });

  const slots: { time: string; startsAt: string }[] = [];
  const nowLimit = Date.now() + 60 * 60 * 1000;

  for (let minutes = hours.start * 60; minutes + duration <= hours.end * 60; minutes += 30) {
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    const slotStart = limaDateTime(params.date, `${hh}:${mm}`);
    const slotEnd = new Date(slotStart.getTime() + duration * 60 * 1000);
    if (slotStart.getTime() < nowLimit) continue;
    const overlap = booked.some((b) => slotStart < b.endsAt && slotEnd > b.startsAt);
    if (!overlap) slots.push({ time: `${hh}:${mm}`, startsAt: slotStart.toISOString() });
  }

  return { date: params.date, slots, reason: null };
}

/** Busca cupos reales para el flujo de reprogramación del chatbot. */
export async function findNextAvailableSlots(params: {
  specialtyId: string;
  currentDentistId: string;
  currentOfficeId: string;
  fromDate: Date;
  durationMin: number;
  limit?: number;
}) {
  const limit = params.limit ?? 3;
  const dentists = await prisma.dentist.findMany({
    where: { specialtyId: params.specialtyId, active: true },
    orderBy: { id: 'asc' },
  });
  const ordered = [...dentists].sort((a, b) =>
    a.id === params.currentDentistId ? -1 : b.id === params.currentDentistId ? 1 : 0,
  );

  const results: {
    date: string;
    time: string;
    dentistId: string;
    dentistName: string;
    officeId: string;
    officeName: string;
  }[] = [];

  for (let offset = 1; offset <= 14 && results.length < limit; offset++) {
    const date = dayjsLima(params.fromDate).add(offset, 'day').format('YYYY-MM-DD');
    for (const dentist of ordered) {
      if (results.length >= limit) break;
      const officeId = dentist.id === params.currentDentistId ? params.currentOfficeId : undefined;
      let office = officeId
        ? await prisma.office.findUnique({ where: { id: officeId } })
        : await prisma.office.findFirst({ where: { active: true }, orderBy: { code: 'asc' } });
      if (!office) office = await prisma.office.findFirst({ where: { active: true } });
      if (!office) continue;

      const { slots } = await getAvailableSlots({
        date,
        dentistId: dentist.id,
        officeId: office.id,
        durationMin: params.durationMin,
      });
      if (slots.length > 0) {
        results.push({
          date,
          time: slots[0].time,
          dentistId: dentist.id,
          dentistName: `Dr(a). ${dentist.firstName} ${dentist.lastName}`,
          officeId: office.id,
          officeName: office.name,
        });
      }
    }
  }
  return results;
}

export async function getAppointmentOptions() {
  const [specialties, dentists, offices, patients] = await Promise.all([
    prisma.specialty.findMany({ where: { active: true }, orderBy: { name: 'asc' } }),
    prisma.dentist.findMany({ where: { active: true }, orderBy: { lastName: 'asc' }, include: { specialty: true } }),
    prisma.office.findMany({ where: { active: true }, orderBy: { code: 'asc' } }),
    prisma.patient.findMany({
      where: { status: 'ACTIVO' },
      orderBy: { lastName: 'asc' },
      select: { id: true, code: true, firstName: true, lastName: true, phone: true, consentStatus: true },
      take: 500,
    }),
  ]);
  return { specialties, dentists, offices, patients };
}

export function isActiveStatus(status: AppointmentStatus) {
  return ACTIVE_STATUSES.includes(status);
}
