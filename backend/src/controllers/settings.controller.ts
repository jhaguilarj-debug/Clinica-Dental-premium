import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { audit } from '../middleware/audit';
import { getWhatsAppStatus } from '../services/whatsappClient';
import { reminderStats } from '../services/reminder.service';

export const get = asyncHandler(async (_req: Request, res: Response) => {
  const [settings, reminders] = await Promise.all([
    prisma.clinicSettings.findUnique({ where: { id: 'default' } }),
    reminderStats(),
  ]);
  res.json({
    success: true,
    data: {
      clinic: settings,
      whatsapp: getWhatsAppStatus(),
      reminders,
      serverTime: new Date().toISOString(),
    },
  });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const { clinicName, branch, address, phone, mapsUrl, timezone, reminderHours, implementationDate, baselineAbsenceRate, baselineConfirmationRate } = req.body;

  const settings = await prisma.clinicSettings.upsert({
    where: { id: 'default' },
    update: {
      ...(clinicName ? { clinicName } : {}),
      ...(branch ? { branch } : {}),
      ...(address ? { address } : {}),
      ...(phone ? { phone } : {}),
      ...(mapsUrl ? { mapsUrl } : {}),
      ...(timezone ? { timezone } : {}),
      ...(reminderHours ? { reminderHours } : {}),
      ...(implementationDate ? { implementationDate: new Date(implementationDate) } : {}),
      ...(baselineAbsenceRate !== undefined ? { baselineAbsenceRate } : {}),
      ...(baselineConfirmationRate !== undefined ? { baselineConfirmationRate } : {}),
    },
    create: {
      id: 'default',
      clinicName: clinicName ?? 'Clínica Dental Premium',
      branch: branch ?? 'Sede Comas',
      address: address ?? undefined,
      phone: phone ?? undefined,
      mapsUrl: mapsUrl ?? undefined,
      timezone: timezone ?? 'America/Lima',
      reminderHours: reminderHours ?? [24, 3],
      implementationDate: implementationDate ? new Date(implementationDate) : new Date(),
      baselineAbsenceRate,
      baselineConfirmationRate,
    },
  });

  await audit(req, { action: 'UPDATE_SETTINGS', entity: 'ClinicSettings', entityId: settings.id });
  res.json({ success: true, data: settings, message: 'Configuración actualizada' });
});

export const catalogs = asyncHandler(async (_req: Request, res: Response) => {
  const [specialties, dentists, offices] = await Promise.all([
    prisma.specialty.findMany({ orderBy: { name: 'asc' } }),
    prisma.dentist.findMany({ include: { specialty: true }, orderBy: { lastName: 'asc' } }),
    prisma.office.findMany({ orderBy: { code: 'asc' } }),
  ]);
  res.json({ success: true, data: { specialties, dentists, offices } });
});

export const auditLogs = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const pageSize = Math.min(Number(req.query.pageSize) || 20, 100);
  const search = (req.query.search as string) || '';
  const where = search
    ? {
        OR: [
          { action: { contains: search, mode: 'insensitive' as const } },
          { entity: { contains: search, mode: 'insensitive' as const } },
          { user: { email: { contains: search, mode: 'insensitive' as const } } },
        ],
      }
    : {};
  const [data, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { user: { select: { firstName: true, lastName: true, email: true, role: { select: { code: true } } } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.auditLog.count({ where }),
  ]);
  res.json({ success: true, data, total, page, pageSize, totalPages: Math.ceil(total / pageSize) });
});
