import { Injectable } from '@nestjs/common';
import type { Prisma } from '@hl/database';
import { BaseCrudRepository, BaseFilter } from '../../../common/crud';
import type { CrudDelegate, CrudTx, ListQueryInput, WhereInput } from '../../../common/crud';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

const listInclude = {
  businessUnit: { select: { id: true, name: true, key: true } },
  members: {
    where: { deletedAt: null },
    take: 5,
    orderBy: { joinedAt: 'asc' },
    select: {
      id: true,
      role: true,
      status: true,
      user: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
    },
  },
  _count: {
    select: {
      members: { where: { deletedAt: null } },
      projects: { where: { deletedAt: null } },
    },
  },
};

const mutationInclude = {
  businessUnit: { select: { id: true, name: true, key: true } },
  _count: {
    select: {
      members: { where: { deletedAt: null } },
      projects: { where: { deletedAt: null } },
    },
  },
};

@Injectable()
export class TeamsRepository extends BaseCrudRepository {
  constructor(tenantContext: TenantContextService) {
    super(tenantContext);
  }

  protected readonly searchFields = ['name', 'key'];
  protected readonly listInclude = listInclude;
  protected readonly detailInclude = listInclude;
  protected readonly mutationInclude = mutationInclude;

  protected getDelegate(tx: CrudTx): CrudDelegate {
    return tx.team as unknown as CrudDelegate;
  }

  protected buildExtraFilters(q: ListQueryInput & Record<string, unknown>): WhereInput[] {
    return [BaseFilter.eq('businessUnitId', q.businessUnitId)].filter(Boolean) as WhereInput[];
  }

  create(tenantId: string, data: Prisma.TeamCreateInput) {
    return super.create(tenantId, data);
  }

  update(tenantId: string, id: string, data: Prisma.TeamUpdateInput) {
    return super.update(tenantId, id, data);
  }
}
