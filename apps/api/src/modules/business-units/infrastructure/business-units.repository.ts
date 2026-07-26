import { Injectable } from '@nestjs/common';
import type { Prisma } from '@hl/database';
import { BaseCrudRepository } from '../../../common/crud';
import type { CrudDelegate, CrudTx } from '../../../common/crud';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

@Injectable()
export class BusinessUnitsRepository extends BaseCrudRepository {
  constructor(tenantContext: TenantContextService) {
    super(tenantContext);
  }

  protected readonly searchFields = ['name', 'key', 'description'];

  protected getDelegate(tx: CrudTx): CrudDelegate {
    return tx.businessUnit as unknown as CrudDelegate;
  }

  create(tenantId: string, data: Prisma.BusinessUnitCreateInput) {
    return super.create(tenantId, data);
  }

  update(tenantId: string, id: string, data: Prisma.BusinessUnitUpdateInput) {
    return super.update(tenantId, id, data);
  }
}
