import { Request, Response } from 'express';
import * as reminderService from '../services/reminder.service';
import { asyncHandler } from '../utils/asyncHandler';
import { audit } from '../middleware/audit';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const data = await reminderService.listReminders(req.query as never);
  res.json({ success: true, ...data });
});

export const stats = asyncHandler(async (_req: Request, res: Response) => {
  const data = await reminderService.reminderStats();
  res.json({ success: true, data });
});

export const run = asyncHandler(async (req: Request, res: Response) => {
  const summary = await reminderService.runDueReminders(Number(req.query.limit) || 25);
  await audit(req, {
    action: 'RUN_REMINDERS',
    entity: 'ReminderJob',
    details: { ...summary, details: summary.details.slice(0, 20) },
  });
  res.json({ success: true, data: summary, message: `Ejecución finalizada: ${summary.sent} enviados, ${summary.skipped} omitidos, ${summary.failed} fallidos` });
});

export const ensure = asyncHandler(async (req: Request, res: Response) => {
  const result = await reminderService.ensureReminderJobs();
  await audit(req, { action: 'ENSURE_REMINDERS', entity: 'ReminderJob', details: result });
  res.json({ success: true, data: result, message: `${result.created} recordatorios creados` });
});

export const retry = asyncHandler(async (req: Request, res: Response) => {
  const result = await reminderService.retryReminder(req.params.id);
  res.json({ success: true, data: result, message: 'Reintento ejecutado' });
});
