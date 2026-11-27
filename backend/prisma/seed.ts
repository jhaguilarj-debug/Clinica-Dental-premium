/**
 * Seed de demostración — Clínica Dental Premium, Sede Comas.
 * Genera datos ficticios realistas (sin información clínica sensible).
 * ADVERTENCIA: limpia las tablas operativas antes de cargar. No usar en producción.
 */
import bcrypt from 'bcryptjs';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { PrismaClient, Prisma } from '@prisma/client';
import { ROLE_PERMISSIONS } from '../src/config/permissions';

dayjs.extend(utc);
dayjs.extend(timezone);

const prisma = new PrismaClient();
const TZ = 'America/Lima';

// PRNG determinista para que el seed sea reproducible.
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261126);
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
const chance = (p: number) => rand() < p;
const pad = (n: number) => String(n).padStart(5, '0');

const NAMES = [
  ['María Fernanda', 'Quispe Huamán'], ['José Luis', 'Rojas Campos'], ['Ana Paula', 'Vargas Salazar'],
  ['Carlos Alberto', 'Mendoza Flores'], ['Lucía', 'Torres Ramírez'], ['Diego Alonso', 'Paredes Luna'],
  ['Camila', 'Sánchez Ríos'], ['Jorge Enrique', 'Castillo Vega'], ['Valeria', 'Espinoza Cruz'],
  ['Miguel Ángel', 'Huanca Apaza'], ['Daniela', 'Ramos Chávez'], ['Luis Fernando', 'Gutiérrez Soto'],
  ['Karla', 'Ortiz Medina'], ['Andrés', 'Salazar Ponce'], ['Paola', 'Cárdenas Silva'],
  ['Renzo', 'Alvarado Díaz'], ['Sofía', 'Palacios Rojas'], ['Bruno', 'Vega Herrera'],
  ['Milagros', 'Condori Mamani'], ['Sebastián', 'Lozano Peña'], ['Fiorella', 'Ríos Aguirre'],
  ['Kevin', 'Castro León'], ['Natalia', 'Bermúdez Tello'], ['Rodrigo', 'Zamora Ruiz'],
  ['Ariana', 'Flores Poma'], ['Emilio', 'Navarro Gil'], ['Ximena', 'Cabrera Núñez'],
  ['Piero', 'Aguirre Santos'], ['Rosa Elena', 'Ticona Yupanqui'], ['Marco Antonio', 'Delgado Rojas'],
];

const SPECIALTIES = [
  { code: 'ODG', name: 'Odontología general', color: '#176B87', durationMin: 45 },
  { code: 'ORT', name: 'Ortodoncia', color: '#7C3AED', durationMin: 60 },
  { code: 'END', name: 'Endodoncia', color: '#DC2626', durationMin: 60 },
  { code: 'IMP', name: 'Implantología', color: '#0F766E', durationMin: 60 },
  { code: 'ODP', name: 'Odontopediatría', color: '#EA580C', durationMin: 45 },
  { code: 'PRO', name: 'Prótesis', color: '#475569', durationMin: 60 },
  { code: 'EST', name: 'Estética dental', color: '#DB2777', durationMin: 60 },
  { code: 'CUR', name: 'Curaciones', color: '#16A34A', durationMin: 45 },
];

const DENTISTS = [
  { firstName: 'Patricia', lastName: 'Ríos Salazar', specialty: 'ORT', color: '#7C3AED' },
  { firstName: 'Marco', lastName: 'Fuentes Delgado', specialty: 'END', color: '#DC2626' },
  { firstName: 'Elena', lastName: 'Vásquez Paredes', specialty: 'ODG', color: '#176B87' },
  { firstName: 'Ricardo', lastName: 'Salas Mendoza', specialty: 'IMP', color: '#0F766E' },
  { firstName: 'Carmen', lastName: 'Rojas Tello', specialty: 'ODP', color: '#EA580C' },
  { firstName: 'Hugo', lastName: 'Pineda Castro', specialty: 'PRO', color: '#475569' },
  { firstName: 'Sofía', lastName: 'Lara Campos', specialty: 'EST', color: '#DB2777' },
  { firstName: 'Iván', lastName: 'Córdova Ruiz', specialty: 'CUR', color: '#16A34A' },
];

async function main() {
  console.log('🌱 Iniciando seed de Dental Premium...');

  // Limpieza en orden de dependencias
  await prisma.$transaction([
    prisma.notification.deleteMany(),
    prisma.conversationSession.deleteMany(),
    prisma.reminderJob.deleteMany(),
    prisma.whatsAppMessage.deleteMany(),
    prisma.whatsAppWebhookEvent.deleteMany(),
    prisma.appointmentStatusHistory.deleteMany(),
    prisma.waitlistEntry.deleteMany(),
    prisma.appointment.deleteMany(),
    prisma.patientConsent.deleteMany(),
    prisma.patient.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.whatsAppTemplate.deleteMany(),
    prisma.metricSnapshot.deleteMany(),
    prisma.clinicSettings.deleteMany(),
    prisma.counter.deleteMany(),
    prisma.user.deleteMany(),
    prisma.role.deleteMany(),
    prisma.dentist.deleteMany(),
    prisma.office.deleteMany(),
    prisma.specialty.deleteMany(),
  ]);

  // Roles y permisos
  const roles: Record<string, { id: string }> = {};
  const roleDefs = [
    { code: 'ADMIN', name: 'Administrador', description: 'Acceso total al sistema y configuración' },
    { code: 'RECEPCIONISTA', name: 'Recepcionista', description: 'Gestión operativa de pacientes, citas y lista de espera' },
    { code: 'SOPORTE', name: 'Soporte técnico', description: 'Monitoreo de WhatsApp, recordatorios y auditoría' },
  ];
  for (const r of roleDefs) {
    const role = await prisma.role.create({
      data: { ...r, permissions: ROLE_PERMISSIONS[r.code] as unknown as Prisma.InputJsonValue },
    });
    roles[r.code] = role;
  }

  const users = [
    { code: 'USR-00001', email: 'admin@dentalpremium.pe', password: 'Admin123*', firstName: 'Jhorlin', lastName: 'Aguilar Goycochea', role: 'ADMIN', phone: '+51987000001' },
    { code: 'USR-00002', email: 'recepcion@dentalpremium.pe', password: 'Recepcion123*', firstName: 'Antony', lastName: 'Crespo Murayari', role: 'RECEPCIONISTA', phone: '+51987000002' },
    { code: 'USR-00003', email: 'soporte@dentalpremium.pe', password: 'Soporte123*', firstName: 'Cristhian', lastName: 'Pongo Julca', role: 'SOPORTE', phone: '+51987000003' },
    { code: 'USR-00004', email: 'auditoria@dentalpremium.pe', password: 'Auditoria123*', firstName: 'Aldrin', lastName: 'Ramírez Varas', role: 'SOPORTE', phone: '+51987000004' },
  ];
  const userRecords = [];
  for (const u of users) {
    userRecords.push(
      await prisma.user.create({
        data: {
          code: u.code,
          email: u.email,
          passwordHash: bcrypt.hashSync(u.password, 10),
          firstName: u.firstName,
          lastName: u.lastName,
          phone: u.phone,
          roleId: roles[u.role].id,
          lastLoginAt: dayjs().subtract(2, 'hour').toDate(),
        },
      }),
    );
  }
  const admin = userRecords[0];
  const reception = userRecords[1];

  const implementationDate = dayjs.tz(dayjs().subtract(90, 'day').format('YYYY-MM-DD') + ' 00:00', TZ).toDate();

  await prisma.clinicSettings.create({
    data: {
      id: 'default',
      clinicName: 'Clínica Dental Premium',
      branch: 'Sede Comas',
      address: 'Av. Alfredo Mendiola 1400, Comas, Lima — Ref. Mall Plaza Comas',
      phone: '+51 987 654 321',
      mapsUrl: 'https://maps.google.com/?q=Mall+Plaza+Comas+Lima',
      timezone: TZ,
      reminderHours: [24, 3],
      implementationDate,
      baselineAbsenceRate: 25.4,
      baselineConfirmationRate: 58.2,
      whatsappTestMode: true,
    },
  });

  // Especialidades, consultorios, odontólogos
  const specialtyMap: Record<string, { id: string; name: string; durationMin: number }> = {};
  for (const s of SPECIALTIES) {
    const created = await prisma.specialty.create({ data: s });
    specialtyMap[s.code] = { id: created.id, name: created.name, durationMin: created.durationMin };
  }

  const offices = [];
  for (const [i, o] of [
    { code: 'C01', name: 'Consultorio 1', floor: 'Piso 1' },
    { code: 'C02', name: 'Consultorio 2', floor: 'Piso 1' },
    { code: 'C03', name: 'Consultorio 3', floor: 'Piso 2' },
  ].entries()) {
    offices.push(await prisma.office.create({ data: o }));
  }

  const dentistRecords = [];
  for (const [i, d] of DENTISTS.entries()) {
    dentistRecords.push(
      await prisma.dentist.create({
        data: {
          code: `OD-${String(i + 1).padStart(3, '0')}`,
          firstName: d.firstName,
          lastName: d.lastName,
          specialtyId: specialtyMap[d.specialty].id,
          color: d.color,
          phone: `+51988${String(100000 + i)}`,
          email: `${d.firstName.toLowerCase()}.${d.lastName.split(' ')[0].toLowerCase()}@dentalpremium.pe`,
        },
      }),
    );
  }

  // Plantillas de WhatsApp
  const templates = [
    {
      name: 'recordatorio_cita_24h',
      body: 'Hola {{1}} 👋 Te recordamos tu cita en Clínica Dental Premium: {{2}} a las {{3}} con {{4}}. Dirección: {{5}}. Confirma o gestiona tu cita con los botones.',
      buttons: [
        { type: 'QUICK_REPLY', text: 'Confirmar' },
        { type: 'QUICK_REPLY', text: 'Reprogramar' },
        { type: 'QUICK_REPLY', text: 'Cancelar' },
      ],
      status: 'APPROVED' as const,
    },
    {
      name: 'recordatorio_cita_3h',
      body: 'Hola {{1}}, tu cita es hoy a las {{3}} con {{4}}. ¿Nos confirmas tu asistencia? Dirección: {{5}}.',
      buttons: [
        { type: 'QUICK_REPLY', text: 'Confirmar' },
        { type: 'QUICK_REPLY', text: 'Reprogramar' },
        { type: 'QUICK_REPLY', text: 'Cancelar' },
      ],
      status: 'APPROVED' as const,
    },
    {
      name: 'confirmacion_cita',
      body: 'Hola {{1}}, tu cita del {{2}} a las {{3}} quedó confirmada. Te esperamos en {{5}}.',
      buttons: [],
      status: 'APPROVED' as const,
    },
    {
      name: 'cancelacion_cita',
      body: 'Hola {{1}}, registramos la cancelación de tu cita del {{2}} a las {{3}}. El horario quedó liberado. Puedes reprogramar cuando lo necesites.',
      buttons: [],
      status: 'APPROVED' as const,
    },
    {
      name: 'solicitud_consentimiento',
      body: 'Hola {{1}}, para enviarte recordatorios de tus citas por WhatsApp necesitamos tu autorización. Responde AUTORIZO o NO AUTORIZO.',
      buttons: [
        { type: 'QUICK_REPLY', text: 'Sí, autorizo' },
        { type: 'QUICK_REPLY', text: 'No autorizo' },
      ],
      status: 'LOCAL' as const,
    },
  ];
  const templateRecords = [];
  for (const t of templates) {
    templateRecords.push(
      await prisma.whatsAppTemplate.create({
        data: {
          name: t.name,
          language: 'es',
          category: 'UTILITY',
          status: t.status,
          body: t.body,
          buttons: t.buttons as unknown as Prisma.InputJsonValue,
          active: true,
        },
      }),
    );
  }
  const tpl24 = templateRecords[0];
  const tpl3 = templateRecords[1];

  // Pacientes
  const patients = [];
  for (const [i, [firstName, lastName]] of NAMES.entries()) {
    const phone = `+519${String(87000000 + i)}`;
    const consentStatus = i < 24 ? 'OTORGADO' : i < 27 ? 'PENDIENTE' : 'REVOCADO';
    const patient = await prisma.patient.create({
      data: {
        code: `PAT-${pad(i + 1)}`,
        firstName,
        lastName,
        phone,
        phoneNormalized: phone,
        email: chance(0.6) ? `${firstName.split(' ')[0].toLowerCase()}.${lastName.split(' ')[0].toLowerCase()}${i}@correo.com` : null,
        documentType: 'DNI',
        documentNumber: `4${String(1000000 + i * 137).slice(0, 7)}`,
        birthDate: dayjs().subtract(18 + Math.floor(rand() * 40), 'year').toDate(),
        status: 'ACTIVO',
        consentStatus,
        consentDate: consentStatus === 'OTORGADO' ? dayjs().subtract(60 + i, 'day').toDate() : null,
        consentSource: consentStatus === 'OTORGADO' ? 'Recepción presencial' : null,
        createdById: reception.id,
        createdAt: dayjs().subtract(180 - i * 4, 'day').toDate(),
      },
    });
    if (consentStatus === 'OTORGADO') {
      await prisma.patientConsent.create({
        data: {
          patientId: patient.id,
          status: 'OTORGADO',
          source: 'Recepción presencial',
          evidence: 'Formato de consentimiento informado firmado en recepción',
          createdAt: patient.consentDate ?? new Date(),
        },
      });
    }
    patients.push(patient);
  }

  const slots = ['09:00', '10:30', '12:00', '15:00', '16:30', '18:00'];
  let appointmentCounter = 0;
  let messageCounter = 0;
  const appointments: { id: string; startsAt: Date; patientId: string; status: string; specialtyId: string; dentistId: string }[] = [];
  const messagesToCreate: Prisma.WhatsAppMessageCreateManyInput[] = [];
  const jobsToCreate: Prisma.ReminderJobCreateManyInput[] = [];
  const historyToCreate: Prisma.AppointmentStatusHistoryCreateManyInput[] = [];
  const cancelledAppointments: { id: string; startsAt: Date; specialtyId: string; code: string }[] = [];

  const today = dayjs().tz(TZ).startOf('day');

  async function createAppointment(opts: {
    date: dayjs.Dayjs;
    time: string;
    dentistIndex: number;
    phase: 'baseline' | 'post' | 'future';
  }) {
    const dentist = dentistRecords[opts.dentistIndex % dentistRecords.length];
    const specialty = SPECIALTIES.find((s) => s.code === DENTISTS[opts.dentistIndex % DENTISTS.length].specialty)!;
    const patient = pick(patients);
    const office = offices[(opts.dentistIndex + appointmentCounter) % offices.length];
    const startsAt = dayjs.tz(`${opts.date.format('YYYY-MM-DD')} ${opts.time}`, TZ);
    const duration = specialty.durationMin;
    const endsAt = startsAt.add(duration, 'minute');
    const code = `CIT-${pad(++appointmentCounter)}`;

    let status: 'PROGRAMADA' | 'PENDIENTE_CONFIRMACION' | 'CONFIRMADA' | 'CANCELADA' | 'ATENDIDA' | 'AUSENTE';
    let confirmedAt: Date | null = null;
    let cancelledAt: Date | null = null;
    let attendedAt: Date | null = null;
    let cancellationReason: string | null = null;

    if (opts.phase === 'baseline') {
      const r = rand();
      if (r < 0.24) status = 'AUSENTE';
      else if (r < 0.31) status = 'CANCELADA';
      else status = 'ATENDIDA';
      confirmedAt = chance(0.58) ? startsAt.subtract(20, 'hour').toDate() : null;
      if (status === 'CANCELADA') {
        cancelledAt = startsAt.subtract(chance(0.5) ? 30 : 2, 'hour').toDate();
        cancellationReason = chance(0.5) ? 'Paciente canceló por motivos laborales' : 'Cancelación tardía';
      }
      if (status === 'ATENDIDA') attendedAt = startsAt.toDate();
    } else if (opts.phase === 'post') {
      const r = rand();
      if (r < 0.08) status = 'AUSENTE';
      else if (r < 0.16) status = 'CANCELADA';
      else status = 'ATENDIDA';
      confirmedAt = chance(0.86) ? startsAt.subtract(20, 'hour').toDate() : null;
      if (status === 'CANCELADA') {
        cancelledAt = startsAt.subtract(26, 'hour').toDate();
        cancellationReason = 'Cancelación anticipada del paciente';
      }
      if (status === 'ATENDIDA') attendedAt = startsAt.toDate();
    } else {
      const r = rand();
      if (r < 0.42) status = 'CONFIRMADA';
      else if (r < 0.72) status = 'PENDIENTE_CONFIRMACION';
      else if (r < 0.92) status = 'PROGRAMADA';
      else status = 'CANCELADA';
      confirmedAt = status === 'CONFIRMADA' ? dayjs().subtract(4, 'hour').toDate() : null;
      if (status === 'CANCELADA') {
        cancelledAt = dayjs().subtract(2, 'hour').toDate();
        cancellationReason = 'Paciente reprogramará';
      }
    }

    const appointment = await prisma.appointment.create({
      data: {
        code,
        patientId: patient.id,
        dentistId: dentist.id,
        specialtyId: specialtyMap[specialty.code].id,
        officeId: office.id,
        startsAt: startsAt.toDate(),
        endsAt: endsAt.toDate(),
        durationMin: duration,
        status,
        observations: chance(0.25) ? 'Paciente solicita confirmación por WhatsApp' : null,
        confirmedAt,
        cancelledAt,
        attendedAt,
        cancellationReason,
        confirmationRequestedAt: confirmedAt ? startsAt.subtract(30, 'hour').toDate() : startsAt.subtract(24, 'hour').toDate(),
        createdById: reception.id,
        createdAt: startsAt.subtract(5, 'day').toDate(),
      },
    });

    historyToCreate.push({
      appointmentId: appointment.id,
      toStatus: 'PROGRAMADA',
      reason: 'Registro de cita',
      changedById: reception.id,
      createdAt: startsAt.subtract(5, 'day').toDate(),
    });
    if (confirmedAt) {
      historyToCreate.push({
        appointmentId: appointment.id,
        fromStatus: 'PENDIENTE_CONFIRMACION',
        toStatus: 'CONFIRMADA',
        reason: 'Confirmación del paciente vía WhatsApp',
        createdAt: confirmedAt,
      });
    }
    if (status !== 'PROGRAMADA' && status !== 'PENDIENTE_CONFIRMACION') {
      historyToCreate.push({
        appointmentId: appointment.id,
        fromStatus: confirmedAt ? 'CONFIRMADA' : 'PROGRAMADA',
        toStatus: status,
        reason: status === 'CANCELADA' ? cancellationReason ?? 'Cancelación' : `Estado final: ${status}`,
        createdAt: attendedAt ?? cancelledAt ?? startsAt.toDate(),
      });
    }

    if (status === 'CANCELADA') {
      cancelledAppointments.push({ id: appointment.id, startsAt: startsAt.toDate(), specialtyId: specialtyMap[specialty.code].id, code });
    }

    const eligibleForReminders = patient.consentStatus === 'OTORGADO' && opts.phase !== 'future';
    for (const [offsetIdx, offset] of [24, 3].entries()) {
      const scheduledFor = startsAt.subtract(offset, 'hour');
      const type = offset === 24 ? 'REMINDER_24H' : 'REMINDER_3H';
      let jobStatus: 'PENDING' | 'SENT' | 'SKIPPED' | 'CANCELLED' = 'PENDING';
      let messageId: string | undefined;

      if (opts.phase !== 'future') {
        if (!eligibleForReminders) {
          jobStatus = 'SKIPPED';
        } else if (status === 'CANCELADA') {
          jobStatus = 'CANCELLED';
        } else {
          jobStatus = 'SENT';
          const statuses = ['DELIVERED', 'READ', 'DELIVERED', 'READ', 'FAILED'] as const;
          const msgStatus = chance(0.06) ? 'FAILED' : pick([...statuses]);
          const message = await prisma.whatsAppMessage.create({
            data: {
              patientId: patient.id,
              appointmentId: appointment.id,
              templateId: offset === 24 ? tpl24.id : tpl3.id,
              direction: 'OUTBOUND',
              type: 'TEMPLATE',
              status: msgStatus,
              toPhone: patient.phone,
              body: `Recordatorio ${offset}h — cita ${code}`,
              payload: {
                type: 'template',
                templateName: offset === 24 ? 'recordatorio_cita_24h' : 'recordatorio_cita_3h',
                parameters: [patient.firstName, startsAt.format('DD/MM/YYYY'), opts.time],
              } as Prisma.InputJsonValue,
              metaMessageId: `wamid.SEED${String(++messageCounter).padStart(8, '0')}`,
              sentAt: scheduledFor.toDate(),
              deliveredAt: msgStatus !== 'FAILED' ? scheduledFor.add(2, 'minute').toDate() : null,
              readAt: msgStatus === 'READ' ? scheduledFor.add(8, 'minute').toDate() : null,
              errorCode: msgStatus === 'FAILED' ? '131047' : null,
              errorMessage: msgStatus === 'FAILED' ? 'Ventana de conversación expirada (simulado en seed)' : null,
              createdAt: scheduledFor.toDate(),
            },
          });
          messageId = message.id;
        }
      } else {
        if (scheduledFor.isBefore(dayjs())) jobStatus = 'SKIPPED';
        else if (patient.consentStatus !== 'OTORGADO') jobStatus = 'SKIPPED';
      }

      jobsToCreate.push({
        appointmentId: appointment.id,
        type,
        scheduledFor: scheduledFor.toDate(),
        status: jobStatus,
        attempts: jobStatus === 'SENT' ? 1 : 0,
        maxAttempts: 3,
        lastError: jobStatus === 'SKIPPED' ? 'Generado en carga inicial de demostración' : null,
        messageId,
        executedAt: jobStatus === 'SENT' ? scheduledFor.toDate() : null,
        createdAt: startsAt.subtract(5, 'day').toDate(),
      });
    }

    appointments.push({
      id: appointment.id,
      startsAt: startsAt.toDate(),
      patientId: patient.id,
      status,
      specialtyId: specialtyMap[specialty.code].id,
      dentistId: dentist.id,
    });
    return appointment;
  }

  // Histórico: 90 días antes de la implementación
  for (let d = 180; d >= 91; d--) {
    const date = today.subtract(d, 'day');
    if (date.day() === 0) continue;
    const count = 2 + Math.floor(rand() * 2);
    for (let j = 0; j < count; j++) {
      await createAppointment({ date, time: slots[(j * 2 + (d % 3)) % slots.length], dentistIndex: (d + j * 3) % 8, phase: 'baseline' });
    }
  }

  // Después de la implementación: 90 días hasta ayer
  for (let d = 90; d >= 1; d--) {
    const date = today.subtract(d, 'day');
    if (date.day() === 0) continue;
    const count = 2 + Math.floor(rand() * 2);
    for (let j = 0; j < count; j++) {
      await createAppointment({ date, time: slots[(j * 2 + (d % 3)) % slots.length], dentistIndex: (d + j * 3) % 8, phase: 'post' });
    }
  }

  // Hoy: primeras horas con estado final; resto como citas vigentes
  for (let j = 0; j < 2; j++) {
    await createAppointment({ date: today, time: slots[j], dentistIndex: j * 2, phase: 'post' });
  }
  for (let j = 2; j < 4; j++) {
    await createAppointment({ date: today, time: slots[j], dentistIndex: j * 2, phase: 'future' });
  }

  // Próximos 14 días (máximo 3 cupos por día para evitar cruces)
  for (let d = 1; d <= 14; d++) {
    const date = today.add(d, 'day');
    if (date.day() === 0) continue;
    for (let j = 0; j < 3; j++) {
      await createAppointment({ date, time: slots[(j * 2 + (d % 3)) % slots.length], dentistIndex: (d * 2 + j) % 8, phase: 'future' });
    }
  }

  await prisma.appointmentStatusHistory.createMany({ data: historyToCreate });
  if (messagesToCreate.length) await prisma.whatsAppMessage.createMany({ data: messagesToCreate });
  await prisma.reminderJob.createMany({ data: jobsToCreate });

  // Mensajes entrantes de confirmación/cancelación
  const inboundSamples = appointments.filter((a) => a.status === 'CONFIRMADA' || a.status === 'ATENDIDA').slice(0, 25);
  let inboundCounter = 0;
  for (const a of inboundSamples) {
    const patient = patients.find((p) => p.id === a.patientId)!;
    await prisma.whatsAppMessage.create({
      data: {
        patientId: patient.id,
        appointmentId: a.id,
        direction: 'INBOUND',
        type: 'INTERACTIVE',
        status: 'RECEIVED',
        fromPhone: patient.phone,
        body: 'Confirmar cita',
        metaMessageId: `wamid.SEEDIN${String(++inboundCounter).padStart(6, '0')}`,
        payload: { type: 'interactive', button_reply: { id: 'CONFIRMAR', title: 'Confirmar cita' } } as Prisma.InputJsonValue,
        createdAt: dayjs(a.startsAt).subtract(18, 'hour').toDate(),
      },
    });
  }

  // Lista de espera
  const waitlistDefs = [
    { patient: 0, specialty: 'ORT', priority: 1, status: 'ACTIVO', time: 'MANANA' },
    { patient: 3, specialty: 'END', priority: 2, status: 'ACTIVO', time: 'TARDE' },
    { patient: 6, specialty: 'ODG', priority: 1, status: 'NOTIFICADO', time: 'INDIFERENTE' },
    { patient: 9, specialty: 'IMP', priority: 3, status: 'ACTIVO', time: 'MANANA' },
    { patient: 12, specialty: 'EST', priority: 2, status: 'CONTACTADO', time: 'TARDE' },
    { patient: 15, specialty: 'CUR', priority: 4, status: 'ACTIVO', time: 'INDIFERENTE' },
    { patient: 18, specialty: 'ODP', priority: 3, status: 'AGENDADO', time: 'MANANA' },
    { patient: 21, specialty: 'PRO', priority: 2, status: 'ACTIVO', time: 'TARDE' },
  ];
  for (const [i, w] of waitlistDefs.entries()) {
    const recovered = w.status === 'AGENDADO' ? cancelledAppointments[i % cancelledAppointments.length] : null;
    await prisma.waitlistEntry.create({
      data: {
        patientId: patients[w.patient].id,
        specialtyId: specialtyMap[w.specialty].id,
        preferredFrom: today.toDate(),
        preferredTo: today.add(30, 'day').toDate(),
        preferredDays: ['LUN', 'MIE', 'VIE'],
        preferredTime: w.time,
        priority: w.priority,
        status: w.status as 'ACTIVO' | 'NOTIFICADO' | 'CONTACTADO' | 'AGENDADO',
        notes: 'Paciente solicita ser contactado si se libera un cupo.',
        notifiedAt: ['NOTIFICADO', 'CONTACTADO', 'AGENDADO'].includes(w.status) ? dayjs().subtract(1, 'day').toDate() : null,
        contactedAt: ['CONTACTADO', 'AGENDADO'].includes(w.status) ? dayjs().subtract(20, 'hour').toDate() : null,
        recoveredAppointmentId: recovered?.id ?? null,
        createdById: reception.id,
        createdAt: dayjs().subtract(5 + i, 'day').toDate(),
      },
    });
  }

  // Notificaciones
  const cancelledFuture = cancelledAppointments.slice(-2);
  const notifDefs = [
    { type: 'CANCELACION', severity: 'CRITICAL', title: 'Cita cancelada — cupo liberado', message: 'Un paciente canceló su cita de Ortodoncia para mañana. Revisar lista de espera para reasignar el cupo.' },
    { type: 'LISTA_ESPERA', severity: 'WARNING', title: 'Paciente compatible en lista de espera', message: 'María Fernanda Quispe espera Ortodoncia en horario de mañana. Contactar para ofrecer el cupo liberado.' },
    { type: 'FALLO_RECORDATORIO', severity: 'CRITICAL', title: 'Recordatorio no entregado', message: 'WhatsApp reportó un fallo de entrega (código 131047). Verificar la ventana de conversación y el número del paciente.' },
    { type: 'CONFIRMACION', severity: 'SUCCESS', title: 'Cita confirmada por WhatsApp', message: 'José Luis Rojas confirmó su cita de Endodoncia. La confirmación quedó registrada en el historial.' },
    { type: 'SISTEMA', severity: 'INFO', title: 'Modo pruebas de WhatsApp activo', message: 'El sistema está operando en modo pruebas. Configure META_PHONE_NUMBER_ID y META_ACCESS_TOKEN para envíos reales.' },
  ];
  for (const [i, n] of notifDefs.entries()) {
    await prisma.notification.create({
      data: {
        type: n.type as 'CANCELACION',
        severity: n.severity as 'CRITICAL',
        title: n.title,
        message: n.message,
        appointmentId: i < 2 ? cancelledFuture[i % Math.max(cancelledFuture.length, 1)]?.id : undefined,
        createdAt: dayjs().subtract(i * 3, 'hour').toDate(),
      },
    });
  }

  // Conversaciones de ejemplo
  const convPatients = patients.slice(0, 5);
  const convStates = ['IDLE', 'AWAITING_CANCEL_CONFIRM', 'AWAITING_RESCHEDULE_SLOT', 'HUMAN_HANDOFF', 'IDLE'] as const;
  for (const [i, p] of convPatients.entries()) {
    const appt = appointments.find((a) => a.patientId === p.id && a.startsAt > new Date());
    await prisma.conversationSession.create({
      data: {
        patientId: p.id,
        appointmentId: appt?.id,
        state: convStates[i],
        context: convStates[i] === 'AWAITING_RESCHEDULE_SLOT'
          ? ({ slots: [{ date: today.add(3, 'day').format('YYYY-MM-DD'), time: '10:30', dentistId: dentistRecords[0].id, dentistName: 'Dra. Patricia Ríos', officeId: offices[0].id, officeName: 'Consultorio 1' }] } as Prisma.InputJsonValue)
          : {},
        lastInboundAt: dayjs().subtract(i + 1, 'hour').toDate(),
        lastOutboundAt: dayjs().subtract(i, 'hour').toDate(),
      },
    });
  }

  // Auditoría
  const auditDefs = [
    { action: 'CREATE_APPOINTMENT', entity: 'Appointment', details: { code: 'CIT-00001' } },
    { action: 'UPDATE_CONSENT', entity: 'Patient', details: { status: 'OTORGADO' } },
    { action: 'SEND_WHATSAPP', entity: 'WhatsAppMessage', details: { template: 'recordatorio_cita_24h' } },
    { action: 'CHANGE_APPOINTMENT_STATUS', entity: 'Appointment', details: { status: 'CONFIRMADA' } },
    { action: 'UPDATE_SETTINGS', entity: 'ClinicSettings', details: { reminderHours: [24, 3] } },
  ];
  for (const [i, a] of auditDefs.entries()) {
    await prisma.auditLog.create({
      data: {
        userId: i % 2 === 0 ? admin.id : reception.id,
        action: a.action,
        entity: a.entity,
        details: a.details as Prisma.InputJsonValue,
        ipAddress: '127.0.0.1',
        userAgent: 'Seed de demostración',
        createdAt: dayjs().subtract(i + 1, 'day').toDate(),
      },
    });
  }

  // Contadores
  await prisma.counter.createMany({
    data: [
      { key: 'PATIENT', value: patients.length },
      { key: 'APPOINTMENT', value: appointmentCounter },
      { key: 'USER', value: userRecords.length },
    ],
  });

  const totalMessages = await prisma.whatsAppMessage.count();
  console.log('\n✅ Seed completado');
  console.log(`   Pacientes: ${patients.length}`);
  console.log(`   Citas: ${appointmentCounter}`);
  console.log(`   Mensajes WhatsApp: ${totalMessages}`);
  console.log(`   Plantillas: ${templateRecords.length}`);
  console.log('\n🔐 Credenciales de demostración:');
  console.log('   admin@dentalpremium.pe / Admin123*        (Administrador)');
  console.log('   recepcion@dentalpremium.pe / Recepcion123* (Recepcionista)');
  console.log('   soporte@dentalpremium.pe / Soporte123*    (Soporte técnico)');
  console.log('\n⚠️  WhatsApp en MODO PRUEBAS: no se realizan envíos reales.\n');
}

main()
  .catch((e) => {
    console.error('❌ Error en seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
