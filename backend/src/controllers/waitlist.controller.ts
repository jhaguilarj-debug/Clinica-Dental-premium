import { Request, Response } from 'express';
import { WaitlistStatus } from '@prisma/client';
import * as waitlistService from '../services/waitlist.service';
import { asyncHandler } from '../utils/asyncHandler';
import { audit } from '../middleware/audit';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const data = await waitlistService.listWaitlist(req.query as never);
  res.json({ success: true, ...data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const data = await waitlistService.createWaitlist(req.body, req.user?.id);
  await audit(req, { action: 'CREATE_WAITLIST', entity: 'WaitlistEntry', entityId: data.id });
  res.status(201).json({ success: true, data, message: 'Paciente agregado a la lista de espera' });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const data = await waitlistService.updateWaitlist(req.params.id, {
    ...req.body,
    status: req.body.status as WaitlistStatus | undefined,
  });
  await audit(req, { action: 'UPDATE_WAITLIST', entity: 'WaitlistEntry', entityId: data.id, details: { status: data.status } });
  res.json({ success: true, data, message: 'Registro actualizado' });
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  const data = await waitlistService.deleteWaitlist(req.params.id);
  await audit(req, { action: 'DELETE_WAITLIST', entity: 'WaitlistEntry', entityId: req.params.id });
  res.json({ success: true, data, message: 'Registro eliminado' });
});
