# Configuración de WhatsApp Cloud API — Dental Premium

## Variables de entorno (backend)

```
WHATSAPP_TEST_MODE=true|false
META_GRAPH_VERSION=v21.0
META_PHONE_NUMBER_ID=
META_WABA_ID=
META_ACCESS_TOKEN=
META_VERIFY_TOKEN=dental-premium-verify-token
META_APP_SECRET=
META_TEMPLATE_24H=recordatorio_cita_24h
META_TEMPLATE_3H=recordatorio_cita_3h
```

## Pasos

1. Crear app en Meta for Developers y agregar WhatsApp.
2. Registrar el número de teléfono comercial.
3. Obtener Phone Number ID y WABA ID.
4. Generar Access Token permanente.
5. Configurar webhook: `https://<backend>/api/webhooks/whatsapp`.
6. Verify Token = `META_VERIFY_TOKEN`.
7. Suscribir a campos `messages` y `message_status`.
8. Crear y aprobar plantillas `recordatorio_cita_24h` y `recordatorio_cita_3h` (categoría UTILITY, idioma es).
9. Desactivar `WHATSAPP_TEST_MODE` y reiniciar el backend.

## Modo pruebas

Con `WHATSAPP_TEST_MODE=true` (o sin credenciales), los mensajes se registran con estado `TEST_MODE`. **No se envían a Meta ni se marcan como entregados**. El Dashboard muestra una alerta clara.

## Seguridad

- Los tokens nunca se exponen al frontend.
- La firma HMAC (`x-hub-signature-256`) se valida con `META_APP_SECRET`.
- El webhook responde `200` rápidamente y procesa en el mismo ciclo.
- Los eventos se registran en `whatsapp_webhook_events` para trazabilidad.
