import { Router } from 'express';
import * as controller from '../controllers/reminder.controller';
import { authenticate, requirePermission } from '../middleware/auth';
import { PERMISSIONS } from '../config/permissions';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission(PERMISSIONS.REMINDERS_VIEW), controller.list);
router.get('/stats', requirePermission(PERMISSIONS.REMINDERS_VIEW), controller.stats);
router.post('/run', requirePermission(PERMISSIONS.REMINDERS_MANAGE), controller.run);
router.post('/ensure', requirePermission(PERMISSIONS.REMINDERS_MANAGE), controller.ensure);
router.post('/:id/retry', requirePermission(PERMISSIONS.REMINDERS_MANAGE), controller.retry);

export default router;
