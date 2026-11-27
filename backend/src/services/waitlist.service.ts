import { Prisma, WaitlistStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { createNotification } from './notification.service';

export async function listWaitlist(params: {
  status?: string;
  specialtyId?: string;
  page: number;
  pageSize: number;
}) {
  const where: Prisma.WaitlistEntryWhereInput = {
    ...(params.status ? { status: params.status as WaitlistStatus } : {}),
    ...(params.specialtyId ? { specialtyId: params.specialtyId } : {}),
  };
  const [data, total] = await Promise.all([
    prisma.waitlistEntry.findMany({
      where,
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
      include: {
        patient: { select: { id: true, code: true, firstName: true, lastName: true, phone: true } },
        specialty: true,
        recoveredAppointment: { select: { id: true, code: true, startsAt: true } },
      },
    }),
    prisma.waitlistEntry.count({ where }),
  ]);
  return { data, total, page: params.page, pageSize: params.pageSize, totalPages: Math.ceil(total / params.pageSize) };
}

export async function createWaitlist(
  input: {
    patientId: string;
    specialtyId: string;
    preferredFrom?: string | null;
    preferredTo?: string | null;
    preferredDays?: string[];
    preferredTime?: string;
    priority?: number;
    notes?: string | null;
  },
  userId?: string,
) {
  const patient = await prisma.patient.findUnique({ where: { id: input.patientId } });
  if (!patient) throw ApiError.notFound('Paciente no encontrado');

  return prisma.waitlistEntry.create({
    data: {
      patientId: input.patientId,
      specialtyId: input.specialtyId,
      preferredFrom: input.preferredFrom ? new Date(input.preferredFrom) : null,
      preferredTo: input.preferredTo ? new Date(input.preferredTo) : null,
      preferredDays: input.preferredDays ?? [],
      preferredTime: input.preferredTime ?? 'INDIFERENTE',
      priority: input.priority ?? 3,
      notes: input.notes,
      createdById: userId,
    },
    include: { patient: true, specialty: true },
  });
}

export async function updateWaitlist(
  id: string,
  input: {
    status?: WaitlistStatus;
    priority?: number;
    preferredFrom?: string | null;
    preferredTo?: string | null;
    preferredDays?: string[];
    preferredTime?: string;
    notes?: string | null;
    recoveredAppointmentId?: string | null;
  },
) {
  const entry = await prisma.waitlistEntry.findUnique({ where: { id } });
  if (!entry) throw ApiError.notFound('Registro de lista de espera no encontrado');

  return prisma.waitlistEntry.update({
    where: { id },
    data: {
      ...(input.status ? { status: input.status } : {}),
      ...(input.priority ? { priority: input.priority } : {}),
      ...(input.preferredFrom !== undefined
        ? { preferredFrom: input.preferredFrom ? new Date(input.preferredFrom) : null }
        : {}),
      ...(input.preferredTo !== undefined
        ? { preferredTo: input.preferredTo ? new Date(input.preferredTo) : null }
        : {}),
      ...(input.preferredDays ? { preferredDays: input.preferredDays } : {}),
      ...(input.preferredTime ? { preferredTime: input.preferredTime } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.recoveredAppointmentId !== undefined
        ? { recoveredAppointmentId: input.recoveredAppointmentId }
        : {}),
      ...(input.status === 'CONTACTADO' ? { contactedAt: new Date() } : {}),
    },
  });
}

export async function deleteWaitlist(id: string) {
  await prisma.waitlistEntry.delete({ where: { id } });
  return { deleted: true };
}

/**
 * Al liberarse un cupo, identifica pacientes compatibles y genera alertas.
 * NUNCA reasigna la cita automáticamente: recepción debe confirmar con el paciente.
 */
export async function notifyWaitlistForCancellation(appointment: {
  id: string;
  code: string;
  specialtyId: string;
  startsAt: Date;
}) {
  const candidates = await prisma.waitlistEntry.findMany({
    where: {
      specialtyId: appointment.specialtyId,
      status: { in: ['ACTIVO', 'NOTIFICADO'] },
      OR: [{ preferredFrom: null }, { preferredFrom: { lte: appointment.startsAt } }],
      AND: [{ OR: [{ preferredTo: null }, { preferredTo: { gte: appointment.startsAt } }] }],
    },
    orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
    take: 5,
    include: { patient: true, specialty: true },
  });

  if (candidates.length === 0) return [];

  await prisma.waitlistEntry.updateMany({
    where: { id: { in: candidates.map((c) => c.id) } },
    data: { status: 'NOTIFICADO', notifiedAt: new Date() },
  });

  for (const candidate of candidates) {
    await createNotification({
      type: 'LISTA_ESPERA',
      severity: 'WARNING',
      title: 'Cupo liberado compatible con lista de espera',
      message: `${candidate.patient.firstName} ${candidate.patient.lastName} espera ${candidate.specialty.name}. Cita liberada ${appointment.code}. Contactar para ofrecer el horario.`,
      appointmentId: appointment.id,
    });
  }

  return candidates;
}

export async function waitlistStats() {
  const [active, notified, recovered] = await Promise.all([
    prisma.waitlistEntry.count({ where: { status: 'ACTIVO' } }),
    prisma.waitlistEntry.count({ where: { status: 'NOTIFICADO' } }),
    prisma.waitlistEntry.count({ where: { status: 'AGENDADO' } }),
  ]);
  return { active, notified, recovered };
}
