import { Router } from 'express';
import * as controller from '../controllers/dashboard.controller';
import { authenticate, requirePermission } from '../middleware/auth';
import { PERMISSIONS } from '../config/permissions';

const router = Router();
router.use(authenticate);

router.get('/dashboard', requirePermission(PERMISSIONS.DASHBOARD_VIEW), controller.dashboard);
router.get('/reports', requirePermission(PERMISSIONS.REPORTS_VIEW), controller.reports);
router.get('/alerts', requirePermission(PERMISSIONS.DASHBOARD_VIEW), controller.alerts);
router.get('/notifications', requirePermission(PERMISSIONS.DASHBOARD_VIEW), controller.notifications);
router.post('/notifications/:id/read', requirePermission(PERMISSIONS.DASHBOARD_VIEW), controller.markNotificationRead);
router.post('/notifications/read-all', requirePermission(PERMISSIONS.DASHBOARD_VIEW), controller.markAllNotificationsRead);
router.get('/patient-stats', requirePermission(PERMISSIONS.PATIENTS_VIEW), controller.patientStats);
router.get('/waitlist-stats', requirePermission(PERMISSIONS.WAITLIST_VIEW), controller.waitlistStats);

export default router;
