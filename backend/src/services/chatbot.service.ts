import { AppointmentStatus, ConsentStatus, MessageType } from '@prisma/client';
import dayjs from 'dayjs';
import { prisma } from '../config/prisma';
import { logger } from '../config/logger';
import { dayjsLima } from '../utils/dates';
import { changeStatus, findNextAvailableSlots, rescheduleAppointment } from './appointment.service';
import { createNotification } from './notification.service';
import { sendInteractiveButtons, sendTextMessage } from './whatsapp.service';

interface InboundInput {
  patientId: string;
  patientPhone: string;
  text?: string;
  buttonId?: string;
  buttonTitle?: string;
  metaMessageId: string;
  type: MessageType;
}

interface OfferedSlot {
  date: string;
  time: string;
  dentistId: string;
  dentistName: string;
  officeId: string;
  officeName: string;
}

const CANCEL_WORDS = ['cancelar', 'cancela', 'anular', 'no podre', 'no podré', 'no asistire', 'no asistiré', '3'];
const CONFIRM_WORDS = ['confirmar', 'confirmo', 'confirmado', 'si', 'sí', 'asistire', 'asistiré', '1'];
const RESCHEDULE_WORDS = ['reprogramar', 'reprograma', 'cambiar', 'cambio', 'reagendar', '2'];
const OPT_OUT_WORDS = ['no recibir', 'baja', 'stop', 'no molestar', 'cancelar mensajes', 'desuscribir'];
const CONSENT_WORDS = ['autorizo', 'si acepto', 'sí acepto', 'acepto', 'doy mi consentimiento'];
const HUMAN_WORDS = [
  'recepcion',
  'recepción',
  'persona',
  'humano',
  'hablar con alguien',
  'precio',
  'costo',
  'cuanto',
  'cuánto',
  'dolor',
  'urgencia',
  'emergencia',
  'medicamento',
  'receta',
  'diagnostico',
  'diagnóstico',
  'indicacion',
  'indicación',
];

function includesAny(text: string, words: string[]) {
  const normalized = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  return words.some((w) => normalized.includes(w.normalize('NFD').replace(/[\u0300-\u036f]/g, '')));
}

function formatAppointment(appointment: { startsAt: Date; dentist?: { firstName: string; lastName: string } | null; specialty?: { name: string } | null; office?: { name: string } | null }) {
  const date = dayjsLima(appointment.startsAt).format('dddd DD [de] MMMM, HH:mm');
  const dentist = appointment.dentist ? `Dr(a). ${appointment.dentist.firstName} ${appointment.dentist.lastName}` : '';
  return `${date.charAt(0).toUpperCase() + date.slice(1)}${dentist ? ` · ${dentist}` : ''}${appointment.specialty ? ` · ${appointment.specialty.name}` : ''}${appointment.office ? ` · ${appointment.office.name}` : ''}`;
}

async function getSession(patientId: string) {
  return prisma.conversationSession.upsert({
    where: { patientId },
    update: { lastInboundAt: new Date() },
    create: { patientId, lastInboundAt: new Date() },
  });
}

async function upcomingAppointment(patientId: string) {
  return prisma.appointment.findFirst({
    where: {
      patientId,
      startsAt: { gte: new Date(Date.now() - 3 * 60 * 60 * 1000) },
      status: { in: ['PROGRAMADA', 'PENDIENTE_CONFIRMACION', 'CONFIRMADA'] },
    },
    orderBy: { startsAt: 'asc' },
    include: { dentist: true, specialty: true, office: true, patient: true },
  });
}

async function reply(patient: { id: string; phone: string }, body: string, appointmentId?: string) {
  return sendTextMessage({ patientId: patient.id, appointmentId, phone: patient.phone, text: body });
}

async function replyWithButtons(
  patient: { id: string; phone: string },
  body: string,
  buttons: { id: string; title: string }[],
  appointmentId?: string,
) {
  return sendInteractiveButtons({ patientId: patient.id, appointmentId, phone: patient.phone, body, buttons });
}

async function grantConsent(patientId: string, evidence: string) {
  await prisma.$transaction(async (tx) => {
    await tx.patient.update({
      where: { id: patientId },
      data: {
        consentStatus: ConsentStatus.OTORGADO,
        consentDate: new Date(),
        consentSource: 'WhatsApp — respuesta del paciente',
        consentRevokedAt: null,
      },
    });
    await tx.patientConsent.create({
      data: {
        patientId,
        status: ConsentStatus.OTORGADO,
        source: 'WhatsApp',
        evidence,
      },
    });
  });
}

async function revokeConsent(patientId: string, evidence: string) {
  await prisma.$transaction(async (tx) => {
    await tx.patient.update({
      where: { id: patientId },
      data: {
        consentStatus: ConsentStatus.REVOCADO,
        consentRevokedAt: new Date(),
        consentSource: 'WhatsApp — solicitud del paciente',
      },
    });
    await tx.patientConsent.create({
      data: { patientId, status: ConsentStatus.REVOCADO, source: 'WhatsApp', evidence },
    });
  });
}

async function handoff(patient: { id: string; phone: string; firstName: string }, reason: string, appointmentId?: string) {
  const session = await prisma.conversationSession.findUnique({ where: { patientId: patient.id } });
  const recently = await prisma.whatsAppMessage.findFirst({
    where: {
      patientId: patient.id,
      direction: 'OUTBOUND',
      createdAt: { gte: new Date(Date.now() - 6 * 60 * 60 * 1000) },
      body: { contains: 'recepción' },
    },
  });

  await prisma.conversationSession.upsert({
    where: { patientId: patient.id },
    update: { state: 'HUMAN_HANDOFF', appointmentId: appointmentId ?? session?.appointmentId },
    create: { patientId: patient.id, state: 'HUMAN_HANDOFF', appointmentId },
  });

  if (!recently) {
    await reply(
      patient,
      'Para ayudarte con esa consulta, derivamos tu conversación a recepción. Una persona del equipo te atenderá en horario de atención (Lun–Sáb). No brindamos diagnósticos ni indicaciones médicas por este canal.',
      appointmentId,
    );
  }

  await createNotification({
    type: 'SISTEMA',
    severity: 'WARNING',
    title: 'Conversación derivada a recepción',
    message: `${patient.firstName} requiere atención humana. Motivo: ${reason}.`,
    appointmentId,
  });
}

async function askConsent(patient: { id: string; phone: string; firstName: string }) {
  const recentlyAsked = await prisma.whatsAppMessage.findFirst({
    where: {
      patientId: patient.id,
      direction: 'OUTBOUND',
      createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      body: { contains: 'autorización' },
    },
  });
  if (recentlyAsked) return;

  await replyWithButtons(
    patient,
    `Hola ${patient.firstName} 👋 Somos Clínica Dental Premium (Sede Comas). Para enviarte recordatorios de tus citas por WhatsApp necesitamos tu autorización. ¿Aceptas recibir mensajes de gestión de citas?`,
    [
      { id: 'CONSENT_YES', title: 'Sí, autorizo' },
      { id: 'CONSENT_NO', title: 'No autorizo' },
    ],
  );
}

export async function handleInboundMessage(input: InboundInput) {
  const patient = await prisma.patient.findUnique({ where: { id: input.patientId } });
  if (!patient) return { handled: false, reason: 'Paciente no encontrado' };

  const session = await getSession(patient.id);
  const text = (input.text ?? '').trim();
  const buttonId = input.buttonId ?? '';
  const buttonTitle = input.buttonTitle ?? '';
  const combined = `${buttonId} ${buttonTitle} ${text}`.trim();

  // 1. Baja / revocación de consentimiento (Ley N.° 29733)
  if (includesAny(combined, OPT_OUT_WORDS) || buttonId === 'CONSENT_NO') {
    await revokeConsent(patient.id, `Solicitud de baja recibida por WhatsApp (${input.metaMessageId})`);
    await prisma.conversationSession.update({ where: { patientId: patient.id }, data: { state: 'IDLE' } });
    await reply(
      patient,
      'Entendido. Hemos registrado que no deseas recibir mensajes de recordatorio. No se enviarán más notificaciones automáticas. Puedes seguir comunicándote con recepción cuando lo necesites.',
    );
    return { handled: true, action: 'CONSENT_REVOKED' };
  }

  // 2. Consentimiento
  if (buttonId === 'CONSENT_YES' || includesAny(combined, CONSENT_WORDS)) {
    await grantConsent(patient.id, `Autorización otorgada por WhatsApp (${input.metaMessageId})`);
    const appointment = await upcomingAppointment(patient.id);
    if (appointment) {
      await reply(
        patient,
        `¡Gracias, ${patient.firstName}! Tu autorización quedó registrada. Tienes una cita: ${formatAppointment(appointment)}. ¿Deseas confirmarla?`,
        appointment.id,
      );
      await replyWithButtons(
        patient,
        'Selecciona una opción para gestionar tu cita:',
        [
          { id: 'CONFIRMAR', title: 'Confirmar cita' },
          { id: 'REPROGRAMAR', title: 'Reprogramar' },
          { id: 'CANCELAR', title: 'Cancelar cita' },
        ],
        appointment.id,
      );
    } else {
      await reply(patient, `¡Gracias, ${patient.firstName}! Tu autorización quedó registrada. Cuando tengas una cita programada te enviaremos un recordatorio.`);
    }
    return { handled: true, action: 'CONSENT_GRANTED' };
  }

  if (patient.consentStatus !== ConsentStatus.OTORGADO) {
    await askConsent(patient);
    return { handled: true, action: 'CONSENT_REQUESTED' };
  }

  // 3. Flujo de cancelación pendiente de confirmación
  if (session.state === 'AWAITING_CANCEL_CONFIRM') {
    if (buttonId === 'CANCEL_YES' || includesAny(combined, ['si', 'sí', 'confirmar', 'cancelar'])) {
      const appointmentId = session.appointmentId;
      if (!appointmentId) {
        await prisma.conversationSession.update({ where: { patientId: patient.id }, data: { state: 'IDLE' } });
        return { handled: true, action: 'NO_APPOINTMENT' };
      }
      const appointment = await changeStatus(appointmentId, AppointmentStatus.CANCELADA, 'Cancelada por el paciente vía WhatsApp', undefined, 'Paciente (WhatsApp)');
      await prisma.conversationSession.update({
        where: { patientId: patient.id },
        data: { state: 'IDLE', appointmentId: null, context: {} },
      });
      await reply(
        patient,
        `Tu cita del ${formatAppointment(appointment)} fue cancelada. El horario quedó liberado. Si deseas una nueva fecha, responde REPROGRAMAR o comunícate con recepción. ¡Gracias por avisarnos!`,
        appointment.id,
      );
      return { handled: true, action: 'CANCELLED' };
    }
    if (buttonId === 'CANCEL_NO' || includesAny(combined, ['no', 'mantener', 'conservar'])) {
      await prisma.conversationSession.update({ where: { patientId: patient.id }, data: { state: 'IDLE' } });
      await reply(patient, 'Perfecto, tu cita se mantiene. Te esperamos. Si necesitas cambiarla, responde REPROGRAMAR.', session.appointmentId ?? undefined);
      return { handled: true, action: 'CANCEL_ABORTED' };
    }
  }

  // 4. Selección de nuevo horario
  if (session.state === 'AWAITING_RESCHEDULE_SLOT') {
    const context = (session.context as { slots?: OfferedSlot[] } | null) ?? {};
    const slots = context.slots ?? [];
    let index = -1;
    if (buttonId.startsWith('SLOT_')) index = Number(buttonId.replace('SLOT_', ''));
    else if (/^\d+$/.test(text)) index = Number(text) - 1;

    if (index >= 0 && slots[index]) {
      const slot = slots[index];
      try {
        const updated = await rescheduleAppointment(
          session.appointmentId!,
          { date: slot.date, time: slot.time, dentistId: slot.dentistId, officeId: slot.officeId, reason: 'Reprogramación solicitada por WhatsApp' },
          undefined,
          'Paciente (WhatsApp)',
        );
        await prisma.conversationSession.update({
          where: { patientId: patient.id },
          data: { state: 'IDLE', context: {} },
        });
        await reply(
          patient,
          `✅ Tu cita fue reprogramada.\n\nNueva fecha: ${formatAppointment(updated)}\n\nTe enviaremos recordatorios 24 horas y 3 horas antes. Si no puedes asistir, avísanos con anticipación.`,
          updated.id,
        );
        return { handled: true, action: 'RESCHEDULED' };
      } catch (err) {
        logger.warn({ err }, 'No se pudo reprogramar desde chatbot');
        await reply(patient, 'Ese horario acaba de ocuparse. Te mostramos nuevas opciones o recepción te contactará.');
        await offerReschedule(patient, session.appointmentId!);
        return { handled: true, action: 'RESCHEDULE_RETRY' };
      }
    }
  }

  // 5. Intención explícita de cancelar
  if (buttonId === 'CANCELAR' || includesAny(combined, CANCEL_WORDS)) {
    const appointment = await upcomingAppointment(patient.id);
    if (!appointment) {
      await reply(patient, 'No encontramos una cita próxima a tu nombre. Si crees que es un error, escribe RECEPCION y te ayudaremos.');
      return { handled: true, action: 'NO_APPOINTMENT' };
    }
    await prisma.conversationSession.update({
      where: { patientId: patient.id },
      data: { state: 'AWAITING_CANCEL_CONFIRM', appointmentId: appointment.id },
    });
    await replyWithButtons(
      patient,
      `¿Confirmas que deseas cancelar tu cita del ${formatAppointment(appointment)}? Al cancelar, el horario quedará disponible para otro paciente.`,
      [
        { id: 'CANCEL_YES', title: 'Sí, cancelar' },
        { id: 'CANCEL_NO', title: 'No, mantener' },
      ],
      appointment.id,
    );
    return { handled: true, action: 'CANCEL_CONFIRMATION_REQUESTED' };
  }

  // 6. Reprogramar
  if (buttonId === 'REPROGRAMAR' || includesAny(combined, RESCHEDULE_WORDS)) {
    const appointment = await upcomingAppointment(patient.id);
    if (!appointment) {
      await reply(patient, 'No encontramos una cita próxima para reprogramar. Escribe RECEPCION para que te ayudemos.');
      return { handled: true, action: 'NO_APPOINTMENT' };
    }
    await offerReschedule(patient, appointment.id);
    return { handled: true, action: 'RESCHEDULE_OPTIONS_SENT' };
  }

  // 7. Confirmar
  if (buttonId === 'CONFIRMAR' || includesAny(combined, CONFIRM_WORDS)) {
    const appointment = await upcomingAppointment(patient.id);
    if (!appointment) {
      await reply(patient, 'No encontramos una cita próxima a tu nombre. Escribe RECEPCION para que te ayudemos.');
      return { handled: true, action: 'NO_APPOINTMENT' };
    }
    if (appointment.status !== AppointmentStatus.CONFIRMADA) {
      await changeStatus(appointment.id, AppointmentStatus.CONFIRMADA, 'Confirmada por el paciente vía WhatsApp', undefined, 'Paciente (WhatsApp)');
    }
    await reply(
      patient,
      `✅ ¡Cita confirmada!\n\n${formatAppointment(appointment)}\n\n📍 Clínica Dental Premium — Sede Comas, Av. Alfredo Mendiola 1400 (Ref. Mall Plaza Comas).\n\nTe esperamos. Si no puedes asistir, avísanos con anticipación respondiendo CANCELAR o REPROGRAMAR.`,
      appointment.id,
    );
    return { handled: true, action: 'CONFIRMED' };
  }

  // 8. Consulta humana / médica
  if (includesAny(combined, HUMAN_WORDS)) {
    await handoff(patient, text || buttonTitle || 'Consulta del paciente');
    return { handled: true, action: 'HANDOFF' };
  }

  // 9. Fallback
  await handoff(patient, `Mensaje no reconocido: "${text.slice(0, 120) || input.type}"`);
  return { handled: true, action: 'FALLBACK_HANDOFF' };
}

async function offerReschedule(patient: { id: string; phone: string; firstName: string }, appointmentId: string) {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: { dentist: true, specialty: true, office: true },
  });
  if (!appointment) return;

  const slots = await findNextAvailableSlots({
    specialtyId: appointment.specialtyId,
    currentDentistId: appointment.dentistId,
    currentOfficeId: appointment.officeId,
    fromDate: new Date(),
    durationMin: appointment.durationMin,
    limit: 3,
  });

  if (slots.length === 0) {
    await handoff(patient, 'Sin cupos disponibles en los próximos 14 días para reprogramación', appointmentId);
    return;
  }

  await prisma.conversationSession.update({
    where: { patientId: patient.id },
    data: { state: 'AWAITING_RESCHEDULE_SLOT', appointmentId, context: { slots } },
  });

  await sendInteractiveButtons({
    patientId: patient.id,
    appointmentId,
    phone: patient.phone,
    header: 'Reprogramar cita',
    body: `Elige uno de los horarios disponibles para tu cita de ${appointment.specialty.name}. Si ninguno te sirve, escribe RECEPCION.`,
    buttons: slots.map((s, i) => ({
      id: `SLOT_${i}`,
      title: `${dayjs(s.date).format('DD/MM')} ${s.time}`,
    })),
  });
}

export async function resetConversation(patientId: string) {
  return prisma.conversationSession.upsert({
    where: { patientId },
    update: { state: 'IDLE', appointmentId: null, context: {} },
    create: { patientId, state: 'IDLE' },
  });
}
