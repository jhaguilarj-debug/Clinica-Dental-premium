import { NotificationSeverity, NotificationType } from '@prisma/client';
import { prisma } from '../config/prisma';

export async function createNotification(input: {
  type: NotificationType;
  severity?: NotificationSeverity;
  title: string;
  message: string;
  appointmentId?: string;
  userId?: string;
}) {
  return prisma.notification.create({
    data: {
      type: input.type,
      severity: input.severity ?? NotificationSeverity.INFO,
      title: input.title,
      message: input.message,
      appointmentId: input.appointmentId,
      userId: input.userId,
    },
  });
}

export async function listNotifications(onlyUnread = false, limit = 30) {
  return prisma.notification.findMany({
    where: onlyUnread ? { readAt: null } : {},
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      appointment: {
        select: { code: true, startsAt: true, patient: { select: { firstName: true, lastName: true } } },
      },
    },
  });
}

export async function unreadCount() {
  return prisma.notification.count({ where: { readAt: null } });
}

export async function markRead(id: string) {
  return prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
}

export async function markAllRead() {
  return prisma.notification.updateMany({ where: { readAt: null }, data: { readAt: new Date() } });
}
