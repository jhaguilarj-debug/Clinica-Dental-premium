import { Request, Response } from 'express';
import * as whatsappService from '../services/whatsapp.service';
import * as chatbotService from '../services/chatbot.service';
import { prisma } from '../config/prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { audit } from '../middleware/audit';
import { ApiError } from '../utils/ApiError';

export const overview = asyncHandler(async (_req: Request, res: Response) => {
  const data = await whatsappService.getWhatsAppOverview();
  res.json({ success: true, data });
});

export const messages = asyncHandler(async (req: Request, res: Response) => {
  const data = await whatsappService.listMessages(req.query as never);
  res.json({ success: true, ...data });
});

export const send = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body;
  const patient = await prisma.patient.findUnique({ where: { id: body.patientId } });
  if (!patient) throw ApiError.notFound('Paciente no encontrado');

  const result =
    body.type === 'TEMPLATE'
      ? await whatsappService.sendTemplateMessage({
          patientId: body.patientId,
          appointmentId: body.appointmentId ?? undefined,
          phone: patient.phone,
          templateName: body.templateName,
          language: body.templateLanguage,
          parameters: body.parameters,
        })
      : await whatsappService.sendTextMessage({
          patientId: body.patientId,
          appointmentId: body.appointmentId ?? undefined,
          phone: patient.phone,
          text: body.text,
        });

  await audit(req, {
    action: 'SEND_WHATSAPP',
    entity: 'WhatsAppMessage',
    entityId: result.message.id,
    details: { testMode: result.testMode, sentToMeta: result.sentToMeta, type: body.type },
  });

  if (!result.testMode && !result.sentToMeta) {
    throw new ApiError(502, result.error?.message ?? 'No se pudo enviar el mensaje por WhatsApp', result.error?.code, {
      messageId: result.message.id,
    });
  }

  res.status(201).json({
    success: true,
    data: result.message,
    meta: {
      testMode: result.testMode,
      sentToMeta: result.sentToMeta,
      note: result.testMode
        ? 'MODO PRUEBAS: el mensaje quedó registrado pero NO fue enviado a Meta ni marcado como entregado.'
        : 'Mensaje aceptado por WhatsApp Cloud API.',
    },
  });
});

export const retry = asyncHandler(async (req: Request, res: Response) => {
  const result = await whatsappService.retryMessage(req.params.id);
  res.json({
    success: true,
    data: result.message,
    meta: { testMode: result.testMode, sentToMeta: result.sentToMeta },
  });
});

export const templates = asyncHandler(async (_req: Request, res: Response) => {
  const data = await whatsappService.listTemplates();
  res.json({ success: true, data });
});

export const upsertTemplate = asyncHandler(async (req: Request, res: Response) => {
  const data = await whatsappService.upsertTemplate({ ...req.body, id: req.params.id });
  await audit(req, { action: 'UPSERT_TEMPLATE', entity: 'WhatsAppTemplate', entityId: data.id, details: { name: data.name } });
  res.json({ success: true, data, message: 'Plantilla guardada' });
});

export const deleteTemplate = asyncHandler(async (req: Request, res: Response) => {
  const data = await whatsappService.deleteTemplate(req.params.id);
  res.json({ success: true, data, message: 'Plantilla desactivada' });
});

export const conversations = asyncHandler(async (_req: Request, res: Response) => {
  const data = await whatsappService.listConversations();
  res.json({ success: true, data });
});

export const resetConversation = asyncHandler(async (req: Request, res: Response) => {
  const data = await chatbotService.resetConversation(req.params.patientId);
  res.json({ success: true, data, message: 'Conversación reiniciada' });
});
