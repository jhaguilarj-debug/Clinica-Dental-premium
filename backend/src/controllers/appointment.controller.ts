import { Request, Response } from 'express';
import { AppointmentStatus } from '@prisma/client';
import * as appointmentService from '../services/appointment.service';
import { asyncHandler } from '../utils/asyncHandler';
import { audit } from '../middleware/audit';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const result = await appointmentService.listAppointments(req.query as never);
  res.json({ success: true, ...result });
});

export const get = asyncHandler(async (req: Request, res: Response) => {
  const data = await appointmentService.getAppointment(req.params.id);
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const data = await appointmentService.createAppointment(
    { ...req.body, status: req.body.status as AppointmentStatus },
    req.user?.id,
  );
  await audit(req, {
    action: 'CREATE_APPOINTMENT',
    entity: 'Appointment',
    entityId: data.id,
    details: { code: data.code, startsAt: data.startsAt },
  });
  res.status(201).json({ success: true, data, message: 'Cita registrada y recordatorios programados' });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const data = await appointmentService.updateAppointment(
    req.params.id,
    { ...req.body, status: req.body.status as AppointmentStatus | undefined },
    req.user?.id,
  );
  await audit(req, { action: 'UPDATE_APPOINTMENT', entity: 'Appointment', entityId: data.id });
  res.json({ success: true, data, message: 'Cita actualizada' });
});

export const reschedule = asyncHandler(async (req: Request, res: Response) => {
  const data = await appointmentService.rescheduleAppointment(
    req.params.id,
    req.body,
    req.user?.id,
    req.user ? `${req.user.firstName} ${req.user.lastName}` : 'Recepción',
  );
  await audit(req, {
    action: 'RESCHEDULE_APPOINTMENT',
    entity: 'Appointment',
    entityId: data.id,
    details: { newStart: data.startsAt, reason: req.body.reason },
  });
  res.json({ success: true, data, message: 'Cita reprogramada. Recordatorios actualizados.' });
});

export const changeStatus = asyncHandler(async (req: Request, res: Response) => {
  const data = await appointmentService.changeStatus(
    req.params.id,
    req.body.status,
    req.body.reason,
    req.user?.id,
    req.user ? `${req.user.firstName} ${req.user.lastName}` : 'Recepción',
  );
  await audit(req, {
    action: 'CHANGE_APPOINTMENT_STATUS',
    entity: 'Appointment',
    entityId: data.id,
    details: { status: req.body.status, reason: req.body.reason },
  });
  res.json({ success: true, data, message: `Cita marcada como ${req.body.status.toLowerCase()}` });
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  const result = await appointmentService.deleteAppointment(req.params.id);
  await audit(req, { action: 'DELETE_APPOINTMENT', entity: 'Appointment', entityId: req.params.id });
  res.json({ success: true, data: result, message: 'Cita eliminada' });
});

export const calendar = asyncHandler(async (req: Request, res: Response) => {
  const data = await appointmentService.getCalendar(req.query as never);
  res.json({ success: true, data });
});

export const availability = asyncHandler(async (req: Request, res: Response) => {
  const data = await appointmentService.getAvailableSlots(req.query as never);
  res.json({ success: true, data });
});

export const options = asyncHandler(async (_req: Request, res: Response) => {
  const data = await appointmentService.getAppointmentOptions();
  res.json({ success: true, data });
});
