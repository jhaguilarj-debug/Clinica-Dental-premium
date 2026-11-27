import { Router } from 'express';
import * as controller from '../controllers/whatsapp.controller';
import { authenticate, requirePermission } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { PERMISSIONS } from '../config/permissions';
import { messageQuerySchema, sendMessageSchema, templateSchema } from '../validators/whatsapp.validator';

const router = Router();
router.use(authenticate);

router.get('/overview', requirePermission(PERMISSIONS.WHATSAPP_VIEW), controller.overview);
router.get('/messages', requirePermission(PERMISSIONS.WHATSAPP_VIEW), validate(messageQuerySchema, 'query'), controller.messages);
router.post('/messages', requirePermission(PERMISSIONS.WHATSAPP_SEND), validate(sendMessageSchema), controller.send);
router.post('/messages/:id/retry', requirePermission(PERMISSIONS.WHATSAPP_SEND), controller.retry);
router.get('/templates', requirePermission(PERMISSIONS.WHATSAPP_VIEW), controller.templates);
router.post('/templates', requirePermission(PERMISSIONS.SETTINGS_MANAGE), validate(templateSchema), controller.upsertTemplate);
router.put('/templates/:id', requirePermission(PERMISSIONS.SETTINGS_MANAGE), validate(templateSchema), controller.upsertTemplate);
router.delete('/templates/:id', requirePermission(PERMISSIONS.SETTINGS_MANAGE), controller.deleteTemplate);
router.get('/conversations', requirePermission(PERMISSIONS.WHATSAPP_VIEW), controller.conversations);
router.post('/conversations/:patientId/reset', requirePermission(PERMISSIONS.WHATSAPP_SEND), controller.resetConversation);

export default router;
