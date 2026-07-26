import type { Prisma, PrismaClient } from '@prisma/client';

export interface TenantSessionContext {
  tenantId: string | null;
  isPlatformAdmin: boolean;
}

/**
 * Sets PostgreSQL session variables used by RLS policies.
 * Must run inside a transaction so SET LOCAL is scoped correctly.
 */
export async function applyTenantContext(
  tx: Prisma.TransactionClient,
  ctx: TenantSessionContext,
): Promise<void> {
  const tenantId = ctx.tenantId ?? '';
  const isPlatformAdmin = ctx.isPlatformAdmin ? 'true' : 'false';

  await tx.$executeRawUnsafe(`SELECT set_config('app.current_tenant_id', $1, true)`, tenantId);
  await tx.$executeRawUnsafe(
    `SELECT set_config('app.is_platform_admin', $1, true)`,
    isPlatformAdmin,
  );
}

/**
 * Runs work inside a transaction with RLS tenant context applied.
 */
export async function withTenantContext<T>(
  prisma: PrismaClient,
  ctx: TenantSessionContext,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await applyTenantContext(tx, ctx);
    return work(tx);
  });
}
