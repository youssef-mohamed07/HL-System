import { Injectable } from '@nestjs/common';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

@Injectable()
export class UsersRepository {
  constructor(private readonly tenantContext: TenantContextService) {}

  listByTenant(tenantId: string, page: number, limit: number) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      const [items, total] = await Promise.all([
        tx.user.findMany({
          where: { tenantId },
          skip: (page - 1) * limit,
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            isActive: true,
            createdAt: true,
            userRoles: {
              include: { role: { select: { key: true, name: true } } },
            },
          },
        }),
        tx.user.count({ where: { tenantId } }),
      ]);
      return { items, total };
    });
  }

  findById(tenantId: string, userId: string) {
    return this.tenantContext.runWithContext({ tenantId, isPlatformAdmin: false }, async (tx) => {
      return tx.user.findFirst({
        where: { id: userId, tenantId },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          isActive: true,
          avatarUrl: true,
          createdAt: true,
          userRoles: {
            include: { role: { select: { id: true, key: true, name: true } } },
          },
        },
      });
    });
  }
}
