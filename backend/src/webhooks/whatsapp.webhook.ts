import crypto from 'crypto';
import { Request, Response } from 'express';
import { MessageType, Prisma } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { logger } from '../config/logger';
import { normalizePeruPhone } from '../utils/phone';
import { recordInbound, updateDeliveryStatus } from '../services/whatsapp.service';
import { handleInboundMessage } from '../services/chatbot.service';
import { createNotification } from '../services/notification.service';

interface MetaMessage {
  from: string;
  id: string;
  timestamp: string;
  type: string;
  text?: { body: string };
  button?: { text: string; payload: string };
  interactive?: {
    type: string;
    button_reply?: { id: string; title: string };
    list_reply?: { id: string; title: string };
  };
  audio?: { id: string; mime_type?: string };
  image?: { id: string; caption?: string };
  document?: { id: string; filename?: string };
  location?: { latitude: number; longitude: number };
}

interface MetaStatus {
  id: string;
  status: string;
  timestamp: string;
  recipient_id: string;
  errors?: { code?: number; title?: string; message?: string; error_data?: { details?: string } }[];
}

interface MetaWebhookBody {
  object: string;
  entry?: {
    id: string;
    changes?: {
      field: string;
      value: {
        messaging_product?: string;
        metadata?: { display_phone_number?: string; phone_number_id?: string };
        contacts?: { profile?: { name?: string }; wa_id: string }[];
        messages?: MetaMessage[];
        statuses?: MetaStatus[];
      };
    }[];
  }[];
}

/** Verificación inicial del webhook (hub.challenge) */
export function verifyWebhook(req: Request, res: Response) {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === env.META_VERIFY_TOKEN) {
    logger.info('Webhook de WhatsApp verificado por Meta');
    return res.status(200).send(challenge);
  }
  logger.warn({ mode }, 'Intento de verificación de webhook rechazado');
  return res.status(403).json({ error: 'Verificación rechazada' });
}

function verifySignature(req: Request): boolean {
  if (!env.META_APP_SECRET) {
    logger.warn('META_APP_SECRET no configurado: no se puede validar la firma del webhook');
    return true;
  }
  const signature = req.headers['x-hub-signature-256'];
  if (typeof signature !== 'string' || !req.rawBody) return false;
  const expected = `sha256=${crypto.createHmac('sha256', env.META_APP_SECRET).update(req.rawBody).digest('hex')}`;
  try {
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}

function extractContent(message: MetaMessage): {
  type: MessageType;
  text: string;
  buttonId?: string;
  buttonTitle?: string;
} {
  switch (message.type) {
    case 'text':
      return { type: MessageType.TEXT, text: message.text?.body ?? '' };
    case 'button':
      return {
        type: MessageType.INTERACTIVE,
        text: message.button?.text ?? '',
        buttonId: message.button?.payload,
        buttonTitle: message.button?.text,
      };
    case 'interactive':
      return {
        type: MessageType.INTERACTIVE,
        text: message.interactive?.button_reply?.title ?? message.interactive?.list_reply?.title ?? '',
        buttonId: message.interactive?.button_reply?.id ?? message.interactive?.list_reply?.id,
        buttonTitle: message.interactive?.button_reply?.title ?? message.interactive?.list_reply?.title,
      };
    case 'audio':
      return { type: MessageType.AUDIO, text: '[Nota de voz recibida]' };
    case 'image':
      return { type: MessageType.IMAGE, text: message.image?.caption ?? '[Imagen recibida]' };
    case 'document':
      return { type: MessageType.DOCUMENT, text: message.document?.filename ?? '[Documento recibido]' };
    case 'location':
      return { type: MessageType.TEXT, text: '[Ubicación compartida]' };
    default:
      return { type: MessageType.SYSTEM, text: `[Mensaje de tipo ${message.type}]` };
  }
}

async function processMessage(message: MetaMessage, profileName?: string) {
  const eventId = `msg:${message.id}`;
  const existing = await prisma.whatsAppWebhookEvent.findUnique({ where: { metaEventId: eventId } });
  if (existing) return;

  const event = await prisma.whatsAppWebhookEvent.create({
    data: {
      eventType: 'message',
      metaEventId: eventId,
      payload: message as unknown as Prisma.InputJsonValue,
    },
  });

  try {
    const phone = normalizePeruPhone(`+${message.from}`) ?? normalizePeruPhone(message.from);
    const content = extractContent(message);
    const patient = phone ? await prisma.patient.findUnique({ where: { phoneNormalized: phone } }) : null;

    await recordInbound({
      patientId: patient?.id,
      fromPhone: phone ?? message.from,
      metaMessageId: message.id,
      type: content.type,
      body: content.text,
      payload: message as unknown as object,
    });

    if (!patient) {
      await createNotification({
        type: 'SISTEMA',
        severity: 'WARNING',
        title: 'Mensaje de número no registrado',
        message: `${profileName ?? 'Contacto'} (${phone ?? message.from}) escribió por WhatsApp y no está registrado como paciente. Revisar y registrar si corresponde.`,
      });
    } else {
      await handleInboundMessage({
        patientId: patient.id,
        patientPhone: patient.phone,
        text: content.text,
        buttonId: content.buttonId,
        buttonTitle: content.buttonTitle,
        metaMessageId: message.id,
        type: content.type,
      });
    }

    await prisma.whatsAppWebhookEvent.update({
      where: { id: event.id },
      data: { processed: true, processedAt: new Date() },
    });
  } catch (err) {
    logger.error({ err, messageId: message.id }, 'Error procesando mensaje entrante');
    await prisma.whatsAppWebhookEvent.update({
      where: { id: event.id },
      data: { processed: false, error: err instanceof Error ? err.message.slice(0, 500) : 'Error desconocido' },
    });
  }
}

async function processStatus(status: MetaStatus) {
  const eventId = `status:${status.id}:${status.status}:${status.timestamp}`;
  const existing = await prisma.whatsAppWebhookEvent.findUnique({ where: { metaEventId: eventId } });
  if (existing) return;

  const event = await prisma.whatsAppWebhookEvent.create({
    data: {
      eventType: 'status',
      metaEventId: eventId,
      payload: status as unknown as Prisma.InputJsonValue,
    },
  });

  try {
    const error = status.errors?.[0];
    await updateDeliveryStatus(status.id, status.status, {
      code: error?.code ? String(error.code) : undefined,
      message: error?.message ?? error?.title ?? error?.error_data?.details,
    });
    await prisma.whatsAppWebhookEvent.update({
      where: { id: event.id },
      data: { processed: true, processedAt: new Date() },
    });
  } catch (err) {
    logger.error({ err, statusId: status.id }, 'Error actualizando estado de entrega');
    await prisma.whatsAppWebhookEvent.update({
      where: { id: event.id },
      data: { processed: false, error: err instanceof Error ? err.message.slice(0, 500) : 'Error desconocido' },
    });
  }
}

/** Recepción de mensajes, respuestas interactivas y estados de entrega. */
export async function receiveWebhook(req: Request, res: Response) {
  if (!verifySignature(req)) {
    logger.warn('Firma de webhook inválida');
    return res.status(401).json({ error: 'Firma inválida' });
  }

  const body = req.body as MetaWebhookBody;
  if (body.object !== 'whatsapp_business_account') {
    return res.status(200).json({ received: true, ignored: true });
  }

  // Responder rápido a Meta y procesar en segundo plano dentro del mismo ciclo.
  res.status(200).json({ received: true });

  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      const profileName = value.contacts?.[0]?.profile?.name;
      for (const status of value.statuses ?? []) {
        await processStatus(status).catch((err) => logger.error({ err }, 'Fallo processStatus'));
      }
      for (const message of value.messages ?? []) {
        await processMessage(message, profileName).catch((err) => logger.error({ err }, 'Fallo processMessage'));
      }
    }
  }
}
