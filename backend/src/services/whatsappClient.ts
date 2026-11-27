import { env, whatsappConfigured, whatsappTestMode } from '../config/env';
import { toMetaPhone } from '../utils/phone';
import { logger } from '../config/logger';

export class WhatsAppApiError extends Error {
  code: string;
  status: number;
  details?: unknown;
  constructor(status: number, message: string, code = 'META_API_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, WhatsAppApiError.prototype);
  }
}

export interface TemplateComponent {
  type: 'body' | 'header' | 'button';
  parameters: { type: 'text'; text: string }[];
  sub_type?: string;
  index?: string;
}

export interface QuickReplyButton {
  id: string;
  title: string;
}

export function getWhatsAppStatus() {
  return {
    configured: whatsappConfigured,
    testMode: whatsappTestMode,
    apiVersion: env.META_GRAPH_VERSION,
    phoneNumberId: env.META_PHONE_NUMBER_ID ? `••••${env.META_PHONE_NUMBER_ID.slice(-4)}` : null,
    wabaId: env.META_WABA_ID ? `••••${env.META_WABA_ID.slice(-4)}` : null,
    tokenConfigured: Boolean(env.META_ACCESS_TOKEN),
    verifyTokenConfigured: Boolean(env.META_VERIFY_TOKEN),
    appSecretConfigured: Boolean(env.META_APP_SECRET),
    webhookUrl: `${env.API_PUBLIC_URL}/api/webhooks/whatsapp`,
    templates: { h24: env.META_TEMPLATE_24H, h3: env.META_TEMPLATE_3H },
    modeLabel: whatsappTestMode
      ? 'MODO PRUEBAS — no se realizan envíos reales a Meta'
      : 'PRODUCCIÓN — conectado a WhatsApp Cloud API',
  };
}

async function graphRequest(path: string, body: unknown) {
  if (!whatsappConfigured) {
    throw new WhatsAppApiError(
      503,
      'WhatsApp Cloud API no está configurada. Complete META_PHONE_NUMBER_ID y META_ACCESS_TOKEN.',
      'NOT_CONFIGURED',
    );
  }
  if (whatsappTestMode) {
    throw new WhatsAppApiError(
      409,
      'El sistema está en MODO PRUEBAS. Desactive WHATSAPP_TEST_MODE y configure credenciales para enviar.',
      'TEST_MODE',
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(
      `https://graph.facebook.com/${env.META_GRAPH_VERSION}/${env.META_PHONE_NUMBER_ID}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.META_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ messaging_product: 'whatsapp', ...(body as object) }),
        signal: controller.signal,
      },
    );

    const json = (await res.json().catch(() => ({}))) as {
      messages?: { id: string }[];
      error?: { message?: string; code?: number; error_subcode?: number; type?: string };
    };

    if (!res.ok || json.error) {
      throw new WhatsAppApiError(
        res.status,
        json.error?.message || `Error HTTP ${res.status} de WhatsApp Cloud API`,
        String(json.error?.code ?? 'META_API_ERROR'),
        json.error,
      );
    }

    const messageId = json.messages?.[0]?.id;
    if (!messageId) throw new WhatsAppApiError(502, 'Meta no devolvió el identificador del mensaje', 'NO_MESSAGE_ID', json);
    return { messageId, raw: json };
  } catch (err) {
    if (err instanceof WhatsAppApiError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new WhatsAppApiError(504, 'Tiempo de espera agotado al contactar WhatsApp Cloud API', 'TIMEOUT');
    }
    logger.error({ err }, 'Fallo de red con WhatsApp Cloud API');
    throw new WhatsAppApiError(502, 'No se pudo conectar con WhatsApp Cloud API', 'NETWORK_ERROR');
  } finally {
    clearTimeout(timeout);
  }
}

export async function sendTemplate(params: {
  to: string;
  templateName: string;
  language: string;
  components?: TemplateComponent[];
}) {
  return graphRequest('/messages', {
    to: toMetaPhone(params.to),
    type: 'template',
    template: {
      name: params.templateName,
      language: { code: params.language },
      ...(params.components?.length ? { components: params.components } : {}),
    },
  });
}

export async function sendText(to: string, text: string, previewUrl = false) {
  return graphRequest('/messages', {
    to: toMetaPhone(to),
    type: 'text',
    text: { body: text.slice(0, 4096), preview_url: previewUrl },
  });
}

export async function sendButtons(params: {
  to: string;
  body: string;
  header?: string;
  footer?: string;
  buttons: QuickReplyButton[];
}) {
  return graphRequest('/messages', {
    to: toMetaPhone(params.to),
    type: 'interactive',
    interactive: {
      type: 'button',
      ...(params.header ? { header: { type: 'text', text: params.header.slice(0, 60) } } : {}),
      body: { text: params.body.slice(0, 1024) },
      ...(params.footer ? { footer: { text: params.footer.slice(0, 60) } } : {}),
      action: {
        buttons: params.buttons.slice(0, 3).map((b) => ({
          type: 'reply',
          reply: { id: b.id.slice(0, 256), title: b.title.slice(0, 20) },
        })),
      },
    },
  });
}
