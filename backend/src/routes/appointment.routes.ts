import { Router } from 'express';
import * as controller from '../controllers/appointment.controller';
import { authenticate, requirePermission } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { PERMISSIONS } from '../config/permissions';
import {
  appointmentQuerySchema,
  appointmentStatusSchema,
  availabilityQuerySchema,
  calendarQuerySchema,
  createAppointmentSchema,
  rescheduleAppointmentSchema,
  updateAppointmentSchema,
} from '../validators/appointment.validator';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission(PERMISSIONS.APPOINTMENTS_VIEW), validate(appointmentQuerySchema, 'query'), controller.list);
router.get('/options', requirePermission(PERMISSIONS.APPOINTMENTS_VIEW), controller.options);
router.get('/availability', requirePermission(PERMISSIONS.APPOINTMENTS_VIEW), validate(availabilityQuerySchema, 'query'), controller.availability);
router.get('/calendar', requirePermission(PERMISSIONS.CALENDAR_VIEW), validate(calendarQuerySchema, 'query'), controller.calendar);
router.get('/:id', requirePermission(PERMISSIONS.APPOINTMENTS_VIEW), controller.get);
router.post('/', requirePermission(PERMISSIONS.APPOINTMENTS_WRITE), validate(createAppointmentSchema), controller.create);
router.put('/:id', requirePermission(PERMISSIONS.APPOINTMENTS_WRITE), validate(updateAppointmentSchema), controller.update);
router.patch('/:id/status', requirePermission(PERMISSIONS.APPOINTMENTS_WRITE), validate(appointmentStatusSchema), controller.changeStatus);
router.patch('/:id/reschedule', requirePermission(PERMISSIONS.APPOINTMENTS_WRITE), validate(rescheduleAppointmentSchema), controller.reschedule);
router.delete('/:id', requirePermission(PERMISSIONS.APPOINTMENTS_WRITE), controller.remove);

export default router;
