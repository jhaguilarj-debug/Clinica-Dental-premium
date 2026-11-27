import {
  MessageDirection,
  MessageStatus,
  MessageType,
  Prisma,
  TemplateStatus,
} from '@prisma/client';
import { prisma } from '../config/prisma';
import { whatsappTestMode } from '../config/env';
import { ApiError } from '../utils/ApiError';
import { normalizePeruPhone } from '../utils/phone';
import {
  QuickReplyButton,
  TemplateComponent,
  WhatsAppApiError,
  getWhatsAppStatus,
  sendButtons,
  sendTemplate,
  sendText,
} from './whatsappClient';
import { logger } from '../config/logger';

interface SendResult {
  message: Awaited<ReturnType<typeof prisma.whatsAppMessage.create>>;
  testMode: boolean;
  sentToMeta: boolean;
  error?: { code: string; message: string };
}

function buildBodyComponents(parameters: string[]): TemplateComponent[] {
  if (!parameters.length) return [];
  return [{ type: 'body', parameters: parameters.map((text) => ({ type: 'text', text })) }];
}

async function persistOutbound(input: {
  patientId?: string | null;
  appointmentId?: string | null;
  templateId?: string | null;
  toPhone: string;
  type: MessageType;
  body: string;
  payload: object;
}) {
  return prisma.whatsAppMessage.create({
    data: {
      patientId: input.patientId,
      appointmentId: input.appointmentId,
      templateId: input.templateId,
      direction: MessageDirection.OUTBOUND,
      type: input.type,
      status: MessageStatus.QUEUED,
      toPhone: input.toPhone,
      body: input.body,
      payload: input.payload as Prisma.InputJsonValue,
    },
  });
}

function failureResult(
  message: Awaited<ReturnType<typeof prisma.whatsAppMessage.create>>,
  error: unknown,
): SendResult {
  const apiError = error instanceof WhatsAppApiError ? error : null;
  return {
    message,
    testMode: false,
    sentToMeta: false,
    error: {
      code: apiError?.code ?? 'SEND_ERROR',
      message: apiError?.message ?? (error instanceof Error ? error.message : 'Error desconocido'),
    },
  };
}

export async function sendTextMessage(input: {
  patientId?: string;
  appointmentId?: string;
  phone: string;
  text: string;
  allowTestMode?: boolean;
}): Promise<SendResult> {
  const normalized = normalizePeruPhone(input.phone);
  if (!normalized) throw ApiError.badRequest('Teléfono inválido');

  const message = await persistOutbound({
    patientId: input.patientId,
    appointmentId: input.appointmentId,
    toPhone: normalized,
    type: MessageType.TEXT,
    body: input.text,
    payload: { type: 'text', text: input.text },
  });

  if (whatsappTestMode) {
    const updated = await prisma.whatsAppMessage.update({
      where: { id: message.id },
      data: {
        status: MessageStatus.TEST_MODE,
        errorCode: 'TEST_MODE',
        errorMessage: 'Modo pruebas: el mensaje no fue enviado a Meta. No se registra como entregado.',
      },
    });
    return { message: updated, testMode: true, sentToMeta: false };
  }

  try {
    const res = await sendText(normalized, input.text);
    const updated = await prisma.whatsAppMessage.update({
      where: { id: message.id },
      data: { status: MessageStatus.SENT, metaMessageId: res.messageId, sentAt: new Date() },
    });
    return { message: updated, testMode: false, sentToMeta: true };
  } catch (err) {
    const result = failureResult(message, err);
    await prisma.whatsAppMessage.update({
      where: { id: message.id },
      data: {
        status: MessageStatus.FAILED,
        errorCode: result.error?.code,
        errorMessage: result.error?.message,
      },
    });
    return result;
  }
}

export async function sendTemplateMessage(input: {
  patientId?: string;
  appointmentId?: string;
  phone: string;
  templateName: string;
  language?: string;
  parameters?: string[];
  renderedBody?: string;
}): Promise<SendResult> {
  const normalized = normalizePeruPhone(input.phone);
  if (!normalized) throw ApiError.badRequest('Teléfono inválido');

  const template = await prisma.whatsAppTemplate.findUnique({
    where: { name_language: { name: input.templateName, language: input.language ?? 'es' } },
  });

  const message = await persistOutbound({
    patientId: input.patientId,
    appointmentId: input.appointmentId,
    templateId: template?.id,
    toPhone: normalized,
    type: MessageType.TEMPLATE,
    body: input.renderedBody ?? template?.body ?? `Plantilla: ${input.templateName}`,
    payload: {
      type: 'template',
      templateName: input.templateName,
      language: input.language ?? 'es',
      parameters: input.parameters ?? [],
    },
  });

  if (whatsappTestMode) {
    const updated = await prisma.whatsAppMessage.update({
      where: { id: message.id },
      data: {
        status: MessageStatus.TEST_MODE,
        errorCode: 'TEST_MODE',
        errorMessage: 'Modo pruebas: plantilla no enviada a Meta. No se registra como entregada.',
      },
    });
    return { message: updated, testMode: true, sentToMeta: false };
  }

  try {
    const res = await sendTemplate({
      to: normalized,
      templateName: input.templateName,
      language: input.language ?? 'es',
      components: buildBodyComponents(input.parameters ?? []),
    });
    const updated = await prisma.whatsAppMessage.update({
      where: { id: message.id },
      data: { status: MessageStatus.SENT, metaMessageId: res.messageId, sentAt: new Date() },
    });
    return { message: updated, testMode: false, sentToMeta: true };
  } catch (err) {
    const result = failureResult(message, err);
    await prisma.whatsAppMessage.update({
      where: { id: message.id },
      data: {
        status: MessageStatus.FAILED,
        errorCode: result.error?.code,
        errorMessage: result.error?.message,
      },
    });
    return result;
  }
}

export async function sendInteractiveButtons(input: {
  patientId?: string;
  appointmentId?: string;
  phone: string;
  body: string;
  header?: string;
  footer?: string;
  buttons: QuickReplyButton[];
}): Promise<SendResult> {
  const normalized = normalizePeruPhone(input.phone);
  if (!normalized) throw ApiError.badRequest('Teléfono inválido');

  const message = await persistOutbound({
    patientId: input.patientId,
    appointmentId: input.appointmentId,
    toPhone: normalized,
    type: MessageType.INTERACTIVE,
    body: input.body,
    payload: { type: 'interactive', buttons: input.buttons },
  });

  if (whatsappTestMode) {
    const updated = await prisma.whatsAppMessage.update({
      where: { id: message.id },
      data: {
        status: MessageStatus.TEST_MODE,
        errorCode: 'TEST_MODE',
        errorMessage: 'Modo pruebas: mensaje interactivo no enviado a Meta.',
      },
    });
    return { message: updated, testMode: true, sentToMeta: false };
  }

  try {
    const res = await sendButtons({
      to: normalized,
      body: input.body,
      header: input.header,
      footer: input.footer,
      buttons: input.buttons,
    });
    const updated = await prisma.whatsAppMessage.update({
      where: { id: message.id },
      data: { status: MessageStatus.SENT, metaMessageId: res.messageId, sentAt: new Date() },
    });
    return { message: updated, testMode: false, sentToMeta: true };
  } catch (err) {
    const result = failureResult(message, err);
    await prisma.whatsAppMessage.update({
      where: { id: message.id },
      data: {
        status: MessageStatus.FAILED,
        errorCode: result.error?.code,
        errorMessage: result.error?.message,
      },
    });
    return result;
  }
}

export async function recordInbound(input: {
  patientId?: string | null;
  fromPhone: string;
  metaMessageId: string;
  type: MessageType;
  body: string;
  payload: object;
}) {
  const existing = await prisma.whatsAppMessage.findUnique({ where: { metaMessageId: input.metaMessageId } });
  if (existing) return existing;

  return prisma.whatsAppMessage.create({
    data: {
      patientId: input.patientId,
      direction: MessageDirection.INBOUND,
      type: input.type,
      status: MessageStatus.RECEIVED,
      fromPhone: input.fromPhone,
      toPhone: null,
      body: input.body,
      metaMessageId: input.metaMessageId,
      payload: input.payload as Prisma.InputJsonValue,
    },
  });
}

export async function updateDeliveryStatus(
  metaMessageId: string,
  status: string,
  error?: { code?: string; message?: string },
) {
  const map: Record<string, MessageStatus> = {
    sent: MessageStatus.SENT,
    delivered: MessageStatus.DELIVERED,
    read: MessageStatus.READ,
    failed: MessageStatus.FAILED,
  };
  const target = map[status];
  if (!target) return null;

  const data: Prisma.WhatsAppMessageUpdateManyMutationInput = { status: target };
  if (status === 'sent') data.sentAt = new Date();
  if (status === 'delivered') data.deliveredAt = new Date();
  if (status === 'read') data.readAt = new Date();
  if (status === 'failed') {
    data.errorCode = error?.code;
    data.errorMessage = error?.message ?? 'Fallo reportado por Meta';
  }

  return prisma.whatsAppMessage.updateMany({ where: { metaMessageId }, data });
}

export async function listMessages(params: {
  patientId?: string;
  appointmentId?: string;
  status?: string;
  direction?: MessageDirection;
  search?: string;
  page: number;
  pageSize: number;
}) {
  const where: Prisma.WhatsAppMessageWhereInput = {
    ...(params.patientId ? { patientId: params.patientId } : {}),
    ...(params.appointmentId ? { appointmentId: params.appointmentId } : {}),
    ...(params.status ? { status: params.status as MessageStatus } : {}),
    ...(params.direction ? { direction: params.direction } : {}),
    ...(params.search
      ? {
          OR: [
            { body: { contains: params.search, mode: 'insensitive' } },
            { toPhone: { contains: params.search } },
            { fromPhone: { contains: params.search } },
            { metaMessageId: { contains: params.search, mode: 'insensitive' } },
            { patient: { firstName: { contains: params.search, mode: 'insensitive' } } },
            { patient: { lastName: { contains: params.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.whatsAppMessage.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
      include: {
        patient: { select: { id: true, code: true, firstName: true, lastName: true, phone: true } },
        appointment: { select: { id: true, code: true, startsAt: true } },
        template: { select: { name: true, language: true } },
      },
    }),
    prisma.whatsAppMessage.count({ where }),
  ]);

  return { data, total, page: params.page, pageSize: params.pageSize, totalPages: Math.ceil(total / params.pageSize) };
}

export async function getWhatsAppOverview() {
  const [sent, delivered, read, failed, testMode, received, templates, events] = await Promise.all([
    prisma.whatsAppMessage.count({ where: { direction: 'OUTBOUND', status: { in: ['SENT', 'DELIVERED', 'READ'] } } }),
    prisma.whatsAppMessage.count({ where: { direction: 'OUTBOUND', status: { in: ['DELIVERED', 'READ'] } } }),
    prisma.whatsAppMessage.count({ where: { direction: 'OUTBOUND', status: 'READ' } }),
    prisma.whatsAppMessage.count({ where: { direction: 'OUTBOUND', status: 'FAILED' } }),
    prisma.whatsAppMessage.count({ where: { status: 'TEST_MODE' } }),
    prisma.whatsAppMessage.count({ where: { direction: 'INBOUND' } }),
    prisma.whatsAppTemplate.findMany({ orderBy: { name: 'asc' } }),
    prisma.whatsAppWebhookEvent.findMany({ orderBy: { receivedAt: 'desc' }, take: 10 }),
  ]);

  return {
    connection: getWhatsAppStatus(),
    metrics: { sent, delivered, read, failed, testMode, received },
    templates,
    recentEvents: events,
  };
}

export async function listTemplates() {
  return prisma.whatsAppTemplate.findMany({ orderBy: { name: 'asc' } });
}

export async function upsertTemplate(input: {
  id?: string;
  name: string;
  language: string;
  category: 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';
  status: TemplateStatus;
  body: string;
  headerText?: string | null;
  footerText?: string | null;
  buttons?: { type: string; text: string; value?: string }[];
  metaTemplateId?: string | null;
  active: boolean;
}) {
  const data = {
    name: input.name,
    language: input.language,
    category: input.category,
    status: input.status,
    body: input.body,
    headerText: input.headerText,
    footerText: input.footerText,
    buttons: input.buttons as Prisma.InputJsonValue,
    metaTemplateId: input.metaTemplateId,
    active: input.active,
  };
  if (input.id) {
    return prisma.whatsAppTemplate.update({ where: { id: input.id }, data });
  }
  return prisma.whatsAppTemplate.create({ data });
}

export async function deleteTemplate(id: string) {
  await prisma.whatsAppTemplate.update({ where: { id }, data: { active: false } });
  return { deactivated: true };
}

export async function listConversations() {
  const sessions = await prisma.conversationSession.findMany({
    orderBy: { updatedAt: 'desc' },
    take: 30,
    include: {
      patient: { select: { id: true, code: true, firstName: true, lastName: true, phone: true } },
      appointment: {
        select: {
          id: true,
          code: true,
          startsAt: true,
          status: true,
          specialty: { select: { name: true } },
        },
      },
    },
  });

  const withLast = await Promise.all(
    sessions.map(async (session) => {
      const last = await prisma.whatsAppMessage.findFirst({
        where: { patientId: session.patientId },
        orderBy: { createdAt: 'desc' },
      });
      return { ...session, lastMessage: last };
    }),
  );
  return withLast;
}

export async function retryMessage(messageId: string) {
  const message = await prisma.whatsAppMessage.findUnique({ where: { id: messageId } });
  if (!message) throw ApiError.notFound('Mensaje no encontrado');
  if (message.direction !== 'OUTBOUND') throw ApiError.badRequest('Solo se pueden reintentar mensajes salientes');
  if (!['FAILED', 'TEST_MODE'].includes(message.status)) {
    throw ApiError.badRequest('Solo se pueden reintentar mensajes fallidos o en modo pruebas');
  }
  if (!message.toPhone) throw ApiError.badRequest('El mensaje no tiene destinatario');

  if (message.type === 'TEXT') {
    return sendTextMessage({
      patientId: message.patientId ?? undefined,
      appointmentId: message.appointmentId ?? undefined,
      phone: message.toPhone,
      text: message.body ?? '',
    });
  }

  if (message.type === 'TEMPLATE') {
    const payload = message.payload as { templateName?: string; language?: string; parameters?: string[] } | null;
    if (!payload?.templateName) throw ApiError.badRequest('No se pudo reconstruir la plantilla');
    return sendTemplateMessage({
      patientId: message.patientId ?? undefined,
      appointmentId: message.appointmentId ?? undefined,
      phone: message.toPhone,
      templateName: payload.templateName,
      language: payload.language,
      parameters: payload.parameters,
      renderedBody: message.body ?? undefined,
    });
  }

  logger.warn({ messageId }, 'Reintento no soportado para este tipo de mensaje');
  throw ApiError.badRequest('Tipo de mensaje no soportado para reintento');
}
