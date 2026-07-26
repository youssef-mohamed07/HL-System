import {
  Permissions,
  RoleAudience,
  SystemRoles,
  hasAnyPermission,
  type AuthenticatedUser,
} from '@hl/auth';

const COMPANY_FACE = {
  id: 'high-level-company',
  firstName: 'High',
  lastName: 'Level',
  email: null as string | null,
};

export function isExternalClient(user: AuthenticatedUser): boolean {
  return user.audience === RoleAudience.CLIENT || (user.roles ?? []).includes(SystemRoles.CLIENT);
}

/**
 * Internal users with ops/admin scopes can see tenant-wide delivery data.
 * Talent roles are limited to projects they belong to.
 */
export function canSeeTenantWideDelivery(user: AuthenticatedUser): boolean {
  if (isExternalClient(user)) return false;
  return hasAnyPermission(user.permissions ?? [], [
    Permissions.CRM_READ,
    Permissions.CRM_WRITE,
    Permissions.PROJECT_WRITE,
    Permissions.FINANCE_READ,
    Permissions.ROLE_READ,
    Permissions.TENANT_SETTINGS_READ,
    Permissions.USER_INVITE,
  ]);
}

export type DeliveryScope =
  { mode: 'all' } | { mode: 'clients'; clientIds: string[] } | { mode: 'member'; userId: string };

/** Shared list/get scope for projects, tasks, deliverables, and content. */
export async function resolveDeliveryScope(
  tx: any,
  user: AuthenticatedUser,
  tenantId: string,
): Promise<DeliveryScope> {
  if (isExternalClient(user)) {
    const clientIds = await resolveExternalClientIds(tx, user, tenantId);
    return { mode: 'clients', clientIds: clientIds.length ? clientIds : ['__none__'] };
  }
  if (canSeeTenantWideDelivery(user)) return { mode: 'all' };
  return { mode: 'member', userId: user.id };
}

export function projectWhereForScope(scope: DeliveryScope): Record<string, unknown> {
  if (scope.mode === 'all') return {};
  if (scope.mode === 'clients') {
    return { clientId: { in: scope.clientIds } };
  }
  return {
    members: {
      some: { userId: scope.userId, deletedAt: null },
    },
  };
}

export function nestedProjectWhereForScope(scope: DeliveryScope): Record<string, unknown> {
  if (scope.mode === 'all') return {};
  if (scope.mode === 'clients') {
    return { project: { clientId: { in: scope.clientIds } } };
  }
  return {
    project: {
      members: {
        some: { userId: scope.userId, deletedAt: null },
      },
    },
  };
}

export function isProjectVisibleToScope(
  scope: DeliveryScope,
  project: {
    clientId?: string | null;
    members?: Array<{ userId?: string | null; deletedAt?: Date | string | null }>;
  },
): boolean {
  if (scope.mode === 'all') return true;
  if (scope.mode === 'clients') {
    return Boolean(project.clientId && scope.clientIds.includes(project.clientId));
  }
  return (project.members ?? []).some(
    (m) => m.userId === scope.userId && (m.deletedAt == null || m.deletedAt === undefined),
  );
}

/** Resolve all explicit CRM client scopes for an external client user. */
export async function resolveExternalClientIds(
  tx: any,
  user: AuthenticatedUser,
  tenantId: string,
): Promise<string[]> {
  if (!isExternalClient(user)) return [];
  const explicit = await tx.clientUserAccess.findMany({
    where: { tenantId, userId: user.id },
    select: { clientId: true },
    orderBy: { createdAt: 'asc' },
  });
  if (explicit.length) {
    return Array.from(
      new Set((explicit as Array<{ clientId: string }>).map((row) => row.clientId)),
    );
  }

  // Compatibility fallback for tenants not migrated/backfilled yet.
  const email = user.email?.toLowerCase();
  const byEmail = email
    ? await tx.crmClient.findFirst({
        where: { tenantId, deletedAt: null, email: { equals: email, mode: 'insensitive' } },
        select: { id: true },
      })
    : null;
  if (byEmail?.id) return [byEmail.id as string];
  const memberships = (await tx.projectMember.findMany({
    where: { tenantId, userId: user.id, deletedAt: null },
    select: { project: { select: { clientId: true } } },
  })) as Array<{ project?: { clientId?: string | null } }>;
  return Array.from(
    new Set(
      memberships.map((row) => row.project?.clientId).filter((id): id is string => Boolean(id)),
    ),
  );
}

/** Resolve the primary CRM client id for APIs that currently accept one scope. */
export async function resolveExternalClientId(
  tx: any,
  user: AuthenticatedUser,
  tenantId: string,
): Promise<string | null> {
  const ids = await resolveExternalClientIds(tx, user, tenantId);
  return ids[0] ?? null;
}

function maskPerson(
  person: Record<string, unknown> | null | undefined,
  viewerId: string,
): Record<string, unknown> | null {
  if (!person || typeof person !== 'object') return null;
  const id = typeof person.id === 'string' ? person.id : null;
  if (id && id === viewerId) return person;
  return { ...COMPANY_FACE };
}

/** Strip employee identity so clients only see High Level / themselves. */
export function sanitizeForClient<T>(user: AuthenticatedUser, payload: T): T {
  if (!isExternalClient(user) || payload == null) return payload;

  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (!value || typeof value !== 'object') return value;

    const obj = value as Record<string, unknown>;
    const next: Record<string, unknown> = { ...obj };

    if ('assignee' in next) {
      next.assignee = maskPerson(next.assignee as Record<string, unknown>, user.id);
    }
    if ('owner' in next) {
      next.owner = maskPerson(next.owner as Record<string, unknown>, user.id);
    }
    if ('author' in next) {
      next.author = maskPerson(next.author as Record<string, unknown>, user.id);
    }
    if ('members' in next) next.members = [];
    if ('user' in next && ('craft' in next || 'role' in next)) {
      next.user = { ...COMPANY_FACE };
    }

    for (const [key, child] of Object.entries(next)) {
      if (
        child &&
        typeof child === 'object' &&
        !['assignee', 'owner', 'author', 'user'].includes(key)
      ) {
        next[key] = walk(child);
      }
    }
    return next;
  };

  return walk(payload) as T;
}
