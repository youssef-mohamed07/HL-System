import { Injectable } from '@nestjs/common';
import type { Prisma } from '@hl/database';
import { BaseCrudRepository } from '../../../common/crud';
import type { CrudDelegate, CrudTx } from '../../../common/crud';
import { TenantContextService } from '../../../infrastructure/prisma/tenant-context.service';

@Injectable()
export class PositionsRepository extends BaseCrudRepository {
  constructor(tenantContext: TenantContextService) {
    super(tenantContext);
  }

  protected readonly searchFields = ['name', 'key'];
  protected readonly softDeleteExtraWhere = { isSystem: false };

  protected getDelegate(tx: CrudTx): CrudDelegate {
    return tx.position as unknown as CrudDelegate;
  }

  create(tenantId: string, data: Prisma.PositionCreateInput) {
    return super.create(tenantId, data);
  }

  update(tenantId: string, id: string, data: Prisma.PositionUpdateInput) {
    return super.update(tenantId, id, data);
  }
}
