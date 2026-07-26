import { Injectable } from '@nestjs/common';
import type { Prisma } from '@hl/database';
import { BaseCrudRepository } from '../../../common/crud';
import type { CrudDelegate, CrudTx } from '../../../common/crud';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

@Injectable()
export class TagsRepository extends BaseCrudRepository {
  constructor(tenantContext: TenantContextService) {
    super(tenantContext);
  }

  protected readonly searchFields = ['name'];
  protected readonly allowedSortFields = ['createdAt', 'name', 'updatedAt'];
  protected readonly supportsStatusFilter = false;

  protected getDelegate(tx: CrudTx): CrudDelegate {
    return tx.tag as unknown as CrudDelegate;
  }

  create(tenantId: string, data: Prisma.TagCreateInput) {
    return super.create(tenantId, data);
  }

  update(tenantId: string, id: string, data: Prisma.TagUpdateInput) {
    return super.update(tenantId, id, data);
  }

  assign(tenantId: string, data: Prisma.TagAssignmentCreateInput) {
    return this.withTenant(tenantId, (tx) => tx.tagAssignment.create({ data }));
  }

  listAssignments(tenantId: string, entityType: string, entityId: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.tagAssignment.findMany({
        where: { tenantId, entityType: entityType as never, entityId, deletedAt: null },
        include: { tag: true },
      }),
    );
  }

  unassign(tenantId: string, id: string, updatedById: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.tagAssignment.updateMany({
        where: { id, tenantId, deletedAt: null },
        data: { deletedAt: new Date(), updatedById },
      }),
    );
  }
}
