import { AppointmentStatus, NotificationSeverity } from '@prisma/client';
import dayjs from 'dayjs';
import { prisma } from '../config/prisma';
import { dayjsLima, periodRange } from '../utils/dates';

export interface Metrics {
  totalAppointments: number;
  scheduled: number;
  confirmed: number;
  pendingConfirmation: number;
  attended: number;
  cancelled: number;
  rescheduled: number;
  absent: number;
  remindersSent: number;
  messagesSent: number;
  messagesDelivered: number;
  messagesFailed: number;
  testMessages: number;
  absenceRate: number;
  confirmationRate: number;
  cancellationRate: number;
  rescheduleRate: number;
  deliveryRate: number;
  slotRecoveryRate: number;
  newPatients: number;
  totalPatients: number;
  recoveredSlots: number;
  cancelledSlots: number;
}

const pct = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 1000) / 10 : 0);

export async function computeMetrics(start: Date, end: Date): Promise<Metrics> {
  const [appointments, outbound, reminders, newPatients, totalPatients, waitlistRecovered] = await Promise.all([
    prisma.appointment.findMany({
      where: { startsAt: { gte: start, lte: end } },
      select: {
        id: true,
        status: true,
        startsAt: true,
        confirmedAt: true,
        confirmationRequestedAt: true,
        statusHistory: { select: { reason: true } },
      },
    }),
    prisma.whatsAppMessage.findMany({
      where: {
        direction: 'OUTBOUND',
        createdAt: { gte: start, lte: end },
        status: { in: ['SENT', 'DELIVERED', 'READ', 'FAILED', 'TEST_MODE'] },
      },
      select: { status: true },
    }),
    prisma.reminderJob.count({
      where: { status: 'SENT', executedAt: { gte: start, lte: end } },
    }),
    prisma.patient.count({ where: { createdAt: { gte: start, lte: end } } }),
    prisma.patient.count(),
    prisma.waitlistEntry.count({ where: { status: 'AGENDADO', updatedAt: { gte: start, lte: end } } }),
  ]);

  const totalAppointments = appointments.length;
  const attended = appointments.filter((a) => a.status === 'ATENDIDA').length;
  const absent = appointments.filter((a) => a.status === 'AUSENTE').length;
  const cancelled = appointments.filter((a) => a.status === 'CANCELADA').length;
  const confirmed = appointments.filter((a) => a.confirmedAt !== null).length;
  const pendingConfirmation = appointments.filter((a) => a.status === 'PENDIENTE_CONFIRMACION').length;
  const rescheduled = appointments.filter((a) => a.statusHistory.some((h) => h.reason?.toLowerCase().includes('reprogram'))).length;

  const requiresConfirmation = appointments.filter(
    (a) => a.confirmedAt !== null || a.confirmationRequestedAt !== null || ['PENDIENTE_CONFIRMACION', 'CONFIRMADA', 'ATENDIDA', 'AUSENTE'].includes(a.status),
  ).length;

  const messagesSent = outbound.filter((m) => ['SENT', 'DELIVERED', 'READ'].includes(m.status)).length;
  const messagesDelivered = outbound.filter((m) => ['DELIVERED', 'READ'].includes(m.status)).length;
  const messagesFailed = outbound.filter((m) => m.status === 'FAILED').length;
  const testMessages = outbound.filter((m) => m.status === 'TEST_MODE').length;
  const validOutbound = messagesSent + messagesFailed;

  const eligible = attended + absent;
  const cancelledSlots = cancelled;
  const recoveredSlots = waitlistRecovered;

  return {
    totalAppointments,
    scheduled: totalAppointments,
    confirmed,
    pendingConfirmation,
    attended,
    cancelled,
    rescheduled,
    absent,
    remindersSent: reminders,
    messagesSent,
    messagesDelivered,
    messagesFailed,
    testMessages,
    absenceRate: pct(absent, eligible),
    confirmationRate: pct(confirmed, requiresConfirmation),
    cancellationRate: pct(cancelled, totalAppointments),
    rescheduleRate: pct(rescheduled, totalAppointments),
    deliveryRate: pct(messagesDelivered, validOutbound),
    slotRecoveryRate: pct(recoveredSlots, cancelledSlots),
    newPatients,
    totalPatients,
    recoveredSlots,
    cancelledSlots,
  };
}

export async function getDashboard(period: string, from?: string, to?: string) {
  const { start, end } = periodRange(period, from, to);
  const settings = await prisma.clinicSettings.findUnique({ where: { id: 'default' } });

  const [metrics, todayAppointments, alerts, upcoming, monthlyRaw, bySpecialtyRaw, statusRaw] = await Promise.all([
    computeMetrics(start, end),
    prisma.appointment.findMany({
      where: { startsAt: { gte: dayjsLima().startOf('day').toDate(), lte: dayjsLima().endOf('day').toDate() } },
      orderBy: { startsAt: 'asc' },
      include: {
        patient: { select: { firstName: true, lastName: true, phone: true } },
        dentist: { select: { firstName: true, lastName: true } },
        specialty: true,
        office: true,
      },
    }),
    prisma.notification.findMany({
      where: { readAt: null },
      orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
      take: 6,
    }),
    prisma.appointment.findMany({
      where: {
        startsAt: { gte: new Date(), lte: dayjsLima().add(7, 'day').endOf('day').toDate() },
        status: { in: ['PROGRAMADA', 'PENDIENTE_CONFIRMACION', 'CONFIRMADA'] },
      },
      orderBy: { startsAt: 'asc' },
      take: 6,
      include: { patient: true, specialty: true, dentist: true, office: true },
    }),
    prisma.appointment.findMany({
      where: { startsAt: { gte: dayjsLima().subtract(5, 'month').startOf('month').toDate(), lte: end } },
      select: { startsAt: true, status: true, confirmedAt: true, confirmationRequestedAt: true },
    }),
    prisma.appointment.groupBy({
      by: ['specialtyId'],
      where: { startsAt: { gte: start, lte: end } },
      _count: { _all: true },
    }),
    prisma.appointment.groupBy({
      by: ['status'],
      where: { startsAt: { gte: start, lte: end } },
      _count: { _all: true },
    }),
  ]);

  const specialties = await prisma.specialty.findMany();
  const specialtyMap = new Map(specialties.map((s) => [s.id, s]));

  const months: { key: string; label: string; total: number; attended: number; absent: number; cancelled: number; confirmed: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const m = dayjsLima().subtract(i, 'month');
    months.push({
      key: m.format('YYYY-MM'),
      label: m.format('MMM'),
      total: 0,
      attended: 0,
      absent: 0,
      cancelled: 0,
      confirmed: 0,
    });
  }
  const monthMap = new Map(months.map((m) => [m.key, m]));
  for (const a of monthlyRaw) {
    const bucket = monthMap.get(dayjsLima(a.startsAt).format('YYYY-MM'));
    if (!bucket) continue;
    bucket.total++;
    if (a.status === 'ATENDIDA') bucket.attended++;
    if (a.status === 'AUSENTE') bucket.absent++;
    if (a.status === 'CANCELADA') bucket.cancelled++;
    if (a.confirmedAt) bucket.confirmed++;
  }

  const beforeAfter = settings
    ? await getBeforeAfter(settings.implementationDate)
    : null;

  return {
    period: { key: period, start, end },
    metrics,
    charts: {
      monthly: months,
      bySpecialty: bySpecialtyRaw.map((row) => ({
        name: specialtyMap.get(row.specialtyId)?.name ?? 'Otra',
        value: row._count._all,
        color: specialtyMap.get(row.specialtyId)?.color ?? '#176B87',
      })),
      statusDistribution: statusRaw.map((row) => ({ status: row.status, value: row._count._all })),
      reminders: {
        sent: metrics.remindersSent,
        delivered: metrics.messagesDelivered,
        failed: metrics.messagesFailed,
        testMode: metrics.testMessages,
      },
    },
    todayAppointments,
    upcoming,
    alerts,
    beforeAfter,
    testMode: metrics.testMessages > 0,
  };
}

export async function getBeforeAfter(implementationDate: Date) {
  const beforeStart = dayjs(implementationDate).subtract(90, 'day').toDate();
  const beforeEnd = dayjs(implementationDate).subtract(1, 'day').toDate();
  const afterStart = implementationDate;
  const afterEnd = new Date();

  const [before, after] = await Promise.all([
    computeMetrics(beforeStart, beforeEnd),
    computeMetrics(afterStart, afterEnd),
  ]);

  const absenceDelta = before.absenceRate - after.absenceRate;
  const relativeReduction = before.absenceRate > 0 ? Math.round((absenceDelta / before.absenceRate) * 1000) / 10 : 0;

  return {
    implementationDate,
    before,
    after,
    absence: {
      beforeRate: before.absenceRate,
      afterRate: after.absenceRate,
      percentagePoints: Math.round(absenceDelta * 10) / 10,
      relativeReduction,
      goalRelative: 15,
      goalMet: relativeReduction >= 15,
    },
    confirmation: {
      beforeRate: before.confirmationRate,
      afterRate: after.confirmationRate,
      percentagePoints: Math.round((after.confirmationRate - before.confirmationRate) * 10) / 10,
    },
  };
}

export async function getReports(params: { from?: string; to?: string }) {
  const now = dayjsLima();
  const start = params.from ? dayjsLima(params.from).startOf('day').toDate() : now.subtract(90, 'day').startOf('day').toDate();
  const end = params.to ? dayjsLima(params.to).endOf('day').toDate() : now.endOf('day').toDate();

  const [metrics, settings, bySpecialty, byDentist, monthly, messages] = await Promise.all([
    computeMetrics(start, end),
    prisma.clinicSettings.findUnique({ where: { id: 'default' } }),
    prisma.appointment.groupBy({
      by: ['specialtyId'],
      where: { startsAt: { gte: start, lte: end } },
      _count: { _all: true },
    }),
    prisma.appointment.groupBy({
      by: ['dentistId'],
      where: { startsAt: { gte: start, lte: end } },
      _count: { _all: true },
    }),
    prisma.appointment.findMany({
      where: { startsAt: { gte: start, lte: end } },
      select: { startsAt: true, status: true, confirmedAt: true, confirmationRequestedAt: true },
    }),
    prisma.whatsAppMessage.groupBy({
      by: ['status'],
      where: { direction: 'OUTBOUND', createdAt: { gte: start, lte: end } },
      _count: { _all: true },
    }),
  ]);

  const [specialties, dentists] = await Promise.all([
    prisma.specialty.findMany(),
    prisma.dentist.findMany(),
  ]);
  const specialtyMap = new Map(specialties.map((s) => [s.id, s.name]));
  const dentistMap = new Map(dentists.map((d) => [d.id, `Dr(a). ${d.firstName} ${d.lastName}`]));

  // Serie por mes dentro del rango
  const seriesMap = new Map<string, { key: string; label: string; total: number; attended: number; absent: number; cancelled: number; confirmed: number }>();
  let cursor = dayjs(start).startOf('month');
  while (cursor.isBefore(dayjs(end).endOf('month'))) {
    seriesMap.set(cursor.format('YYYY-MM'), {
      key: cursor.format('YYYY-MM'),
      label: cursor.format('MMM YY'),
      total: 0,
      attended: 0,
      absent: 0,
      cancelled: 0,
      confirmed: 0,
    });
    cursor = cursor.add(1, 'month');
  }
  for (const a of monthly) {
    const bucket = seriesMap.get(dayjsLima(a.startsAt).format('YYYY-MM'));
    if (!bucket) continue;
    bucket.total++;
    if (a.status === 'ATENDIDA') bucket.attended++;
    if (a.status === 'AUSENTE') bucket.absent++;
    if (a.status === 'CANCELADA') bucket.cancelled++;
    if (a.confirmedAt) bucket.confirmed++;
  }

  return {
    range: { start, end },
    metrics,
    beforeAfter: settings ? await getBeforeAfter(settings.implementationDate) : null,
    series: Array.from(seriesMap.values()),
    bySpecialty: bySpecialty.map((r) => ({ name: specialtyMap.get(r.specialtyId) ?? 'Otra', value: r._count._all })),
    byDentist: byDentist.map((r) => ({ name: dentistMap.get(r.dentistId) ?? 'Otro', value: r._count._all })),
    messages: messages.map((m) => ({ status: m.status, value: m._count._all })),
    definitions: {
      absenceRate: 'Citas ausentes / (citas atendidas + citas ausentes) × 100',
      confirmationRate: 'Citas con confirmación registrada / citas que requerían confirmación × 100',
      cancellationRate: 'Citas canceladas / total de citas programadas × 100',
      rescheduleRate: 'Citas reprogramadas / total de citas programadas × 100',
      deliveryRate: 'Mensajes entregados o leídos / mensajes salientes válidos × 100',
      slotRecoveryRate: 'Cupos cancelados recuperados vía lista de espera / cupos cancelados × 100',
    },
  };
}

export async function getAlerts() {
  return prisma.notification.findMany({
    orderBy: [{ createdAt: 'desc' }],
    take: 50,
  });
}

export async function getSeveritySummary() {
  const counts = await prisma.notification.groupBy({
    by: ['severity'],
    where: { readAt: null },
    _count: { _all: true },
  });
  return counts.reduce<Record<string, number>>((acc, row) => {
    acc[row.severity as NotificationSeverity] = row._count._all;
    return acc;
  }, {});
}

export async function getPatientStats() {
  const [total, active, withConsent, withoutConsent, newThisMonth] = await Promise.all([
    prisma.patient.count(),
    prisma.patient.count({ where: { status: 'ACTIVO' } }),
    prisma.patient.count({ where: { consentStatus: 'OTORGADO' } }),
    prisma.patient.count({ where: { consentStatus: { not: 'OTORGADO' } } }),
    prisma.patient.count({ where: { createdAt: { gte: dayjsLima().startOf('month').toDate() } } }),
  ]);
  return { total, active, withConsent, withoutConsent, newThisMonth };
}

export async function getStatusDistribution(start: Date, end: Date) {
  const rows = await prisma.appointment.groupBy({
    by: ['status'],
    where: { startsAt: { gte: start, lte: end } },
    _count: { _all: true },
  });
  const map: Record<AppointmentStatus, number> = {
    PROGRAMADA: 0,
    PENDIENTE_CONFIRMACION: 0,
    CONFIRMADA: 0,
    CANCELADA: 0,
    REPROGRAMADA: 0,
    ATENDIDA: 0,
    AUSENTE: 0,
  };
  for (const r of rows) map[r.status] = r._count._all;
  return map;
}
