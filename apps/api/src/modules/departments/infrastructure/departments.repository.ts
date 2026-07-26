import { Injectable } from '@nestjs/common';
import type { Prisma } from '@hl/database';
import { BaseCrudRepository, BaseFilter } from '../../../common/crud';
import type { CrudDelegate, CrudTx, ListQueryInput, WhereInput } from '../../../common/crud';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

const businessUnitInclude = {
  businessUnit: { select: { id: true, name: true, key: true } },
};

@Injectable()
export class DepartmentsRepository extends BaseCrudRepository {
  constructor(tenantContext: TenantContextService) {
    super(tenantContext);
  }

  protected readonly searchFields = ['name', 'key'];
  protected readonly listInclude = businessUnitInclude;
  protected readonly detailInclude = businessUnitInclude;
  protected readonly mutationInclude = businessUnitInclude;

  protected getDelegate(tx: CrudTx): CrudDelegate {
    return tx.department as unknown as CrudDelegate;
  }

  protected buildExtraFilters(q: ListQueryInput & Record<string, unknown>): WhereInput[] {
    return [BaseFilter.eq('businessUnitId', q.businessUnitId)].filter(Boolean) as WhereInput[];
  }

  create(tenantId: string, data: Prisma.DepartmentCreateInput) {
    return super.create(tenantId, data);
  }

  update(tenantId: string, id: string, data: Prisma.DepartmentUpdateInput) {
    return super.update(tenantId, id, data);
  }
}
