import { Router } from 'express';
import * as controller from '../controllers/waitlist.controller';
import { authenticate, requirePermission } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { PERMISSIONS } from '../config/permissions';
import { createWaitlistSchema, updateWaitlistSchema, waitlistQuerySchema } from '../validators/waitlist.validator';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission(PERMISSIONS.WAITLIST_VIEW), validate(waitlistQuerySchema, 'query'), controller.list);
router.post('/', requirePermission(PERMISSIONS.WAITLIST_WRITE), validate(createWaitlistSchema), controller.create);
router.put('/:id', requirePermission(PERMISSIONS.WAITLIST_WRITE), validate(updateWaitlistSchema), controller.update);
router.delete('/:id', requirePermission(PERMISSIONS.WAITLIST_WRITE), controller.remove);

export default router;
