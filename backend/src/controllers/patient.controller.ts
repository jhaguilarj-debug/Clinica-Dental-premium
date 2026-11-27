import { Request, Response } from 'express';
import * as patientService from '../services/patient.service';
import { asyncHandler } from '../utils/asyncHandler';
import { audit } from '../middleware/audit';
import { ApiError } from '../utils/ApiError';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const result = await patientService.listPatients(req.query as never);
  res.json({ success: true, ...result });
});

export const get = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientService.getPatient(req.params.id);
  res.json({ success: true, data: patient });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientService.createPatient(req.body, req.user?.id);
  await audit(req, {
    action: 'CREATE_PATIENT',
    entity: 'Patient',
    entityId: patient.id,
    details: { code: patient.code, consent: patient.consentStatus },
  });
  res.status(201).json({ success: true, data: patient, message: 'Paciente registrado correctamente' });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientService.updatePatient(req.params.id, req.body);
  await audit(req, { action: 'UPDATE_PATIENT', entity: 'Patient', entityId: patient.id });
  res.json({ success: true, data: patient, message: 'Paciente actualizado' });
});

export const setConsent = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientService.setConsent(req.params.id, req.body, {
    ip: req.ip,
    userAgent: req.headers['user-agent'],
  });
  await audit(req, {
    action: 'UPDATE_CONSENT',
    entity: 'Patient',
    entityId: patient.id,
    details: { status: req.body.status, source: req.body.source },
  });
  res.json({ success: true, data: patient, message: 'Consentimiento actualizado' });
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  const result = await patientService.deletePatient(req.params.id);
  await audit(req, { action: 'DELETE_PATIENT', entity: 'Patient', entityId: req.params.id });
  res.json({ success: true, data: result, message: 'Paciente desactivado' });
});

export const options = asyncHandler(async (req: Request, res: Response) => {
  const data = await patientService.patientOptions(req.query.search as string | undefined);
  res.json({ success: true, data });
});

export const history = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientService.getPatient(req.params.id);
  if (!patient) throw ApiError.notFound('Paciente no encontrado');
  res.json({ success: true, data: patient.appointments });
});
