import { ConsentStatus, Prisma, PatientStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { normalizePeruPhone } from '../utils/phone';
import { nextCode } from '../utils/codes';
import dayjs from 'dayjs';

interface PatientInput {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string | null;
  documentType?: string | null;
  documentNumber?: string | null;
  birthDate?: string | null;
  notes?: string | null;
  consent?: boolean;
  consentSource?: string;
  status?: PatientStatus;
}

export async function listPatients(params: {
  search?: string;
  status?: PatientStatus;
  consentStatus?: ConsentStatus;
  page: number;
  pageSize: number;
}) {
  const { search, status, consentStatus, page, pageSize } = params;
  const where: Prisma.PatientWhereInput = {
    ...(status ? { status } : {}),
    ...(consentStatus ? { consentStatus } : {}),
    ...(search
      ? {
          OR: [
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
            { phoneNormalized: { contains: search.replace(/\D/g, '') } },
            { documentNumber: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.patient.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        _count: { select: { appointments: true } },
        appointments: {
          where: { startsAt: { gte: new Date() }, status: { notIn: ['CANCELADA', 'AUSENTE'] } },
          orderBy: { startsAt: 'asc' },
          take: 1,
          include: { specialty: true, dentist: true },
        },
      },
    }),
    prisma.patient.count({ where }),
  ]);

  return { data, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function getPatient(id: string) {
  const patient = await prisma.patient.findUnique({
    where: { id },
    include: {
      consents: { orderBy: { createdAt: 'desc' }, take: 10 },
      appointments: {
        orderBy: { startsAt: 'desc' },
        take: 50,
        include: { specialty: true, dentist: true, office: true },
      },
      waitlist: { include: { specialty: true }, orderBy: { createdAt: 'desc' } },
      _count: { select: { appointments: true, messages: true } },
    },
  });
  if (!patient) throw ApiError.notFound('Paciente no encontrado');

  const now = new Date();
  return {
    ...patient,
    stats: {
      total: patient._count.appointments,
      attended: patient.appointments.filter((a) => a.status === 'ATENDIDA').length,
      absent: patient.appointments.filter((a) => a.status === 'AUSENTE').length,
      cancelled: patient.appointments.filter((a) => a.status === 'CANCELADA').length,
      upcoming: patient.appointments.filter((a) => a.startsAt >= now && a.status !== 'CANCELADA').length,
    },
  };
}

export async function createPatient(input: PatientInput, userId?: string) {
  const phoneNormalized = normalizePeruPhone(input.phone);
  if (!phoneNormalized) {
    throw ApiError.badRequest('Número de WhatsApp inválido. Use un celular peruano de 9 dígitos (ej. 987654321).');
  }

  const exists = await prisma.patient.findUnique({ where: { phoneNormalized } });
  if (exists) throw ApiError.conflict(`El número ya está registrado para ${exists.firstName} ${exists.lastName} (${exists.code})`);

  const consentStatus = input.consent ? ConsentStatus.OTORGADO : ConsentStatus.PENDIENTE;

  const patient = await prisma.$transaction(async (tx) => {
    const code = await nextCode(tx, 'PATIENT');
    const created = await tx.patient.create({
      data: {
        code,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        phone: phoneNormalized,
        phoneNormalized,
        email: input.email?.trim().toLowerCase() || null,
        documentType: input.documentType || null,
        documentNumber: input.documentNumber || null,
        birthDate: input.birthDate ? new Date(input.birthDate) : null,
        notes: input.notes || null,
        consentStatus,
        consentDate: input.consent ? new Date() : null,
        consentSource: input.consent ? input.consentSource || 'Recepción presencial' : null,
        createdById: userId,
      },
    });

    if (input.consent) {
      await tx.patientConsent.create({
        data: {
          patientId: created.id,
          status: ConsentStatus.OTORGADO,
          source: input.consentSource || 'Recepción presencial',
          evidence: 'Consentimiento informado registrado al momento del alta del paciente',
        },
      });
    }
    return created;
  });

  return patient;
}

export async function updatePatient(id: string, input: Partial<PatientInput>) {
  const current = await prisma.patient.findUnique({ where: { id } });
  if (!current) throw ApiError.notFound('Paciente no encontrado');

  let phoneNormalized = current.phoneNormalized;
  if (input.phone && input.phone !== current.phone) {
    const normalized = normalizePeruPhone(input.phone);
    if (!normalized) throw ApiError.badRequest('Número de WhatsApp inválido');
    const duplicate = await prisma.patient.findFirst({ where: { phoneNormalized: normalized, id: { not: id } } });
    if (duplicate) throw ApiError.conflict('Ese número ya pertenece a otro paciente');
    phoneNormalized = normalized;
  }

  return prisma.patient.update({
    where: { id },
    data: {
      ...(input.firstName !== undefined ? { firstName: input.firstName.trim() } : {}),
      ...(input.lastName !== undefined ? { lastName: input.lastName.trim() } : {}),
      ...(input.phone !== undefined ? { phone: phoneNormalized, phoneNormalized } : {}),
      ...(input.email !== undefined ? { email: input.email?.trim().toLowerCase() || null } : {}),
      ...(input.documentType !== undefined ? { documentType: input.documentType } : {}),
      ...(input.documentNumber !== undefined ? { documentNumber: input.documentNumber } : {}),
      ...(input.birthDate !== undefined ? { birthDate: input.birthDate ? new Date(input.birthDate) : null } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
  });
}

export async function setConsent(
  id: string,
  input: { status: ConsentStatus; source: string; evidence?: string },
  meta?: { ip?: string; userAgent?: string },
) {
  const patient = await prisma.patient.findUnique({ where: { id } });
  if (!patient) throw ApiError.notFound('Paciente no encontrado');

  return prisma.$transaction(async (tx) => {
    const updated = await tx.patient.update({
      where: { id },
      data: {
        consentStatus: input.status,
        consentDate: input.status === ConsentStatus.OTORGADO ? new Date() : patient.consentDate,
        consentSource: input.source,
        consentRevokedAt: input.status === ConsentStatus.REVOCADO ? new Date() : null,
      },
    });
    await tx.patientConsent.create({
      data: {
        patientId: id,
        status: input.status,
        source: input.source,
        evidence: input.evidence,
        ipAddress: meta?.ip,
        userAgent: meta?.userAgent?.slice(0, 500),
      },
    });
    return updated;
  });
}

export async function deletePatient(id: string) {
  const patient = await prisma.patient.findUnique({
    where: { id },
    include: { _count: { select: { appointments: true } } },
  });
  if (!patient) throw ApiError.notFound('Paciente no encontrado');

  // Minimización y trazabilidad: si tiene historial se desactiva en lugar de borrar.
  if (patient._count.appointments > 0) {
    return prisma.patient.update({ where: { id }, data: { status: PatientStatus.INACTIVO } });
  }
  await prisma.patient.delete({ where: { id } });
  return { deleted: true };
}

export async function patientOptions(search?: string) {
  return prisma.patient.findMany({
    where: {
      status: PatientStatus.ACTIVO,
      ...(search
        ? {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { code: { contains: search, mode: 'insensitive' } },
              { phoneNormalized: { contains: search.replace(/\D/g, '') } },
            ],
          }
        : {}),
    },
    orderBy: { lastName: 'asc' },
    take: 20,
    select: { id: true, code: true, firstName: true, lastName: true, phone: true, consentStatus: true },
  });
}

export function ageFromBirthDate(birthDate: Date | null): number | null {
  if (!birthDate) return null;
  return dayjs().diff(dayjs(birthDate), 'year');
}
