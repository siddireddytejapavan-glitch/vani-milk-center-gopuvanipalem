import { prisma, isDatabaseConfigured } from './db';

export async function recordAuditLog(params: {
  actorRole: 'ADMIN' | 'DELIVERY_BOY' | 'SYSTEM';
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: string | null;
}) {
  if (!isDatabaseConfigured()) return;
  try {
    await prisma.auditLog.create({
      data: {
        actorRole: params.actorRole,
        actorId:
          params.actorRole === 'ADMIN' &&
          params.actorId &&
          !params.actorId.startsWith('admin-env')
            ? params.actorId
            : null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId || null,
        details: params.details || null,
      },
    });
  } catch {
    // Non-blocking audit persistence
  }
}
