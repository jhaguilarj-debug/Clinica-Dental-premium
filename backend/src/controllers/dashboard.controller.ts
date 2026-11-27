import { Request, Response } from 'express';
import * as metricsService from '../services/metrics.service';
import * as notificationService from '../services/notification.service';
import * as waitlistService from '../services/waitlist.service';
import { asyncHandler } from '../utils/asyncHandler';

export const dashboard = asyncHandler(async (req: Request, res: Response) => {
  const period = (req.query.period as string) || '30d';
  const data = await metricsService.getDashboard(period, req.query.from as string, req.query.to as string);
  res.json({ success: true, data });
});

export const reports = asyncHandler(async (req: Request, res: Response) => {
  const data = await metricsService.getReports({
    from: req.query.from as string | undefined,
    to: req.query.to as string | undefined,
  });
  res.json({ success: true, data });
});

export const patientStats = asyncHandler(async (_req: Request, res: Response) => {
  const data = await metricsService.getPatientStats();
  res.json({ success: true, data });
});

export const alerts = asyncHandler(async (req: Request, res: Response) => {
  const data = await metricsService.getAlerts();
  res.json({ success: true, data });
});

export const notifications = asyncHandler(async (req: Request, res: Response) => {
  const onlyUnread = req.query.unread === 'true';
  const data = await notificationService.listNotifications(onlyUnread);
  const unread = await notificationService.unreadCount();
  res.json({ success: true, data, unread });
});

export const markNotificationRead = asyncHandler(async (req: Request, res: Response) => {
  const data = await notificationService.markRead(req.params.id);
  res.json({ success: true, data });
});

export const markAllNotificationsRead = asyncHandler(async (_req: Request, res: Response) => {
  await notificationService.markAllRead();
  res.json({ success: true, message: 'Notificaciones marcadas como leídas' });
});

export const waitlistStats = asyncHandler(async (_req: Request, res: Response) => {
  const data = await waitlistService.waitlistStats();
  res.json({ success: true, data });
});
