/**
 * Audit field helpers for createdBy / updatedBy connect patterns.
 * Optionally shapes AuditLog create payloads (writers stay in calling modules).
 */
export class BaseAudit {
  static createdBy(userId?: string | null) {
    return userId ? { connect: { id: userId } } : undefined;
  }

  static updatedBy(userId: string) {
    return { connect: { id: userId } };
  }

  static createActors(userId?: string | null) {
    return {
      createdBy: BaseAudit.createdBy(userId),
      updatedBy: userId ? BaseAudit.updatedBy(userId) : undefined,
    };
  }

  static updateActor(userId: string) {
    return { updatedBy: BaseAudit.updatedBy(userId) };
  }

  static auditLogPayload(input: {
    tenantId: string | null;
    actorUserId: string;
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, unknown>;
  }) {
    return {
      tenantId: input.tenantId,
      actorUserId: input.actorUserId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadata: input.metadata ?? {},
    };
  }
}
