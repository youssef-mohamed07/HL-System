import { Injectable } from '@nestjs/common';
import type { Prisma } from '@hl/database';
import { BaseCrudRepository } from '../../../common/crud';
import type { CrudDelegate, CrudTx, ListQueryInput, WhereInput } from '../../../common/crud';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

const workspaceInclude = {
  owner: { select: { id: true, firstName: true, lastName: true, email: true } },
  primaryAccountManager: { select: { id: true, firstName: true, lastName: true, email: true } },
  businessUnit: { select: { id: true, name: true, key: true } },
  businessUnitLinks: { include: { businessUnit: { select: { id: true, name: true, key: true } } } },
};

@Injectable()
export class ClientWorkspacesRepository extends BaseCrudRepository {
  constructor(tenantContext: TenantContextService) {
    super(tenantContext);
  }

  protected readonly searchFields = ['name', 'company', 'notes'];
  protected readonly allowedSortFields = ['createdAt', 'name', 'status', 'updatedAt'];
  protected readonly listInclude = workspaceInclude;
  protected readonly detailInclude = workspaceInclude;
  protected readonly mutationInclude = workspaceInclude;

  protected getDelegate(tx: CrudTx): CrudDelegate {
    return tx.clientWorkspace as unknown as CrudDelegate;
  }

  protected buildExtraFilters(q: ListQueryInput & Record<string, unknown>): WhereInput[] {
    if (!q.businessUnitId) return [];
    return [
      {
        OR: [
          { businessUnitId: q.businessUnitId },
          { businessUnitLinks: { some: { businessUnitId: q.businessUnitId } } },
        ],
      },
    ];
  }

  create(tenantId: string, data: Prisma.ClientWorkspaceCreateInput) {
    return super.create(tenantId, data);
  }

  update(tenantId: string, id: string, data: Prisma.ClientWorkspaceUpdateInput) {
    return super.update(tenantId, id, data);
  }

  replaceBusinessUnits(tenantId: string, workspaceId: string, businessUnitIds: string[]) {
    return this.withTenant(tenantId, async (tx) => {
      await tx.clientWorkspaceBusinessUnit.deleteMany({
        where: { tenantId, clientWorkspaceId: workspaceId },
      });
      if (businessUnitIds.length) {
        await tx.clientWorkspaceBusinessUnit.createMany({
          data: businessUnitIds.map((businessUnitId) => ({
            tenantId,
            clientWorkspaceId: workspaceId,
            businessUnitId,
          })),
        });
      }
    });
  }

  syncTags(tenantId: string, workspaceId: string, tagIds: string[], userId: string) {
    return this.withTenant(tenantId, async (tx) => {
      await tx.tagAssignment.updateMany({
        where: {
          tenantId,
          entityType: 'CLIENT_WORKSPACE',
          entityId: workspaceId,
          deletedAt: null,
        },
        data: { deletedAt: new Date(), updatedById: userId },
      });
      for (const tagId of tagIds) {
        await tx.tagAssignment.upsert({
          where: {
            tenantId_tagId_entityType_entityId: {
              tenantId,
              tagId,
              entityType: 'CLIENT_WORKSPACE',
              entityId: workspaceId,
            },
          },
          create: {
            tenantId,
            tagId,
            entityType: 'CLIENT_WORKSPACE',
            entityId: workspaceId,
          },
          update: {
            deletedAt: null,
            updatedById: userId,
          },
        });
      }
    });
  }
}
