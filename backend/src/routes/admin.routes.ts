import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import * as settingsController from '../controllers/settings.controller';
import { authenticate, requirePermission } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { PERMISSIONS } from '../config/permissions';
import { createUserSchema, updateUserSchema } from '../validators/user.validator';

const router = Router();
router.use(authenticate);

router.get('/users', requirePermission(PERMISSIONS.USERS_VIEW), userController.list);
router.get('/roles', requirePermission(PERMISSIONS.USERS_VIEW), userController.roles);
router.post('/users', requirePermission(PERMISSIONS.USERS_MANAGE), validate(createUserSchema), userController.create);
router.put('/users/:id', requirePermission(PERMISSIONS.USERS_MANAGE), validate(updateUserSchema), userController.update);
router.post('/users/:id/reset-password', requirePermission(PERMISSIONS.USERS_MANAGE), userController.resetPassword);

router.get('/settings', requirePermission(PERMISSIONS.SETTINGS_VIEW), settingsController.get);
router.put('/settings', requirePermission(PERMISSIONS.SETTINGS_MANAGE), settingsController.update);
router.get('/catalogs', requirePermission(PERMISSIONS.SETTINGS_VIEW), settingsController.catalogs);
router.get('/audit-logs', requirePermission(PERMISSIONS.AUDIT_VIEW), settingsController.auditLogs);

export default router;
