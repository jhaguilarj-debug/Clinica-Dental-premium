import { Request } from 'express';
import { prisma } from '../config/prisma';
import { logger } from '../config/logger';

interface AuditInput {
  action: string;
  entity: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
}

/** Registra una operación auditable. Nunca interrumpe el flujo principal. */
export async function audit(req: Request, input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: req.user?.id,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        details: input.details ? (input.details as object) : undefined,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent']?.slice(0, 500),
      },
    });
  } catch (err) {
    logger.warn({ err }, 'No se pudo registrar auditoría');
  }
}
