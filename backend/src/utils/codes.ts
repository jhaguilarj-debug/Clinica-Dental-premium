import { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../config/prisma';

type Tx = Prisma.TransactionClient | PrismaClient;

/**
 * Genera códigos legibles y consecutivos (PAT-00001, CIT-00001) de forma atómica.
 * El incremento ocurre dentro de la misma transacción que crea el registro.
 */
export async function nextCode(tx: Tx, key: 'PATIENT' | 'APPOINTMENT' | 'USER'): Promise<string> {
  const counter = await tx.counter.upsert({
    where: { key },
    update: { value: { increment: 1 } },
    create: { key, value: 1 },
  });
  const prefixes: Record<string, string> = { PATIENT: 'PAT', APPOINTMENT: 'CIT', USER: 'USR' };
  return `${prefixes[key]}-${String(counter.value).padStart(5, '0')}`;
}

export async function ensureCode(key: 'PATIENT' | 'APPOINTMENT' | 'USER', current: number) {
  await prisma.counter.upsert({
    where: { key },
    update: { value: { increment: 0 } },
    create: { key, value: current },
  });
}
