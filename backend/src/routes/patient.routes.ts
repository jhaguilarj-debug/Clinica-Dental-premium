import { Router } from 'express';
import * as controller from '../controllers/patient.controller';
import { authenticate, requirePermission } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { PERMISSIONS } from '../config/permissions';
import {
  consentSchema,
  createPatientSchema,
  patientQuerySchema,
  updatePatientSchema,
} from '../validators/patient.validator';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission(PERMISSIONS.PATIENTS_VIEW), validate(patientQuerySchema, 'query'), controller.list);
router.get('/options', requirePermission(PERMISSIONS.PATIENTS_VIEW), controller.options);
router.get('/:id', requirePermission(PERMISSIONS.PATIENTS_VIEW), controller.get);
router.get('/:id/history', requirePermission(PERMISSIONS.PATIENTS_VIEW), controller.history);
router.post('/', requirePermission(PERMISSIONS.PATIENTS_WRITE), validate(createPatientSchema), controller.create);
router.put('/:id', requirePermission(PERMISSIONS.PATIENTS_WRITE), validate(updatePatientSchema), controller.update);
router.patch('/:id/consent', requirePermission(PERMISSIONS.PATIENTS_WRITE), validate(consentSchema), controller.setConsent);
router.delete('/:id', requirePermission(PERMISSIONS.PATIENTS_WRITE), controller.remove);

export default router;
