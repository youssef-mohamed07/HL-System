import { Injectable } from '@nestjs/common';
import { applyTenantContext, withTenantContext, type TenantSessionContext } from '@hl/database';
import type { Prisma } from '@hl/database';
import { PrismaService } from './prisma.service';

@Injectable()
export class TenantContextService {
  constructor(private readonly prisma: PrismaService) {}

  async runWithContext<T>(
    ctx: TenantSessionContext,
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return withTenantContext(this.prisma.db, ctx, work);
  }

  async apply(tx: Prisma.TransactionClient, ctx: TenantSessionContext): Promise<void> {
    await applyTenantContext(tx, ctx);
  }
}
