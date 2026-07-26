import { Injectable } from '@nestjs/common';
import type { Prisma } from '@hl/database';
import { BaseCrudRepository, BaseFilter } from '../../../common/crud';
import type { CrudDelegate, CrudTx, ListQueryInput, WhereInput } from '../../../common/crud';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

@Injectable()
export class CustomFieldsRepository extends BaseCrudRepository {
  constructor(tenantContext: TenantContextService) {
    super(tenantContext);
  }

  protected readonly searchFields = ['name', 'key'];
  protected readonly allowedSortFields = ['sortOrder', 'createdAt', 'name', 'updatedAt'];
  protected readonly defaultSortBy = 'createdAt';

  protected getDelegate(tx: CrudTx): CrudDelegate {
    return tx.customFieldDefinition as unknown as CrudDelegate;
  }

  protected buildExtraFilters(q: ListQueryInput & Record<string, unknown>): WhereInput[] {
    return [BaseFilter.eq('entityType', q.entityType)].filter(Boolean) as WhereInput[];
  }

  create(tenantId: string, data: Prisma.CustomFieldDefinitionCreateInput) {
    return super.create(tenantId, data);
  }

  update(tenantId: string, id: string, data: Prisma.CustomFieldDefinitionUpdateInput) {
    return super.update(tenantId, id, data);
  }

  upsertValue(
    tenantId: string,
    input: {
      definitionId: string;
      entityType: string;
      entityId: string;
      value: Prisma.InputJsonValue;
      userId: string;
    },
  ) {
    return this.withTenant(tenantId, (tx) =>
      tx.customFieldValue.upsert({
        where: {
          tenantId_definitionId_entityId: {
            tenantId,
            definitionId: input.definitionId,
            entityId: input.entityId,
          },
        },
        create: {
          tenantId,
          definitionId: input.definitionId,
          entityType: input.entityType as never,
          entityId: input.entityId,
          value: input.value,
          createdById: input.userId,
          updatedById: input.userId,
        },
        update: {
          value: input.value,
          deletedAt: null,
          updatedById: input.userId,
        },
      }),
    );
  }

  listValues(tenantId: string, entityType: string, entityId: string) {
    return this.withTenant(tenantId, (tx) =>
      tx.customFieldValue.findMany({
        where: {
          tenantId,
          entityType: entityType as never,
          entityId,
          deletedAt: null,
        },
        include: { definition: true },
      }),
    );
  }
}
